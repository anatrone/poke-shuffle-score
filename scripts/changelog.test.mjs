import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MARKER, PENDING, addSection, hasSection, markReleased, parseCommit, renderSection } from './changelog.mjs';

describe('parseCommit', () => {
  it('parses type, scope, breaking flag and description', () => {
    assert.deepEqual(parseCommit('feat(scanner)!: add live overlay (#12)'), {
      type: 'feat',
      scope: 'scanner',
      breaking: true,
      description: 'add live overlay (#12)',
    });
    assert.deepEqual(parseCommit('fix: cave score'), {
      type: 'fix',
      scope: null,
      breaking: false,
      description: 'cave score',
    });
  });

  it('ignores non-conventional subjects', () => {
    assert.equal(parseCommit('Merge pull request #3 from anatrone/dev'), null);
    assert.equal(parseCommit('Initial commit'), null);
  });
});

describe('renderSection', () => {
  it('groups commits by type in a fixed order and lists breaking changes first', () => {
    const section = renderSection('1.2.0', [
      'fix(score): count cave cards (#5)',
      'feat(scanner)!: lock slots automatically (#4)',
      'ci: cache npm (#3)',
      'Initial commit',
    ]);
    assert.equal(
      section,
      [
        `## [1.2.0] — ${PENDING}`,
        '',
        '### ⚠ Breaking changes',
        '',
        '- **scanner:** lock slots automatically (#4)',
        '',
        '### Features',
        '',
        '- **scanner:** lock slots automatically (#4)',
        '',
        '### Bug fixes',
        '',
        '- **score:** count cave cards (#5)',
        '',
        '### Build and CI',
        '',
        '- cache npm (#3)',
        '',
      ].join('\n'),
    );
  });

  it('says so when there are no changes', () => {
    assert.match(renderSection('1.0.1', []), /_No changes._/);
  });
});

describe('addSection / markReleased', () => {
  const base = `# Changelog\n\n${MARKER}\n\n## [0.1.0] — released to production on 2026-01-01\n`;

  it('inserts the newest version right after the marker', () => {
    const updated = addSection(base, '0.2.0', renderSection('0.2.0', ['feat: x']));
    assert.ok(updated.indexOf('## [0.2.0]') < updated.indexOf('## [0.1.0]'));
    assert.ok(hasSection(updated, '0.2.0'));
  });

  it('refuses to rewrite a released version', () => {
    assert.throws(() => addSection(base, '0.1.0', '## [0.1.0]'), /already has a released section/);
  });

  it('regenerates a pending version in place, keeping older versions', () => {
    const first = addSection(base, '0.2.0', renderSection('0.2.0', ['feat: x']));
    const again = addSection(first, '0.2.0', renderSection('0.2.0', ['feat: x', 'fix: y']));
    assert.equal(again.match(/## \[0\.2\.0\]/g).length, 1);
    assert.match(again, /- y/);
    assert.match(again, /## \[0\.1\.0\] — released to production on 2026-01-01/);
  });

  it('stamps the production release date on a pending version', () => {
    const pending = addSection(base, '0.2.0', renderSection('0.2.0', ['feat: x']));
    const released = markReleased(pending, '0.2.0', '2026-12-20');
    assert.match(released, /## \[0\.2\.0\] — released to production on 2026-12-20/);
    assert.doesNotMatch(released, new RegExp(PENDING));
  });

  it('fails when the version is not pending', () => {
    assert.throws(() => markReleased(base, '0.1.0', '2026-12-20'), /no pending section/);
  });
});
