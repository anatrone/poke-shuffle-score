#!/usr/bin/env node
// Fails when a change touches app/pipeline source code without touching any test.
// Usage: node scripts/check-tests-changed.mjs <base-ref> <head-ref>
import { execFileSync } from 'node:child_process';

const [base, head] = process.argv.slice(2);
if (!base || !head) {
  console.error('usage: check-tests-changed.mjs <base-ref> <head-ref>');
  process.exit(2);
}

const isTest = (f) =>
  /^frontend\/.*(__tests__\/|\.test\.(ts|tsx)$)/.test(f) || /^backend\/tests\//.test(f);
const isSource = (f) =>
  !isTest(f) &&
  (/^frontend\/src\/.*\.(ts|tsx)$/.test(f) ||
    f === 'frontend/app.config.ts' ||
    /^frontend\/plugins\/.*\.ts$/.test(f) ||
    /^backend\/pipeline\/.*\.py$/.test(f));

// Added, copied, modified or renamed files; pure deletions need no new tests.
const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMR', `${base}...${head}`])
  .toString()
  .split('\n')
  .filter(Boolean);

const source = changed.filter(isSource);
const tests = changed.filter(isTest);

if (source.length && !tests.length) {
  console.error('✖ Source code changed without any test change:');
  for (const f of source) console.error(`  - ${f}`);
  console.error('Add or update tests (frontend: *.test.ts(x) or __tests__/, backend: backend/tests/).');
  process.exit(1);
}
console.log(`✓ ${source.length} source file(s), ${tests.length} test file(s) changed`);
