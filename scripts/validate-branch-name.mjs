#!/usr/bin/env node
// Validates branch names against the Conventional Commits types: <type>/<kebab-case-description>
// Usage: node scripts/validate-branch-name.mjs [branch]   (defaults to the current branch)
import { execSync } from 'node:child_process';

export const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
export const LONG_LIVED = ['master', 'dev'];
export const PATTERN = new RegExp(`^(${TYPES.join('|')})/[a-z0-9]+(?:-[a-z0-9]+)*$`);

const branch = process.argv[2] ?? execSync('git rev-parse --abbrev-ref HEAD').toString().trim();

if (LONG_LIVED.includes(branch) || PATTERN.test(branch)) process.exit(0);

console.error(`✖ Invalid branch name: "${branch}"
  Expected <type>/<short-description-in-kebab-case>, e.g. feat/live-scanner, fix/cave-score, docs/rules
  Allowed types: ${TYPES.join(', ')}`);
process.exit(1);
