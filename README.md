# Poke Shuffle Score

An offline Android score counter for **Pokémon Shuffle**, a fan-made Pokémon reskin of the board game *Forest Shuffle*.

Scoring Forest Shuffle by hand is slow and error-prone: every card scores differently, some depend on the rest of your forest and some on the other players. This app does the counting for you. Point the phone camera at each tree (Gym) and the app recognizes the tree card and the cards attached to its four sides. It then adds up each player's score. You can review every tree, fix any card by hand, or build a tree from scratch without the camera.

## Features (planned)

- Scans a Gym with the camera: lay out the Gym and its cards in the on-screen guide and press capture. The app reads the camera there and then; no photo is saved.
- Works fully offline: recognition and scoring run on the device.
- Scores per player, including rules that compare players and the Pokécentro (cave).
- Manual review and editing: add, change or remove cards, or add whole trees.
- Base game, the three expansions (Johto, Hoenn, Sinnoh) and promo cards.

## Repository layout

| Folder | Purpose |
|---|---|
| `frontend/` | React Native app (Expo, TypeScript). Runs recognition and scoring on the phone. |
| `backend/` | Python development pipeline: validates the card catalog, processes card images (OpenCV), and trains and exports the on-device recognition model (TFLite). It is not a server. |
| `docs/` | Game manual, disclaimer, reference card and the extracted scoring rules. |
| `shared/fixtures/` | Example games with expected scores, used by the tests. |

## Card images

Card scans live in `backend/assets/cards/<kind>/<expansion>/`:

- **kind** is `trees` (Gym cards), `vertical` (split top/bottom), `horizontal` (split left/right) or `other` (Pokécentro / Team Rocket).
- **expansion** is `base` (Kanto), `expansion_johto_league` (Johto, i.e. *Alpine*), `expansion_hoenn_league` (Hoenn, i.e. *Woodland Edge*), `expansion_sinnoh_league` (Sinnoh, i.e. *Exploration*) or `promotional_cards`.

Files are named after the code printed on the card: `pokemon_shuffle_card_<code>.png`. For example `pokemon_shuffle_card_118.png`, `pokemon_shuffle_card_a01.png`, `pokemon_shuffle_card_p012.png` or `pokemon_shuffle_card_pc01.png`. A `_v1` suffix marks an older card version whose printed code is also used by a newer card.

## Disclaimer

Pokémon Shuffle is a non-commercial fan project created by Daniel Sas (@sas_) for personal, recreational use. All Pokémon characters, names and elements belong to The Pokémon Company, Nintendo, Game Freak and Creatures Inc. *Forest Shuffle* is a game by Lookout Games. This project is not affiliated with, endorsed by or licensed by any of these companies. See `docs/manual/disclaimer.png` for the original statement.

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

- **Local git hooks** (installed by `npm install` at the root): `commit-msg` runs commitlint; `pre-commit` rejects commits on `dev`/`master` and invalid branch names; `pre-push` rejects pushes to `dev`/`master`.
- **PR checks** (`.github/workflows/pr-checks.yml`): checks the branch flow (only `dev` may target `master`), the branch name, the PR title and every commit.
- **Tests** (`.github/workflows/tests.yml`): on every PR and every push to `dev`/`master`, runs the frontend typecheck and Jest suite, and the backend pytest suite (both with coverage).

## Code conventions

- **The React Native app is TypeScript-only** (`.ts`/`.tsx`, `strict` mode, `allowJs: false`). JavaScript is allowed only for root-level tool config files that a tool cannot load as TypeScript (e.g. `eslint.config.js`). The test `frontend/__tests__/typescript-only.test.ts` fails the test suite if a `.js`/`.jsx`/`.mjs`/`.cjs` file appears anywhere else in `frontend/`.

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
