import {
  Hct,
  QuantizerCelebi,
  SchemeTonalSpot,
  Score,
  argbFromHex,
  argbFromRgb,
  hexFromArgb,
} from '@material/material-color-utilities';

export const DEFAULT_SEED = '#0B5CAD';

export type ThemeMode = 'light' | 'dark';
export type ContrastLevel = 'standard' | 'high';

const NEUTRAL_LIGHT_SURFACES: Record<string, string> = {
  '--md-sys-color-surface': '#F8F9FA',
  '--md-sys-color-on-surface': '#191C1F',
  '--md-sys-color-on-surface-variant': '#434A52',
  '--md-sys-color-surface-container-lowest': '#FFFFFF',
  '--md-sys-color-surface-container-low': '#F1F3F5',
  '--md-sys-color-surface-container': '#EAECEF',
  '--md-sys-color-surface-container-high': '#E3E6EA',
  '--md-sys-color-surface-container-highest': '#DCE0E5',
  '--md-sys-color-surface-dim': '#D8DCE1',
  '--md-sys-color-surface-bright': '#F8F9FA',
  '--md-sys-color-outline': '#6F7780',
  '--md-sys-color-outline-variant': '#C5CBD3',
  '--md-sys-color-inverse-surface': '#2C3035',
  '--md-sys-color-inverse-on-surface': '#EFF1F4',
};

const NEUTRAL_DARK_SURFACES: Record<string, string> = {
  '--md-sys-color-surface': '#16181A',
  '--md-sys-color-on-surface': '#E6E8EB',
  '--md-sys-color-on-surface-variant': '#B8BFC7',
  '--md-sys-color-surface-container-lowest': '#111214',
  '--md-sys-color-surface-container-low': '#1D1F22',
  '--md-sys-color-surface-container': '#222529',
  '--md-sys-color-surface-container-high': '#2B2E33',
  '--md-sys-color-surface-container-highest': '#34383E',
  '--md-sys-color-surface-dim': '#16181A',
  '--md-sys-color-surface-bright': '#3B3F46',
  '--md-sys-color-outline': '#8C949E',
  '--md-sys-color-outline-variant': '#434952',
  '--md-sys-color-inverse-surface': '#E6E8EB',
  '--md-sys-color-inverse-on-surface': '#2C3035',
};

const CALIBRATION_TERTIARY_LIGHT: Record<string, string> = {
  '--md-sys-color-tertiary': '#7A5900',
  '--md-sys-color-on-tertiary': '#FFFFFF',
  '--md-sys-color-tertiary-container': '#FFDF9E',
  '--md-sys-color-on-tertiary-container': '#261A00',
};

const CALIBRATION_TERTIARY_DARK: Record<string, string> = {
  '--md-sys-color-tertiary': '#F2C049',
  '--md-sys-color-on-tertiary': '#402D00',
  '--md-sys-color-tertiary-container': '#5C4300',
  '--md-sys-color-on-tertiary-container': '#FFDF9E',
};

export function generateMd3Tokens(
  seedHex: string,
  mode: ThemeMode,
  contrast: ContrastLevel,
): Record<string, string> {
  const isDark = mode === 'dark';
  const contrastValue = contrast === 'high' ? 1.0 : 0.0;
  const hct = Hct.fromInt(argbFromHex(seedHex));
  const scheme = new SchemeTonalSpot(hct, isDark, contrastValue);

  const tokens: Record<string, string> = {
    '--md-sys-color-primary': hexFromArgb(scheme.primary),
    '--md-sys-color-on-primary': hexFromArgb(scheme.onPrimary),
    '--md-sys-color-primary-container': hexFromArgb(scheme.primaryContainer),
    '--md-sys-color-on-primary-container': hexFromArgb(scheme.onPrimaryContainer),
    '--md-sys-color-secondary': hexFromArgb(scheme.secondary),
    '--md-sys-color-on-secondary': hexFromArgb(scheme.onSecondary),
    '--md-sys-color-secondary-container': hexFromArgb(scheme.secondaryContainer),
    '--md-sys-color-on-secondary-container': hexFromArgb(scheme.onSecondaryContainer),
    '--md-sys-color-tertiary': hexFromArgb(scheme.tertiary),
    '--md-sys-color-on-tertiary': hexFromArgb(scheme.onTertiary),
    '--md-sys-color-tertiary-container': hexFromArgb(scheme.tertiaryContainer),
    '--md-sys-color-on-tertiary-container': hexFromArgb(scheme.onTertiaryContainer),
    '--md-sys-color-error': hexFromArgb(scheme.error),
    '--md-sys-color-on-error': hexFromArgb(scheme.onError),
    '--md-sys-color-error-container': hexFromArgb(scheme.errorContainer),
    '--md-sys-color-on-error-container': hexFromArgb(scheme.onErrorContainer),
    '--md-sys-color-surface': hexFromArgb(scheme.surface),
    '--md-sys-color-on-surface': hexFromArgb(scheme.onSurface),
    '--md-sys-color-on-surface-variant': hexFromArgb(scheme.onSurfaceVariant),
    '--md-sys-color-surface-container-lowest': hexFromArgb(scheme.surfaceContainerLowest),
    '--md-sys-color-surface-container-low': hexFromArgb(scheme.surfaceContainerLow),
    '--md-sys-color-surface-container': hexFromArgb(scheme.surfaceContainer),
    '--md-sys-color-surface-container-high': hexFromArgb(scheme.surfaceContainerHigh),
    '--md-sys-color-surface-container-highest': hexFromArgb(scheme.surfaceContainerHighest),
    '--md-sys-color-surface-dim': hexFromArgb(scheme.surfaceDim),
    '--md-sys-color-surface-bright': hexFromArgb(scheme.surfaceBright),
    '--md-sys-color-outline': hexFromArgb(scheme.outline),
    '--md-sys-color-outline-variant': hexFromArgb(scheme.outlineVariant),
    '--md-sys-color-inverse-surface': hexFromArgb(scheme.inverseSurface),
    '--md-sys-color-inverse-on-surface': hexFromArgb(scheme.inverseOnSurface),
    '--md-sys-color-inverse-primary': hexFromArgb(scheme.inversePrimary),
  };

  // Pin proofing surfaces to neutral low-chroma grays so user images have zero color cast
  if (contrast === 'standard') {
    Object.assign(tokens, isDark ? NEUTRAL_DARK_SURFACES : NEUTRAL_LIGHT_SURFACES);
    if (seedHex.toUpperCase() === DEFAULT_SEED) {
      Object.assign(tokens, isDark ? CALIBRATION_TERTIARY_DARK : CALIBRATION_TERTIARY_LIGHT);
    }
  } else if (seedHex.toUpperCase() === DEFAULT_SEED) {
    // High contrast mode keeps crisp neutral ground and strong ink separation
    tokens['--md-sys-color-surface'] = isDark ? '#111214' : '#FFFFFF';
    tokens['--md-sys-color-on-surface'] = isDark ? '#FFFFFF' : '#0D0F12';
    tokens['--md-sys-color-on-surface-variant'] = isDark ? '#E1E5EA' : '#262B31';
    tokens['--md-sys-color-outline'] = isDark ? '#C5CBD3' : '#3C424A';
    tokens['--md-sys-color-outline-variant'] = isDark ? '#8C949E' : '#5A626B';
  }

  return tokens;
}

export function applyMd3Theme(
  seedHex: string,
  mode: ThemeMode,
  contrast: ContrastLevel,
): void {
  const tokens = generateMd3Tokens(seedHex, mode, contrast);
  const root = document.documentElement;
  for (const [prop, value] of Object.entries(tokens)) {
    root.style.setProperty(prop, value);
  }
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-contrast', contrast);
}

/**
 * Extracts a harmonious MD3 seed color from an image URL using QuantizerCelebi + Score.
 */
export async function extractSeedFromImage(imageUrl: string): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = imageUrl;
  await img.decode();

  const maxSide = 96;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 96) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 96) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return DEFAULT_SEED;

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const pixels: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 180) continue;
    pixels.push(argbFromRgb(data[i], data[i + 1], data[i + 2]));
  }
  if (pixels.length === 0) return DEFAULT_SEED;

  const quantized = QuantizerCelebi.quantize(pixels, 128);
  const scored = Score.score(quantized);
  return scored.length > 0 ? hexFromArgb(scored[0]) : DEFAULT_SEED;
}
