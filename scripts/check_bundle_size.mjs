import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Locate dist/assets directory
const candidateDirs = [
  path.resolve(__dirname, '../frontend/dist/assets'),
  path.resolve(__dirname, '../dist/assets'),
  path.resolve(process.cwd(), 'frontend/dist/assets'),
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
  console.error('   Please run `npm run build` in /frontend first.');
  process.exit(1);
}

// Find entry chunk (index-*.js)
const files = fs.readdirSync(assetsDir);
const entryFile = files.find(f => f.startsWith('index-') && f.endsWith('.js'));

if (!entryFile) {
  console.error(`❌ Error: Could not locate entry bundle (index-*.js) in ${assetsDir}.`);
  console.error('   Files found:', files);
  process.exit(1);
}

const filePath = path.join(assetsDir, entryFile);
const rawBuffer = fs.readFileSync(filePath);
const gzipBuffer = zlib.gzipSync(rawBuffer, { level: 9 });

const rawBytes = rawBuffer.length;
const gzipBytes = gzipBuffer.length;
const rawKb = (rawBytes / 1024).toFixed(2);
const gzipKb = (gzipBytes / 1024).toFixed(2);

// Budget 1: Entry JS (index-*.js) <= 82.32 kB gzip (Phase 1 baseline 74.84 kB + 10%)
const PHASE_1_GZIP_KB = 74.84;
const MAX_ALLOWED_GZIP_KB = Number((PHASE_1_GZIP_KB * 1.10).toFixed(2)); // 82.32 kB
const MAX_ALLOWED_GZIP_BYTES = Math.floor(MAX_ALLOWED_GZIP_KB * 1024); // 84,295 bytes

// Budget 2: Lazy 3D chunk (vendor-three-*.js) <= 250.00 kB gzip
const MAX_THREE_GZIP_KB = 250.0;
const MAX_THREE_GZIP_BYTES = Math.floor(MAX_THREE_GZIP_KB * 1024);

console.log('='.repeat(70));
console.log('📦 BUNDLE SIZE BUDGET VERIFICATION');
console.log('='.repeat(70));
console.log(`Entry Asset Path:    ${path.relative(process.cwd(), filePath)}`);
console.log(`Entry Raw Size:      ${rawBytes.toLocaleString()} bytes (${rawKb} kB)`);
console.log(`Entry Gzip Size:     ${gzipBytes.toLocaleString()} bytes (${gzipKb} kB)`);
console.log(`Phase 1 Baseline:    ${PHASE_1_GZIP_KB} kB gzip`);
console.log(`Budget Limit (+10%): ${MAX_ALLOWED_GZIP_KB} kB gzip (${MAX_ALLOWED_GZIP_BYTES.toLocaleString()} bytes)`);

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

// Verify lazy 3D chunk exists, stays within 250 kB gzip, and is NOT statically imported by entry
const threeFile = files.find(f => f.startsWith('vendor-three-') && f.endsWith('.js'));
if (!threeFile) {
  console.error('\n❌ BUDGET CHECK FAILED: Could not locate lazy 3D bundle (vendor-three-*.js).');
  failed = true;
} else {
  const threePath = path.join(assetsDir, threeFile);
  const threeRaw = fs.readFileSync(threePath);
  const threeGzip = zlib.gzipSync(threeRaw, { level: 9 });
  const threeRawKb = (threeRaw.length / 1024).toFixed(2);
  const threeGzipKb = (threeGzip.length / 1024).toFixed(2);

  console.log('-'.repeat(70));
  console.log(`3D Asset Path:       ${path.relative(process.cwd(), threePath)}`);
  console.log(`3D Raw Size:         ${threeRaw.length.toLocaleString()} bytes (${threeRawKb} kB)`);
  console.log(`3D Gzip Size:        ${threeGzip.length.toLocaleString()} bytes (${threeGzipKb} kB)`);
  console.log(`3D Budget Limit:     ${MAX_THREE_GZIP_KB.toFixed(2)} kB gzip (${MAX_THREE_GZIP_BYTES.toLocaleString()} bytes)`);

  if (threeGzip.length > MAX_THREE_GZIP_BYTES) {
    const overKb = (threeGzip.length / 1024 - MAX_THREE_GZIP_KB).toFixed(2);
    console.error('\n❌ BUDGET CHECK FAILED: Lazy 3D chunk exceeds 250 kB gzip!');
    console.error(`   Exceeded by: +${overKb} kB gzip`);
    failed = true;
  } else {
    const threeMarginKb = (MAX_THREE_GZIP_KB - threeGzip.length / 1024).toFixed(2);
    console.log(`✅ 3D Chunk Check:   PASSED (${threeMarginKb} kB headroom)`);
  }

  // Guard against accidental static import of vendor-three from entry bundle (ignoring dynamic __vitePreload arrays)
  const entrySource = rawBuffer.toString('utf8');
  const escapedThreeFile = threeFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const staticImportPattern = new RegExp(
    `(?:^|[;\\n])import(?:\\s*(?:[\\w*{][^;\\n]*?from\\s*)?["'][^"']*${escapedThreeFile}["'])`,
  );
  if (staticImportPattern.test(entrySource)) {
    console.error('\n❌ LAZY CHUNK VIOLATION: Entry JS statically imports vendor-three!');
    failed = true;
  } else {
    console.log('✅ Lazy Isolation:   PASSED (entry JS does not statically import vendor-three)');
  }
}

console.log('='.repeat(70));
process.exit(failed ? 1 : 0);
