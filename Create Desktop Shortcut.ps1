$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath("Desktop")) "Meadow.lnk"))
$lnk.TargetPath = Join-Path $dir "node_modules\electron\dist\electron.exe"
$lnk.Arguments = "`"$dir`""
$lnk.WorkingDirectory = $dir
$lnk.Description = "Meadow practice app"
$lnk.Save()
Write-Host "Created a Meadow shortcut on your desktop."
