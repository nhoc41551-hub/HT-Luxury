param([string]$BackendUrl, [string]$FrontendOrigin = 'https://nhoc41551-hub.github.io')
$ErrorActionPreference = 'Stop'
$taskPreviousLocation = Get-Location
$taskPreviousElectron = $env:ELECTRON_RUN_AS_NODE
try {
    Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
    Write-Host 'TH LUXSURY - KET NOI WEBSITE VA MAY CHU'
    Write-Host 'Can URL backend Node/HTTPS, khong phai URL GitHub Pages.'
    Write-Host 'Chua co backend? Mo: https://render.com/deploy?repo=https://github.com/nhoc41551-hub/HT-Luxury'
    Write-Host 'Cau hinh Render dung may chu va o dia tra phi; xem chi phi truoc khi trien khai.'
    if (-not $BackendUrl) { $BackendUrl = Read-Host 'Nhap URL backend (vd https://ten-shop.onrender.com)' }
    if (-not $BackendUrl.Trim()) { throw 'Chua nhap URL backend. Khong thay doi cau hinh.' }
    $taskNode = Get-Command node -ErrorAction SilentlyContinue
    if ($taskNode) {
        $taskRuntime = $taskNode.Source
    } else {
        $taskRuntime = Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\Code.exe'
        if (-not (Test-Path -LiteralPath $taskRuntime)) { throw 'Can Node.js 24 hoac VS Code de chay lenh.' }
        $env:ELECTRON_RUN_AS_NODE = '1'
    }
    # Pass URLs as arguments, never interpolate user input into a shell command.
    $taskStart = New-Object System.Diagnostics.ProcessStartInfo
    $taskStart.FileName = $taskRuntime
    $taskArguments = @('server/configure-connection.mjs', $BackendUrl, $FrontendOrigin)
    foreach ($taskArgument in $taskArguments) {
        if ($taskArgument.Contains('"') -or $taskArgument.Contains("`r") -or $taskArgument.Contains("`n")) { throw 'URL khong hop le.' }
    }
    $taskStart.Arguments = ($taskArguments | ForEach-Object { '"' + $_.TrimEnd('\') + '"' }) -join ' '
    $taskStart.UseShellExecute = $false
    $taskProcess = [System.Diagnostics.Process]::Start($taskStart)
    $taskProcess.WaitForExit()
    if ($taskProcess.ExitCode -ne 0) { throw 'Chua ket noi duoc. Doc thong bao o tren; cau hinh cu duoc giu khi kiem tra that bai.' }
    Write-Host 'Da ket noi. Day thay doi len GitHub bang Source Control > Commit > Sync Changes.'
    Write-Host 'GitHub Actions tu build public-site; khong can chep thu cong hay mo may chu local.'
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    Set-Location -LiteralPath $taskPreviousLocation
    $env:ELECTRON_RUN_AS_NODE = $taskPreviousElectron
}
