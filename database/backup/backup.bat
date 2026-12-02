@echo off
REM UnifiedBiz MySQL 8.0 Backup Script for Windows
REM Set DB_USER and DB_PASSWORD in environment before running.

if "%DB_HOST%"=="" set DB_HOST=127.0.0.1
if "%DB_PORT%"=="" set DB_PORT=3306
if "%DB_USER%"=="" set DB_USER=root
if "%DB_NAME%"=="" set DB_NAME=unifiedbiz

set BACKUP_DIR=%~dp0..\..\backups
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

for /f "tokens=1-4 delims=/ " %%a in ('date /t') do set D=%%d%%b%%c
set OUT_FILE=%BACKUP_DIR%\%DB_NAME%_%D%.sql

echo Backing up %DB_NAME% to %OUT_FILE% ...
set MYSQL_PWD=%DB_PASSWORD%
mysqldump --host=%DB_HOST% --port=%DB_PORT% --user=%DB_USER% --single-transaction --routines --triggers --events --hex-blob --databases %DB_NAME% > "%OUT_FILE%"

if %ERRORLEVEL% NEQ 0 (
  echo Backup failed with exit code %ERRORLEVEL%.
  exit /b %ERRORLEVEL%
)
echo Backup completed: %OUT_FILE%
