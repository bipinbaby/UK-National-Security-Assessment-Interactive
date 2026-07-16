// ─── Voxel Engine ────────────────────────────────────────────────────
// Three.js scene setup, InstancedMesh generation, animation loop.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { generateVoxelGrid, latLngToSphere, getOutwardQuaternion } from './geo-utils.js';

// ── Module state ─────────────────────────────────────────────────
let scene, camera, renderer, controls;
let landMesh = null;
let voxelData = [];        // raw { lon, lat, regionId } array
let voxelRegionMap = [];   // instanceId → regionId lookup
let animationId = null;
let clock = new THREE.Clock();

// Globe state (shared with other modules)
export const globeState = {
  cameraTarget: { lat: 20, lng: 30, distance: 30 },
  activeRegions: [],
  highlightedRegion: null,
  dataLayer: 'ecosystems',
  autoRotate: true,
  transitioning: false,
  transitionProgress: 0,
  transitionStart: null,
  transitionFrom: null,
  transitionTo: null,
};

// ── Getters for other modules ────────────────────────────────────
export function getScene() { return scene; }
export function getCamera() { return camera; }
export function getRenderer() { return renderer; }
export function getControls() { return controls; }
export function getLandMesh() { return landMesh; }
export function getVoxelData() { return voxelData; }
export function getVoxelRegionMap() { return voxelRegionMap; }

// ── Initialize the Three.js scene ────────────────────────────────
export function initScene(container) {
  const { globe, colors } = CONFIG;

  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(colors.surface);

  // Camera
  const aspect = container.clientWidth / container.clientHeight;
  camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000);
  camera.position.set(0, 8, globe.cameraDistance);

  // Renderer
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  container.appendChild(renderer.domElement);

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
  keyLight.position.set(10, 15, 10);
  scene.add(keyLight);

  const hemi = new THREE.HemisphereLight(0xeef6eb, 0x15342c, 0.25);
  scene.add(hemi);

  // Controls — disable scroll zoom so page scrolling works freely.
  // Users rotate the globe by dragging directly on it.
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.rotateSpeed = 0.5;
  controls.enableZoom = false;   // scroll = page scroll, not globe zoom
  controls.enablePan = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = globe.autoRotateSpeed;

  // Wheel over the globe scrolls the page. OrbitControls has enableZoom=false
  // so it early-returns on wheel without preventing default — native/smooth
  // page scroll works. (Smoothing is handled by js/smooth-scroll.js.)

  // Resize handler
  window.addEventListener('resize', () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  return { scene, camera, renderer, controls };
}

// ── Build the voxel globe from GeoJSON data ──────────────────────
export async function buildVoxelGlobe() {
  const { globe, colors } = CONFIG;

  // Load GeoJSON files
  const [landRes, ecoRes] = await Promise.all([
    fetch('data/ne_110m_land.json'),
    fetch('data/ecosystem-regions.json'),
  ]);
  const landGeoJSON = await landRes.json();
  const ecoGeoJSON = await ecoRes.json();

  // Generate voxel grid
  voxelData = generateVoxelGrid(landGeoJSON, ecoGeoJSON, globe.voxelResolution);
  const count = voxelData.length;

  // Create InstancedMesh
  const size = globe.voxelSize;
  const geometry = new THREE.BoxGeometry(size, size, size);
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.65,
    metalness: 0.05,
    flatShading: false,
  });

  landMesh = new THREE.InstancedMesh(geometry, material, count);
  landMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // Build region map and set per-instance transforms + colors
  voxelRegionMap = new Array(count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const defaultColor = new THREE.Color(colors.landDefault);

  for (let i = 0; i < count; i++) {
    const { lon, lat, regionId } = voxelData[i];
    voxelRegionMap[i] = regionId;

    // Position on sphere
    const pos = latLngToSphere(lat, lon, globe.radius);
    dummy.position.copy(pos);
    dummy.lookAt(0, 0, 0);
    dummy.rotateX(Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    landMesh.setMatrixAt(i, dummy.matrix);

    // Color: ecosystem region color or default land
    if (regionId && CONFIG.ecosystemColors[regionId]) {
      color.setHex(CONFIG.ecosystemColors[regionId].base);
    } else {
      color.copy(defaultColor);
    }
    landMesh.setColorAt(i, color);
  }

  landMesh.instanceMatrix.needsUpdate = true;
  landMesh.instanceColor.needsUpdate = true;
  scene.add(landMesh);

  return { count, voxelData };
}

// ── Camera fly-to animation ──────────────────────────────────────
export function flyTo(lat, lng, distance, duration) {
  duration = duration || CONFIG.globe.flyToDuration;
  distance = distance || 20;

  const targetPos = latLngToSphere(lat, lng, distance);
  // Move camera slightly above the equator for a nicer angle
  targetPos.y += distance * 0.15;

  globeState.transitioning = true;
  globeState.transitionProgress = 0;
  globeState.transitionFrom = camera.position.clone();
  globeState.transitionTo = targetPos;
  globeState.transitionStart = clock.getElapsedTime();

  controls.autoRotate = false;
}

// ── Reset camera to default view ─────────────────────────────────
export function resetView() {
  flyTo(20, 30, CONFIG.globe.cameraDistance, 1500);
  setTimeout(() => {
    controls.autoRotate = true;
  }, 1600);
}

// ── Easing function ──────────────────────────────────────────────
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ── Data layers ──────────────────────────────────────────────────
// Per-region metadata (collapse dates) pulled from DATA, cached.
let regionMeta = null;
function getRegionMeta() {
  if (regionMeta) return regionMeta;
  regionMeta = {};
  (window.DATA?.criticalEcosystems || []).forEach(e => {
    regionMeta[e.id] = { collapseFrom: e.collapseFrom, confidence: e.confidence };
  });
  return regionMeta;
}

// Land tint (non-region voxels) per layer. null = default land colour.
const LAYER_LAND = {
  ecosystems: null,
  collapse:   0x2f3a2c,   // dim forest — recedes behind coloured regions
  boundaries: 0xc77d3a,   // amber — planetary stress everywhere
  security:   0x37424b,   // slate — affected but not a threat origin
  impact:     0x2b3530,   // dim — lets the arcs read clearly
};

// Resolve a voxel's colour for a given layer. Returns a hex int, or
// null to fall back to the default land colour.
function layerColorHex(regionId, layerId) {
  if (layerId === 'ecosystems') {
    return (regionId && CONFIG.ecosystemColors[regionId])
      ? CONFIG.ecosystemColors[regionId].base
      : null;
  }
  if (layerId === 'collapse') {
    if (!regionId) return LAYER_LAND.collapse;
    if (regionId === 'uk') return 0x6d8a96;               // importer — exposed, not collapsing
    const cf = getRegionMeta()[regionId]?.collapseFrom;
    if (cf === 2030) return 0xd1495b;                     // urgent — collapse from 2030
    if (cf === 2050) return 0xe8a33d;                     // amber — collapse from 2050
    return 0x8a9a8a;                                      // uncertain / no date
  }
  if (layerId === 'boundaries') {
    return regionId ? 0xba1a1a : LAYER_LAND.boundaries;   // regions = crossed hotspots
  }
  if (layerId === 'security') {
    if (!regionId) return LAYER_LAND.security;
    if (regionId === 'uk') return 0xf5c542;               // UK = the exposed nation
    return 0x7d1128;                                      // threat-origin regions
  }
  if (layerId === 'impact') {
    if (!regionId) return LAYER_LAND.impact;
    if (regionId === 'uk') return 0xf5c542;               // destination
    return 0xe8a33d;                                      // source regions feeding the UK
  }
  return null;
}

// Recolour the whole globe according to a data layer. Resets any
// highlight raise. Sets globeState.dataLayer as the source of truth.
export function applyDataLayer(layerId) {
  if (!landMesh) return;
  globeState.dataLayer = layerId;
  globeState.highlightedRegion = null;

  const color = new THREE.Color();
  const defaultColor = new THREE.Color(CONFIG.colors.landDefault);
  const dummy = new THREE.Object3D();
  const matrix = new THREE.Matrix4();

  for (let i = 0; i < voxelData.length; i++) {
    const regionId = voxelRegionMap[i];
    const hex = layerColorHex(regionId, layerId);
    if (hex === null) color.copy(defaultColor);
    else color.setHex(hex);
    landMesh.setColorAt(i, color);

    // Clear any highlight-raised scale from ecosystems mode
    landMesh.getMatrixAt(i, matrix);
    matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    if (dummy.scale.y !== 1) {
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      landMesh.setMatrixAt(i, dummy.matrix);
    }
  }

  landMesh.instanceMatrix.needsUpdate = true;
  landMesh.instanceColor.needsUpdate = true;
}

// ── Highlight a specific ecosystem region ────────────────────────
export function highlightRegion(regionId) {
  if (!landMesh) return;
  // Non-ecosystems layers own the colouring; scroll highlight is suppressed.
  if (globeState.dataLayer !== 'ecosystems') return;
  if (globeState.highlightedRegion === regionId) return;
  globeState.highlightedRegion = regionId;

  const color = new THREE.Color();
  const defaultColor = new THREE.Color(CONFIG.colors.landDefault);
  const dimColor = new THREE.Color(CONFIG.colors.landDim);
  const dummy = new THREE.Object3D();
  const matrix = new THREE.Matrix4();

  for (let i = 0; i < voxelData.length; i++) {
    const voxRegion = voxelRegionMap[i];

    if (regionId === null) {
      // No highlight — restore defaults
      if (voxRegion && CONFIG.ecosystemColors[voxRegion]) {
        color.setHex(CONFIG.ecosystemColors[voxRegion].base);
      } else {
        color.copy(defaultColor);
      }
      // Reset scale
      landMesh.getMatrixAt(i, matrix);
      matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      landMesh.setMatrixAt(i, dummy.matrix);
    } else if (voxRegion === regionId) {
      // Highlighted region — bright color + raised height
      color.setHex(CONFIG.ecosystemColors[regionId].highlight);
      landMesh.getMatrixAt(i, matrix);
      matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
      dummy.scale.set(1, 1.8, 1);
      dummy.updateMatrix();
      landMesh.setMatrixAt(i, dummy.matrix);
    } else {
      // Non-highlighted — dim
      if (voxRegion && CONFIG.ecosystemColors[voxRegion]) {
        color.setHex(CONFIG.ecosystemColors[voxRegion].dim);
      } else {
        color.copy(dimColor);
      }
      landMesh.getMatrixAt(i, matrix);
      matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      landMesh.setMatrixAt(i, dummy.matrix);
    }
    landMesh.setColorAt(i, color);
  }

  landMesh.instanceMatrix.needsUpdate = true;
  landMesh.instanceColor.needsUpdate = true;
}

// ── Clear all highlights ─────────────────────────────────────────
export function clearHighlight() {
  highlightRegion(null);
}

// ── Animation loop ───────────────────────────────────────────────
export function startRenderLoop(onFrame) {
  function animate() {
    animationId = requestAnimationFrame(animate);

    const elapsed = clock.getElapsedTime();

    // Handle camera transitions
    if (globeState.transitioning) {
      const dt = elapsed - globeState.transitionStart;
      const duration = CONFIG.globe.flyToDuration / 1000;
      globeState.transitionProgress = Math.min(dt / duration, 1);
      const t = easeInOutCubic(globeState.transitionProgress);

      camera.position.lerpVectors(
        globeState.transitionFrom,
        globeState.transitionTo,
        t
      );
      camera.lookAt(0, 0, 0);

      if (globeState.transitionProgress >= 1) {
        globeState.transitioning = false;
      }
    }

    controls.update();
    if (onFrame) onFrame(elapsed);
    renderer.render(scene, camera);
  }
  animate();
}

// ── Cleanup ──────────────────────────────────────────────────────
export function dispose() {
  if (animationId) cancelAnimationFrame(animationId);
  if (renderer) renderer.dispose();
  if (landMesh) {
    landMesh.geometry.dispose();
    landMesh.material.dispose();
  }
}
