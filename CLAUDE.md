# Voxel Earth — Interactive Data Visualization

## Project Overview
Interactive voxel-based 3D world map visualizing the UK national security assessment on global biodiversity loss and ecosystem collapse. The voxel globe serves as the scrollytelling centerpiece — 7 critical ecosystem regions highlighted and interactive. Clicking a region opens a deep-dive overlay with Minecraft-style voxel terrain.

## Source Document
- **PDF**: UK "Global biodiversity loss, ecosystem collapse and national security" (14 pages, 26 scientific references)
- Located at: `C:\Users\bipin\Downloads\PHD\National_security_assessment...`
- **Every number must trace back to the PDF or its references** — zero interpolated data.

## Tech Stack
- Vanilla HTML/CSS/JS — no framework, no npm, no build tools
- Three.js r163 via CDN (ES modules with importmap)
- OrbitControls from Three.js addons
- Natural Earth 110m GeoJSON for land boundaries
- Google Fonts: Anton (headlines), Barlow Condensed (body), Lexend (labels)

## Design System: "Kinetic Precision"
- Primary: #006d30 (emerald green), Container: #03ad50
- Surface: #f4fcf0 (sage-white), Dark: #15342c (evergreen)
- 8px spacing scale, 16px/8px border radii, glassmorphism overlays
- Modern corporate + minimalist aesthetic

## File Structure
```
index.html              — Single-page HTML (13 scroll sections + region overlay)
css/styles.css          — Full stylesheet with CSS variables
js/config.js            — Design tokens (global CONFIG)
js/data.js              — All report data (global DATA), 8 ecosystem entries
js/geo-utils.js         — GeoJSON loading, point-in-polygon, lat/lng→3D
js/voxel-engine.js      — Three.js scene, InstancedMesh globe, camera fly-to
js/interactions.js      — Raycasting, hover/click, tooltip, region click callback
js/scrollytelling.js    — IntersectionObserver, section→globe state transitions
js/ui-panels.js         — Region overlay, terrain init, counters, fade animations
js/region-terrain.js    — Separate Three.js scene for Minecraft voxel terrain
js/app.js               — Entry point, boots everything
data/
  ne_110m_land.json     — Natural Earth 110m land polygons (~138KB)
  ecosystem-regions.json — Hand-authored GeoJSON for 7 regions + UK
  heightmaps/           — 8 grayscale PNGs (128x128) from AWS Terrain Tiles
    amazon.png, congo.png, coralReefs.png, mangroves.png,
    himalayas.png, borealRussia.png, borealCanada.png, uk.png
    + .json metadata per region + metadata.json combined
tools/
  generate_heightmaps.py — Python script to fetch AWS Terrain Tiles → PNGs
```

## Dev Server
```bash
python serve.py   # no-cache ThreadingHTTPServer on port 3010 (see Dev Server note below)
```

## Architecture Notes
- **Two Three.js scenes**: main globe scene (voxel-engine.js) + terrain deep-dive scene (region-terrain.js). They share the same Three.js CDN import but are fully independent.
- **Globe**: ~12,000 InstancedMesh voxels at 1.0 degree resolution. Single draw call. Per-instance color/matrix.
- **Terrain**: 256x256 grid, VOXEL_SIZE 0.15, per-region MAX_HEIGHT (24–56), 3 depth layers. Per-region gamma curves for elevation contrast + color palettes (elevation bands).
- **Heightmaps**: 256x256 grayscale PNGs from AWS Terrain Tiles. Per-region zoom levels (5–7) and tighter bounding boxes. Python generator applies gamma normalization (gamma varies by elev_max).
- **Scroll vs orbit**: `controls.enableZoom = false` on OrbitControls. Canvas wheel events forwarded to `window.scrollBy()`. Story sections have `pointer-events: none`, panels have `pointer-events: auto`.
- **Region overlay**: Fullscreen overlay (z-index 500), CSS grid `1fr auto`. Terrain canvas fills top (~65vh) with region name label overlay, info bar at bottom (~35vh max). Dark background (0x1a2a20). Closes via X, backdrop click, or Escape.
- **Lazy init**: Terrain scene only created on first region click (double requestAnimationFrame for layout).

## Completed Phases
1. Project scaffold, config, data files
2. Three.js scene setup (camera, lights, renderer, OrbitControls)
3. Voxel globe generation (GeoJSON → point-in-polygon → InstancedMesh)
4. Region highlighting with per-ecosystem colors, UK in yellow
5. Raycasting hover/click, tooltip, camera fly-to
6. 13 scrollytelling sections with IntersectionObserver triggers
7. Scroll/orbit conflict fix (wheel forwarding, pointer-events layering)
8. Region deep-dive overlay with Minecraft voxel heightmap terrain
9. Fullscreen overlay + high-res heightmaps (256x256, per-region gamma, tighter bboxes)
10. Per-region interactive widget system (`js/region-widgets.js`): data-driven widget configs (slider, badge, stats, bars, timeline, gauge) per region. Sliders drive live terrain recoloring via `updateTerrainEffect()` in region-terrain.js (per-region `REGION_EFFECTS` recolor voxels by elevation as the hazard value rises). Rendered into `#region-widgets` on overlay open, cleared on close.
11. Data layer switcher (`js/data-layers.js` + `#layer-switcher`): fixed bottom-left glass control with 5 layers from `DATA.mapLayers` — Ecosystems | Collapse Timeline | Planetary Boundaries | Security | UK Impact Routes. `applyDataLayer(layerId)` in voxel-engine recolors all globe voxels (`layerColorHex()` maps regionId→hex per layer, sourced: collapse uses `collapseFrom` 2030/2050; boundaries uses `planetaryBoundaries`; security uses cascade). A guard in `highlightRegion` suppresses scroll recoloring while a non-ecosystems layer is active; `reapplyActiveSection()` (scrollytelling) restores the section highlight on return to ecosystems. Legend updates per layer.
12. UK Impact arcs (`js/impact-arcs.js`): flight-path style QuadraticBezier arcs on the globe from source regions → UK, with flowing dots (region→UK) and a pulsing UK marker. Three channel types, visually distinct: **direct** imports (solid line — soy/palm/fisheries), **cascade** climate risks (dashed — boreal carbon, Congo rainfall, Himalaya water), **migration** cross-cutting (dashed red, from Amazon + Mangroves + Himalayas, bowed higher — migration is NOT Himalaya-only; it's driven by food/water insecurity across regions per Ref 3). Legend grouped by heading with solid/dashed line swatches. Shown only on the `impact` data layer (globe dims to let arcs read). `initImpactArcs(getScene())` in app.js; `updateImpactArcs(elapsed)` from render loop; show/hide wired in data-layers `selectLayer`.

### Fixes (2026-07-16, round 2)
- borealRussia ecosystem color was identical to `landDefault` (#55e07c) → invisible on globe; changed to teal #2a9d8f (config.js, data-layers legend, index.html eco-dot).
- Terrain green-flash on region open: `buildTerrainMesh` now colours voxels via the region effect at the initial slider value (was base green then re-coloured).
- Primary slider moved out of the right info panel into `#terrain-slider` — a centered glass card overlaid below the 3D terrain (region-widgets routes first slider there). Slider marker labels no longer overlap the value (track top-margin 12→28px).
- Region overlay source is now a link to the real GOV.UK report (`REPORT_URL` in ui-panels.js); "PDF p.X" renamed to "Nature Security Assessment" across story tags + legends.

### Polish (2026-07-16, round 4)
- Smooth scrolling: new `js/smooth-scroll.js` eases wheel scrolling (lerps window toward a target, factor 0.16), skips inner scrollables + the open overlay + touch, disabled under reduced-motion. Removed the double-firing `window.scrollBy` wheel forwarder from voxel-engine (OrbitControls has enableZoom=false so it doesn't block native/JS scroll). IMPORTANT: `html { scroll-behavior }` must be `auto`, not `smooth` — CSS smooth fights the JS per-frame scrollTo and makes the page crawl.
- Region overlay entrance: panel slides up from the bottom like a sheet (transform translateY(100%)→0, 0.55s cubic-bezier(0.16,1,0.3,1)) with the backdrop blurring in (0→4px). Content is fully populated as the sheet rises (no per-element stagger). Reduced-motion disables the slide.

### Fixes (2026-07-16, round 3)
- Impact arcs reworked into 3 categories (direct=solid / cascade=dashed / migration=dashed-red cross-cutting from Amazon+Mangroves+Himalayas); legend grouped by heading with solid/dashed line swatches.
- Eco-chips in the "Ecosystems at Risk" section scroll the page to that region's story section (`CHIP_SECTION` map + `scrollIntoView` in app.js); the scrollytelling observer then flies the globe there. Deep-dive stays a separate action (click the region on the globe).
- `.stat-chip` "Uncertain" no longer overflows (value 22→20px, `min-width:0`, `overflow-wrap:anywhere`, tighter padding).
- Cascading Risks: static ↓ glyphs replaced with animated downward pulse connectors (staggered 0/0.4/0.8s); "Feedback loop" text replaced with a visual return path — red animated dashed SVG (`.cascade-loop`) + CSS arrowhead (`.cascade-loop-head`) looping stage 4 → stage 1.

## Source Report (canonical link)
GOV.UK "Nature security assessment on global biodiversity loss, ecosystem collapse and national security" (published 20 Jan 2026):
https://www.gov.uk/government/publications/nature-security-assessment-on-global-biodiversity-loss-ecosystem-collapse-and-national-security

## Dev Server (updated)
`serve.py` (no-cache ThreadingHTTPServer, port 3010) — use this instead of `python -m http.server`. The preview browser aggressively caches ES modules; plain http.server serves stale files after edits. Launch config: `.claude/launch.json` name `voxel-earth`. NOTE: never use plain single-threaded `socketserver.TCPServer` — keep-alive connections deadlock parallel subresource loads; must use `ThreadingHTTPServer`.

## What's Next
- Globe/flat map toggle
- Mobile responsive polish
- Performance optimization for mobile
- Accessibility (prefers-reduced-motion, keyboard nav)

## Political Sensitivity
- **UK polygon must NEVER include the Republic of Ireland** — they are separate sovereign nations
- UK bounding box: `[-6, 50, 2, 59]` (Great Britain only)
- Be careful with all disputed territories and border regions
- When in doubt, leave contested areas unhighlighted

## Rules
- Config-driven: all colors/fonts/spacing in config.js → CSS variables
- Data-sourced: every stat has a source field and ref number
- Scripts load order: config.js + data.js (global, non-module) → app.js (ES module)
- Build piece by piece, verify each section visually before moving on
- Ignore the `biodiversity-security/` folder — separate project
