# Testa spelet på den här datorn utan att ladda upp något.
# Startar en liten webbserver som bara den här datorn når (127.0.0.1) och öppnar
# spelet i webbläsaren. Stäng fönstret för att stoppa servern.
# Behövs för att webbläsare inte laddar spelets bilder direkt från filen.
$rot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$typer = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8';
            '.css' = 'text/css; charset=utf-8'; '.png' = 'image/png' }
$lyssnare = $null
foreach ($port in 8000..8010) {             # ta nästa lediga port om 8000 är upptagen
  try {
    $lyssnare = [System.Net.HttpListener]::new()
    $lyssnare.Prefixes.Add("http://127.0.0.1:$port/"); $lyssnare.Start(); break
  } catch { $lyssnare = $null }
}
if (-not $lyssnare) { Write-Host 'Hittade ingen ledig port mellan 8000 och 8010.'; Read-Host 'Tryck Enter för att stänga'; exit 1 }
$adress = "http://127.0.0.1:$port/"
Write-Host "pixelpiste2d körs på $adress"
Write-Host 'Ladda om sidan i webbläsaren när du har ändrat något.'
Write-Host 'Stäng det här fönstret när du är klar.'
Start-Process $adress
while ($lyssnare.IsListening) {
  $k = $lyssnare.GetContext()
  $sokvag = $k.Request.Url.AbsolutePath; if ($sokvag -eq '/') { $sokvag = '/index.html' }
  $fil = [System.IO.Path]::GetFullPath((Join-Path $rot ([Uri]::UnescapeDataString($sokvag.TrimStart('/')))))
  # bara filer inne i spelmappen
  if ($fil.StartsWith($rot) -and (Test-Path $fil -PathType Leaf)) {
    $data = [System.IO.File]::ReadAllBytes($fil); $typ = $typer[[System.IO.Path]::GetExtension($fil).ToLower()]
    $k.Response.ContentType = $(if ($typ) { $typ } else { 'application/octet-stream' })
    $k.Response.Headers.Add('Cache-Control', 'no-store')   # visa alltid senaste versionen
    $k.Response.OutputStream.Write($data, 0, $data.Length)
  } else { $k.Response.StatusCode = 404 }
  $k.Response.Close()
}
