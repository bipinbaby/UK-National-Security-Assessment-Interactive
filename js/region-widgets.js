// ─── Region Widgets ──────────────────────────────────────────────────
// Per-region interactive widgets rendered inside the detail overlay.
// Data-driven — each region maps to an array of widget configs.
// Add new widgets by pushing into REGION_WIDGETS[regionId].

import { updateTerrainEffect } from './region-terrain.js';

const D = window.DATA;

// ── Widget definitions per region ────────────────────────────────
const REGION_WIDGETS = {

  amazon: [
    {
      type: 'slider',
      title: 'Deforestation Level',
      min: 0,
      max: 30,
      step: 1,
      current: D.amazonDeforestation.current,
      unit: '%',
      zones: [
        { from: 0,  to: 20, color: '#006d30' },
        { from: 20, to: 25, color: '#e85d04' },
        { from: 25, to: 30, color: '#ba1a1a' },
      ],
      markers: [
        { at: D.amazonDeforestation.current, label: 'Now' },
      ],
      labels: [
        { range: [0, 14],  text: 'Forest largely intact — degradation accelerating but recoverable.' },
        { range: [15, 19], text: 'Critical zone — 17% already cleared. Approaching tipping point.' },
        { range: [20, 24], text: 'Collapse threshold reached. Savannah transition begins.' },
        { range: [25, 30], text: 'Beyond recovery — irreversible shift to degraded savannah.' },
      ],
    },
    {
      type: 'badge',
      title: 'Collapse Pathway',
      text: 'Savannah transition risk',
      variant: 'warning',
    },
  ],

  coralReefs: [
    {
      type: 'slider',
      title: 'Global Warming',
      min: 1.0,
      max: 3.0,
      step: 0.1,
      current: 1.2,
      unit: '°C',
      zones: [
        { from: 1.0, to: 1.5, color: '#006d30' },
        { from: 1.5, to: 2.0, color: '#e85d04' },
        { from: 2.0, to: 3.0, color: '#ba1a1a' },
      ],
      markers: [
        { at: 1.2, label: 'Now ~1.2°C' },
      ],
      labels: [
        { range: [1.0, 1.4], text: 'Some reefs survive — but bleaching events already increasing.' },
        { range: [1.5, 1.9], text: 'At 1.5°C, 70-90% of coral reefs lost. Paris target breached.' },
        { range: [2.0, 3.0], text: 'At 2°C+, 99% of coral reefs gone. Collapse is total.' },
      ],
    },
    {
      type: 'timeline',
      title: 'Collapse Timeline',
      events: [
        { year: 'Now', text: 'May have unknowingly crossed thresholds already', color: '#ba1a1a' },
        { year: '2030', text: 'Realistic possibility of irreversible collapse', color: '#e85d04' },
        { year: '2030+', text: 'Impacts visible years after threshold crossing', color: '#6c757d' },
      ],
    },
  ],

  himalayas: [
    {
      type: 'slider',
      title: 'Glacial Ice Loss',
      min: 0,
      max: 100,
      step: 5,
      current: 36,
      unit: '%',
      zones: [
        { from: 0,  to: 30, color: '#006d30' },
        { from: 30, to: 60, color: '#e85d04' },
        { from: 60, to: 100, color: '#ba1a1a' },
      ],
      markers: [
        { at: 36, label: 'Projected 2100' },
      ],
      labels: [
        { range: [0, 29],   text: 'Glaciers stable — seasonal meltwater supports 1.4 billion people.' },
        { range: [30, 59],  text: 'Major ice loss — water supply disruption for billions across South Asia.' },
        { range: [60, 100], text: 'Catastrophic loss — rivers dry up seasonally, mass displacement begins.' },
      ],
    },
    {
      type: 'stats',
      title: 'Water Supply Impact',
      stats: [
        { value: '1.4B+', label: 'People dependent' },
        { value: '50–1000', label: 'Year transition' },
        { value: '2030', label: 'Collapse from' },
      ],
    },
  ],

  uk: [
    {
      type: 'slider',
      title: 'Food Price Shock',
      min: 0,
      max: 100,
      step: 5,
      current: 0,
      unit: '%',
      zones: [
        { from: 0,  to: 20, color: '#006d30' },
        { from: 20, to: 50, color: '#e85d04' },
        { from: 50, to: 100, color: '#ba1a1a' },
      ],
      markers: [],
      labels: [
        { range: [0, 19],   text: 'Normal range — UK imports 40% of food but prices are stable.' },
        { range: [20, 49],  text: 'Stress zone — household budgets squeezed, low-income families hit first.' },
        { range: [50, 100], text: 'Crisis — food security collapses. UK cannot be self-sufficient on current diets.' },
      ],
    },
    {
      type: 'bars',
      title: 'Import Dependency',
      bars: [
        { label: 'Food imported', value: D.ukFoodSecurity.importShare.value, max: 100, unit: '%' },
        { label: 'From Europe', value: D.ukFoodSecurity.europeShare.value, max: 100, unit: '%' },
        { label: 'SA soy feed', value: D.ukFoodSecurity.soyShare.value, max: 100, unit: '%' },
        { label: 'Palm oil products', value: D.ukFoodSecurity.palmOilShare.value, max: 100, unit: '%' },
      ],
    },
  ],

  borealRussia: [
    {
      type: 'slider',
      title: 'Carbon Release Risk',
      min: 0,
      max: 100,
      step: 5,
      current: 15,
      unit: '%',
      zones: [
        { from: 0,  to: 30, color: '#006d30' },
        { from: 30, to: 60, color: '#e85d04' },
        { from: 60, to: 100, color: '#ba1a1a' },
      ],
      markers: [
        { at: 15, label: 'Est. current' },
      ],
      labels: [
        { range: [0, 29],   text: 'Forest intact — acts as net carbon sink, cooling the planet.' },
        { range: [30, 59],  text: 'Tipping — forest becomes carbon source, accelerating warming.' },
        { range: [60, 100], text: 'Collapse — massive carbon release creates runaway feedback loop.' },
      ],
    },
    {
      type: 'badge',
      title: 'Key Risk',
      text: 'Carbon release would accelerate warming',
      variant: 'warning',
    },
  ],

  borealCanada: [
    {
      type: 'slider',
      title: 'Carbon Release Risk',
      min: 0,
      max: 100,
      step: 5,
      current: 15,
      unit: '%',
      zones: [
        { from: 0,  to: 30, color: '#006d30' },
        { from: 30, to: 60, color: '#e85d04' },
        { from: 60, to: 100, color: '#ba1a1a' },
      ],
      markers: [
        { at: 15, label: 'Est. current' },
      ],
      labels: [
        { range: [0, 29],   text: 'Forest intact — acts as net carbon sink, cooling the planet.' },
        { range: [30, 59],  text: 'Tipping — forest becomes carbon source, accelerating warming.' },
        { range: [60, 100], text: 'Collapse — massive carbon release creates runaway feedback loop.' },
      ],
    },
    {
      type: 'badge',
      title: 'Key Risk',
      text: 'Carbon release would accelerate warming',
      variant: 'warning',
    },
  ],

  congo: [
    {
      type: 'slider',
      title: 'Forest Degradation (Speculative)',
      min: 0,
      max: 50,
      step: 1,
      current: 10,
      unit: '%',
      zones: [
        { from: 0,  to: 15, color: '#006d30' },
        { from: 15, to: 30, color: '#e85d04' },
        { from: 30, to: 50, color: '#ba1a1a' },
      ],
      markers: [
        { at: 10, label: 'Est. current' },
      ],
      labels: [
        { range: [0, 14],  text: 'Speculative — limited data available. Forest largely intact but pressures growing.' },
        { range: [15, 29], text: 'Speculative — if degradation reaches this level, carbon sink weakens and rainfall disrupts.' },
        { range: [30, 50], text: 'Speculative — at this level, savannah transition and mass biodiversity loss become likely.' },
      ],
    },
    {
      type: 'badge',
      title: 'Data Gap',
      text: 'High uncertainty — lack of regional data',
      variant: 'info',
    },
  ],

  mangroves: [
    {
      type: 'slider',
      title: 'Mangrove Loss',
      min: 0,
      max: 100,
      step: 5,
      current: 35,
      unit: '%',
      zones: [
        { from: 0,  to: 30, color: '#006d30' },
        { from: 30, to: 60, color: '#e85d04' },
        { from: 60, to: 100, color: '#ba1a1a' },
      ],
      markers: [
        { at: 35, label: 'Est. current' },
      ],
      labels: [
        { range: [0, 29],   text: 'Mangroves intact — coastal protection, fisheries and carbon storage functioning.' },
        { range: [30, 59],  text: 'Significant loss — storm surge risk rises, fish nurseries shrink, carbon released.' },
        { range: [60, 100], text: 'Collapse — coastlines exposed, fisheries collapse, massive carbon release.' },
      ],
    },
    {
      type: 'badge',
      title: 'Key Risk',
      text: 'Loss impacts fisheries, coast defence & carbon',
      variant: 'warning',
    },
  ],
};

// ── Renderers ────────────────────────────────────────────────────

function renderGauge(cfg) {
  const pct = (cfg.current / cfg.max) * 100;
  const threshPct = (cfg.threshold / cfg.max) * 100;

  return `
    <div class="widget">
      <div class="widget-title">${cfg.title}</div>
      <div class="widget-gauge">
        <div class="widget-gauge-fill" data-width="${pct}" style="background:${cfg.fillColor}"></div>
        <div class="widget-gauge-threshold" style="left:${threshPct}%;background:${cfg.thresholdColor}"></div>
      </div>
      <div class="widget-gauge-labels">
        <span>0${cfg.unit}</span>
        <span class="current">${cfg.currentLabel}</span>
        <span class="danger">${cfg.dangerLabel}</span>
      </div>
    </div>`;
}

function renderSlider(cfg) {
  const id = 'slider-' + Math.random().toString(36).slice(2, 8);
  const range = cfg.max - cfg.min;

  // Build zone segments
  const zones = cfg.zones.map(z => {
    const left = ((z.from - cfg.min) / range) * 100;
    const width = ((z.to - z.from) / range) * 100;
    return `<div class="widget-slider-zone" style="left:${left}%;width:${width}%;background:${z.color};opacity:0.25"></div>`;
  }).join('');

  // Build markers
  const markers = cfg.markers.map(m => {
    const left = ((m.at - cfg.min) / range) * 100;
    return `<div class="widget-slider-marker" style="left:${left}%">
      <span class="widget-slider-marker-label">${m.label}</span>
    </div>`;
  }).join('');

  // Initial label
  const initialLabel = getSliderLabel(cfg, cfg.current);
  const inDanger = isInDangerZone(cfg, cfg.current);

  return `
    <div class="widget widget-slider" data-slider-id="${id}">
      <div class="widget-title">${cfg.title}</div>
      <div class="widget-slider-header">
        <span class="widget-slider-value${inDanger ? ' danger' : ''}" id="${id}-value">${formatSliderValue(cfg, cfg.current)}</span>
      </div>
      <div class="widget-slider-track">
        ${zones}
        ${markers}
      </div>
      <input type="range"
        id="${id}"
        min="${cfg.min}" max="${cfg.max}" step="${cfg.step}"
        value="${cfg.current}"
        data-config='${JSON.stringify({ unit: cfg.unit, labels: cfg.labels, zones: cfg.zones, min: cfg.min, max: cfg.max, step: cfg.step })}'>
      <div class="widget-slider-endpoints">
        <span>${cfg.min}${cfg.unit}</span>
        <span>${cfg.max}${cfg.unit}</span>
      </div>
      <div class="widget-slider-label" id="${id}-label">${initialLabel}</div>
    </div>`;
}

function formatSliderValue(cfg, val) {
  // Show one decimal for small steps
  const display = cfg.step < 1 ? parseFloat(val).toFixed(1) : Math.round(val);
  return display + cfg.unit;
}

function getSliderLabel(cfg, val) {
  const v = parseFloat(val);
  for (const l of cfg.labels) {
    if (v >= l.range[0] && v <= l.range[1]) return l.text;
  }
  return cfg.labels[cfg.labels.length - 1].text;
}

function isInDangerZone(cfg, val) {
  const v = parseFloat(val);
  // Danger = last zone
  const lastZone = cfg.zones[cfg.zones.length - 1];
  const warnZone = cfg.zones.length > 1 ? cfg.zones[cfg.zones.length - 2] : null;
  if (v >= lastZone.from) return true;
  if (warnZone && v >= warnZone.from) return true;
  return false;
}

function renderStats(cfg) {
  const items = cfg.stats.map(s =>
    `<div class="widget-stat">
      <span class="widget-stat-value">${s.value}</span>
      <span class="widget-stat-label">${s.label}</span>
    </div>`
  ).join('');

  return `
    <div class="widget">
      <div class="widget-title">${cfg.title}</div>
      <div class="widget-stats">${items}</div>
    </div>`;
}

function renderBars(cfg) {
  const rows = cfg.bars.map(b =>
    `<div class="widget-bar-row">
      <span class="widget-bar-label">${b.label}</span>
      <div class="widget-bar-track">
        <div class="widget-bar-fill" data-width="${(b.value / b.max) * 100}"></div>
      </div>
      <span class="widget-bar-value">${b.value}${b.unit}</span>
    </div>`
  ).join('');

  return `
    <div class="widget">
      <div class="widget-title">${cfg.title}</div>
      ${rows}
    </div>`;
}

function renderBadge(cfg) {
  return `
    <div class="widget">
      <div class="widget-title">${cfg.title}</div>
      <span class="widget-badge ${cfg.variant}">${cfg.text}</span>
    </div>`;
}

function renderTimeline(cfg) {
  const items = cfg.events.map(e =>
    `<div class="widget-timeline">
      <span class="widget-timeline-year">${e.year}</span>
      <span class="widget-timeline-dot" style="background:${e.color}"></span>
      <span class="widget-timeline-text">${e.text}</span>
    </div>`
  ).join('');

  return `
    <div class="widget">
      <div class="widget-title">${cfg.title}</div>
      ${items}
    </div>`;
}

const RENDERERS = {
  gauge: renderGauge,
  slider: renderSlider,
  stats: renderStats,
  bars: renderBars,
  badge: renderBadge,
  timeline: renderTimeline,
};

// ── Slider interactivity ─────────────────────────────────────────

function bindSliders(container) {
  container.querySelectorAll('.widget-slider input[type="range"]').forEach(input => {
    const id = input.id;
    const cfg = JSON.parse(input.dataset.config);
    const valueEl = document.getElementById(id + '-value');
    const labelEl = document.getElementById(id + '-label');

    function update() {
      const val = parseFloat(input.value);
      const display = cfg.step < 1 ? val.toFixed(1) : Math.round(val);
      if (valueEl) {
        valueEl.textContent = display + cfg.unit;
        // Color based on zone
        const lastZone = cfg.zones[cfg.zones.length - 1];
        const warnZone = cfg.zones.length > 1 ? cfg.zones[cfg.zones.length - 2] : null;
        if (val >= lastZone.from) {
          valueEl.className = 'widget-slider-value danger';
        } else if (warnZone && val >= warnZone.from) {
          valueEl.className = 'widget-slider-value danger';
        } else {
          valueEl.className = 'widget-slider-value';
        }
      }
      if (labelEl) {
        for (const l of cfg.labels) {
          if (val >= l.range[0] && val <= l.range[1]) {
            labelEl.textContent = l.text;
            break;
          }
        }
      }
      // Drive terrain colors in real time
      updateTerrainEffect(val);
    }

    input.addEventListener('input', update);
  });
}

// ── Public API ───────────────────────────────────────────────────

export function renderWidgets(regionId) {
  const container = document.getElementById('region-widgets');
  const sliderMount = document.getElementById('terrain-slider');
  if (container) container.innerHTML = '';
  if (sliderMount) sliderMount.innerHTML = '';

  const widgets = REGION_WIDGETS[regionId];
  if (!widgets || widgets.length === 0) return;

  // The first slider is promoted to the terrain overlay (centered below the
  // 3D terrain, driving it directly); all other widgets stay in the info panel.
  let sliderPlaced = false;
  const infoHtml = [];
  widgets.forEach(cfg => {
    const render = RENDERERS[cfg.type];
    if (!render) return;
    const html = render(cfg);
    if (cfg.type === 'slider' && !sliderPlaced && sliderMount) {
      sliderMount.innerHTML = html;
      sliderPlaced = true;
    } else {
      infoHtml.push(html);
    }
  });
  if (container) container.innerHTML = infoHtml.join('');

  // Animate fills after a short delay so transitions are visible
  requestAnimationFrame(() => {
    document.querySelectorAll('#region-widgets .widget-gauge-fill, #region-widgets .widget-bar-fill').forEach(el => {
      const w = el.dataset.width;
      if (w) el.style.width = w + '%';
    });
  });

  // Bind slider interactivity across both mount points
  if (sliderMount) bindSliders(sliderMount);
  if (container) bindSliders(container);
}

export function clearWidgets() {
  const container = document.getElementById('region-widgets');
  const sliderMount = document.getElementById('terrain-slider');
  if (container) container.innerHTML = '';
  if (sliderMount) sliderMount.innerHTML = '';
}
