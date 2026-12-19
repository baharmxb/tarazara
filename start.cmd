@echo off
setlocal
echo Tarazara: open http://127.0.0.1:4173 in your browser.
node "%~dp0server.mjs"
if errorlevel 1 pause
