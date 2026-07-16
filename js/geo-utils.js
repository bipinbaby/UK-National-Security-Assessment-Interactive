// ─── Geo Utilities ───────────────────────────────────────────────────
// GeoJSON loading, point-in-polygon, lat/lng → 3D conversion.

import * as THREE from 'three';

// ── Point-in-polygon (ray casting algorithm) ─────────────────────
export function pointInPolygon(point, ring) {
  const x = point[0], y = point[1];
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// ── Check if point is inside a GeoJSON feature ──────────────────
export function pointInFeature(point, feature) {
  const geom = feature.geometry;
  if (geom.type === 'Polygon') {
    // First ring is outer boundary, rest are holes
    const outer = geom.coordinates[0];
    if (!pointInPolygon(point, outer)) return false;
    for (let h = 1; h < geom.coordinates.length; h++) {
      if (pointInPolygon(point, geom.coordinates[h])) return false;
    }
    return true;
  }
  if (geom.type === 'MultiPolygon') {
    for (const polygon of geom.coordinates) {
      const outer = polygon[0];
      if (!pointInPolygon(point, outer)) continue;
      let inHole = false;
      for (let h = 1; h < polygon.length; h++) {
        if (pointInPolygon(point, polygon[h])) { inHole = true; break; }
      }
      if (!inHole) return true;
    }
    return false;
  }
  return false;
}

// ── Compute bounding box of a GeoJSON feature ───────────────────
export function featureBBox(feature) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const geom = feature.geometry;
  const coords = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  for (const polygon of coords) {
    for (const ring of polygon) {
      for (const pt of ring) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

// ── Generate voxel grid from land GeoJSON ────────────────────────
// Returns array of { lon, lat, regionId } for each land cell.
export function generateVoxelGrid(landGeoJSON, ecosystemGeoJSON, resolution) {
  const voxels = [];

  // Pre-compute bounding boxes for all land features
  const landFeatures = landGeoJSON.features.map(f => ({
    feature: f,
    bbox: featureBBox(f),
  }));

  // Pre-compute bounding boxes for ecosystem regions
  const ecoFeatures = ecosystemGeoJSON.features.map(f => ({
    feature: f,
    bbox: featureBBox(f),
    id: f.properties.id,
  }));

  // Sample the equirectangular grid
  for (let lat = -90 + resolution / 2; lat < 90; lat += resolution) {
    for (let lon = -180 + resolution / 2; lon < 180; lon += resolution) {
      const point = [lon, lat];

      // Quick bounding box filter, then full point-in-polygon
      let isLand = false;
      for (const { feature, bbox } of landFeatures) {
        if (point[0] < bbox.minX || point[0] > bbox.maxX ||
            point[1] < bbox.minY || point[1] > bbox.maxY) continue;
        if (pointInFeature(point, feature)) {
          isLand = true;
          break;
        }
      }
      if (!isLand) continue;

      // Check ecosystem region membership
      let regionId = null;
      for (const { feature, bbox, id } of ecoFeatures) {
        if (point[0] < bbox.minX || point[0] > bbox.maxX ||
            point[1] < bbox.minY || point[1] > bbox.maxY) continue;
        if (pointInFeature(point, feature)) {
          regionId = id;
          break;
        }
      }

      voxels.push({ lon, lat, regionId });
    }
  }

  return voxels;
}

// ── Convert lat/lng to 3D position on sphere ─────────────────────
export function latLngToSphere(lat, lng, radius) {
  const phi = (90 - lat) * Math.PI / 180;
  const theta = (lng + 180) * Math.PI / 180;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// ── Get outward-facing quaternion for a point on sphere ──────────
const _dummy = new THREE.Object3D();
export function getOutwardQuaternion(position) {
  _dummy.position.copy(position);
  _dummy.lookAt(0, 0, 0);
  _dummy.rotateX(Math.PI / 2);
  _dummy.updateMatrix();
  return _dummy.quaternion.clone();
}
