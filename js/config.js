// ─── Design System: "Kinetic Precision" ─────────────────────────────
// Central configuration. All visual tokens live here.
// Mirrors the DESIGN.md specification.

const CONFIG = {
  colors: {
    // Surfaces
    surface:                '#f4fcf0',
    surfaceDim:             '#d4dcd2',
    surfaceContainerLow:    '#eef6eb',
    surfaceContainer:       '#e8f0e5',
    surfaceContainerHigh:   '#e2eadf',
    onSurface:              '#161d17',
    onSurfaceVariant:       '#3d4a3d',

    // Brand
    primary:                '#006d30',
    onPrimary:              '#ffffff',
    primaryContainer:       '#03ad50',
    onPrimaryContainer:     '#003715',
    inversePrimary:         '#55e07c',

    // Secondary
    secondary:              '#356940',
    secondaryContainer:     '#b7f1bc',

    // Tertiary (dark evergreen)
    tertiary:               '#46645b',
    tertiaryContainer:      '#7d9d92',
    onTertiaryFixed:        '#15342c',

    // Functional
    error:                  '#ba1a1a',
    errorContainer:         '#ffdad6',

    // Outline
    outline:                '#6d7b6c',
    outlineVariant:         '#bccaba',

    // Voxel-specific
    landDefault:            '#55e07c',
    landDim:                '#3d6b4a',
    ocean:                  '#1a3a4a',
    highlight:              '#03ad50',
  },

  // Ecosystem region colors (keyed by region id)
  ecosystemColors: {
    amazon:        { base: 0x006d30, highlight: 0x03ad50, dim: 0x003715 },
    congo:         { base: 0x356940, highlight: 0x55e07c, dim: 0x1c512a },
    coralReefs:    { base: 0x46645b, highlight: 0x7d9d92, dim: 0x2e4d44 },
    mangroves:     { base: 0x03ad50, highlight: 0x74fd95, dim: 0x005322 },
    himalayas:     { base: 0x7d9d92, highlight: 0xb7f1bc, dim: 0x46645b },
    borealRussia:  { base: 0x2a9d8f, highlight: 0x5fd6c6, dim: 0x186b60 },
    borealCanada:  { base: 0x9bd4a1, highlight: 0xb7f1bc, dim: 0x356940 },
    uk:            { base: 0xf5c542, highlight: 0xfde68a, dim: 0xb8860b },
  },

  fonts: {
    headline: "'Anton', sans-serif",
    body:     "'Barlow Condensed', sans-serif",
    label:    "'Lexend', sans-serif",
  },

  spacing: {
    xs:    '4px',
    sm:    '8px',
    md:    '16px',
    lg:    '24px',
    xl:    '32px',
    xxl:   '48px',
    xxxl:  '64px',
    containerMax: '1280px',
    gutter: '24px',
  },

  rounded: {
    sm:      '0.25rem',
    DEFAULT: '0.5rem',
    md:      '0.75rem',
    lg:      '1rem',
    xl:      '1.5rem',
    full:    '9999px',
  },

  globe: {
    radius:          10,
    voxelResolution: 1.0,   // degrees per voxel cell
    voxelSize:       0.22,  // size of each cube
    cameraDistance:   30,
    autoRotateSpeed:  0.3,
    flyToDuration:   1500,  // ms
  },

  animation: {
    fadeUpDuration:   600,
    staggerDelay:     100,
    counterDuration:  2000,
    scrollThreshold:  0.4,
  },
};
