@echo off
chcp 65001 >nul 2>&1
title 旅遊規劃 - 本機網站
cd /d "%~dp0"

set PORT=8765
set URL=http://localhost:%PORT%/index.html

echo ============================================================
echo   旅遊規劃 本機網站
echo ============================================================
echo.
echo   資料夾:%CD%
echo   Port :%PORT%
echo.
echo ------------------------------------------------------------
echo [1/2] 檢查 Python 是否可用
echo ------------------------------------------------------------
python --version
if errorlevel 1 (
    echo.
    echo [X] Python 執行失敗。可能原因:
    echo     - Python 未安裝 ^(至 https://python.org 下載^)
    echo     - Microsoft Store 的 python.exe 是 stub,尚未真正安裝
    echo.
    echo 請按任意鍵關閉視窗。
    pause >nul
    exit /b 1
)

echo.
echo ------------------------------------------------------------
echo [2/2] 啟動 HTTP Server(不要關這個視窗!)
echo ------------------------------------------------------------
echo.
echo   ==^> 請在瀏覽器打開:%URL%
echo.
echo   要停止 server,關閉此視窗即可。
echo.

python -m http.server %PORT%

echo.
echo Server 已停止。按任意鍵關閉。
pause >nul
