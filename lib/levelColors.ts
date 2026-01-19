// Level-based color system for the app
// Creates a blue/purple gradient progression across levels

export interface LevelColors {
  // Main accent color for the level
  primary: string;
  primaryHover: string;
  // Background tints
  bgTint: string;
  bgTintHover: string;
  // Border colors
  border: string;
  borderSelected: string;
  // Text colors
  text: string;
  textMuted: string;
  // For beat squares
  beatActive: string;
  beatBase: string;
  // For rest squares
  restActive: string;
  restBase: string;
}

// Color palette progressing from deep blue to violet/purple
// Level 0 = primitives (neutral gray)
// Level 1+ = blues -> purples -> magentas
const levelPalette = [
  // Level 0 - Primitives (neutral)
  {
    hue: 220,
    saturation: 15,
    lightness: 50,
  },
  // Level 1 - Deep blue
  {
    hue: 220,
    saturation: 85,
    lightness: 55,
  },
  // Level 2 - Royal blue
  {
    hue: 235,
    saturation: 80,
    lightness: 58,
  },
  // Level 3 - Indigo
  {
    hue: 255,
    saturation: 75,
    lightness: 60,
  },
  // Level 4 - Violet
  {
    hue: 270,
    saturation: 70,
    lightness: 62,
  },
  // Level 5 - Purple
  {
    hue: 285,
    saturation: 65,
    lightness: 60,
  },
  // Level 6 - Magenta
  {
    hue: 300,
    saturation: 60,
    lightness: 58,
  },
  // Level 7 - Pink-magenta
  {
    hue: 315,
    saturation: 55,
    lightness: 60,
  },
];

function hsl(h: number, s: number, l: number): string {
  return `hsl(${h}, ${s}%, ${l}%)`;
}

function hsla(h: number, s: number, l: number, a: number): string {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

export function getLevelColors(levelNumber: number): LevelColors {
  // Get palette entry (cycle if more levels than palette entries)
  const paletteIndex = Math.min(levelNumber, levelPalette.length - 1);
  const { hue, saturation, lightness } = levelPalette[paletteIndex];

  // For level 0 (primitives), use indigo-tinted colors
  if (levelNumber === 0) {
    return {
      primary: hsl(235, 60, 55),
      primaryHover: hsl(235, 60, 65),
      bgTint: hsla(235, 50, 45, 0.25),
      bgTintHover: hsla(235, 50, 50, 0.35),
      border: hsla(235, 50, 50, 0.4),
      borderSelected: hsla(235, 50, 55, 0.7),
      text: hsl(235, 40, 80),
      textMuted: hsl(235, 30, 60),
      beatActive: hsl(235, 65, 65),
      beatBase: hsl(235, 50, 40),
      restActive: hsl(235, 30, 35),
      restBase: hsl(235, 20, 25),
    };
  }

  return {
    primary: hsl(hue, saturation, lightness),
    primaryHover: hsl(hue, saturation, lightness + 8),
    bgTint: hsla(hue, saturation, lightness, 0.25),
    bgTintHover: hsla(hue, saturation, lightness, 0.35),
    border: hsla(hue, saturation, lightness, 0.5),
    borderSelected: hsl(hue, saturation, lightness),
    text: hsl(hue, saturation - 20, 92),
    textMuted: hsl(hue, saturation - 30, 75),
    beatActive: hsl(hue, saturation, lightness + 15),
    beatBase: hsl(hue, saturation - 15, lightness - 10),
    restActive: hsl(hue, saturation - 40, lightness - 25),
    restBase: hsl(hue, saturation - 55, 22),
  };
}

// CSS variable names for level colors
export function getLevelCSSVars(levelNumber: number): Record<string, string> {
  const colors = getLevelColors(levelNumber);
  return {
    '--level-primary': colors.primary,
    '--level-primary-hover': colors.primaryHover,
    '--level-bg-tint': colors.bgTint,
    '--level-bg-tint-hover': colors.bgTintHover,
    '--level-border': colors.border,
    '--level-border-selected': colors.borderSelected,
    '--level-text': colors.text,
    '--level-text-muted': colors.textMuted,
    '--level-beat-active': colors.beatActive,
    '--level-beat-base': colors.beatBase,
  };
}

// Get a nice gradient background for the entire app based on current level
export function getAppGradient(levelNumber: number): string {
  const baseColor = getLevelColors(Math.max(1, levelNumber));
  const { hue } = levelPalette[Math.min(levelNumber, levelPalette.length - 1)] || levelPalette[1];

  // Create a subtle radial gradient from the level color
  return `radial-gradient(ellipse at top, hsla(${hue}, 45%, 22%, 0.8) 0%, transparent 50%),
          radial-gradient(ellipse at bottom right, hsla(${hue + 30}, 35%, 18%, 0.6) 0%, transparent 40%),
          linear-gradient(to bottom, hsl(220, 25%, 10%) 0%, hsl(220, 20%, 8%) 100%)`;
}
