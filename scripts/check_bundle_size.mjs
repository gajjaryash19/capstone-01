import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Locate dist/assets directory
const candidateDirs = [
  path.resolve(__dirname, '../frontend/web/dist/assets'),
  path.resolve(__dirname, '../dist/assets'),
  path.resolve(process.cwd(), 'frontend/web/dist/assets'),
  path.resolve(process.cwd(), 'dist/assets'),
];

let assetsDir = null;
for (const dir of candidateDirs) {
  if (fs.existsSync(dir)) {
    assetsDir = dir;
    break;
  }
}

if (!assetsDir) {
  console.error('❌ Error: Could not find build assets directory (dist/assets).');
  console.error('   Please run `npm run build` in /frontend/web first.');
  process.exit(1);
}

// Find entry chunk (index-*.js)
const files = fs.readdirSync(assetsDir);
const entryFile = files.find((f) => f.startsWith('index-') && f.endsWith('.js'));

if (!entryFile) {
  console.error(`❌ Error: Could not locate entry bundle (index-*.js) in ${assetsDir}.`);
  console.error('   Files found:', files);
  process.exit(1);
}

const filePath = path.join(assetsDir, entryFile);
const rawBuffer = fs.readFileSync(filePath);
const gzipBuffer = zlib.gzipSync(rawBuffer, { level: 9 });
const entrySource = rawBuffer.toString('utf8');

const rawBytes = rawBuffer.length;
const gzipBytes = gzipBuffer.length;
const rawKb = (rawBytes / 1024).toFixed(2);
const gzipKb = (gzipBytes / 1024).toFixed(2);

// Budget 1: Entry JS (index-*.js) <= 82.32 kB gzip (Phase 1 baseline 74.84 kB + 10%)
const PHASE_1_GZIP_KB = 74.84;
const MAX_ALLOWED_GZIP_KB = Number((PHASE_1_GZIP_KB * 1.1).toFixed(2)); // 82.32 kB
const MAX_ALLOWED_GZIP_BYTES = Math.floor(MAX_ALLOWED_GZIP_KB * 1024); // 84,295 bytes

console.log('='.repeat(70));
console.log('📦 BUNDLE SIZE BUDGET VERIFICATION');
console.log('='.repeat(70));
console.log(`Entry Asset Path:    ${path.relative(process.cwd(), filePath)}`);
console.log(`Entry Raw Size:      ${rawBytes.toLocaleString()} bytes (${rawKb} kB)`);
console.log(`Entry Gzip Size:     ${gzipBytes.toLocaleString()} bytes (${gzipKb} kB)`);
console.log(`Phase 1 Baseline:    ${PHASE_1_GZIP_KB} kB gzip`);
console.log(
  `Budget Limit (+10%): ${MAX_ALLOWED_GZIP_KB} kB gzip (${MAX_ALLOWED_GZIP_BYTES.toLocaleString()} bytes)`,
);

let failed = false;

if (gzipBytes > MAX_ALLOWED_GZIP_BYTES) {
  const diffKb = (gzipBytes / 1024 - MAX_ALLOWED_GZIP_KB).toFixed(2);
  console.error('\n❌ BUDGET CHECK FAILED: Entry JS exceeds the allowed budget!');
  console.error(`   Exceeded by: +${diffKb} kB gzip`);
  failed = true;
} else {
  const marginKb = (MAX_ALLOWED_GZIP_KB - gzipBytes / 1024).toFixed(2);
  console.log(`✅ Entry JS Check:   PASSED (${marginKb} kB headroom)`);
}

function verifyLazyChunk({ prefix, label, maxGzipKb, required = true }) {
  const chunkFile = files.find((f) => f.startsWith(prefix) && f.endsWith('.js'));
  if (!chunkFile) {
    if (required) {
      console.error(`\n❌ BUDGET CHECK FAILED: Could not locate lazy chunk (${prefix}*.js).`);
      failed = true;
    }
    return;
  }

  const chunkPath = path.join(assetsDir, chunkFile);
  const chunkRaw = fs.readFileSync(chunkPath);
  const chunkGzip = zlib.gzipSync(chunkRaw, { level: 9 });
  const chunkRawKb = (chunkRaw.length / 1024).toFixed(2);
  const chunkGzipKb = (chunkGzip.length / 1024).toFixed(2);
  const maxBytes = Math.floor(maxGzipKb * 1024);

  console.log('-'.repeat(70));
  console.log(`${label} Path:${' '.repeat(Math.max(1, 14 - label.length))}${path.relative(process.cwd(), chunkPath)}`);
  console.log(`${label} Raw Size:${' '.repeat(Math.max(1, 10 - label.length))}${chunkRaw.length.toLocaleString()} bytes (${chunkRawKb} kB)`);
  console.log(`${label} Gzip Size:${' '.repeat(Math.max(1, 9 - label.length))}${chunkGzip.length.toLocaleString()} bytes (${chunkGzipKb} kB)`);
  console.log(`${label} Budget:${' '.repeat(Math.max(1, 12 - label.length))}${maxGzipKb.toFixed(2)} kB gzip (${maxBytes.toLocaleString()} bytes)`);

  if (chunkGzip.length > maxBytes) {
    const overKb = (chunkGzip.length / 1024 - maxGzipKb).toFixed(2);
    console.error(`\n❌ BUDGET CHECK FAILED: ${label} exceeds ${maxGzipKb.toFixed(2)} kB gzip!`);
    console.error(`   Exceeded by: +${overKb} kB gzip`);
    failed = true;
  } else {
    const marginKb = (maxGzipKb - chunkGzip.length / 1024).toFixed(2);
    console.log(`✅ ${label} Check:${' '.repeat(Math.max(1, 13 - label.length))}PASSED (${marginKb} kB headroom)`);
  }

  const escapedFile = chunkFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const staticImportPattern = new RegExp(
    `(?:^|[;\\n])import(?:\\s*(?:[\\w*{][^;\\n]*?from\\s*)?["'][^"']*${escapedFile}["'])`,
  );
  if (staticImportPattern.test(entrySource)) {
    console.error(`\n❌ LAZY CHUNK VIOLATION: Entry JS statically imports ${chunkFile}!`);
    failed = true;
  } else {
    console.log(`✅ Lazy Isolation:   PASSED (entry JS does not statically import ${prefix}*)`);
  }
}

// Budget 2: Lazy WebGL2 DotGrid Chunk
verifyLazyChunk({
  prefix: 'DotGrid-',
  label: 'WebGL2 Grid',
  maxGzipKb: 25.0,
  required: true,
});

// Budget 3: Lazy Analytics Charts Chunk (never statically loaded on Landing / Auth entry)
verifyLazyChunk({
  prefix: 'vendor-recharts-',
  label: 'Charts Chunk',
  maxGzipKb: 150.0,
  required: true,
});

// Budget 4: Lazy GSAP & Lenis Chunk (never preloaded on initial entry HTML)
verifyLazyChunk({
  prefix: 'vendor-gsap-lenis-',
  label: 'GSAP & Lenis',
  maxGzipKb: 75.0,
  required: true,
});

// Verify dist/index.html does not emit <link rel="modulepreload"> for GSAP, Recharts, or DotGrid
const distDir = path.dirname(assetsDir);
const indexHtmlPath = path.join(distDir, 'index.html');
if (!fs.existsSync(indexHtmlPath)) {
  console.error(`\n❌ Error: Could not locate dist/index.html at ${indexHtmlPath}.`);
  failed = true;
} else {
  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const preloadTags = indexHtml.match(/<link[^>]+rel=["']modulepreload["'][^>]*>/gi) ?? [];
  console.log('-'.repeat(70));
  for (const prefix of ['vendor-gsap-lenis-', 'vendor-recharts-', 'DotGrid-']) {
    const leaked = preloadTags.some((tag) => tag.includes(prefix));
    if (leaked) {
      console.error(`❌ PRELOAD VIOLATION: dist/index.html emits <link rel="modulepreload"> for ${prefix}*!`);
      failed = true;
    } else {
      console.log(`✅ Preload Guard:    PASSED (no entry modulepreload for ${prefix}*)`);
    }
  }
}

// Budget 5: Optimized 512px PWA icon (< 35 kB)
const publicIconCandidates = [
  path.resolve(__dirname, '../frontend/web/public/icon-512.png'),
  path.resolve(process.cwd(), 'public/icon-512.png'),
];
const iconPath = publicIconCandidates.find((p) => fs.existsSync(p));
if (iconPath) {
  const iconBytes = fs.statSync(iconPath).size;
  const maxIconBytes = 35 * 1024;
  console.log('-'.repeat(70));
  console.log(`PWA Icon 512px Size: ${iconBytes.toLocaleString()} bytes (${(iconBytes / 1024).toFixed(2)} kB)`);
  if (iconBytes > maxIconBytes) {
    console.error(`❌ ICON BUDGET FAILED: icon-512.png exceeds 35.00 kB (${maxIconBytes.toLocaleString()} bytes)!`);
    failed = true;
  } else {
    console.log('✅ PWA Icon Check:   PASSED (< 35.00 kB)');
  }
}

console.log('='.repeat(70));
process.exit(failed ? 1 : 0);
