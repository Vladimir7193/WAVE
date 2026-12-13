@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Bybit Wave Scanner
pushd "%~dp0"
if exist "server.mjs" goto located
if exist "waves\server.mjs" (
  cd waves
  goto located
)
echo ERROR: Put this BAT inside the extracted waves folder.
echo Extract the entire ZIP first. Do not run inside the ZIP.
goto failed

:located
echo [1/4] Checking Node.js 22.9 or newer...
call :refreshpath
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22 || (v[0]===22 && v[1]>=9)?0:1)" >nul 2>&1
if not errorlevel 1 goto nodeok
where winget >nul 2>&1
if errorlevel 1 (
  echo Node.js is missing or too old. Install Node.js LTS from https://nodejs.org/
  echo Then close this window and run this BAT again.
  start "" "https://nodejs.org/en/download"
  goto failed
)
echo Node.js LTS installation may ask for Windows permission.
winget install --id OpenJS.NodeJS.LTS --exact --source winget
call :refreshpath
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22 || (v[0]===22 && v[1]>=9)?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Please close this window and run the BAT again after installing Node.js LTS.
  goto failed
)
:nodeok
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm.cmd not found. Repair the Node.js LTS installation.
  goto failed
)
echo [2/4] Installing dependencies from package-lock.json...
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto failed
echo [3/4] Preparing settings...
if exist ".env" goto envready
if not exist ".env.example" goto failed
copy /y ".env.example" ".env" >nul
if errorlevel 1 goto failed
:envready
set "SCANNER_PORT="
for /f "delims=" %%P in ('node --env-file-if-exists=.env -p "Number(process.env.PORT || 8787)"') do set "SCANNER_PORT=%%P"
if not defined SCANNER_PORT goto failed
node -e "const p=Number(process.argv[1]);process.exit(Number.isInteger(p)&&p>0&&p<65536?0:1)" "%SCANNER_PORT%"
if errorlevel 1 goto failed
echo [4/4] Starting http://127.0.0.1:%SCANNER_PORT%
echo Keep this window open. To stop, press Ctrl+C.
echo Telegram is OFF in a new .env. Existing settings are not changed.
echo If Bybit returns HTTP 403, check service availability in your region.
start "" /b powershell.exe -NoProfile -Command "$u='http://127.0.0.1:%SCANNER_PORT%'; for($i=0;$i -lt 60;$i++){try{$r=Invoke-WebRequest -UseBasicParsing -Uri $u -TimeoutSec 1; if($r.StatusCode -eq 200){Start-Process $u; exit}}catch{}; Start-Sleep -Seconds 1}"
call npm.cmd start
if errorlevel 1 goto failed
goto done

:refreshpath
set "PATH=%ProgramFiles%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%PATH%"
exit /b 0

:failed
echo.
echo Setup or start did not finish. Read the error above.
echo Do not share your .env file: it may contain secret tokens.
pause
popd
exit /b 1

:done
popd
pause
endlocal
