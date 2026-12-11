[CmdletBinding(SupportsShouldProcess)]
param(
    [string]$WowPath,
    [switch]$Pull
)

$ErrorActionPreference = 'Stop'
$addon = 'ForeverBossBars'
$files = @('BarrowDeeps.lua', 'Engine.lua', 'View.lua', 'Core.lua', 'README.md', 'ForeverBossBars.toc')

if ($Pull -and $PSCmdlet.ShouldProcess($PSScriptRoot, 'Pull the current Git branch (fast-forward only)')) {
    & git -C $PSScriptRoot pull --ff-only
    if ($LASTEXITCODE -ne 0) { throw 'Git update failed. No game files were changed.' }
}

function Find-ForeverRoot([string]$Path) {
    if (-not $Path) { return }
    $candidate = Get-Item -LiteralPath $Path -ErrorAction SilentlyContinue
    if (-not $candidate) { return }
    if (-not $candidate.PSIsContainer) { $candidate = $candidate.Directory }
    while ($candidate -and $candidate.Name -ne '_forever_') {
        $child = Get-Item -LiteralPath (Join-Path $candidate.FullName '_forever_') -ErrorAction SilentlyContinue
        if ($child -and $child.PSIsContainer) { $candidate = $child; break }
        $candidate = $candidate.Parent
    }
    if ($candidate -and (Test-Path -LiteralPath (Join-Path $candidate.FullName 'Wow.exe') -PathType Leaf)) {
        return $candidate.FullName
    }
}

function Assert-LocalItem([string]$Path, [bool]$Directory) {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if ($item -and ($item.PSIsContainer -ne $Directory -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint))) {
        throw "Unexpected file type or redirect: $Path"
    }
}

function Get-AddonVersion([string]$Path) {
    $line = Select-String -LiteralPath $Path -Pattern '^## Version:\s*([0-9.]+)\s*$' | Select-Object -First 1
    if (-not $line) { throw "Cannot verify the addon version in $Path" }
    return [version]($line.Matches[0].Groups[1].Value)
}

$source = Join-Path $PSScriptRoot $addon
Assert-LocalItem $source $true
foreach ($name in $files) {
    $path = Join-Path $source $name
    Assert-LocalItem $path $false
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing release file: $path" }
}
$release = Get-AddonVersion (Join-Path $source "$addon.toc")

if ($WowPath) {
    $forever = Find-ForeverRoot $WowPath
    if (-not $forever) { throw "Cannot find _forever_\Wow.exe at $WowPath" }
} else {
    $running = @(Get-Process -Name 'Wow' -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -and (Split-Path -Leaf (Split-Path -Parent $_.Path)) -eq '_forever_' } |
        ForEach-Object { Find-ForeverRoot $_.Path } | Sort-Object -Unique)
    if ($running.Count -gt 0) {
        $candidates = $running
    } else {
        $paths = @(
            foreach ($key in @('HKLM:\SOFTWARE\WOW6432Node','HKLM:\SOFTWARE','HKCU:\SOFTWARE')) {
                $p = Get-ItemProperty -LiteralPath "$key\Blizzard Entertainment\World of Warcraft" -ErrorAction SilentlyContinue
                if ($p) { $p.InstallPath }
            }
            foreach ($drive in (Get-PSDrive -PSProvider FileSystem)) {
                foreach ($relative in @('World of Warcraft','Games\World of Warcraft','Program Files\World of Warcraft',
                    'Program Files (x86)\World of Warcraft','NetEase\World of Warcraft')) {
                    Join-Path $drive.Root $relative
                }
            }
        )
        $candidates = @($paths | ForEach-Object { Find-ForeverRoot $_ } | Sort-Object -Unique)
    }
    if ($candidates.Count -ne 1) {
        if ($candidates.Count -gt 1) { Write-Host ($candidates -join [Environment]::NewLine) }
        throw 'Cannot select one WoW Forever install. Supply -WowPath with the World of Warcraft folder.'
    }
    $forever = $candidates[0]
}

$interface = Join-Path $forever 'Interface'
$addons = Join-Path $interface 'AddOns'
$target = Join-Path $addons $addon
foreach ($dir in @($forever, $interface, $addons, $target)) { Assert-LocalItem $dir $true }
foreach ($name in $files) { Assert-LocalItem (Join-Path $target $name) $false }

$toc = Join-Path $target "$addon.toc"
if ((Test-Path -LiteralPath $toc -PathType Leaf) -and (Get-AddonVersion $toc) -gt $release) {
    throw 'The installed addon is newer than this checkout. Refusing to downgrade.'
}

$changes = @(foreach ($name in $files) {
    $old = Join-Path $target $name
    $hash = (Get-FileHash -LiteralPath (Join-Path $source $name)).Hash
    $oldHash = if (Test-Path -LiteralPath $old -PathType Leaf) { (Get-FileHash -LiteralPath $old).Hash }
    if ($hash -ne $oldHash) { [pscustomobject]@{ Name = $name; Hash = $hash; OldHash = $oldHash } }
})
if ($changes.Count -eq 0) { Write-Host "$addon $release is already up to date at $target"; return }
if (-not $PSCmdlet.ShouldProcess($target, "Install $addon $release")) { return }

$existing = @($changes | Where-Object OldHash)
if ($existing.Count -gt 0) {
    $tag = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')
    $backup = Join-Path $env:LOCALAPPDATA "$addon\backups\$tag"
    New-Item -ItemType Directory -Path $backup | Out-Null
    foreach ($file in $existing) {
        $saved = Join-Path $backup $file.Name
        Copy-Item -LiteralPath (Join-Path $target $file.Name) -Destination $saved
        if ((Get-FileHash -LiteralPath $saved).Hash -ne $file.OldHash) { throw "Backup mismatch: $saved" }
    }
    Write-Host "Old files backed up to $backup"
}

New-Item -ItemType Directory -Path $target -Force | Out-Null
foreach ($file in $changes) {
    $destination = Join-Path $target $file.Name
    Copy-Item -LiteralPath (Join-Path $source $file.Name) -Destination $destination -Force
    if ((Get-FileHash -LiteralPath $destination).Hash -ne $file.Hash) { throw "Install mismatch: $destination" }
}
Write-Host "Installed $addon $release to $target"
Write-Host 'Restart WoW after the first installation. For updates, /reload out of combat.'
