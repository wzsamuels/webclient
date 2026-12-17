export interface Font {
  family: string; // As declared by Fontsource, and saved in the settings
  label: string;
  fallback: 'monospace' | 'serif' | 'sans-serif';
  scale?: number; // For fonts that look too small next to the others
}

// Each of these also needs an import in main.tsx
export const fonts: Font[] = [
  { family: 'Anonymous Pro', label: 'Anonymous Pro', fallback: 'monospace' },
  { family: 'Atkinson Hyperlegible Mono Variable', label: 'Atkinson Hyperlegible Mono', fallback: 'monospace' },
  { family: 'Courier Prime', label: 'Courier Prime', fallback: 'monospace' },
  { family: 'DejaVu Mono', label: 'DejaVu Mono', fallback: 'monospace' },
  { family: 'Departure Mono', label: 'Departure Mono', fallback: 'monospace' },
  { family: 'IBM Plex Mono', label: 'IBM Plex Mono', fallback: 'monospace' },
  { family: 'JetBrains Mono Variable', label: 'JetBrains Mono', fallback: 'monospace' },
  { family: 'Red Hat Mono Variable', label: 'Red Hat Mono', fallback: 'monospace' },
  { family: 'VT323', label: 'VT323', fallback: 'monospace', scale: 1.25 },
  { family: 'Atkinson Hyperlegible Next Variable', label: 'Atkinson Hyperlegible Next', fallback: 'sans-serif' },
  { family: 'iA Writer Quattro', label: 'iA Writer Quattro', fallback: 'sans-serif' },
  { family: 'Literata Variable', label: 'Literata', fallback: 'serif' },
];

export const isMonospaced = (font: Font) => font.fallback === 'monospace';

// The saved font may be one that's no longer offered
export const getFont = (family: string | null): Font =>
  fonts.find(font => font.family === family) ?? fonts.find(font => font.family === 'DejaVu Mono')!;

export const fontStyle = ({ family, fallback, scale = 1 }: Font) => ({
  fontFamily: `"${family}", ${fallback}`,
  fontSize: `${scale}rem`,
});

// For tables and ASCII art when the chosen font isn't monospaced. iA Writer
// Quattro is based on this one, so they go well together.
export const alignedFontStyle = fontStyle(getFont('IBM Plex Mono'));

// Guess whether a line from the MUD needs a monospaced font to line up
export const looksAligned = (line: string): boolean => {
  // Deep indentation, such as a second line in the right-hand column
  if (/^ {8,}\S/.test(line)) return true;
  const text = line.trim();
  // Columns: a tab, three spaces, or two that don't just follow a sentence
  if (/\t| {3}|[^\s.?!:;,"')\]] {2}\S/.test(text)) return true;
  // Rules and borders
  if (/([^\p{L}\p{N}\s.?!])\1{3}/u.test(text)) return true;
  // ASCII art: mostly symbols
  const symbols = text.match(/[^\p{L}\p{N}\s.?!,'"]/gu)?.length ?? 0;
  const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  return symbols >= 3 && symbols > letters;
};
