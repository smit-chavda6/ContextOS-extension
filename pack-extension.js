import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname, relative, sep } from 'path';
import { fileURLToPath } from 'url';
import { deflateRawSync } from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Ensure paths are always relative to the workspace root where the script resides
const rootDir = __dirname;
const destDir = join(rootDir, 'website', 'public');
const destFile = join(destDir, 'contextos.zip');

const INCLUDE = ['background', 'content', 'fonts', 'icons', 'popup', 'utils', 'manifest.json'];
// Dev-only files that must not ship in the extension.
const EXCLUDE = new Set(['popup/mock-extension.js', 'icons/generate_icons.html']);

console.log('Packaging ContextOS Extension...');
console.log(`Workspace root: ${rootDir}`);
console.log(`Target destination: ${destFile}`);

function collectFiles(entry) {
  const full = join(rootDir, entry);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full).flatMap(name => collectFiles(join(entry, name)));
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// Minimal zip writer (deflate, no zip64). Entry names always use forward
// slashes; PowerShell's Compress-Archive wrote backslashes, which some
// unzip tools treat as literal filename characters.
function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const compressed = deflateRawSync(data);
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);           // version needed
    local.writeUInt16LE(0x0800, 6);       // UTF-8 names
    local.writeUInt16LE(8, 8);            // deflate
    local.writeUInt32LE(0, 10);           // mod time/date
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(0, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, ...centralParts, end]);
}

try {
  const files = INCLUDE.flatMap(collectFiles)
    .map(full => ({ full, name: relative(rootDir, full).split(sep).join('/') }))
    .filter(({ name }) => !EXCLUDE.has(name))
    .map(({ full, name }) => ({ name, data: readFileSync(full) }));

  mkdirSync(destDir, { recursive: true });
  writeFileSync(destFile, buildZip(files));
  const { version } = JSON.parse(readFileSync(join(rootDir, 'manifest.json'), 'utf8'));
  console.log(`Successfully packed ${files.length} files (v${version}) to: ${destFile}`);
} catch (err) {
  // Fail the build: silently shipping the previously committed zip is how
  // stale extension builds ended up on the website.
  console.error('\n[ERROR] Extension packing failed:', err.message);
  process.exit(1);
}
