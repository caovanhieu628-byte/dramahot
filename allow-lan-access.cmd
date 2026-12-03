@echo off
REM ============================================================
REM DramaHOT: allow LAN access to the site on port 3000.
REM
REM Run this ONCE as Administrator (right-click -> Run as administrator).
REM It opens inbound TCP 3000 for the 172.17.x.x LAN only,
REM so colleagues on the same network can open:
REM     http://172.17.71.100:3000
REM
REM The API (3001) and PostgreSQL (5432) stay bound to 127.0.0.1
REM and are NOT exposed by this rule.
REM
REM To undo:  Remove-NetFirewallRule -DisplayName "DramaHOT Web (3000)"
REM
REM NOTE: keep this file ASCII-only, cmd.exe parses it as GBK.
REM ============================================================

net session >nul 2>&1
if errorlevel 1 (
  echo.
  echo [ERROR] Administrator rights required.
  echo         Right-click this file and choose "Run as administrator".
  echo.
  pause
  exit /b 1
)

echo Adding firewall rule: DramaHOT Web (3000) ...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "if (Get-NetFirewallRule -DisplayName 'DramaHOT Web (3000)' -ErrorAction SilentlyContinue) { Remove-NetFirewallRule -DisplayName 'DramaHOT Web (3000)' }; New-NetFirewallRule -DisplayName 'DramaHOT Web (3000)' -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress 172.17.0.0/16 -Action Allow -Profile Domain,Private -Description 'Allow LAN access to the DramaHOT site on port 3000' | Out-Null; Write-Host 'Rule created.'"

if errorlevel 1 (
  echo [ERROR] Failed to create the rule.
  pause
  exit /b 1
)

echo.
echo Done. Colleagues on the same network can now open:
echo     http://172.17.71.100:3000
echo.
pause
