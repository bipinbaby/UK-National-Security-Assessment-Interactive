// ─── Scrollytelling ──────────────────────────────────────────────────
// Scroll observer, section triggers, globe camera choreography.

import { globeState, flyTo, highlightRegion, clearHighlight, resetView } from './voxel-engine.js';

let observer = null;
let activeSection = null;

// ── Section → globe state mapping ────────────────────────────────
const sectionStates = {
  hero: {
    camera: { lat: 20, lng: 30, distance: 30 },
    regions: [],
    autoRotate: true,
  },
  'scale-of-loss': {
    camera: { lat: 20, lng: 30, distance: 28 },
    regions: [],
    autoRotate: true,
  },
  'critical-ecosystems': {
    camera: { lat: 15, lng: 40, distance: 28 },
    regions: ['amazon', 'congo', 'coralReefs', 'mangroves', 'himalayas', 'borealRussia', 'borealCanada'],
    autoRotate: true,
  },
  'amazon-focus': {
    camera: { lat: -3, lng: -60, distance: 20 },
    regions: ['amazon'],
    autoRotate: false,
  },
  'congo-focus': {
    camera: { lat: 0, lng: 22, distance: 20 },
    regions: ['congo'],
    autoRotate: false,
  },
  'coral-mangroves': {
    camera: { lat: 5, lng: 115, distance: 20 },
    regions: ['coralReefs', 'mangroves'],
    autoRotate: false,
  },
  'boreal-forests': {
    camera: { lat: 60, lng: 40, distance: 25 },
    regions: ['borealRussia', 'borealCanada'],
    autoRotate: false,
  },
  'himalayas-focus': {
    camera: { lat: 28, lng: 85, distance: 20 },
    regions: ['himalayas'],
    autoRotate: false,
  },
  'cascading-risks': {
    camera: { lat: 20, lng: 30, distance: 28 },
    regions: ['amazon', 'congo', 'coralReefs', 'mangroves', 'himalayas', 'borealRussia', 'borealCanada'],
    autoRotate: true,
  },
  'planetary-boundaries': {
    camera: { lat: 20, lng: 30, distance: 28 },
    regions: [],
    autoRotate: true,
  },
  'security-risks': {
    camera: { lat: 30, lng: 0, distance: 26 },
    regions: ['amazon', 'congo', 'coralReefs', 'mangroves', 'himalayas', 'borealRussia', 'borealCanada'],
    autoRotate: false,
  },
  'uk-perspective': {
    camera: { lat: 54, lng: -2, distance: 18 },
    regions: [],
    autoRotate: false,
  },
  'call-to-action': {
    camera: { lat: 20, lng: 30, distance: 30 },
    regions: [],
    autoRotate: true,
  },
};

// ── Transition globe to match a section ──────────────────────────
function transitionGlobeTo(sectionId) {
  if (activeSection === sectionId) return;
  activeSection = sectionId;

  const state = sectionStates[sectionId];
  if (!state) return;

  // Camera transition
  const { lat, lng, distance } = state.camera;
  flyTo(lat, lng, distance);

  // Region highlighting (suppressed internally when a non-ecosystems layer is active)
  applySectionColoring(state);

  // Auto-rotate
  globeState.autoRotate = state.autoRotate;
}

// ── Apply a section's region highlighting ────────────────────────
function applySectionColoring(state) {
  if (state.regions.length === 1) {
    highlightRegion(state.regions[0]);
  } else {
    // Zero or multiple regions — show all ecosystem colors, no dimming
    clearHighlight();
  }
}

// Re-apply the current section's highlighting. Called when the user
// switches back to the ecosystems layer so the globe reflects scroll state.
export function reapplyActiveSection() {
  if (!activeSection) return;
  const state = sectionStates[activeSection];
  if (state) applySectionColoring(state);
}

// ── Initialize scroll observer ───────────────────────────────────
export function initScrollytelling() {
  const sections = document.querySelectorAll('.story-section');
  if (sections.length === 0) return;

  observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && entry.intersectionRatio >= CONFIG.animation.scrollThreshold) {
        const sectionId = entry.target.dataset.section;
        if (sectionId) {
          transitionGlobeTo(sectionId);

          // Add active class for CSS animations
          entry.target.classList.add('active');
        }
      } else {
        entry.target.classList.remove('active');
      }
    });
  }, {
    threshold: [0.1, 0.3, 0.5, 0.7],
    rootMargin: '-5% 0px -20% 0px',
  });

  sections.forEach(section => observer.observe(section));
}

// ── Cleanup ──────────────────────────────────────────────────────
export function disposeScrollytelling() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}
