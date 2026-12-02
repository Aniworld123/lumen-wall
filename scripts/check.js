#!/usr/bin/env node
/*
 * Static sanity checks: syntax, asset references and a brand-safety scan.
 *   npm run check
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', 'release', 'dist', 'out']);

let errors = 0;
const notes = [];

function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const files = walk(ROOT, []);
const jsFiles = files.filter((f) => f.endsWith('.js'));

// 1. syntax
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    notes.push(`  ok   syntax ${path.relative(ROOT, file)}`);
  } catch (err) {
    errors += 1;
    notes.push(`  FAIL syntax ${path.relative(ROOT, file)}: ${err.message.split('\n')[0]}`);
  }
}

// 2. html asset references exist
const htmlFiles = files.filter((f) => f.endsWith('.html'));
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|png|svg))"/g)].map((m) => m[1]);
  for (const ref of refs) {
    const target = path.join(path.dirname(file), ref);
    if (!fs.existsSync(target)) {
      errors += 1;
      notes.push(`  FAIL missing asset ${ref} referenced by ${path.relative(ROOT, file)}`);
    }
  }
}

// 3. brand-safety scan: the project must never reference a commercial product
//    name it is intentionally not affiliated with.
const banned = String.fromCharCode(118, 109, 105, 120); // assembled at runtime
const textFiles = files.filter((f) => /\.(js|html|css|json|md|yml|txt)$/i.test(f));
for (const file of textFiles) {
  const content = fs.readFileSync(file, 'utf8').toLowerCase();
  if (content.includes(banned)) {
    errors += 1;
    notes.push(`  FAIL banned term in ${path.relative(ROOT, file)}`);
  }
}

// 4. required files
['README.md', 'LICENSE', 'package.json', 'src/main/main.js', 'src/renderer/control.html'].forEach((rel) => {
  if (!fs.existsSync(path.join(ROOT, rel))) {
    errors += 1;
    notes.push(`  FAIL missing ${rel}`);
  }
});

console.log(notes.join('\n'));
console.log(`\n${errors ? `${errors} problem(s) found` : 'all checks passed'}`);
process.exit(errors ? 1 : 0);
