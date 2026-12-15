# Kisan Khata — Hybrid Local-First & Zero-Knowledge Supabase Backend

## Architecture Overview

1. **On-Device Local Database (`IndexedDB`):**
   - All crops, farm input store balances, and income/expense ledger entries live on the customer's device inside IndexedDB (`KisanKhataLocalDB`).
   - The app works 100% offline with zero cloud requirement by default.

2. **Zero-Knowledge Client-Side Encryption (`Web Crypto API`):**
   - Before any data leaves the device, the client derives a 256-bit **AES-GCM** key from the customer's secret passphrase using **PBKDF2-SHA256** (`210,000` iterations, random 128-bit salt).
   - Every vault snapshot and every normalized record (`crop`, `store_item`, `transaction`, `meta`) is encrypted on-device with a fresh 96-bit IV and Additional Authenticated Data (`device_id|schema_version`).
   - **Neither Supabase admins nor the backend can read customer income, expenses, crops, or mandi buyers.**

3. **Cloud Backup & SQL Pump (`Supabase` / `.sql` Export):**
   - **Pump to Supabase:** Calls `POST /rest/v1/rpc/pump_encrypted_backup` to atomically upsert both the encrypted vault (`kisan_encrypted_vaults`) and encrypted row-level records (`kisan_encrypted_records`).
   - **Restore from Supabase:** Calls `POST /rest/v1/rpc/fetch_encrypted_vault` and decrypts locally using the customer's passphrase.
   - **Export SQL:** Generates either a zero-knowledge encrypted `.sql` script (safe for cloud Postgres) or a local plaintext SQL script (for personal device backup).

## Setup Steps

1. Open your Supabase Dashboard → **SQL Editor**.
2. Paste and run [`schema.sql`](./schema.sql).
3. Copy your **Project URL** (`https://<ref>.supabase.co`) and **Anon Public Key** from **Project Settings → API**.
4. In the app's **Backup & Sync** tab (`#backup`), enable Cloud Backup, enter your Supabase URL + Anon Key, choose a strong secret passphrase, and click **Pump Local DB to Supabase**.
