$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$taskProjectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskEnvFile=Join-Path $taskProjectRoot '.env'
Write-Host 'TH LUXSURY - KET NOI GMAIL' -ForegroundColor Cyan
Write-Host 'Tai khoan: nhoc41551@gmail.com'
Write-Host 'Tao mat khau ung dung trong Google Account > Bao mat (can xac minh 2 buoc).'
Write-Host 'Chi nhap mat khau ung dung 16 ky tu; KHONG nhap mat khau Gmail thong thuong.'
$taskSecurePassword=Read-Host 'Mat khau ung dung (ky tu se duoc an)' -AsSecureString
$taskPointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($taskSecurePassword)
try {
  $taskPassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($taskPointer) -replace '\s',''
  if($taskPassword -notmatch '^[A-Za-z0-9]{16}$'){throw 'Can mat khau ung dung 16 ky tu. Chua luu thay doi.'}
  $taskLines=if(Test-Path -LiteralPath $taskEnvFile){[IO.File]::ReadAllLines($taskEnvFile) | Where-Object {$_ -notmatch '^\s*GMAIL_(USER|APP_PASSWORD)\s*='}}else{@()}
  $taskNewLines=@($taskLines)+@('GMAIL_USER=nhoc41551@gmail.com',('GMAIL_APP_PASSWORD='+$taskPassword))
  [IO.File]::WriteAllLines($taskEnvFile,$taskNewLines,[Text.UTF8Encoding]::new($false))
  Write-Host 'Da luu cau hinh rieng tren may. Khong chia se tep .env.' -ForegroundColor Green
  Write-Host 'May chu dang chay se tu nap cau hinh email. Vao Quan tri > Email & thong bao de gui thu kiem tra.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($taskPointer)
  Remove-Variable taskPassword,taskNewLines -ErrorAction SilentlyContinue
  $taskSecurePassword.Dispose()
}
