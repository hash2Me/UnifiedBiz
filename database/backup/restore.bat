@echo off
REM UnifiedBiz MySQL 8.0 Restore Script for Windows
REM Usage: restore.bat backups\unifiedbiz_20261201.sql

if "%~1"=="" (
  echo Usage: restore.bat ^<path-to-backup.sql^>
  exit /b 1
)
if not exist "%~1" (
  echo Error: Backup file not found: %~1
  exit /b 1
)

if "%DB_HOST%"=="" set DB_HOST=127.0.0.1
if "%DB_PORT%"=="" set DB_PORT=3306
if "%DB_USER%"=="" set DB_USER=root

echo Restoring UnifiedBiz from %~1 ...
set MYSQL_PWD=%DB_PASSWORD%
mysql --host=%DB_HOST% --port=%DB_PORT% --user=%DB_USER% < "%~1"

if %ERRORLEVEL% NEQ 0 (
  echo Restore failed with exit code %ERRORLEVEL%.
  exit /b %ERRORLEVEL%
)
echo Restore completed successfully.
