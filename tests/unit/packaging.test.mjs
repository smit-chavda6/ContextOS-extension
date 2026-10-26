import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { ROOT } from '../helpers/load.mjs';

// Chrome refuses to load an extension whose scripts aren't strict UTF-8,
// and its check also rejects Unicode noncharacters (U+FDD0-U+FDEF and
// U+xFFFE/U+xFFFF) even though browsers load such files fine via <script>.
// Write those as escape sequences in source instead.
const EXTENSION_DIRS = ['background', 'content', 'popup', 'utils'];
const TEXT = /\.(js|json|html|css)$/;

function walk(dir) {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(join(ROOT, rel)).isDirectory() ? walk(rel) : [rel];
  });
}

const isNoncharacter = (cp) => (cp >= 0xfdd0 && cp <= 0xfdef) || (cp & 0xfffe) === 0xfffe;

test('extension text files are strict UTF-8 without noncharacters', () => {
  const files = [...EXTENSION_DIRS.flatMap(walk), 'manifest.json'].filter((f) => TEXT.test(f));
  assert.ok(files.length > 10);
  const problems = [];
  for (const file of files) {
    const bytes = readFileSync(join(ROOT, file));
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      problems.push(`${file}: not valid UTF-8`);
      continue;
    }
    text.split('\n').forEach((line, i) => {
      for (const ch of line) {
        const cp = ch.codePointAt(0);
        if (isNoncharacter(cp)) problems.push(`${file}:${i + 1}: U+${cp.toString(16).toUpperCase()} (write it as an escape)`);
      }
    });
  }
  assert.deepEqual(problems, []);
});

test('every file the manifest references exists', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  const referenced = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap((cs) => cs.js),
    ...manifest.web_accessible_resources.flatMap((r) => r.resources)
  ];
  const missing = referenced.filter((f) => !existsSync(join(ROOT, f)));
  assert.deepEqual(missing, []);
});
