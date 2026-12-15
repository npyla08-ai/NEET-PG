@echo off
setlocal
cd /d "%~dp0"
echo PG Notebook - real React application verification
where python >nul 2>nul
if errorlevel 1 (
  echo Python is not available. Install Python 3 and try again.
  pause
  exit /b 1
)
python -m pip show playwright >nul 2>nul
if errorlevel 1 (
  echo Installing browser test tool...
  python -m pip install playwright
  if errorlevel 1 goto :fail
)
python -m playwright install chromium
if errorlevel 1 goto :fail
set "TEST_SCRIPT=frontend\scripts\test-react-browser.py"
if not exist "%TEST_SCRIPT%" set "TEST_SCRIPT=app\scripts\test-react-browser.py"
if not exist "%TEST_SCRIPT%" (
  echo Browser test script not found in frontend\scripts or app\scripts.
  goto :fail
)
python "%TEST_SCRIPT%"
if errorlevel 1 goto :fail
echo.
echo Browser verification PASSED.
pause
exit /b 0
:fail
echo.
echo Browser verification FAILED. Please copy this terminal output.
pause
exit /b 1
