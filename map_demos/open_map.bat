@echo off
start "" /b python -m http.server 8765 --bind 127.0.0.1 --directory "%~dp0.."
timeout /t 1 >nul
start "" "http://127.0.0.1:8765/map_demos/map3d_full.html"
