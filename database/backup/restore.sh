#!/usr/bin/env bash
set -euo pipefail

# UnifiedBiz MySQL 8.0 Restore Script
# Usage: DB_USER=root DB_PASSWORD=secret ./database/backup/restore.sh backups/unifiedbiz_20261201.sql

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql>"
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
  echo "Error: Backup file not found: $BACKUP_FILE"
  exit 1
fi

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"

echo "Restoring UnifiedBiz from $BACKUP_FILE ..."
MYSQL_PWD="${DB_PASSWORD:-}" mysql \
  --host="$DB_HOST" \
  --port="$DB_PORT" \
  --user="$DB_USER" < "$BACKUP_FILE"

echo "Restore completed successfully."
