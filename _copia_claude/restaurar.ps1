# Restaura las mejoras 3D (interiores, edificios, exterior, agua) si se han perdido.
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$juego = Join-Path (Split-Path -Parent $here) 'juego'
Copy-Item (Join-Path $here 'js\*.js') (Join-Path $juego 'js') -Force
Copy-Item (Join-Path $here 'index.html') (Join-Path $juego 'index.html') -Force
Write-Host 'Restaurado.'
