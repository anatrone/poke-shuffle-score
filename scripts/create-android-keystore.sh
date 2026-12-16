#!/usr/bin/env bash
# Creates the Android release keystore and stores it as GitHub Actions secrets of anatrone/poke-shuffle-score.
# Run it once, on your own machine. Keep the keystore and its password in a safe place (password manager + backup):
# Android only installs an update over the installed app when both are signed with the same key. If the key is lost,
# every phone has to uninstall the app (losing its data) before installing a build signed with a new key.
#
# Usage: scripts/create-android-keystore.sh [output-dir]   (default: ~/.poke-shuffle-score)
set -euo pipefail

REPO="anatrone/poke-shuffle-score"
ALIAS="release"
OUT_DIR="${1:-$HOME/.poke-shuffle-score}"
KEYSTORE="$OUT_DIR/release.keystore"

[ -e "$KEYSTORE" ] && { echo "✖ $KEYSTORE already exists; refusing to overwrite it." >&2; exit 1; }
command -v gh >/dev/null || { echo "✖ GitHub CLI (gh) is required" >&2; exit 1; }
mkdir -p "$OUT_DIR" && chmod 700 "$OUT_DIR"

PASSWORD="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)"
DNAME="CN=Poke Shuffle Score, O=Poke Shuffle Score, C=BR"

if command -v keytool >/dev/null && keytool -help >/dev/null 2>&1; then
  keytool -genkeypair -v -storetype PKCS12 -keystore "$KEYSTORE" -alias "$ALIAS" -keyalg RSA -keysize 4096 \
    -validity 10000 -storepass "$PASSWORD" -keypass "$PASSWORD" -dname "$DNAME"
elif command -v docker >/dev/null; then
  docker run --rm -v "$OUT_DIR:/out" eclipse-temurin:17-jdk keytool -genkeypair -v -storetype PKCS12 \
    -keystore /out/release.keystore -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
    -storepass "$PASSWORD" -keypass "$PASSWORD" -dname "$DNAME"
else
  echo "✖ Needs either a JDK (keytool) or Docker" >&2; exit 1
fi
chmod 600 "$KEYSTORE"

base64 < "$KEYSTORE" | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64 --repo "$REPO"
printf '%s' "$PASSWORD" | gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$REPO"
printf '%s' "$PASSWORD" | gh secret set ANDROID_KEY_PASSWORD --repo "$REPO"
printf '%s' "$ALIAS" | gh secret set ANDROID_KEY_ALIAS --repo "$REPO"

cat <<MSG

✔ Keystore created: $KEYSTORE
✔ Secrets set on $REPO: ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_PASSWORD, ANDROID_KEY_ALIAS

Save these NOW in your password manager, together with a backup of the keystore file:
  alias:    $ALIAS
  password: $PASSWORD
MSG
