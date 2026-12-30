# Run from the project with PowerShell 7 before opening a fresh checkout.
# Slice only game tiles from the licensed local sheets. Do not publish the PNGs.
param([string]$Source = (Join-Path $PSScriptRoot '../../素材'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$dest = Join-Path $PSScriptRoot '../assets/ShopTiles'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
function Export-GameTiles([string]$sheet, [hashtable]$rectangles) {
    $image = [System.Drawing.Bitmap]::FromFile((Resolve-Path -LiteralPath (Join-Path $Source $sheet)).Path)
    try {
        foreach ($name in $rectangles.Keys) {
            $x, $y, $width, $height = $rectangles[$name]
            $area = [System.Drawing.Rectangle]::new($x,$y,$width,$height)
            $tile = $image.Clone($area,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
            try { $tile.Save((Join-Path $dest "$name.png"),[System.Drawing.Imaging.ImageFormat]::Png) }
            finally { $tile.Dispose() }
        }
    } finally { $image.Dispose() }
}

Export-GameTiles 'SuperRetroWorld_InteriorPack_Full/atlas_16x.png' @{
    Maple = 0,128,64,16
    Brick = 16,32,16,32
    Window = 226,8,26,15
    Tree = 256,150,16,26
    FruitTree = 272,150,16,26
    Flowers = 288,176,16,16
    Plant = 256,218,16,22
    Welcome = 96,48,32,16
    Cartons = 336,12,32,20
    Desk = 336,76,32,20
}
Export-GameTiles '16x16/Modern_UI_Style_1.png' @{
    Pause = 720,240,16,16
    Play = 720,208,16,16
    Coin = 208,368,16,16
}
foreach ($id in 1,2,5,17) {
    $walk = @{}
    $prefix = if ($id -eq 1) { 'Customer' } else { "Customer${id}_" }
    foreach ($row in 0..3) {
        foreach ($col in 0..2) {
            $walk["$prefix$($row * 3 + $col)"] = ($col * 16), ($row * 20), 16, 20
        }
    }
    Export-GameTiles "SuperRetroWorld_CharacterPack_Full/sprite_split/character_$id/character_${id}_frame16x20.png" $walk
}
