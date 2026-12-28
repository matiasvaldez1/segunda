# Sirve esta carpeta en http://localhost y abre el navegador. No instala nada ni necesita permisos de administrador.
param([switch]$SinNavegador)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\') + '\'
$base = '/segunda/'
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.png' = 'image/png'; '.ico' = 'image/x-icon'; '.ttf' = 'font/ttf'
}

function Open-App($url) { if (-not $SinNavegador) { Start-Process $url } }

function Test-App($url) {
  try { (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).Content -match '<title>segunda\.</title>' } catch { $false }
}

$listener = $null
foreach ($port in 8123..8132) {
  $url = "http://localhost:$port$base"
  $try = New-Object Net.HttpListener
  $try.Prefixes.Add("http://localhost:$port/")
  try { $try.Start(); $listener = $try; break } catch {
    if (Test-App $url) {
      Write-Host "`n  segunda. ya estaba abierta en $url"
      Open-App $url
      exit 0
    }
  }
}
if (-not $listener) {
  Write-Host "`n  No hay ningún puerto libre entre 8123 y 8132. Reiniciá la compu y probá de nuevo."
  exit 1
}

Write-Host "`n  segunda. está abierta en $url"
Write-Host "  Dejá esta ventana abierta mientras la usás. Para cerrarla, cerrá la ventana."
Write-Host "  Las calles del mapa necesitan internet. Lo demás anda sin conexión.`n"
Open-App $url

while ($listener.IsListening) {
  $wait = $listener.GetContextAsync()
  while (-not $wait.Wait(250)) { }
  $response = $wait.Result.Response
  try {
    $path = [Uri]::UnescapeDataString($wait.Result.Request.Url.AbsolutePath)
    if (-not $path.StartsWith($base)) {
      $response.Redirect($base)
      continue
    }
    $file = [IO.Path]::GetFullPath((Join-Path $root $path.Substring($base.Length)))
    if (-not $file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) {
      # Una pantalla de la app, y no un archivo que falta.
      if ([IO.Path]::GetExtension($path)) { $response.StatusCode = 404; continue }
      $file = $root + 'index.html'
    }
    $type = $types[[IO.Path]::GetExtension($file).ToLower()]
    $response.ContentType = if ($type) { $type } else { 'application/octet-stream' }
    $response.Headers.Add('Cache-Control', 'no-cache')
    $bytes = [IO.File]::ReadAllBytes($file)
    $response.ContentLength64 = $bytes.Length
    if ($wait.Result.Request.HttpMethod -ne 'HEAD') { $response.OutputStream.Write($bytes, 0, $bytes.Length) }
  } catch {
    # El navegador cortó el pedido: se atiende el siguiente.
  } finally {
    try { $response.Close() } catch { }
  }
}
