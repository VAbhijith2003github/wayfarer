$ErrorActionPreference = 'Stop'

$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path -LiteralPath (Join-Path $sdk 'platforms'))) {
    throw "Android SDK was not found at $sdk. Install the SDK required by Expo SDK 58 using Android Studio, or use the EAS preview build described in README.md."
}

if ($env:JAVA_HOME) {
    $javac = Join-Path $env:JAVA_HOME 'bin\javac.exe'
    if (-not (Test-Path -LiteralPath $javac)) { throw 'JAVA_HOME must point to a JDK installation.' }
} else {
    $javaCommand = Get-Command javac.exe -ErrorAction SilentlyContinue
    if (-not $javaCommand) { throw 'Install JDK 17 and set JAVA_HOME to its installation directory.' }
    $javac = $javaCommand.Source
}
$javaVersion = & $javac -version
if ($LASTEXITCODE -ne 0 -or $javaVersion -notmatch '^javac 17(?:[.\s]|$)') {
    throw "Set JAVA_HOME to JDK 17. Detected: $javaVersion"
}

$previousAndroidHome = $env:ANDROID_HOME
try {
    $env:ANDROID_HOME = $sdk
    Push-Location -LiteralPath $PSScriptRoot
    try {
        if (Test-Path -LiteralPath 'package-lock.json') { npm.cmd ci } else { npm.cmd install }
        if ($LASTEXITCODE -ne 0) { throw 'npm could not install the mobile dependencies.' }

        if (-not (Test-Path -LiteralPath 'android\gradlew.bat')) {
            npx.cmd expo prebuild --platform android --no-install
            if ($LASTEXITCODE -ne 0) { throw 'Expo could not generate the Android project.' }
        }

        Push-Location -LiteralPath 'android'
        try {
            & '.\gradlew.bat' ':app:assembleRelease'
            if ($LASTEXITCODE -ne 0) { throw 'Gradle could not build the Android APK.' }
        } finally {
            Pop-Location
        }
        $apk = Get-Item -LiteralPath 'android\app\build\outputs\apk\release\app-release.apk'
        $apk.FullName
    } finally {
        Pop-Location
    }
} finally {
    $env:ANDROID_HOME = $previousAndroidHome
}
