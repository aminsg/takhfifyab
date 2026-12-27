param(
  [string]$OutFile = "takhfifyab-release.jks",
  [string]$Alias = "takhfifyab"
)

# Generates a permanent Android release keystore for Takhfif-Yab on Windows,
# then writes its Base64 form to keystore-base64.txt for use as a GitHub Secret.

$ErrorActionPreference = "Stop"

if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) {
  Write-Host "Error: keytool was not found." -ForegroundColor Red
  Write-Host "Install JDK 17+ (for example Eclipse Temurin 17) and reopen PowerShell."
  Write-Host "If you use Android Studio, keytool is in its bundled JBR:"
  Write-Host '  C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
  exit 1
}

if (Test-Path $OutFile) {
  Write-Host "Error: $OutFile already exists. Remove it or pass another filename." -ForegroundColor Red
  exit 1
}

Write-Host "Creating permanent release keystore: $OutFile (alias: $Alias)"
Write-Host "Keytool asks for a store password, then a key password. Press Enter at the key password prompt to reuse the store password."
Write-Host ""

& keytool -genkeypair -v -keystore $OutFile -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 -alias $Alias
if ($LASTEXITCODE -ne 0) {
  Write-Host "Error: keytool failed with exit code $LASTEXITCODE." -ForegroundColor Red
  exit $LASTEXITCODE
}

$resolved = (Resolve-Path $OutFile).Path
$base64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($resolved))
$b64File = "keystore-base64.txt"
[IO.File]::WriteAllText((Join-Path (Get-Location) $b64File), $base64, [Text.Encoding]::ASCII)

Write-Host ""
Write-Host "================================================================"
Write-Host "Done! Add these 4 Secrets in GitHub:"
Write-Host "  Repo -> Settings -> Secrets and variables -> Actions"
Write-Host ""
Write-Host "  1) ANDROID_KEYSTORE_BASE64   = full content of $b64File"
Write-Host "  2) ANDROID_KEYSTORE_PASSWORD = password you typed for the keystore"
Write-Host "  3) ANDROID_KEY_ALIAS         = $Alias"
Write-Host "  4) ANDROID_KEY_PASSWORD      = key password (same as store password if you pressed Enter)"
Write-Host ""
Write-Host "IMPORTANT: Keep $OutFile, $b64File and the passwords backed up privately."
Write-Host "Never commit them to Git. Delete $b64File after saving the Secret."
Write-Host "================================================================"
