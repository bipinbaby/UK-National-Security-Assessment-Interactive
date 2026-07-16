// ─── Interactions ────────────────────────────────────────────────────
// Raycasting, hover/click handlers, tooltip.

import * as THREE from 'three';
import {
  getCamera, getRenderer, getLandMesh, getVoxelRegionMap,
  getVoxelData, globeState, highlightRegion, clearHighlight, flyTo,
} from './voxel-engine.js';

let raycaster, mouse;
let tooltip = null;
let hoveredRegion = null;
let onRegionClick = null;

// ── Initialize interaction system ────────────────────────────────
export function initInteractions(clickCallback) {
  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();
  onRegionClick = clickCallback;

  // Create tooltip element
  tooltip = document.createElement('div');
  tooltip.className = 'voxel-tooltip';
  tooltip.style.display = 'none';
  document.body.appendChild(tooltip);

  const canvas = getRenderer().domElement;
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('click', handleClick);
}

// ── Pointer move → hover ─────────────────────────────────────────
function handlePointerMove(e) {
  const canvas = getRenderer().domElement;
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, getCamera());
  const mesh = getLandMesh();
  if (!mesh) return;

  const intersects = raycaster.intersectObject(mesh);

  if (intersects.length > 0) {
    const instanceId = intersects[0].instanceId;
    const regionMap = getVoxelRegionMap();
    const regionId = regionMap[instanceId];

    if (regionId) {
      // Hovering over an ecosystem region
      if (hoveredRegion !== regionId) {
        hoveredRegion = regionId;
        highlightRegion(regionId);
        canvas.style.cursor = 'pointer';
      }
      showTooltip(e.clientX, e.clientY, regionId);
    } else {
      // Hovering over regular land
      if (hoveredRegion !== null) {
        hoveredRegion = null;
        clearHighlight();
        canvas.style.cursor = 'grab';
      }
      hideTooltip();
    }
  } else {
    // Not hovering over any voxel
    if (hoveredRegion !== null) {
      hoveredRegion = null;
      clearHighlight();
      canvas.style.cursor = 'grab';
    }
    hideTooltip();
  }
}

// ── Click → select region ────────────────────────────────────────
function handleClick(e) {
  const canvas = getRenderer().domElement;
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, getCamera());
  const mesh = getLandMesh();
  if (!mesh) return;

  const intersects = raycaster.intersectObject(mesh);
  if (intersects.length > 0) {
    const instanceId = intersects[0].instanceId;
    const regionMap = getVoxelRegionMap();
    const regionId = regionMap[instanceId];

    if (regionId) {
      // Find ecosystem data
      const ecoData = DATA.criticalEcosystems.find(e => e.id === regionId);
      if (ecoData) {
        flyTo(ecoData.lat, ecoData.lng, 20);
        highlightRegion(regionId);
        if (onRegionClick) onRegionClick(ecoData);
      }
    }
  }
}

// ── Tooltip ──────────────────────────────────────────────────────
function showTooltip(x, y, regionId) {
  const ecoData = DATA.criticalEcosystems.find(e => e.id === regionId);
  if (!ecoData || !tooltip) return;

  const statLine = ecoData.collapseFrom
    ? `Collapse from ${ecoData.collapseFrom}`
    : `Imports 40% of food`;
  tooltip.innerHTML = `
    <strong>${ecoData.name}</strong>
    <span class="tooltip-region">${ecoData.region}</span>
    <span class="tooltip-stat">${statLine}</span>
  `;
  tooltip.style.display = 'block';
  tooltip.style.left = (x + 16) + 'px';
  tooltip.style.top = (y - 10) + 'px';
}

function hideTooltip() {
  if (tooltip) tooltip.style.display = 'none';
}

// ── Cleanup ──────────────────────────────────────────────────────
export function disposeInteractions() {
  const canvas = getRenderer()?.domElement;
  if (canvas) {
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('click', handleClick);
  }
  if (tooltip && tooltip.parentNode) {
    tooltip.parentNode.removeChild(tooltip);
  }
}
