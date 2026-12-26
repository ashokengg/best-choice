param(
  [string[]]$Paths
)

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
foreach ($p in $Paths) {
  $full = Join-Path (Get-Location) $p
  if (-not (Test-Path $full)) { continue }
  $c = [System.IO.File]::ReadAllText($full)
  $idx = $c.IndexOf('import ')
  if ($idx -gt 0) {
    $c = $c.Substring($idx)
    [System.IO.File]::WriteAllText($full, $c, $utf8NoBom)
    Write-Output "Sanitized: $p"
  }
}
