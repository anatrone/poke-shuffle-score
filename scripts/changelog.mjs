#!/usr/bin/env node
// Maintains CHANGELOG.md from Conventional Commits.
//
//   node scripts/changelog.mjs prepare <version>          add a section with the commits since the last prod release
//   node scripts/changelog.mjs released <version> <date>  mark that section as released to production (run by CI)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const CHANGELOG = 'CHANGELOG.md';
export const PENDING = 'not yet released to production';
export const MARKER = '<!-- releases -->';

export const GROUPS = [
  ['feat', 'Features'],
  ['fix', 'Bug fixes'],
  ['perf', 'Performance'],
  ['refactor', 'Refactoring'],
  ['docs', 'Documentation'],
  ['test', 'Tests'],
  ['build', 'Build and CI'],
  ['ci', 'Build and CI'],
  ['style', 'Other changes'],
  ['chore', 'Other changes'],
  ['revert', 'Other changes'],
];

const HEADER = /^(?<type>[a-z]+)(?:\((?<scope>[^)]+)\))?(?<breaking>!)?: (?<description>.+)$/;

/** Parses a Conventional Commit subject line; returns null for anything else (e.g. merge commits). */
export function parseCommit(subject) {
  const match = HEADER.exec(subject.trim());
  if (!match) return null;
  const { type, scope, breaking, description } = match.groups;
  return { type, scope: scope ?? null, breaking: Boolean(breaking), description };
}

const releaseTitle = (version, status) => `## [${version}] — ${status}`;

/** Renders the Markdown section of one version. */
export function renderSection(version, subjects, status = PENDING) {
  const commits = subjects.map(parseCommit).filter(Boolean);
  const lines = [releaseTitle(version, status), ''];

  const breaking = commits.filter((c) => c.breaking);
  if (breaking.length) {
    lines.push('### ⚠ Breaking changes', '', ...breaking.map(bullet), '');
  }

  const titles = [...new Set(GROUPS.map(([, title]) => title))];
  for (const title of titles) {
    const types = GROUPS.filter(([, t]) => t === title).map(([type]) => type);
    const items = commits.filter((c) => types.includes(c.type));
    if (items.length) lines.push(`### ${title}`, '', ...items.map(bullet), '');
  }

  if (!commits.length) lines.push('_No changes._', '');
  return lines.join('\n');
}

function bullet({ scope, description }) {
  return `- ${scope ? `**${scope}:** ` : ''}${description}`;
}

/**
 * Inserts a version section right after the releases marker (newest first).
 * A section that is still pending is regenerated; a released one is never touched.
 */
export function addSection(changelog, version, section) {
  if (!changelog.includes(MARKER)) throw new Error(`CHANGELOG is missing the ${MARKER} marker`);
  const pending = releaseTitle(version, PENDING);
  if (changelog.includes(pending)) {
    const start = changelog.indexOf(pending);
    const next = changelog.indexOf('\n## [', start + pending.length);
    const end = next === -1 ? changelog.length : next + 1;
    const rest = changelog.slice(end);
    return `${changelog.slice(0, start)}${section.trimEnd()}\n${rest ? `\n${rest}` : ''}`;
  }
  if (hasSection(changelog, version)) {
    throw new Error(`CHANGELOG already has a released section for ${version}`);
  }
  return changelog.replace(MARKER, `${MARKER}\n\n${section.trimEnd()}`);
}

/** Replaces the pending status of a version with its production release date. */
export function markReleased(changelog, version, date) {
  const pending = releaseTitle(version, PENDING);
  if (!changelog.includes(pending)) {
    throw new Error(`CHANGELOG has no pending section for ${version}`);
  }
  return changelog.replace(pending, releaseTitle(version, `released to production on ${date}`));
}

export function hasSection(changelog, version) {
  return changelog.includes(`## [${version}]`);
}

function commitsSinceLastProdRelease() {
  const git = (...args) => execFileSync('git', args).toString().trim();
  const lastProd = git('tag', '--list', 'v*-prod', '--sort=-v:refname').split('\n').filter(Boolean)[0];
  const range = lastProd ? [`${lastProd}..HEAD`] : ['HEAD'];
  return git('log', '--no-merges', '--format=%s', ...range).split('\n').filter(Boolean);
}

function main([command, version, date]) {
  const changelog = readFileSync(CHANGELOG, 'utf8');
  if (command === 'prepare' && version) {
    const section = renderSection(version, commitsSinceLastProdRelease());
    writeFileSync(CHANGELOG, addSection(changelog, version, section));
  } else if (command === 'released' && version && date) {
    writeFileSync(CHANGELOG, markReleased(changelog, version, date));
  } else if (command === 'check' && version) {
    if (!hasSection(changelog, version)) throw new Error(`CHANGELOG has no section for ${version}`);
  } else {
    throw new Error('usage: changelog.mjs prepare <version> | released <version> <date> | check <version>');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  }
}
