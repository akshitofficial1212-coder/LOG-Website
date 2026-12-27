import fs from 'node:fs';
import path from 'node:path';

interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseHexColor(hex: string): RgbColor | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
      a: 1,
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
      a: 1,
    };
  }
  return null;
}

function parseColor(raw: string): RgbColor | null {
  const trimmed = raw.trim();
  if (trimmed.startsWith('#')) return parseHexColor(trimmed);
  const rgbaMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i,
  );
  if (rgbaMatch) {
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
      a: rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1,
    };
  }
  return null;
}

function compositeOver(fg: RgbColor, bg: RgbColor): RgbColor {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function relativeLuminance(c: RgbColor): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

function contrastRatio(fg: RgbColor, bg: RgbColor): number {
  const solidBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const solidFg = fg.a < 1 ? compositeOver(fg, solidBg) : fg;
  const l1 = relativeLuminance(solidFg);
  const l2 = relativeLuminance(solidBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractCssBlockVars(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = css.match(selectorRegex);
  if (!match || !match[1]) return {};
  const vars: Record<string, string> = {};
  const varRegex = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = varRegex.exec(match[1])) !== null) {
    vars[m[1]] = m[2].trim();
  }
  return vars;
}

const TOKEN_PAIRS: Array<{ fg: string; bg: string; minRatio: number; label: string }> = [
  { fg: 'ink-black', bg: 'cream-paper', minRatio: 4.5, label: 'ink-black on cream-paper' },
  { fg: 'ink-black', bg: 'cream-card', minRatio: 4.5, label: 'ink-black on cream-card' },
  { fg: 'ink-black', bg: 'surface-lowest', minRatio: 4.5, label: 'ink-black on surface-lowest' },
  { fg: 'ink-black', bg: 'surface-low', minRatio: 4.5, label: 'ink-black on surface-low' },
  { fg: 'on-surface-variant', bg: 'cream-paper', minRatio: 4.5, label: 'on-surface-variant on cream-paper' },
  { fg: 'on-surface-variant', bg: 'cream-card', minRatio: 4.5, label: 'on-surface-variant on cream-card' },
  { fg: 'meadow-green', bg: 'cream-paper', minRatio: 4.5, label: 'meadow-green on cream-paper' },
  { fg: 'meadow-green', bg: 'cream-card', minRatio: 4.5, label: 'meadow-green on cream-card' },
  { fg: 'meadow-green', bg: 'meadow-light', minRatio: 4.5, label: 'meadow-green on meadow-light' },
  { fg: 'on-meadow-green', bg: 'meadow-green', minRatio: 4.5, label: 'on-meadow-green on meadow-green' },
  { fg: 'on-sun-gold', bg: 'sun-gold-light', minRatio: 4.5, label: 'on-sun-gold on sun-gold-light' },
  { fg: 'on-coral-joy', bg: 'coral-joy', minRatio: 4.5, label: 'on-coral-joy on coral-joy' },
  { fg: 'coral-joy', bg: 'coral-light', minRatio: 4.5, label: 'coral-joy on coral-light' },
  { fg: 'sky-ink', bg: 'sky-pastel', minRatio: 4.5, label: 'sky-ink on sky-pastel' },
  { fg: 'lavender-ink', bg: 'lavender-soft', minRatio: 4.5, label: 'lavender-ink on lavender-soft' },
];

function checkUnpairedDarkText(componentsDir: string): string[] {
  const issues: string[] = [];
  const entries = fs.readdirSync(componentsDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(componentsDir, entry.name);
    if (entry.isDirectory()) {
      issues.push(...checkUnpairedDarkText(fullPath));
      continue;
    }
    if (!entry.name.endsWith('.tsx')) continue;
    const lines = fs.readFileSync(fullPath, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      // Allow explicit dark-pair or intentional light-card badges (bg-[#FFFDF8])
      if (
        /\btext-black\b/.test(line) &&
        !/\bdark:text-/.test(line) &&
        !/bg-\[#FFFDF8\]/.test(line) &&
        !/text-black-ok/.test(line)
      ) {
        issues.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} uses text-black without dark:text-*`);
      }
    });
  }
  return issues;
}

function main() {
  const cssPath = path.join(process.cwd(), 'src/index.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  const lightVars = extractCssBlockVars(css, /:root\s*\{([\s\S]*?)\}/);
  const darkVars = {
    ...lightVars,
    ...extractCssBlockVars(css, /:root\.dark\s*\{([\s\S]*?)\}/),
  };
  const starryVars = {
    ...darkVars,
    ...extractCssBlockVars(css, /:root\.starry-mode\s*\{([\s\S]*?)\}/),
  };

  const themes: Array<{ name: string; vars: Record<string, string> }> = [
    { name: 'light', vars: lightVars },
    { name: 'dark', vars: darkVars },
    { name: 'starry', vars: starryVars },
  ];

  const failures: string[] = [];
  let checked = 0;

  for (const theme of themes) {
    for (const pair of TOKEN_PAIRS) {
      const fgRaw = theme.vars[pair.fg];
      const bgRaw = theme.vars[pair.bg];
      const fg = fgRaw ? parseColor(fgRaw) : null;
      const bg = bgRaw ? parseColor(bgRaw) : null;
      if (!fg || !bg) {
        failures.push(`[${theme.name}] ${pair.label}: missing or unparseable token (${fgRaw} / ${bgRaw})`);
        continue;
      }
      checked += 1;
      const ratio = contrastRatio(fg, bg);
      if (ratio < pair.minRatio) {
        failures.push(
          `[${theme.name}] ${pair.label}: ${ratio.toFixed(2)}:1 < ${pair.minRatio}:1 (${fgRaw} on ${bgRaw})`,
        );
      }
    }
  }

  const literalIssues = checkUnpairedDarkText(path.join(process.cwd(), 'src/components'));
  failures.push(...literalIssues);

  console.log(`Checked ${checked} WCAG AA theme token pairs across 3 themes.`);
  if (failures.length > 0) {
    console.error('Theme contrast check FAILED:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log('All theme contrast checks passed (0 unpaired text-black usages).');
}

main();
