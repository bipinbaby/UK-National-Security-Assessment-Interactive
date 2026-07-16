// ─── Region Terrain ──────────────────────────────────────────────────
// Minecraft-style voxel heightmap terrain for the region deep-dive panel.
// Loads a grayscale PNG heightmap and builds stacked voxel columns.
// Slider-driven effects recolor the terrain in real time.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const GRID_SIZE = 256;       // 512px heightmap downsampled to 256
const VOXEL_SIZE = 0.5;      // chunky cubes, terrain spans 128 units
const BASE_MAX_HEIGHT = 10;  // default max stacked cubes
const SURFACE_LAYERS = 3;
const OCEAN_THRESHOLD = 0.005;

// Per-region height config + geographic aspect ratio (width/height in real km)
const REGION_HEIGHT = {
  himalayas:    { maxHeight: 16, aspect: 1.86 },  // 17°×8° at 29°N
  amazon:       { maxHeight: 17, aspect: 1.16 },  // 30°×24° at 4°S
  congo:        { maxHeight: 14, aspect: 1.75 },  // 21°×12° at 0°
  coralReefs:   { maxHeight: 3,  aspect: 2.02 },  // 45°×22° at 1°N
  mangroves:    { maxHeight: 14, aspect: 0.88 },  // 20°×22° at 11°N
  borealRussia: { maxHeight: 15, aspect: 3.12 },  // 100°×16° at 60°N
  borealCanada: { maxHeight: 15, aspect: 2.94 },  // 85°×18° at 57°N
  uk:           { maxHeight: 8,  aspect: 0.52 },  // 8°×9° at 54°N
};

// Per-region height curves: piecewise linear [inputValue, outputValue] control points
const REGION_CURVES = {
  himalayas: [
    [0.0, 0.0],
    [0.2, 0.05],
    [0.5, 0.15],
    [0.7, 0.30],
    [0.82, 0.40],
    [0.90, 0.55],
    [0.95, 0.75],
    [1.0, 1.0],
  ],
  amazon: [
    [0.0, 0.0],
    [0.3, 0.25],
    [0.5, 0.40],
    [0.7, 0.55],
    [0.85, 0.70],
    [1.0, 1.0],
  ],
};

function evalCurve(value, points) {
  if (value <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (value <= points[i][0]) {
      const t = (value - points[i-1][0]) / (points[i][0] - points[i-1][0]);
      return points[i-1][1] + t * (points[i][1] - points[i-1][1]);
    }
  }
  return points[points.length - 1][1];
}

function applyHeightCurve(value, regionId) {
  const curve = REGION_CURVES[regionId];
  if (curve) return evalCurve(value, curve);
  return Math.pow(value, 0.8);
}

// Per-region terrain color palettes (elevation bands)
const REGION_PALETTES = {
  amazon: [
    { threshold: 0,   color: 0x1a6b3c },
    { threshold: 0.1, color: 0x228b42 },
    { threshold: 0.3, color: 0x2d9e4f },
    { threshold: 0.5, color: 0x5cb85c },
    { threshold: 0.7, color: 0x8bc34a },
    { threshold: 0.85, color: 0xa0a060 },
    { threshold: 0.95, color: 0x888888 },
  ],
  congo: [
    { threshold: 0,   color: 0x1a5c2e },
    { threshold: 0.15, color: 0x267d3a },
    { threshold: 0.35, color: 0x35a04d },
    { threshold: 0.55, color: 0x6bb86b },
    { threshold: 0.75, color: 0x90a060 },
    { threshold: 0.9,  color: 0x808060 },
  ],
  coralReefs: [
    { threshold: 0,   color: 0x1a8a7a },
    { threshold: 0.05, color: 0x2ecc9c },
    { threshold: 0.15, color: 0x3da87a },
    { threshold: 0.3,  color: 0x4caf6a },
    { threshold: 0.6,  color: 0x6b8e5a },
    { threshold: 0.85, color: 0x808060 },
  ],
  mangroves: [
    { threshold: 0,   color: 0x1a7a5a },
    { threshold: 0.1, color: 0x2d9e6a },
    { threshold: 0.25, color: 0x3daa5f },
    { threshold: 0.5,  color: 0x5cb85c },
    { threshold: 0.7,  color: 0x8bc34a },
    { threshold: 0.9,  color: 0xa0a070 },
  ],
  himalayas: [
    { threshold: 0,   color: 0x4a7a3a },
    { threshold: 0.1, color: 0x5c8e4a },
    { threshold: 0.25, color: 0x7aaa5a },
    { threshold: 0.4,  color: 0x90884a },
    { threshold: 0.55, color: 0x8a7a5a },
    { threshold: 0.7,  color: 0x9a9080 },
    { threshold: 0.85, color: 0xcccccc },
    { threshold: 0.95, color: 0xf0f0f0 },
  ],
  borealRussia: [
    { threshold: 0,   color: 0x2a5a3a },
    { threshold: 0.15, color: 0x3a7a4a },
    { threshold: 0.35, color: 0x5a9a5a },
    { threshold: 0.6,  color: 0x7aaa6a },
    { threshold: 0.8,  color: 0x90987a },
    { threshold: 0.95, color: 0xc0c0c0 },
  ],
  borealCanada: [
    { threshold: 0,   color: 0x2a5a3a },
    { threshold: 0.15, color: 0x3a7a4a },
    { threshold: 0.35, color: 0x5a9a5a },
    { threshold: 0.6,  color: 0x7aaa6a },
    { threshold: 0.8,  color: 0x90987a },
    { threshold: 0.95, color: 0xc0c0c0 },
  ],
  uk: [
    { threshold: 0,   color: 0x4a8a5a },
    { threshold: 0.15, color: 0x5a9a5a },
    { threshold: 0.3,  color: 0x6aaa5a },
    { threshold: 0.5,  color: 0x7a9a6a },
    { threshold: 0.7,  color: 0x8a8a6a },
    { threshold: 0.85, color: 0x9a9080 },
    { threshold: 0.95, color: 0xb0b0a0 },
  ],
};

const WATER_COLOR = 0x2a6a8a;
const REEF_COLOR = 0xFF7F50;  // bright coral — marks reef locations

// ── Scene state ─────────────────────────────────────────────────
let terrainScene, terrainCamera, terrainRenderer, terrainControls;
let terrainMesh = null;
let terrainAnimationId = null;
let currentRegion = null;

// ── Cached data for real-time recoloring ────────────────────────
let cachedReefMap = null;      // Uint8Array — 1 = reef pixel (coralReefs only)
let instanceElevs = null;      // Float32Array — normalized elevation per instance
let instanceLayers = null;     // Uint8Array — layer index per instance
let instanceReefs = null;      // Uint8Array — reef flag per instance
let instanceCount = 0;

// Temp colors for effect loop (avoid allocations)
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

// ── Reef detection ──────────────────────────────────────────────
// Finds shallow pixels near coastlines — these are coral reef zones.
function detectReefs(elevations) {
  const reefs = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const REEF_MAX = 0.015;   // must be very shallow
  const LAND_MIN = 0.03;    // neighbor must be clearly land
  const RADIUS = 4;         // search radius in pixels

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const i = z * GRID_SIZE + x;
      if (elevations[i] > REEF_MAX) continue;

      let nearLand = false;
      for (let dz = -RADIUS; dz <= RADIUS && !nearLand; dz++) {
        for (let dx = -RADIUS; dx <= RADIUS && !nearLand; dx++) {
          const nz = z + dz, nx = x + dx;
          if (nz < 0 || nz >= GRID_SIZE || nx < 0 || nx >= GRID_SIZE) continue;
          if (elevations[nz * GRID_SIZE + nx] >= LAND_MIN) {
            nearLand = true;
          }
        }
      }
      if (nearLand) reefs[i] = 1;
    }
  }
  return reefs;
}

// ── Load heightmap PNG and return elevation grid ─────────────────
async function loadHeightmap(regionId) {
  const response = await fetch(`data/heightmaps/${regionId}.png`);
  const blob = await response.blob();
  const img = await createImageBitmap(blob);

  const canvas = document.createElement('canvas');
  canvas.width = GRID_SIZE;
  canvas.height = GRID_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, GRID_SIZE, GRID_SIZE);
  const imageData = ctx.getImageData(0, 0, GRID_SIZE, GRID_SIZE);

  const elevations = new Float32Array(GRID_SIZE * GRID_SIZE);
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    elevations[i] = imageData.data[i * 4] / 255;
  }
  return elevations;
}

// ── Get color for elevation band ─────────────────────────────────
function getTerrainColor(normalizedHeight, regionId) {
  const palette = REGION_PALETTES[regionId] || REGION_PALETTES.amazon;
  let color = palette[0].color;
  for (const band of palette) {
    if (normalizedHeight >= band.threshold) {
      color = band.color;
    }
  }
  return color;
}

// ── Build Minecraft-style terrain mesh ───────────────────────────
function buildTerrainMesh(elevations, regionId) {
  const regionCfg = REGION_HEIGHT[regionId] || { maxHeight: BASE_MAX_HEIGHT };
  const MAX_HEIGHT = regionCfg.maxHeight;

  // Detect reefs for coral reefs region
  cachedReefMap = regionId === 'coralReefs' ? detectReefs(elevations) : null;

  // Apply per-region height curve
  const curved = new Float32Array(elevations.length);
  for (let i = 0; i < elevations.length; i++) {
    curved[i] = applyHeightCurve(elevations[i], regionId);
  }

  // Calculate voxel heights
  const heights = new Int32Array(GRID_SIZE * GRID_SIZE);
  let voxelCount = 0;
  for (let i = 0; i < curved.length; i++) {
    heights[i] = Math.max(1, Math.round(curved[i] * MAX_HEIGHT));
    voxelCount += Math.min(heights[i], SURFACE_LAYERS);
  }

  console.log(`Terrain ${regionId}: ${voxelCount} surface voxels`);

  // Allocate instance metadata for real-time recoloring
  instanceElevs = new Float32Array(voxelCount);
  instanceLayers = new Uint8Array(voxelCount);
  instanceReefs = new Uint8Array(voxelCount);
  instanceCount = voxelCount;

  // Colour each voxel at the slider's initial value from the start, so the
  // terrain is born in its correct state (no green flash before the first
  // effect pass runs).
  const effectFn = REGION_EFFECTS[regionId] || null;
  const initValue = getInitialSliderValue();

  // Geographic aspect ratio
  const aspect = regionCfg.aspect || 1;
  const zScale = 1 / aspect;
  const zVoxel = VOXEL_SIZE * zScale;

  const geometry = new THREE.BoxGeometry(VOXEL_SIZE, VOXEL_SIZE, zVoxel);
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.0,
    flatShading: true,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, voxelCount);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const centerX = (GRID_SIZE * VOXEL_SIZE) / 2;
  const centerZ = (GRID_SIZE * zVoxel) / 2;

  let idx = 0;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const i = z * GRID_SIZE + x;
      const h = heights[i];
      const normalizedH = elevations[i];
      const isReef = cachedReefMap ? cachedReefMap[i] : 0;

      const layers = Math.min(h, SURFACE_LAYERS);
      for (let layer = 0; layer < layers; layer++) {
        const y = h - layer;
        dummy.position.set(
          x * VOXEL_SIZE - centerX,
          y * VOXEL_SIZE,
          z * zVoxel - centerZ
        );
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);

        // Store metadata for effect system
        instanceElevs[idx] = normalizedH;
        instanceLayers[idx] = layer;
        instanceReefs[idx] = isReef;

        // Initial coloring — run the effect at the starting slider value so
        // the first frame already shows the correct (degraded) state.
        if (effectFn) {
          effectFn(color, normalizedH, initValue, isReef, layer);
        } else if (normalizedH < OCEAN_THRESHOLD) {
          color.setHex(isReef ? REEF_COLOR : WATER_COLOR);
        } else {
          color.setHex(getTerrainColor(normalizedH, regionId));
          if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
        }
        mesh.setColorAt(idx, color);
        idx++;
      }
    }
  }

  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.count = idx;
  return mesh;
}

// ── Region Effects ──────────────────────────────────────────────
// Each function: (color, elevation, sliderValue, isReef, layer) → sets color

const REGION_EFFECTS = {

  // Amazon: green forest → yellow-brown savannah
  amazon: (color, elev, value, isReef, layer) => {
    const t = value / 30; // slider 0-30%
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else {
      color.setHex(getTerrainColor(elev, 'amazon'));
      // Lowlands deforest first, highlands (Andes) resist
      const strength = Math.max(0, Math.min(1, t * 1.5 * (1.2 - elev * 0.8)));
      if (strength > 0) {
        _c2.setHex(elev < 0.4 ? 0xc4a050 : elev < 0.7 ? 0xa08030 : 0x8b6914);
        color.lerp(_c2, strength);
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // Coral Reefs: healthy coral → bleached white → submerged blue
  coralReefs: (color, elev, value, isReef, layer) => {
    const t = Math.max(0, Math.min(1, (value - 1.0) / 2.0)); // slider 1.0-3.0°C
    if (elev < OCEAN_THRESHOLD) {
      if (isReef) {
        if (t < 0.35) {
          // Healthy coral → bleaching
          color.setHex(REEF_COLOR);
          _c2.setHex(0xE8E0D0);
          color.lerp(_c2, t / 0.35);
        } else {
          // Bleached → submerged
          color.setHex(0xE8E0D0);
          _c2.setHex(WATER_COLOR);
          color.lerp(_c2, (t - 0.35) / 0.65);
        }
      } else {
        color.setHex(WATER_COLOR);
      }
    } else {
      color.setHex(getTerrainColor(elev, 'coralReefs'));
      // Coastal land browns slightly at high warming
      if (t > 0.3 && elev < 0.4) {
        _c2.setHex(0x90805a);
        color.lerp(_c2, (t - 0.3) * 0.6);
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // Himalayas: snow/glaciers retreat from bottom of snow zone upward
  himalayas: (color, elev, value, isReef, layer) => {
    const t = value / 100; // slider 0-100%
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else if (elev >= 0.85) {
      // Snow zone — melt line moves up with glacial loss
      const meltLine = 0.85 + t * 0.15; // at t=1, meltLine = 1.0 (all gone)
      if (elev < meltLine) {
        // Was snow, now exposed rock
        color.setHex(0x8a7a5a);
        _c2.setHex(0x9a9080);
        const blend = (elev - 0.85) / Math.max(meltLine - 0.85, 0.001);
        color.lerp(_c2, blend);
      } else {
        // Still has snow — compress remaining into thinner band
        const snowRange = 1.0 - meltLine;
        const snowT = snowRange > 0.001 ? (elev - meltLine) / snowRange : 1;
        color.setHex(0xcccccc);
        _c2.setHex(0xf0f0f0);
        color.lerp(_c2, Math.min(snowT, 1));
      }
    } else {
      color.setHex(getTerrainColor(elev, 'himalayas'));
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // UK: green farmland → stressed yellow → dead brown → barren grey
  uk: (color, elev, value, isReef, layer) => {
    const t = value / 100; // slider 0-100%
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else {
      color.setHex(getTerrainColor(elev, 'uk'));
      // Lowlands (farms) hit first, uplands/peaks resist
      const stress = Math.max(0, Math.min(1, t * (1.3 - elev)));
      if (stress > 0) {
        if (stress < 0.4) {
          // Green → stressed yellow
          _c2.setHex(0xb8a040);
          color.lerp(_c2, stress / 0.4);
        } else if (stress < 0.7) {
          // Yellow → dead brown
          _c2.setHex(0x8a6a3a);
          color.lerp(_c2, (stress - 0.4) / 0.3);
        } else {
          // Brown → barren grey
          _c2.setHex(0x6a6660);
          color.lerp(_c2, (stress - 0.7) / 0.3);
        }
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // Boreal Russia: healthy forest → autumn brown → charred black
  borealRussia: (color, elev, value, isReef, layer) => {
    const t = value / 100;
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else {
      color.setHex(getTerrainColor(elev, 'borealRussia'));
      const die = Math.max(0, Math.min(1, t * (1.2 - elev * 0.5)));
      if (die > 0) {
        if (die < 0.35) {
          // Green → autumn brown
          _c2.setHex(0x8B6B2a);
          color.lerp(_c2, die / 0.35);
        } else if (die < 0.65) {
          // Brown → dark burnt
          _c2.setHex(0x4a3020);
          color.lerp(_c2, (die - 0.35) / 0.3);
        } else {
          // Burnt → charred
          _c2.setHex(0x1a1008);
          color.lerp(_c2, (die - 0.65) / 0.35);
        }
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // Boreal Canada: same effect as Russia
  borealCanada: (color, elev, value, isReef, layer) => {
    const t = value / 100;
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else {
      color.setHex(getTerrainColor(elev, 'borealCanada'));
      const die = Math.max(0, Math.min(1, t * (1.2 - elev * 0.5)));
      if (die > 0) {
        if (die < 0.35) {
          _c2.setHex(0x8B6B2a);
          color.lerp(_c2, die / 0.35);
        } else if (die < 0.65) {
          _c2.setHex(0x4a3020);
          color.lerp(_c2, (die - 0.35) / 0.3);
        } else {
          _c2.setHex(0x1a1008);
          color.lerp(_c2, (die - 0.65) / 0.35);
        }
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // Congo: green rainforest → degraded brown (logging, farming, charcoal)
  congo: (color, elev, value, isReef, layer) => {
    const t = value / 50; // slider 0-50%
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else {
      color.setHex(getTerrainColor(elev, 'congo'));
      // Lowlands degraded first, similar to Amazon
      const strength = Math.max(0, Math.min(1, t * 1.4 * (1.2 - elev * 0.7)));
      if (strength > 0) {
        if (strength < 0.5) {
          // Green → dry brown
          _c2.setHex(elev < 0.4 ? 0xb09040 : 0x907030);
          color.lerp(_c2, strength * 2);
        } else {
          // Brown → dusty grey (severe degradation)
          _c2.setHex(0x7a7060);
          color.lerp(_c2, (strength - 0.5) * 2);
        }
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },

  // Mangroves: coastal green → muddy brown → bare tidal flats
  mangroves: (color, elev, value, isReef, layer) => {
    const t = value / 100; // slider 0-100%
    if (elev < OCEAN_THRESHOLD) {
      color.setHex(WATER_COLOR);
    } else {
      color.setHex(getTerrainColor(elev, 'mangroves'));
      // Low coastal areas (mangroves) hit first, inland resists
      const loss = Math.max(0, Math.min(1, t * (1.3 - elev * 0.8)));
      if (loss > 0) {
        if (loss < 0.4) {
          // Green mangrove → muddy brown
          _c2.setHex(0x8a7050);
          color.lerp(_c2, loss / 0.4);
        } else if (loss < 0.7) {
          // Brown → wet grey mud
          _c2.setHex(0x6a6858);
          color.lerp(_c2, (loss - 0.4) / 0.3);
        } else {
          // Mud → flooded tidal (blueish grey)
          _c2.setHex(0x4a6070);
          color.lerp(_c2, (loss - 0.7) / 0.3);
        }
      }
    }
    if (layer > 0) color.multiplyScalar(1 - layer * 0.15);
  },
};

// ── Apply slider effect to terrain colors ───────────────────────
export function updateTerrainEffect(value) {
  if (!terrainMesh || !instanceElevs || !currentRegion) return;
  const effectFn = REGION_EFFECTS[currentRegion];
  if (!effectFn) return;

  for (let idx = 0; idx < instanceCount; idx++) {
    effectFn(_c1, instanceElevs[idx], value, instanceReefs[idx], instanceLayers[idx]);
    terrainMesh.setColorAt(idx, _c1);
  }
  terrainMesh.instanceColor.needsUpdate = true;
}

// Read the primary slider's current value (0 if none yet rendered).
function getInitialSliderValue() {
  const slider = document.querySelector('.widget-slider input[type="range"]');
  return slider ? parseFloat(slider.value) : 0;
}

// Apply the current slider value to terrain (called after mesh build)
function applyInitialEffect() {
  const slider = document.querySelector('.widget-slider input[type="range"]');
  if (slider && currentRegion) {
    updateTerrainEffect(parseFloat(slider.value));
  }
}

// ── Initialize terrain scene ─────────────────────────────────────
export function initTerrainScene(container) {
  terrainScene = new THREE.Scene();
  terrainScene.background = new THREE.Color(0xc8d8c8);

  const aspect = container.clientWidth / container.clientHeight;
  terrainCamera = new THREE.PerspectiveCamera(45, aspect, 0.1, 500);
  terrainCamera.position.set(60, 50, 80);

  terrainRenderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  terrainRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  terrainRenderer.setSize(container.clientWidth, container.clientHeight);
  terrainRenderer.outputColorSpace = THREE.SRGBColorSpace;
  terrainRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  terrainRenderer.toneMappingExposure = 1.1;
  container.appendChild(terrainRenderer.domElement);

  // Lighting
  const ambient = new THREE.AmbientLight(0xffffff, 0.5);
  terrainScene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff5e0, 1.0);
  sun.position.set(20, 30, 15);
  terrainScene.add(sun);

  const fill = new THREE.DirectionalLight(0xc0d8ff, 0.3);
  fill.position.set(-10, 10, -10);
  terrainScene.add(fill);

  // Controls
  terrainControls = new OrbitControls(terrainCamera, terrainRenderer.domElement);
  terrainControls.enableDamping = true;
  terrainControls.dampingFactor = 0.08;
  terrainControls.rotateSpeed = 0.6;
  terrainControls.zoomSpeed = 0.8;
  terrainControls.minDistance = 6;
  terrainControls.maxDistance = 250;
  terrainControls.maxPolarAngle = Math.PI * 0.45;
  terrainControls.target.set(0, 4, 0);
  terrainControls.enablePan = true;

  // Resize
  const resizeObserver = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    terrainCamera.aspect = w / h;
    terrainCamera.updateProjectionMatrix();
    terrainRenderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  return { terrainScene, terrainCamera, terrainRenderer, terrainControls };
}

// ── Load and display a region's terrain ──────────────────────────
export async function showRegionTerrain(regionId) {
  if (currentRegion === regionId) return;
  currentRegion = regionId;

  // Clear previous terrain
  if (terrainMesh) {
    terrainScene.remove(terrainMesh);
    terrainMesh.geometry.dispose();
    terrainMesh.material.dispose();
    terrainMesh = null;
  }

  // Load heightmap
  const elevations = await loadHeightmap(regionId);

  // Build terrain
  terrainMesh = buildTerrainMesh(elevations, regionId);
  terrainScene.add(terrainMesh);

  // Apply the slider's initial value so terrain matches widget state
  applyInitialEffect();

  // Reset camera
  terrainCamera.position.set(60, 50, 80);
  terrainControls.target.set(0, 4, 0);
  terrainControls.update();

  // Start animation if not running
  if (!terrainAnimationId) {
    startTerrainLoop();
  }
}

// ── Animation loop ───────────────────────────────────────────────
function startTerrainLoop() {
  function animate() {
    terrainAnimationId = requestAnimationFrame(animate);
    terrainControls.update();
    terrainRenderer.render(terrainScene, terrainCamera);
  }
  animate();
}

// ── Stop and cleanup ─────────────────────────────────────────────
export function stopTerrainLoop() {
  if (terrainAnimationId) {
    cancelAnimationFrame(terrainAnimationId);
    terrainAnimationId = null;
  }
  currentRegion = null;
}

export function disposeTerrainScene() {
  stopTerrainLoop();
  if (terrainMesh) {
    terrainScene.remove(terrainMesh);
    terrainMesh.geometry.dispose();
    terrainMesh.material.dispose();
    terrainMesh = null;
  }
  if (terrainRenderer) {
    terrainRenderer.dispose();
  }
  cachedReefMap = null;
  instanceElevs = null;
  instanceLayers = null;
  instanceReefs = null;
  instanceCount = 0;
  currentRegion = null;
}
