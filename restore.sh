#!/usr/bin/env bash
# Restore a mimétés backup into a Supabase project.
#   1. Download the backup from GitHub: Actions → Nightly backup → pick a run → Artifacts.
#   2. Run:  bash supabase/restore.sh mimetes-backup-2026-12-01.tgz.gpg "<Session pooler connection string>"
# Use a NEW, empty Supabase project (restoring over a live one would clash with existing rows).
# You need: gpg and psql (PostgreSQL 17 client). You'll be asked for your BACKUP_PASSPHRASE.
set -euo pipefail
file="${1:?backup file (.tgz.gpg)}"; db="${2:?Session pooler connection string}"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
gpg --decrypt "$file" > "$work/b.tgz"
tar -xzf "$work/b.tgz" -C "$work"
sql=$(ls "$work"/mimetes-*.sql); acc=$(ls "$work"/accounts-*.csv)
echo "Restoring $(grep -c '^COPY public\.' "$sql") tables from $(basename "$sql")…"
# Accounts first, so notes keep their authors. People sign in again with the same email.
psql "$db" -v ON_ERROR_STOP=1 -q -c "\copy auth.users(id, email, created_at) from '$acc' csv header"
psql "$db" -v ON_ERROR_STOP=1 -q -c "update auth.users set aud='authenticated', role='authenticated', email_confirmed_at=coalesce(email_confirmed_at, now()), instance_id='00000000-0000-0000-0000-000000000000' where aud is null or aud=''"
psql "$db" -v ON_ERROR_STOP=1 -q -f "$sql"
psql "$db" -v ON_ERROR_STOP=1 -q -f "$(dirname "$0")/schema.sql"
echo "Done. Point config.js at the new project's URL and anon key."
