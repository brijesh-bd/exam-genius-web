// Fails if any source file renders strings as HTML or bypasses Angular's
// sanitiser. AI content must only ever be shown as text (see core/security).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const banned = [
  [/\binnerHTML\b/, 'innerHTML'],
  [/\bouterHTML\b/, 'outerHTML'],
  [/\binsertAdjacentHTML\b/, 'insertAdjacentHTML'],
  [/\bdocument\.write(ln)?\b/, 'document.write'],
  [/\bbypassSecurityTrust\w*/, 'bypassSecurityTrust*'],
  [/\bcreateContextualFragment\b/, 'createContextualFragment'],
  [/\bnew\s+Function\s*\(|\beval\s*\(/, 'eval / new Function'],
];

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|html)$/.test(name)) files.push(p);
  }
})(root);

const hits = [];
for (const f of files) {
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const [re, label] of banned) {
        if (re.test(line)) hits.push(`${relative(root, f)}:${i + 1}  ${label}`);
      }
    });
}

if (hits.length) {
  console.error('Unsafe HTML APIs found (render AI content as text only):\n' + hits.join('\n'));
  process.exit(1);
}
console.log(`check-unsafe-html: ${files.length} files clean`);
