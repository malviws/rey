@echo off
rem Starts Rey and opens it in the browser. Rey runs as long as this window stays open.
title Rey
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo Rey needs Node.js. Install it from https://nodejs.org, then start this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First start: installing what Rey needs. This can take a few minutes.
  call npm install --no-fund --no-audit
  if errorlevel 1 (
    echo The installation did not work. Check your internet connection and start this file again.
    if exist node_modules rmdir /s /q node_modules
    pause
    exit /b 1
  )
)
if not defined REY_OPEN set REY_OPEN=1
echo Rey opens in your browser in a moment. Leave this window open, closing it stops Rey.
call npm start
pause
