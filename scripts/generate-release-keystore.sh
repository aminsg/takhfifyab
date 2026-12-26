#!/usr/bin/env bash
set -euo pipefail

# Generates a permanent Android release keystore for Takhfif-Yab
# so GitHub Actions builds can update over previous installations cleanly.

OUT_FILE="${1:-takhfifyab-release.jks}"
ALIAS="${2:-takhfifyab}"

if ! command -v keytool >/dev/null 2>&1; then
  echo "Error: keytool not found. Install JDK 17+ first." >&2
  exit 1
fi

if [ -f "$OUT_FILE" ]; then
  echo "Error: $OUT_FILE already exists. Remove or pass a different filename." >&2
  exit 1
fi

echo "Creating permanent release keystore: $OUT_FILE (alias: $ALIAS)"
keytool -genkeypair \
  -v \
  -keystore "$OUT_FILE" \
  -storetype JKS \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias "$ALIAS"

echo ""
echo "================================================================"
echo "Done! Add these 4 Secrets in GitHub:"
echo "  Repo -> Settings -> Secrets and variables -> Actions"
echo ""
echo "  1) ANDROID_KEYSTORE_BASE64  (output of: base64 -w 0 $OUT_FILE)"
echo "  2) ANDROID_KEYSTORE_PASSWORD (the store password you entered)"
echo "  3) ANDROID_KEY_ALIAS         $ALIAS"
echo "  4) ANDROID_KEY_PASSWORD      (the key password you entered)"
echo ""
echo "IMPORTANT: Keep $OUT_FILE and its passwords backed up privately."
echo "Never commit $OUT_FILE to Git!"
echo "================================================================"
