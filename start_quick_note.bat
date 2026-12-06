@echo off
cd /d "%~dp0"
echo Starting Quick-Note server...
echo Open http://127.0.0.1:5000 in your browser (press Ctrl+C to stop).
".venv\Scripts\python.exe" app.py
pause
