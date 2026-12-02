#!/usr/bin/env bash
set -euo pipefail

# UnifiedBiz MySQL 8.0 Backup Script (includes tables, views, routines, and triggers)
# Usage: DB_USER=root DB_PASSWORD=secret ./database/backup/backup.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$SCRIPT_DIR/../../backups}"
mkdir -p "$BACKUP_DIR"

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_NAME="${DB_NAME:-unifiedbiz}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/${DB_NAME}_${TIMESTAMP}.sql"

echo "Backing up MySQL database '$DB_NAME' to $OUT_FILE ..."
MYSQL_PWD="${DB_PASSWORD:-}" mysqldump \
  --host="$DB_HOST" \
  --port="$DB_PORT" \
  --user="$DB_USER" \
  --single-transaction \
  --routines \
  --triggers \
  --events \
  --hex-blob \
  --databases "$DB_NAME" > "$OUT_FILE"

echo "Backup completed successfully: $OUT_FILE"
