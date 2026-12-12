# Servidor web local muy simple para probar la app en el ordenador.
# Uso (desde la carpeta app/): powershell -NoProfile -ExecutionPolicy Bypass -File herramientas\servidor.ps1 -Root . -Port 8123
param(
  [string]$Root = '.',
  [int]$Port = 8123,
  [string]$OutDir = ''
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path $Root).Path.TrimEnd('\')
if (-not $OutDir) { $OutDir = Join-Path $Root 'herramientas\salida' }
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force $OutDir | Out-Null }

$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.webmanifest' = 'application/manifest+json'
  '.pdf' = 'application/pdf'; '.png' = 'image/png'; '.svg' = 'image/svg+xml'
  '.ico' = 'image/x-icon'; '.txt' = 'text/plain; charset=utf-8'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Servidor en http://localhost:$Port/ sirviendo $Root"

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request
  $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
    $res.Headers.Add('Cache-Control', 'no-store')
    if ($req.HttpMethod -eq 'POST' -and $path -eq '/__guardar') {
      # Solo para las herramientas de extraccion: guarda el cuerpo en OutDir
      $name = $req.QueryString['nombre']
      if ($name -notmatch '^[\w\.\-]+$') { throw 'nombre no valido' }
      $fs = [IO.File]::Create((Join-Path $OutDir $name))
      $req.InputStream.CopyTo($fs)
      $fs.Close()
      $bytes = [Text.Encoding]::UTF8.GetBytes('ok')
      $res.ContentType = 'text/plain'
    } else {
      $rel = $path.TrimStart('/') -replace '/', '\'
      $full = [IO.Path]::GetFullPath((Join-Path $Root $rel))
      if (-not $full.StartsWith($Root)) { throw 'ruta no permitida' }
      if (Test-Path $full -PathType Container) { $full = Join-Path $full 'index.html' }
      if (Test-Path $full -PathType Leaf) {
        $bytes = [IO.File]::ReadAllBytes($full)
        $ext = [IO.Path]::GetExtension($full).ToLower()
        if ($mime.ContainsKey($ext)) { $res.ContentType = $mime[$ext] } else { $res.ContentType = 'application/octet-stream' }
      } else {
        $res.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes('No encontrado')
      }
    }
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } catch {
    try {
      $res.StatusCode = 500
      $b = [Text.Encoding]::UTF8.GetBytes("Error: $_")
      $res.OutputStream.Write($b, 0, $b.Length)
    } catch {}
  } finally {
    $res.Close()
  }
}
