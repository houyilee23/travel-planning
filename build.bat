@echo off
chcp 65001 >nul 2>&1
title 旅遊規劃 - 同步 info.json 到 HTML
cd /d "%~dp0"
python build.py
echo.
echo ============================================================
pause
