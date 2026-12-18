# Poke Shuffle Score: technical documentation

How to run, build and contribute to the app. For what the app does, see the [README](README.md).

## Running locally (Android)

Requirements: Node 22+, and for the Python pipeline [uv](https://docs.astral.sh/uv/).

```bash
npm install                 # repo root: installs the commit/branch validators (git hooks)
cd frontend && npm install
npx expo start              # starts the dev server
```

- **Your own phone:** install **Expo Go** from the Play Store and scan the QR code shown by `npx expo start` (phone and computer on the same Wi-Fi). This works until the camera scanner lands. From then on the app uses native modules, so you need a development build (below).
- **Android emulator:** install Android Studio, create a virtual device (Device Manager), start it, then press `a` in the `npx expo start` terminal.
- **Development build** (required once native modules are added): `npx expo run:android`, with JDK 17 and the Android SDK (Android Studio) installed. It builds the app and installs it on the connected phone or emulator.

Backend pipeline:

```bash
cd backend && uv sync && uv run pytest
```

The pipeline also generates the assets the app bundles. Run the matching script after changing its source, and commit the output (tests fail when it is stale):

| Script (`uv run python -m …`) | Source | Output |
| --- | --- | --- |
| `pipeline.export_catalog` | `backend/catalog/cards.yaml` | `frontend/src/catalog/catalog.json` |
| `pipeline.export_card_images` | card scans, `docs/manual/*.png` | `frontend/assets/cards/`, `frontend/assets/manual/`, `frontend/src/catalog/images.ts` |
| `pipeline.export_app_icon` | `docs/manual/app-icon-source.png` (the Pokémon Shuffle cover) | app icon, adaptive icon layers, splash image and favicon in `frontend/assets/images/` |
| `pipeline.export_expansion_icons` | `docs/manual/legend.png` (the reskin's reference sheet) | the expansion symbols in `frontend/assets/images/expansions/` |
| `pipeline.export_splash` | `docs/manual/cover-art.png` (the Pokémon Shuffle cover art) | the opening screen's layers in `frontend/assets/images/splash/` and their geometry in `frontend/src/ui/splash-geometry.json` |
| `pipeline.export_home_background` | `docs/manual/home-background.jpg` (a forest painting) | the home screen's background, without letterbox bars and darker at the top and bottom, in `frontend/assets/images/home-background.jpg` |
| `pipeline.export_support_icons` | `docs/manual/card-of-support.png` (the support card) | the card's type badges, equivalent icons and card symbols, on transparent backgrounds, in `frontend/assets/images/support/` |
| `pipeline.export_models` | `backend/models/*.tflite` (from `pipeline.train`) | the recognition models in `frontend/assets/ml/` and their description in `frontend/src/recognition/` |

Card recognition (design in [docs/recognition.md](docs/recognition.md)) starts with `uv run python -m pipeline.crop_halves`. It writes the reference crops of every card region to `backend/assets/halves/`, which is not committed.

## Git workflow

```
<type>/<description>  ──PR──▶  dev  ──PR──▶  master
```

- `master` is production (the APK people install). `dev` is the integration branch for test builds. Both are protected: never commit or push to them directly. `dev` is the repository's default branch and is never deleted; work branches are deleted automatically after merge.
- Every change gets its own branch, **always created from an up-to-date `dev`** (`git switch dev && git pull && git switch -c feat/my-change`), named after a [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) type: `<type>/<kebab-case-description>`, e.g. `feat/live-scanner`, `fix/cave-score`, `docs/rules`. Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Commit messages and PR titles follow Conventional Commits, e.g. `feat(scanner): add live overlay`.
- Every merge goes through a reviewed PR: `type/*` → `dev` is **squash-merged** (the PR title becomes the commit), and `dev` → `master` uses a **merge commit** so both branches keep the same history.

Validation:

- **Local git hooks** (installed by `npm install` at the root): `commit-msg` runs commitlint; `pre-commit` rejects commits on `dev`/`master` and invalid branch names, then lints the staged files (see [Linting](#linting)); `pre-push` rejects pushes to `dev`/`master`.
- **PR checks** (`.github/workflows/pr-checks.yml`): checks the branch flow (only `dev` may target `master`), the branch name, the PR title and every commit.
- **Tests** (`.github/workflows/tests.yml`): on every PR and every push to `dev`/`master`, runs the frontend typecheck and Jest suite, and the backend pytest suite (both with coverage).
- **Lint** (`.github/workflows/lint.yml`): on every PR and every push to `dev`/`master`, runs ESLint on the frontend and Ruff on the backend.

## Code conventions

- **The React Native app is TypeScript-only** (`.ts`/`.tsx`, `strict` mode, `allowJs: false`). JavaScript is allowed only for root-level tool config files that a tool cannot load as TypeScript (e.g. `eslint.config.js`). The test `frontend/__tests__/typescript-only.test.ts` fails the test suite if a `.js`/`.jsx`/`.mjs`/`.cjs` file appears anywhere else in `frontend/`.

### Linting

| | Frontend (`frontend/`) | Backend (`backend/`) |
|---|---|---|
| Tool | [ESLint](https://eslint.org/) with Expo's recommended rules (`eslint-config-expo`), and [Prettier](https://prettier.io/) formatting reported as ESLint errors | [Ruff](https://docs.astral.sh/ruff/) for lint (`E`, `W`, `F`, `I`, `B`, `UP`) and formatting |
| Config | `frontend/eslint.config.js`, `frontend/.prettierrc.json` (single quotes, 130 columns) | `[tool.ruff]` in `backend/pyproject.toml` (120 columns) |
| Check | `npm run lint` | `uv run ruff check . && uv run ruff format --check .` |
| Fix | `npm run lint:fix` | `uv run ruff check --fix . && uv run ruff format .` |

`npm run lint` at the repository root runs both. On commit, [lint-staged](https://github.com/lint-staged/lint-staged) lints only the staged files, with one config per folder (`frontend/.lintstagedrc.json`, `backend/.lintstagedrc.json`): it fixes what it can and blocks the commit on anything else. Files generated by the pipeline (`frontend/src/catalog/images.ts` and the generated JSON) are not linted or formatted, because the tests compare them byte for byte with the pipeline's output.

## Tests

Every feature or fix must come with tests. A PR to `dev` that changes app or pipeline code (`frontend/src/`, `frontend/app.config.ts`, `backend/pipeline/`) without adding or changing a test fails the **Require tests** check. For the rare change that genuinely needs no test, the reviewer can add the `no-tests-needed` label.

```bash
cd frontend && npm test          # Jest (jest-expo); tests live next to the code as *.test.ts(x) or in __tests__/
cd backend && uv run pytest      # pytest; tests live in backend/tests/
```

## Releases

Builds are created **only when a version tag is pushed** (`.github/workflows/release.yml`). They run on a GitHub-hosted runner: `expo prebuild` generates the native project, Gradle builds and signs it, and the artifact is attached to a GitHub Release. No Expo/EAS account is involved.

| Tag | Must point to | App variant | Output |
|---|---|---|---|
| `vX.Y.Z-dev` | a commit on `dev` | `preview` | Test APK, app "Poke Shuffle (Dev)", installable next to the prod app |
| `vX.Y.Z-prod` | a commit on `master` | `production` | Production APK "Poke Shuffle Score", signed with the release key |

The version in the tag must match `frontend/package.json`. The Android `versionCode` is the workflow run number, so it always increases.

PRs that can affect the native build (dependencies, `app.json`/`app.config.ts`, config plugins, build workflows) also run the **Android build check**, which builds the test APK so a release tag doesn't fail late.

Release APKs are kept small (about 27 MB):

- They contain only `arm64-v8a` native code, which every recent phone runs. Old 32-bit phones and x86_64 emulators can't install them. Local builds (`npx expo run:android`) still target the emulator's ABI.
- `expo-build-properties` in `app.json` turns on R8, removes unused resources and compresses the native libraries.

R8 and resource shrinking only break things at runtime: a crash on launch, or images that don't show. The build check can't catch that. **After adding a native library (camera, TFLite…) or a bundled asset such as the model, run a release build on the emulator** and use the screens it touches:

```bash
cd frontend
APP_VARIANT=preview npx expo prebuild --platform android --clean --no-install
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a   # Apple Silicon emulators are arm64
adb install -r app/build/outputs/apk/release/app-release.apk
```

If a class gets stripped, keep it with `extraProguardRules` in the same plugin's `android` options.

Release checklist:

1. On a `chore/release-X-Y-Z` branch from `dev`: bump `version` in `frontend/package.json` and run `npm run changelog -- prepare X.Y.Z`. This adds the version to [CHANGELOG.md](CHANGELOG.md) with every commit since the last production release, marked *not yet released to production*. Open the PR `chore(release): X.Y.Z` to `dev`. Running `prepare` again regenerates a version that is still pending.
2. After the merge, tag `vX.Y.Z-dev` on `dev` to get a test APK.
3. When it is approved, open the PR `dev` → `master`, merge it and tag `vX.Y.Z-prod` on `master`. The production build fails if the CHANGELOG has no section for the version.
4. When the production build succeeds, CI opens a `docs(changelog)` PR to `dev` that marks the version as *released to production on YYYY-MM-DD*.

```bash
git switch dev && git pull
git tag v0.0.1-dev && git push origin v0.0.1-dev
```

### Signing (one-time setup)

The app is **not published to any store** (Google Play or App Store). Releases are APKs downloaded from GitHub Releases and installed manually (allow "install unknown apps" for the browser or file manager on the phone).

Release builds are signed with a **release keystore** kept in the repository secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Create it once with:

```bash
scripts/create-android-keystore.sh     # needs gh (logged in) and either a JDK or Docker
```

The script writes the keystore to `~/.poke-shuffle-score/release.keystore`, sets the four secrets and prints the password. **Store the keystore file and the password in a password manager with a backup.** Android only installs an update over the installed app when both APKs are signed with the same key. If the key is lost, every phone has to uninstall the app, losing its saved games, before installing a new build. Production tags fail without the secrets. Test APKs fall back to the debug key, but then they can't be installed over an APK signed with the release key.
