@echo off
REM DramaHOT scheduled crawl. Called by Windows Task Scheduler every 1-2 hours.
REM Crawls Bing news, duanju007 (Jina render), NRTA, cninfo etc. into the site's external channel.
REM
REM Manual run:  scripts\run-crawl.cmd
REM One source:  scripts\run-crawl.cmd --only=bing-duanju
REM Dry run:     scripts\run-crawl.cmd --dry
REM
REM Exit codes: 0 ok / 2 API offline (skipped) / 1 crawl failed
REM Log: dramahot\logs\crawl.log (appended)
REM
REM NOTE: keep this file ASCII-only. cmd.exe reads it as GBK on a Chinese
REM Windows, so UTF-8 Chinese comments break the batch parser.
REM Dates are printed with wmic-free ISO format: %date% carries a localized
REM weekday ("周四") in GBK, which would mix encodings inside the UTF-8 log.

setlocal

set ROOT=C:\Users\zhiwei.wu\WorkBuddy\spaces\2026_11_18_11-16-45
set NODE=%ROOT%\.runtimes\node-v24.23.0-win-x64\node.exe
set DIR=%ROOT%\dramahot

REM YYYY-MM-DD HH:MM:SS, ASCII only. %date% on this machine is "2026/12/03 周四".
for /f "tokens=1-3 delims=/- " %%a in ("%date%") do set D=%%a-%%b-%%c
set T=%time:~0,8%
set T=%T: =0%
set STAMP=%D% %T%

if not exist "%NODE%" (
  echo [%STAMP%] FAIL: node.exe not found at %NODE%>> "%DIR%\logs\crawl.log"
  exit /b 1
)

cd /d "%DIR%"
if not exist "logs" mkdir "logs"

REM The crawl pushes into /api/ingest/items. Skip when the API is down instead of
REM burning a round; 15s cap so the scheduled task can never hang.
curl -s -o nul --max-time 15 http://127.0.0.1:3001/api/health
if errorlevel 1 (
  echo [%STAMP%] SKIP: API on :3001 not responding>> "logs\crawl.log"
  exit /b 2
)

echo.>> "logs\crawl.log"
echo ===== [%STAMP%] start %* =====>> "logs\crawl.log"
"%NODE%" --env-file=.env scripts\crawl-local-sources.mjs %* >> "logs\crawl.log" 2>&1

if errorlevel 1 (
  echo [%STAMP%] FAIL: crawl exited with code %errorlevel%>> "logs\crawl.log"
  exit /b 1
)

echo [%STAMP%] OK>> "logs\crawl.log"
exit /b 0