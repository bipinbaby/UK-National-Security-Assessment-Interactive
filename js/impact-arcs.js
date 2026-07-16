// ─── Impact Arcs ─────────────────────────────────────────────────────
// Flight-path style arcs on the globe showing how each critical region's
// collapse reaches the UK. Three channel types, visually distinct:
//   • direct    — supply-chain imports the UK depends on   (solid line)
//   • cascade   — indirect climate / ecosystem knock-ons   (dashed line)
//   • migration — cross-cutting food/water-insecurity risk (dashed red,
//                 from several regions, bowed higher above the others)
// Shown on the "UK Impact Routes" data layer. Dots flow region → UK.

import * as THREE from 'three';
import { latLngToSphere } from './geo-utils.js';

const D = window.DATA;

// Channel colours by type
const COL_DIRECT_FOOD = 0xe8a33d;   // amber — food/feed imports
const COL_DIRECT_FISH = 0x4aa3c7;   // blue — fisheries
const COL_CASCADE_CARBON = 0x8a9aa5; // slate — carbon/climate
const COL_CASCADE_RAIN = 0x7d9d92;   // sage — rainfall/carbon
const COL_CASCADE_WATER = 0x5aa9c0;  // teal — water security
const COL_MIGRATION = 0xd1495b;      // red — migration / food-price shock

const IMPACTS = [
  // Direct supply-chain dependencies (solid) — things the UK imports
  { from: 'amazon',       type: 'direct',    color: COL_DIRECT_FOOD, label: 'Amazon → soy animal feed (18%)' },
  { from: 'mangroves',    type: 'direct',    color: COL_DIRECT_FOOD, label: 'Mangroves → palm oil (50% of products)' },
  { from: 'coralReefs',   type: 'direct',    color: COL_DIRECT_FISH, label: 'Coral reefs → fisheries' },

  // Indirect cascade / climate risks (dashed)
  { from: 'borealRussia', type: 'cascade',   color: COL_CASCADE_CARBON, label: 'Boreal (Russia) → carbon → climate' },
  { from: 'borealCanada', type: 'cascade',   color: COL_CASCADE_CARBON, label: 'Boreal (Canada) → carbon → climate' },
  { from: 'congo',        type: 'cascade',   color: COL_CASCADE_RAIN,   label: 'Congo → rainfall & carbon disruption' },
  { from: 'himalayas',    type: 'cascade',   color: COL_CASCADE_WATER,  label: 'Himalayas → water security (1.4B people)' },

  // Cross-cutting migration / food-price shock (dashed red, bowed higher) —
  // driven by food & water insecurity across multiple regions, not one.
  { from: 'amazon',       type: 'migration', color: COL_MIGRATION, label: 'Food insecurity → migration' },
  { from: 'mangroves',    type: 'migration', color: COL_MIGRATION, label: 'Food insecurity → migration' },
  { from: 'himalayas',    type: 'migration', color: COL_MIGRATION, label: 'Water insecurity → displacement' },
];

// Bow height factor per type (migration arcs ride above the supply arcs)
const BOW = { direct: 0.5, cascade: 0.55, migration: 0.95 };

let group = null;
let scene = null;
const dots = [];   // { mesh, curve, speed, offset }
let ukMarker = null;

// ── Build arcs into the globe scene (hidden until shown) ─────────
export function initImpactArcs(sceneRef) {
  if (group || !sceneRef) return;
  scene = sceneRef;
  group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const R = CONFIG.globe.radius;
  const uk = D.criticalEcosystems.find(e => e.id === 'uk');
  if (!uk) return;
  const ukPos = latLngToSphere(uk.lat, uk.lng, R + 0.35);

  const dotGeo = new THREE.SphereGeometry(0.12, 10, 10);

  IMPACTS.forEach(imp => {
    const src = D.criticalEcosystems.find(e => e.id === imp.from);
    if (!src) return;

    const a = latLngToSphere(src.lat, src.lng, R + 0.35);
    const b = ukPos;

    // Lift the control point outward so the arc bows off the surface.
    const dist = a.distanceTo(b);
    const bow = BOW[imp.type] ?? 0.55;
    const mid = a.clone().add(b).multiplyScalar(0.5)
      .normalize().multiplyScalar(R + 0.35 + dist * bow);

    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(64));

    // Solid for direct imports, dashed for cascade + migration.
    const dashed = imp.type !== 'direct';
    let line;
    if (dashed) {
      line = new THREE.Line(geo, new THREE.LineDashedMaterial({
        color: imp.color, transparent: true, opacity: 0.55,
        dashSize: 0.45, gapSize: 0.3,
      }));
      line.computeLineDistances();
    } else {
      line = new THREE.Line(geo, new THREE.LineBasicMaterial({
        color: imp.color, transparent: true, opacity: 0.5,
      }));
    }
    group.add(line);

    // Two flowing dots per arc so the region → UK direction reads.
    const dotMat = new THREE.MeshBasicMaterial({ color: imp.color });
    const dotSize = imp.type === 'migration' ? 0.85 : 1;
    for (let k = 0; k < 2; k++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.scale.setScalar(dotSize);
      group.add(dot);
      dots.push({ mesh: dot, curve, speed: 0.16, offset: k * 0.5, base: dotSize });
    }
  });

  // Destination marker at the UK.
  ukMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xf5c542 })
  );
  ukMarker.position.copy(ukPos);
  group.add(ukMarker);
}

export function showImpactArcs() { if (group) group.visible = true; }
export function hideImpactArcs() { if (group) group.visible = false; }

// Advance the flowing dots along their curves (region → UK).
export function updateImpactArcs(elapsed) {
  if (!group || !group.visible) return;
  for (const d of dots) {
    const t = (elapsed * d.speed + d.offset) % 1;
    d.curve.getPoint(t, d.mesh.position);
  }
  if (ukMarker) {
    const s = 1 + Math.sin(elapsed * 3) * 0.12;   // gentle pulse
    ukMarker.scale.setScalar(s);
  }
}

const hex = c => '#' + c.toString(16).padStart(6, '0');

// Grouped legend: headings + line swatches (solid vs dashed).
export function getImpactLegendItems() {
  return [
    { heading: 'Direct imports' },
    { color: hex(COL_DIRECT_FOOD), dash: false, label: 'Amazon → soy feed (18%)' },
    { color: hex(COL_DIRECT_FOOD), dash: false, label: 'Mangroves → palm oil (50%)' },
    { color: hex(COL_DIRECT_FISH), dash: false, label: 'Coral reefs → fisheries' },
    { heading: 'Cascade / climate risks' },
    { color: hex(COL_CASCADE_CARBON), dash: true, label: 'Boreal → carbon → climate' },
    { color: hex(COL_CASCADE_RAIN),   dash: true, label: 'Congo → rainfall & carbon' },
    { color: hex(COL_CASCADE_WATER),  dash: true, label: 'Himalayas → water (1.4B people)' },
    { heading: 'Migration (cross-cutting)' },
    { color: hex(COL_MIGRATION), dash: true, label: 'Food & water insecurity → migration' },
    { heading: null },
    { color: '#f5c542', label: 'United Kingdom (destination)' },
  ];
}
