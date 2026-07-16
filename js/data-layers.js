// ─── Data Layer Switcher ─────────────────────────────────────────────
// Fixed control (bottom-left) to recolor the voxel globe by data layer:
// Ecosystems | Collapse Timeline | Planetary Boundaries | Security.
// Recoloring lives in voxel-engine (applyDataLayer); this owns the DOM.

import { applyDataLayer } from './voxel-engine.js';
import { reapplyActiveSection } from './scrollytelling.js';
import { showImpactArcs, hideImpactArcs, getImpactLegendItems } from './impact-arcs.js';

const D = window.DATA;
let activeLayer = 'ecosystems';

// ── Legend definitions per layer ─────────────────────────────────
// Built from DATA so every entry stays traceable to the source.
function buildLegends() {
  return {
    ecosystems: {
      note: 'Seven regions whose collapse most threatens UK national security. Each shown in its own colour.',
      items: [
        { color: '#006d30', label: 'Amazon Rainforest' },
        { color: '#356940', label: 'Congo Basin' },
        { color: '#46645b', label: 'Coral Reefs' },
        { color: '#03ad50', label: 'Mangroves' },
        { color: '#7d9d92', label: 'Himalayas' },
        { color: '#2a9d8f', label: 'Boreal — Russia' },
        { color: '#9bd4a1', label: 'Boreal — Canada' },
        { color: '#f5c542', label: 'United Kingdom' },
      ],
      source: 'Nature Security Assessment, p.8',
    },
    collapse: {
      note: 'When each region may begin irreversible collapse.',
      items: [
        { color: '#d1495b', label: 'From 2030 — coral reefs, boreal, Himalayas' },
        { color: '#e8a33d', label: 'From 2050 — Amazon, Congo, mangroves' },
        { color: '#6d8a96', label: 'UK — import-dependent, exposed' },
      ],
      source: 'Nature Security Assessment, p.2 & p.8',
    },
    boundaries: {
      note: `${D.planetaryBoundaries.crossed} of ${D.planetaryBoundaries.total} Earth-system boundaries already crossed — the whole biosphere is under stress.`,
      items: D.planetaryBoundaries.boundaries.map(b => ({
        color: b.status === 'crossed' ? '#ba1a1a' : '#03ad50',
        label: b.name + (b.status === 'crossed' ? '' : ' (safe)'),
      })),
      source: 'Stockholm Resilience Centre, 2023',
    },
    security: {
      note: 'Ecosystem collapse cascades into national-security threats. Critical regions are the origin points.',
      items: D.cascadingRisks.stages.map((s, i) => ({ num: i + 1, label: s.label })),
      source: 'Nature Security Assessment, p.6 & p.9',
    },
    impact: {
      note: 'How each region\'s collapse reaches the UK. Arcs flow from source regions toward the UK.',
      items: getImpactLegendItems(),
      source: 'Nature Security Assessment, p.9 & p.10',
    },
  };
}

let LEGENDS = null;

// ── Render legend for a layer ────────────────────────────────────
function renderLegend(layerId) {
  const el = document.getElementById('layer-legend');
  if (!el) return;
  const legend = LEGENDS[layerId];
  if (!legend) { el.innerHTML = ''; return; }

  const items = legend.items.map(it => {
    // Section heading (or a blank spacer when label is null)
    if ('heading' in it) {
      return it.heading ? `<div class="layer-legend-heading">${it.heading}</div>`
                        : `<div class="layer-legend-gap"></div>`;
    }
    let marker;
    if (it.num != null) {
      marker = `<span class="layer-legend-num">${it.num}</span>`;
    } else if (it.dash != null) {
      // Arc swatch: solid or dashed line in the channel colour
      const style = it.dash
        ? `border-top:2px dashed ${it.color}`
        : `border-top:2px solid ${it.color}`;
      marker = `<span class="layer-legend-line" style="${style}"></span>`;
    } else {
      marker = `<span class="layer-legend-swatch" style="background:${it.color}"></span>`;
    }
    return `<div class="layer-legend-item">${marker}<span>${it.label}</span></div>`;
  }).join('');

  el.innerHTML = `
    <p class="layer-legend-note">${legend.note}</p>
    <div class="layer-legend-items">${items}</div>
    <p class="layer-legend-source">Source: ${legend.source}</p>`;
}

// ── Select a layer ───────────────────────────────────────────────
function selectLayer(layerId) {
  if (layerId === activeLayer) return;
  activeLayer = layerId;

  applyDataLayer(layerId);
  // Returning to ecosystems: restore the scroll section's highlight
  if (layerId === 'ecosystems') reapplyActiveSection();

  // Impact layer overlays flight-path arcs from regions → UK
  if (layerId === 'impact') showImpactArcs();
  else hideImpactArcs();

  // Update button active states
  document.querySelectorAll('.layer-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.layer === layerId);
  });

  renderLegend(layerId);
}

// ── Initialize the switcher ──────────────────────────────────────
export function initDataLayers() {
  const container = document.getElementById('layer-switcher');
  if (!container || !D.mapLayers) return;

  LEGENDS = buildLegends();

  const buttons = D.mapLayers.map(layer => `
    <button class="layer-btn${layer.id === activeLayer ? ' active' : ''}"
            data-layer="${layer.id}"
            title="${layer.description}">
      <span class="layer-btn-label">${layer.label}</span>
      <span class="layer-btn-desc">${layer.description}</span>
    </button>`).join('');

  container.innerHTML = `
    <div class="layer-switcher-inner">
      <p class="layer-switcher-title">Data Layer</p>
      <div class="layer-btn-group">${buttons}</div>
      <div class="layer-legend" id="layer-legend"></div>
    </div>`;

  container.querySelectorAll('.layer-btn').forEach(btn => {
    btn.addEventListener('click', () => selectLayer(btn.dataset.layer));
  });

  renderLegend(activeLayer);
}
