// ─── App Entry Point ─────────────────────────────────────────────────
// Boots config, scene, voxel globe, interactions, scrollytelling, UI.

import { initScene, buildVoxelGlobe, startRenderLoop, getControls, getScene, globeState } from './voxel-engine.js';
import { initImpactArcs, updateImpactArcs } from './impact-arcs.js';
import { initSmoothScroll } from './smooth-scroll.js';
import { initInteractions } from './interactions.js';
import { initScrollytelling } from './scrollytelling.js';
import { initUI, showDetailPanel } from './ui-panels.js';
import { initDataLayers } from './data-layers.js';

// ── Apply config to CSS custom properties ────────────────────────
function applyConfig() {
  const root = document.documentElement;
  const { colors, fonts, spacing, rounded } = CONFIG;

  // Colors
  Object.entries(colors).forEach(([key, value]) => {
    const cssKey = '--color-' + key.replace(/([A-Z])/g, '-$1').toLowerCase();
    root.style.setProperty(cssKey, value);
  });

  // Fonts
  root.style.setProperty('--font-headline', fonts.headline);
  root.style.setProperty('--font-body', fonts.body);
  root.style.setProperty('--font-label', fonts.label);

  // Spacing
  Object.entries(spacing).forEach(([key, value]) => {
    root.style.setProperty('--spacing-' + key, value);
  });

  // Rounded
  Object.entries(rounded).forEach(([key, value]) => {
    root.style.setProperty('--rounded-' + key, value);
  });
}

// ── Loading state ────────────────────────────────────────────────
function showLoading() {
  const loader = document.getElementById('loader');
  if (loader) loader.classList.add('visible');
}

function hideLoading() {
  const loader = document.getElementById('loader');
  if (loader) {
    loader.classList.remove('visible');
    setTimeout(() => { loader.style.display = 'none'; }, 600);
  }
}

// ── Main init ────────────────────────────────────────────────────
async function init() {
  applyConfig();
  showLoading();

  // 1. Initialize Three.js scene
  const container = document.getElementById('globe-container');
  if (!container) {
    console.error('Globe container not found');
    return;
  }
  initScene(container);

  // 2. Build voxel globe
  try {
    const result = await buildVoxelGlobe();
    console.log(`Voxel globe built: ${result.count} voxels`);
  } catch (err) {
    console.error('Failed to build voxel globe:', err);
    hideLoading();
    return;
  }

  // 3. Initialize interactions (click callback shows detail panel)
  initInteractions((ecoData) => {
    showDetailPanel(ecoData);
  });

  // Build UK-impact arcs into the globe scene (hidden until the layer is on)
  initImpactArcs(getScene());

  // Region chips scroll the page to that region's story section; the
  // scrollytelling observer then flies the globe there. Deep-dive stays a
  // separate action (clicking the region on the globe).
  const CHIP_SECTION = {
    amazon: 'amazon-focus',
    congo: 'congo-focus',
    coralReefs: 'coral-mangroves',
    mangroves: 'coral-mangroves',
    himalayas: 'himalayas-focus',
    borealRussia: 'boreal-forests',
    borealCanada: 'boreal-forests',
  };
  document.querySelectorAll('.eco-chip[data-region]').forEach(chip => {
    chip.addEventListener('click', () => {
      const section = CHIP_SECTION[chip.dataset.region];
      const el = section && document.querySelector(`.story-section[data-section="${section}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // 4. Initialize scrollytelling
  initScrollytelling();

  // 5. Initialize UI components
  initUI();
  initDataLayers();
  initSmoothScroll();

  // 6. Start render loop
  startRenderLoop((elapsed) => {
    // Sync auto-rotate from globe state
    const controls = getControls();
    if (controls) {
      controls.autoRotate = globeState.autoRotate;
    }
    // Animate the UK-impact arcs (no-op unless the layer is visible)
    updateImpactArcs(elapsed);
  });

  hideLoading();
}

// Boot
document.addEventListener('DOMContentLoaded', init);
