# Changelog

All notable changes to Poke Shuffle Score, newest first. Entries are generated from [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) and versions follow [Semantic Versioning](https://semver.org/).

Each version is created by the release PR (`npm run changelog -- prepare X.Y.Z`) and starts as *not yet released to production*. When the `vX.Y.Z-prod` build succeeds, CI opens a PR that stamps the production release date on it.

<!-- releases -->

## [0.1.1] — not yet released to production

### Features

- **app:** use the Pokémon Shuffle logo as app icon and splash (#16)
- **app:** manual scoring screens (#12)
- **store:** persisted game store and bundled card images (#11)
- **scoring:** scoring engine (#9)
- **catalog:** scoring rules and full card catalog (#8)

### Bug fixes

- **app:** keep Home under every screen so there is always a way back (#13)

### Documentation

- confirm that a card counts itself in its own rule (#10)
- add CHANGELOG with production release tracking (#4)

### Build and CI

- **android:** shrink the release APK from 85 MB to about 27 MB (#15)
- release production as an apk for manual installation (#7)
- build android releases with gradle on github runners (#6)
- **frontend:** enforce typescript-only sources (#5)
- tests pipeline and required tests for code changes (#3)
- conventional commits, branch flow checks and tag-based releases (#2)

### Other changes

- **release:** 0.1.0 (#14)
- scaffold project, card assets and docs (#1)

## [0.1.0] — not yet released to production

### Features

- **app:** manual scoring screens (#12)
- **store:** persisted game store and bundled card images (#11)
- **scoring:** scoring engine (#9)
- **catalog:** scoring rules and full card catalog (#8)

### Bug fixes

- **app:** keep Home under every screen so there is always a way back (#13)

### Documentation

- confirm that a card counts itself in its own rule (#10)
- add CHANGELOG with production release tracking (#4)

### Build and CI

- release production as an apk for manual installation (#7)
- build android releases with gradle on github runners (#6)
- **frontend:** enforce typescript-only sources (#5)
- tests pipeline and required tests for code changes (#3)
- conventional commits, branch flow checks and tag-based releases (#2)

### Other changes

- scaffold project, card assets and docs (#1)

## [0.0.1] — not yet released to production

### Build and CI

- conventional commits, branch flow checks and tag-based releases (#2)

### Other changes

- scaffold project, card assets and docs (#1)
