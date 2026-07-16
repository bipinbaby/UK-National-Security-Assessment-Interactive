"""
Generate heightmap PNGs for each ecosystem region using AWS Terrain Tiles.

Terrarium tile format: elevation = (R * 256 + G + B/256) - 32768
Tiles served from: https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png

Outputs grayscale PNGs where brightness = relative elevation within each region.
"""

import math
import requests
import numpy as np
from PIL import Image
from io import BytesIO
import os
import time

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'data', 'heightmaps')
OUTPUT_SIZE = 512  # 512x512 source for max detail
TILE_SIZE = 256
DEFAULT_ZOOM = 5

# Region configs: wider bboxes for full coverage, per-region gamma
# gamma < 1 spreads low elevations (good for flat regions like Amazon)
# gamma > 1 compresses lows and spreads highs (mountains)
REGIONS = {
    'amazon':       { 'bbox': [-75, -16, -45,  8],  'zoom': 5, 'gamma': 0.35 },
    'congo':        { 'bbox': [  9,  -6,  30,  6],  'zoom': 6, 'gamma': 0.45 },
    'coralReefs':   { 'bbox': [ 95, -10, 140, 12],  'zoom': 5, 'gamma': 0.45 },
    'mangroves':    { 'bbox': [ 88,   0, 108, 22],  'zoom': 5, 'gamma': 0.45 },
    'himalayas':    { 'bbox': [ 76,  25,  93, 33],  'zoom': 8, 'gamma': 0.65 },
    'borealRussia': { 'bbox': [ 30,  52, 130, 68],  'zoom': 5, 'gamma': 0.55 },
    'borealCanada': { 'bbox': [-140, 48, -55, 66],  'zoom': 5, 'gamma': 0.55 },
    'uk':           { 'bbox': [  -6, 50,   2, 59],  'zoom': 7, 'gamma': 0.45 },
}

def lng_to_tile_x(lng, zoom):
    return int((lng + 180) / 360 * (2 ** zoom))

def lat_to_tile_y(lat, zoom):
    lat_rad = math.radians(lat)
    return int((1 - math.log(math.tan(lat_rad) + 1 / math.cos(lat_rad)) / math.pi) / 2 * (2 ** zoom))

def tile_to_lng(x, zoom):
    return x / (2 ** zoom) * 360 - 180

def tile_to_lat(y, zoom):
    n = math.pi - 2 * math.pi * y / (2 ** zoom)
    return math.degrees(math.atan(math.sinh(n)))

def fetch_tile(z, x, y, retries=3):
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
    for attempt in range(retries):
        try:
            resp = requests.get(url, timeout=15)
            if resp.status_code == 200:
                return Image.open(BytesIO(resp.content))
            elif resp.status_code == 404:
                return None
        except Exception as e:
            if attempt < retries - 1:
                time.sleep(1)
            else:
                print(f"  Failed to fetch tile {z}/{x}/{y}: {e}")
    return None

def decode_terrarium(img_array):
    """Decode Terrarium RGB elevation: elevation = (R*256 + G + B/256) - 32768"""
    r = img_array[:, :, 0].astype(np.float64)
    g = img_array[:, :, 1].astype(np.float64)
    b = img_array[:, :, 2].astype(np.float64)
    elevation = (r * 256 + g + b / 256) - 32768
    return elevation

def generate_heightmap(region_id, bbox, zoom=DEFAULT_ZOOM, output_size=OUTPUT_SIZE, gamma=0.7):
    west, south, east, north = bbox
    print(f"\n--- {region_id} ---")
    print(f"  Bounds: {west},{south} -> {east},{north}")

    # Calculate tile range
    x_min = lng_to_tile_x(west, zoom)
    x_max = lng_to_tile_x(east, zoom)
    y_min = lat_to_tile_y(north, zoom)  # Note: y is inverted
    y_max = lat_to_tile_y(south, zoom)

    num_tiles_x = x_max - x_min + 1
    num_tiles_y = y_max - y_min + 1
    total_tiles = num_tiles_x * num_tiles_y
    print(f"  Tiles: {num_tiles_x}x{num_tiles_y} = {total_tiles} tiles")

    if total_tiles > 200:
        print(f"  Too many tiles, reducing zoom...")
        return generate_heightmap(region_id, bbox, zoom=zoom - 1, output_size=output_size)

    # Create composite image
    composite_w = num_tiles_x * TILE_SIZE
    composite_h = num_tiles_y * TILE_SIZE
    composite = np.zeros((composite_h, composite_w, 3), dtype=np.uint8)

    fetched = 0
    for ty in range(y_min, y_max + 1):
        for tx in range(x_min, x_max + 1):
            tile_img = fetch_tile(zoom, tx, ty)
            if tile_img is None:
                continue
            tile_arr = np.array(tile_img.convert('RGB'))
            px = (tx - x_min) * TILE_SIZE
            py = (ty - y_min) * TILE_SIZE
            h, w = tile_arr.shape[:2]
            composite[py:py+h, px:px+w] = tile_arr[:, :, :3]
            fetched += 1

    print(f"  Fetched {fetched}/{total_tiles} tiles")

    if fetched == 0:
        print(f"  ERROR: No tiles fetched for {region_id}")
        return

    # Decode elevation
    elevation = decode_terrarium(composite)

    # Clip to valid range (ignore ocean/negative values for land regions)
    elevation = np.clip(elevation, 0, None)

    # Resize to output size
    elev_img = Image.fromarray(elevation.astype(np.float32), mode='F')
    elev_img = elev_img.resize((output_size, output_size), Image.BILINEAR)
    elevation_resized = np.array(elev_img)

    # Normalize to 0-255 range for the specific region
    land_mask = elevation_resized > 0
    elev_min = np.percentile(elevation_resized[land_mask], 1) if np.any(land_mask) else 0
    elev_max = np.percentile(elevation_resized[land_mask], 99.5) if np.any(land_mask) else 1

    print(f"  Elevation range: {elev_min:.0f}m - {elev_max:.0f}m")

    # Normalize: map elevation range to 0-1
    norm = np.clip((elevation_resized - elev_min) / max(elev_max - elev_min, 1), 0, 1)

    # Apply power curve: gamma < 1 spreads lows (flat regions), gamma > 1 spreads highs
    norm = np.power(norm, gamma)
    normalized = np.clip(norm * 255, 0, 255).astype(np.uint8)

    print(f"  Gamma: {gamma}")

    # Save metadata alongside the image
    output_path = os.path.join(OUTPUT_DIR, f"{region_id}.png")
    out_img = Image.fromarray(normalized, mode='L')
    out_img.save(output_path)

    # Save elevation metadata as JSON
    import json
    meta_path = os.path.join(OUTPUT_DIR, f"{region_id}.json")
    meta = {
        'region': region_id,
        'bbox': bbox,
        'elevMin': float(elev_min),
        'elevMax': float(elev_max),
        'size': output_size,
        'zoom': zoom,
    }
    with open(meta_path, 'w') as f:
        json.dump(meta, f, indent=2)

    print(f"  Saved: {output_path} ({output_size}x{output_size})")
    print(f"  Meta: {meta_path}")
    return meta

def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    all_meta = {}

    for region_id, cfg in REGIONS.items():
        meta = generate_heightmap(
            region_id, cfg['bbox'],
            zoom=cfg.get('zoom', DEFAULT_ZOOM),
            gamma=cfg.get('gamma', 0.7),
        )
        if meta:
            all_meta[region_id] = meta

    # Save combined metadata
    import json
    combined_path = os.path.join(OUTPUT_DIR, 'metadata.json')
    with open(combined_path, 'w') as f:
        json.dump(all_meta, f, indent=2)
    print(f"\nAll done! Combined metadata: {combined_path}")

if __name__ == '__main__':
    main()
