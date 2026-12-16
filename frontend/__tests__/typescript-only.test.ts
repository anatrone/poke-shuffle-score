import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

// The app is TypeScript-only. JavaScript is allowed only for root-level tool config files
// that the tool cannot load as TypeScript (e.g. eslint.config.js, babel.config.js, metro.config.js).
const ROOT = join(__dirname, '..');
const IGNORED_DIRS = new Set([
  'node_modules',
  '.expo',
  'android',
  'ios',
  'coverage',
  'dist',
  'web-build',
]);
const JS_FILE = /\.(js|jsx|mjs|cjs)$/;
const ROOT_TOOL_CONFIG = /^[a-z-]+\.config\.(js|mjs|cjs)$/;

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory())
      return IGNORED_DIRS.has(entry.name) ? [] : listFiles(join(dir, entry.name));
    return [relative(ROOT, join(dir, entry.name))];
  });
}

export function findJavaScriptFiles(files: string[]): string[] {
  return files.filter((file) => JS_FILE.test(file) && !ROOT_TOOL_CONFIG.test(file));
}

describe('TypeScript-only frontend', () => {
  it('has no JavaScript source files', () => {
    expect(findJavaScriptFiles(listFiles(ROOT))).toEqual([]);
  });

  it('flags JS sources anywhere but allows root-level tool configs', () => {
    expect(
      findJavaScriptFiles([
        'src/app/index.jsx',
        'src/utils/score.js',
        'scripts/tool.mjs',
        'eslint.config.js',
        'babel.config.js',
        'src/app/index.tsx',
        'src/nested/metro.config.js',
      ]),
    ).toEqual([
      'src/app/index.jsx',
      'src/utils/score.js',
      'scripts/tool.mjs',
      'src/nested/metro.config.js',
    ]);
  });
});
