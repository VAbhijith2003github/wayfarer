$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root 'store/Assets'
$iconDirectory = Join-Path $root 'src/assets/icons'
$background = [System.Drawing.Color]::FromArgb(41, 57, 79) # User-supplied #29394F.

function Add-Background([string]$source, [string]$destination) {
  $inputStream = [System.IO.MemoryStream]::new([System.IO.File]::ReadAllBytes($source))
  $image = [System.Drawing.Image]::FromStream($inputStream)
  try {
    $bitmap = [System.Drawing.Bitmap]::new($image.Width, $image.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.Clear($background)
        $graphics.DrawImage($image, 0, 0, $image.Width, $image.Height)
      } finally { $graphics.Dispose() }
      $temporary = $destination + '.tmp.png'
      if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
      $bitmap.Save($temporary, [System.Drawing.Imaging.ImageFormat]::Png)
      Copy-Item -LiteralPath $temporary -Destination $destination -Force
      Remove-Item -LiteralPath $temporary
    } finally { $bitmap.Dispose() }
  } finally { $image.Dispose(); $inputStream.Dispose() }
}

function Write-Icon([string]$destination, [string[]]$frames) {
  $stream = [System.IO.File]::Create($destination)
  $writer = [System.IO.BinaryWriter]::new($stream)
  try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$frames.Count)
    $offset = 6 + 16 * $frames.Count
    $images = @($frames | ForEach-Object { ,([System.IO.File]::ReadAllBytes($_)) })
    foreach ($index in 0..($frames.Count - 1)) {
      $image = [System.Drawing.Image]::FromFile($frames[$index])
      try { $size = $image.Width } finally { $image.Dispose() }
      if ($size -gt 256) { throw "Icon frame is too large: $($frames[$index])" }
      $writer.Write([byte]($size % 256))
      $writer.Write([byte]($size % 256))
      $writer.Write([byte]0)
      $writer.Write([byte]0)
      $writer.Write([uint16]1)
      $writer.Write([uint16]32)
      $writer.Write([uint32]$images[$index].Length)
      $writer.Write([uint32]$offset)
      $offset += $images[$index].Length
    }
    foreach ($image in $images) { $writer.Write([byte[]]$image) }
  } finally { $writer.Dispose() }
}

# These images are the Windows app icon and Store artwork, not the SVG mark used in the app UI.
$artwork = Get-ChildItem -LiteralPath $assets -File -Filter '*.png' |
  Where-Object { $_.Name -notmatch '^AppList\.targetsize-.*_altform-' -and $_.Name -notlike '*.tmp.png' }
foreach ($file in $artwork) { Add-Background $file.FullName $file.FullName }

$sizes = @(16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256)
foreach ($size in $sizes) {
  $base = Join-Path $assets "AppList.targetsize-$size.png"
  if (-not (Test-Path -LiteralPath $base)) { throw "Missing app icon at $size px" }
  foreach ($variant in @('unplated', 'lightunplated')) {
    Copy-Item -LiteralPath $base -Destination (Join-Path $assets "AppList.targetsize-${size}_altform-$variant.png") -Force
  }
}

$sourcePng = Join-Path $iconDirectory 'wayfarer.png'
Add-Background $sourcePng $sourcePng
$frames = @(16, 24, 32, 48, 64, 96, 256) | ForEach-Object { Join-Path $assets "AppList.targetsize-$_.png" }
$icon = Join-Path $iconDirectory 'wayfarer-diamond-tick.ico'
Write-Icon $icon $frames
Copy-Item -LiteralPath $icon -Destination (Join-Path $iconDirectory 'wayfarer.ico') -Force
Copy-Item -LiteralPath $icon -Destination (Join-Path $assets 'app.ico') -Force
Write-Host 'Built opaque Wayfarer icon assets on #29394F for light and dark Windows themes.'
