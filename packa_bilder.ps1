# Samlar alla spelets bilder i en enda fil, bilder.json, så att den publicerade sidan
# laddar snabbt. Bilderna ändras inte: filen innehåller exakt samma PNG-data (base64).
# Kör den varje gång en bild har lagts till eller ändrats, innan spelet läggs ut.
$rot = $PSScriptRoot
$rader = Get-ChildItem (Join-Path $rot 'bilder') -Recurse -Filter *.png | ForEach-Object {
  $namn = $_.FullName.Substring($rot.Length + 1).Replace('\', '/')
  # gamla bilder och förhandsbilder är inte med i spelet (se .gitignore)
  if ($namn -notmatch '^bilder/([^/]+_gammal|exempel_dygn)/') {
    '"' + $namn + '":"' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName)) + '"'
  }
} | Sort-Object
[IO.File]::WriteAllText((Join-Path $rot 'bilder.json'), "{`n" + ($rader -join ",`n") + "`n}`n")
Write-Host "$(@($rader).Count) bilder i bilder.json"
