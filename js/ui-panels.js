// ─── UI Panels ───────────────────────────────────────────────────────
// Region deep-dive overlay, scroll progress, counter animations.

import { initTerrainScene, showRegionTerrain, stopTerrainLoop, disposeTerrainScene } from './region-terrain.js';
import { renderWidgets, clearWidgets } from './region-widgets.js';

// Official GOV.UK publication page for the source report.
const REPORT_URL = 'https://www.gov.uk/government/publications/nature-security-assessment-on-global-biodiversity-loss-ecosystem-collapse-and-national-security';

let overlay = null;
let terrainInitialized = false;
let scrollProgress = null;

// ── Initialize UI ────────────────────────────────────────────────
export function initUI() {
  initOverlay();
  createScrollProgress();
  initCounters();
  initFadeAnimations();
}

// ── Region Deep-Dive Overlay ─────────────────────────────────────
function initOverlay() {
  overlay = document.getElementById('region-overlay');
  if (!overlay) return;

  // Close button
  const closeBtn = overlay.querySelector('.region-overlay-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', hideOverlay);
  }

  // Backdrop click to close
  const backdrop = overlay.querySelector('.region-overlay-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', hideOverlay);
  }

  // Escape key to close
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('visible')) {
      hideOverlay();
    }
  });
}

export function showDetailPanel(ecoData) {
  if (!overlay) return;

  // Populate text content
  overlay.querySelector('.detail-number').textContent = ecoData.number || '';
  overlay.querySelector('.detail-name').textContent = ecoData.name;
  overlay.querySelector('.detail-region').textContent = ecoData.region;
  overlay.querySelector('.detail-description').textContent = ecoData.description;
  overlay.querySelector('.detail-timescale').textContent = ecoData.transitionTimescale;
  overlay.querySelector('.detail-collapse').textContent = ecoData.collapseFrom || 'N/A';
  overlay.querySelector('.detail-confidence').textContent = ecoData.confidence;

  // Source → link to the actual GOV.UK report, keeping the page reference.
  const sourceEl = overlay.querySelector('.detail-source');
  const pageRef = (ecoData.source || '').replace(/^PDF\s*/i, '').trim();
  sourceEl.textContent = 'Nature Security Assessment (GOV.UK, 2026)' + (pageRef ? ` — ${pageRef}` : '');
  sourceEl.href = REPORT_URL;

  // Confidence badge color
  const badge = overlay.querySelector('.detail-confidence');
  badge.className = 'detail-confidence badge-' + ecoData.confidence.toLowerCase();

  // Terrain label
  const terrainLabelName = overlay.querySelector('.terrain-label-name');
  const terrainLabelSub = overlay.querySelector('.terrain-label-sub');
  if (terrainLabelName) terrainLabelName.textContent = ecoData.name;
  if (terrainLabelSub) terrainLabelSub.textContent = ecoData.region;

  // Render per-region widgets
  renderWidgets(ecoData.id);

  // Show overlay
  overlay.classList.add('visible');

  // Initialize terrain scene (lazy — only once)
  const terrainContainer = document.getElementById('terrain-container');
  if (!terrainInitialized && terrainContainer) {
    // Double rAF so the panel is fully laid out before measuring
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        initTerrainScene(terrainContainer);
        terrainInitialized = true;
        showRegionTerrain(ecoData.id);
      });
    });
  } else if (terrainInitialized) {
    showRegionTerrain(ecoData.id);
  }
}

export function hideDetailPanel() {
  hideOverlay();
}

function hideOverlay() {
  if (overlay) {
    overlay.classList.remove('visible');
    stopTerrainLoop();
    clearWidgets();
  }
}

// ── Scroll Progress Bar ──────────────────────────────────────────
function createScrollProgress() {
  scrollProgress = document.getElementById('scroll-progress');
  if (!scrollProgress) return;

  window.addEventListener('scroll', () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? scrollTop / docHeight : 0;
    scrollProgress.style.transform = `scaleX(${progress})`;
  });
}

// ── Animated Counters ────────────────────────────────────────────
function initCounters() {
  const counters = document.querySelectorAll('[data-counter]');
  if (counters.length === 0) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseFloat(el.dataset.counter);
        const suffix = el.dataset.suffix || '';
        const prefix = el.dataset.prefix || '';
        animateCounter(el, target, prefix, suffix);
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(counter => observer.observe(counter));
}

function animateCounter(el, target, prefix, suffix) {
  const duration = CONFIG.animation.counterDuration;
  const start = performance.now();

  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeOutExpo(progress);
    const current = Math.round(target * eased);
    el.textContent = prefix + current + suffix;

    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }
  requestAnimationFrame(update);
}

function easeOutExpo(t) {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

// ── Fade-up Animations ───────────────────────────────────────────
function initFadeAnimations() {
  const fadeEls = document.querySelectorAll('.fade-up');
  if (fadeEls.length === 0) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const delay = el.dataset.delay || 0;
        setTimeout(() => {
          el.classList.add('visible');
        }, parseInt(delay));
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.15 });

  fadeEls.forEach(el => observer.observe(el));
}
