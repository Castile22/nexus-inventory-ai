@echo off
REM ============================================================
REM  NexusInventory AI - OFFLINE LAUNCHER
REM ------------------------------------------------------------
REM  Double-click this file to start the whole system.
REM
REM  * No internet needed.
REM  * No Node.js installation needed - uses the portable Node
REM    bundled in .\runtime\node.exe
REM  * Serves BOTH the API and the UI from one process, so
REM    everything is at:  http://localhost:3001
REM
REM  Click STOP or close this window to shut the system down.
REM ============================================================

setlocal
cd /d "%~dp0"

set "PORT=3001"
set "NODE_EXE=%~dp0runtime\node.exe"
set "TSX_CLI=%~dp0node_modules\tsx\dist\cli.mjs"
set "URL=http://localhost:%PORT%"

echo.
echo   ============================================
echo    NexusInventory AI - starting (offline mode)
echo   ============================================
echo.

REM --- Sanity checks with clear messages -------------------
if not exist "%NODE_EXE%" goto :missing_node
if not exist "%TSX_CLI%" goto :missing_deps
if not exist "%~dp0dist\index.html" goto :missing_build
if not exist "%~dp0data\nexus_inventory.db" goto :seednote

:run
REM --- Best-effort LAN IP for the phone scanner -------------
set "LANIP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address" ^| findstr /v "127.0.0.1"') do if not defined LANIP set "LANIP=%%a"
if defined LANIP set "LANIP=%LANIP: =%"

REM --- Open the firewall for the HTTPS scan port (needs admin; ignore failure)
netsh advfirewall firewall add rule name="Nexus Phone Scan 3443" dir=in action=allow protocol=TCP localport=3443 >nul 2>&1

if not exist "%~dp0dist\scan.html" (
  echo   [warn] dist\scan.html is missing - run "npm run build" again.
  echo          Phone scanning will not work until it exists.
  echo.
)

echo   [1/2] Starting server on port %PORT% ...
echo   [2/2] Opening %URL% in your browser ...
echo.
echo   ------------------------------------------------
echo    Admin   :  %URL%
echo    Cashier :  %URL%/cashier
if defined LANIP (
  echo    Phone   :  https://%LANIP%:3443
  echo    Tablet  :  https://%LANIP%:3443/cashier
  echo.
  echo    Phone steps:
  echo      1. Connect the phone to the SAME Wi-Fi / hotspot
  echo      2. Open the Phone URL
  echo      3. Tap "Advanced" then "Proceed" ^(self-signed cert^)
  echo      4. Allow camera access
) else (
  echo    Phone   :  no LAN IP found - connect Wi-Fi or start a hotspot
)
echo.
echo    Press Ctrl+C ^(or close this window^) to STOP.
echo   ------------------------------------------------
echo.

REM --- Give the server a moment, then open the browser -----
start "" powershell -NoProfile -Command ^
  "$m=$false; for($i=0;$i -lt 40;$i++){ try{ $r=Invoke-WebRequest '%URL%/api/health' -UseBasicParsing -TimeoutSec 2; if($r.StatusCode -eq 200){$m=$true;break} }catch{ Start-Sleep -Milliseconds 500 } }; if($m){ Start-Process '%URL%' }"

REM --- Run the app with the bundled portable Node -----------
"%NODE_EXE%" "%TSX_CLI%" server/index.ts

echo.
echo   Server stopped.
pause
exit /b 0

:missing_node
echo   [ERROR] Portable Node not found:
echo           %NODE_EXE%
echo.
echo   It should ship inside the "runtime" folder.
echo   Re-copy the full project folder and try again.
echo.
pause
exit /b 1

:missing_deps
echo   [ERROR] Dependencies not found: node_modules\tsx
echo.
echo   Copy the ENTIRE project folder (it must include
echo   "node_modules"). No internet is required to restore it.
echo.
pause
exit /b 1

:missing_build
echo   [ERROR] Built UI not found: dist\index.html
echo.
echo   Run "npm run build" once (with internet) to create it,
echo   then re-copy the folder to the presentation machine.
echo.
pause
exit /b 1

:seednote
echo   [note] No database found - a fresh demo dataset will be
echo         created automatically on first run.
echo.
goto :run
