import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

interface AssetStat {
  file: string;
  rawBytes: number;
  gzipBytes: number;
  kind: 'js' | 'css';
}

function dirBytes(dirPath: string): { bytes: number; count: number } {
  if (!fs.existsSync(dirPath)) return { bytes: 0, count: 0 };
  let bytes = 0;
  let count = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = dirBytes(full);
      bytes += sub.bytes;
      count += sub.count;
    } else {
      bytes += fs.statSync(full).size;
      count += 1;
    }
  }
  return { bytes, count };
}

function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main() {
  const writeDoc = process.argv.includes('--write-doc');
  const distAssetsDir = path.join(process.cwd(), 'dist/assets');
  if (!fs.existsSync(distAssetsDir)) {
    console.error('Missing dist/assets — run `npm run build` first.');
    process.exit(1);
  }

  const assets: AssetStat[] = fs
    .readdirSync(distAssetsDir)
    .filter((f) => f.endsWith('.js') || f.endsWith('.css'))
    .map((file) => {
      const buf = fs.readFileSync(path.join(distAssetsDir, file));
      const gz = zlib.gzipSync(buf, { level: 9 });
      return {
        file,
        rawBytes: buf.length,
        gzipBytes: gz.length,
        kind: (file.endsWith('.js') ? 'js' : 'css') as 'js' | 'css',
      };
    })
    .sort((a, b) => b.gzipBytes - a.gzipBytes);

  const jsAssets = assets.filter((a) => a.kind === 'js');
  const cssAssets = assets.filter((a) => a.kind === 'css');
  const totalJsRaw = jsAssets.reduce((s, a) => s + a.rawBytes, 0);
  const totalJsGzip = jsAssets.reduce((s, a) => s + a.gzipBytes, 0);
  const totalCssRaw = cssAssets.reduce((s, a) => s + a.rawBytes, 0);
  const totalCssGzip = cssAssets.reduce((s, a) => s + a.gzipBytes, 0);

  const largestJs = jsAssets[0];
  const emblems = dirBytes(path.join(process.cwd(), 'public/assets/milestone-icons'));
  const screenshots = dirBytes(path.join(process.cwd(), 'docs/screenshots'));

  const emblemBudgetOk = emblems.bytes < 200 * 1024;
  const chunkBudgetOk = (largestJs?.gzipBytes ?? 0) < 400 * 1024;

  console.log('Build Performance Report');
  console.log(`- JS total (${jsAssets.length} chunks): ${kb(totalJsRaw)} raw · ${kb(totalJsGzip)} gzip`);
  console.log(`- CSS total (${cssAssets.length} files): ${kb(totalCssRaw)} raw · ${kb(totalCssGzip)} gzip`);
  console.log(`- Largest JS chunk: ${largestJs?.file ?? 'none'} (${kb(largestJs?.gzipBytes ?? 0)} gzip, budget < 400.0 KB)`);
  console.log(`- Milestone emblems (${emblems.count} files): ${kb(emblems.bytes)} (budget < 200.0 KB)`);
  console.log(`- README screenshots (${screenshots.count} files): ${kb(screenshots.bytes)}`);
  console.log('- Top 3 heaviest chunks:');
  for (const item of assets.slice(0, 3)) {
    console.log(`    ${item.file}: ${kb(item.rawBytes)} raw · ${kb(item.gzipBytes)} gzip`);
  }

  if (writeDoc) {
    const md = [
      '# Build Performance & Offline Report',
      '',
      `Measured from \`npm run build\` on ${new Date().toISOString().slice(0, 10)}.`,
      '',
      '## Bundle & Asset Budgets',
      '',
      '| Metric | Measured | Budget | Status |',
      '| --- | --- | --- | --- |',
      `| Largest JS chunk (\`${largestJs?.file ?? '—'}\`) | ${kb(largestJs?.gzipBytes ?? 0)} gzip (${kb(largestJs?.rawBytes ?? 0)} raw) | < 400.0 KB gzip | ${chunkBudgetOk ? 'PASS' : 'FAIL'} |`,
      `| Total JS (${jsAssets.length} chunks) | ${kb(totalJsGzip)} gzip (${kb(totalJsRaw)} raw) | — | — |`,
      `| Total CSS (${cssAssets.length} files) | ${kb(totalCssGzip)} gzip (${kb(totalCssRaw)} raw) | — | — |`,
      `| Milestone emblems (${emblems.count} files) | ${kb(emblems.bytes)} | < 200.0 KB | ${emblemBudgetOk ? 'PASS' : 'FAIL'} |`,
      `| README screenshots (${screenshots.count} files) | ${kb(screenshots.bytes)} | — | — |`,
      '',
      '## Heaviest Build Assets',
      '',
      '| Asset | Raw | Gzip |',
      '| --- | --- | --- |',
      ...assets.slice(0, 5).map((a) => `| \`${a.file}\` | ${kb(a.rawBytes)} | ${kb(a.gzipBytes)} |`),
      '',
      '## Offline Verification',
      '',
      'Run `node scripts/offline-check.mjs` against a local `npm run build && npm start` server in an environment with Chromium + `puppeteer-core` to confirm service-worker offline reload persistence.',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(process.cwd(), 'docs/PERF.md'), md, 'utf8');
    console.log('Wrote docs/PERF.md');
  }

  if (!emblemBudgetOk || !chunkBudgetOk) {
    console.error('Performance budget FAILED.');
    process.exit(1);
  }
}

main();
