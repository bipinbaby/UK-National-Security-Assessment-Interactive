# UK National Security Assessment — Interactive Voxel Earth

An interactive, voxel-based 3D data visualization of the UK Government's
**Nature Security Assessment: *Global biodiversity loss, ecosystem collapse and
national security*** (GOV.UK, 20 Jan 2026). A scrollytelling globe highlights the
critical ecosystem regions the assessment identifies and lets you explore how
their collapse cascades into risks for UK food security, migration and stability.

> Source report: [Nature security assessment on global biodiversity loss, ecosystem collapse and national security — GOV.UK](https://www.gov.uk/government/publications/nature-security-assessment-on-global-biodiversity-loss-ecosystem-collapse-and-national-security)

## Features

- **Voxel globe** — ~21k instanced voxels built from Natural Earth land data, with the critical ecosystem regions highlighted.
- **Scrollytelling** — 13 narrative sections; the globe flies to each region as you scroll.
- **Region deep-dives** — click a region for a full-screen panel with Minecraft-style voxel terrain (from AWS Terrain Tiles heightmaps) and an interactive hazard slider that recolours the terrain in real time.
- **Data layers** — switch the globe between five views: Critical Ecosystems, Collapse Timeline (2030 vs 2050), Planetary Boundaries, Security Risk Cascade, and **UK Impact Routes** (animated flight-path arcs from each region to the UK — direct imports, cascade/climate risks, and cross-cutting migration).
- **Animated cascade** — the "Cascading Risks" section shows the degradation → security feedback loop as an animated visual.

Every figure traces back to the source report or one of its 26 scientific references.

## Tech stack

Vanilla HTML / CSS / JS — no framework, no build step. [Three.js](https://threejs.org/) r163 via CDN (ES modules + importmap), Natural Earth 110m GeoJSON, and Google Fonts (Anton, Barlow Condensed, Lexend).

## Run locally

Any static file server works. A small no-cache dev server is included:

```bash
python serve.py          # http://localhost:3010
# or
python -m http.server 3000
```

Then open the served URL in a browser.

## Project structure

```
index.html            Single-page app (13 scroll sections + region overlay)
css/styles.css        Full stylesheet (design tokens as CSS variables)
js/                   config, data, geo-utils, voxel-engine, interactions,
                      scrollytelling, ui-panels, region-terrain, region-widgets,
                      data-layers, impact-arcs, smooth-scroll, app
data/                 Natural Earth land, ecosystem regions, region heightmaps
tools/                Python heightmap generator (AWS Terrain Tiles → PNG)
```

## Disclaimer

An independent data-visualization project built for educational purposes. It is
not affiliated with or endorsed by the UK Government. All data is drawn from the
public source report cited above.
