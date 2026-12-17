/* ==========================================================================
   Kisan Khata (FarmLedger) — Hybrid Cloud Sync (Supabase) & SQL Pump Engine
   Pumps AES-256-GCM encrypted local IndexedDB data into Supabase or .SQL files.
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  const CFG_KEY = 'kisan_khata_cloud_cfg_v2';

  function loadConfig() {
    const defaults = {
      cloudBackupEnabled: false,
      supabaseUrl: '',
      supabaseAnonKey: '',
      authJwt: '',
      lastSyncAt: null,
      lastSyncStatus: 'Local Only',
      lastSyncRecords: 0,
      lastEnvelopePreview: null
    };
    try {
      const raw = global.localStorage.getItem(CFG_KEY);
      if (raw) return Object.assign(defaults, JSON.parse(raw));
    } catch (_) {}
    return defaults;
  }

  function sqlEscape(str) {
    return "'" + String(str == null ? '' : str).replace(/'/g, "''") + "'";
  }

  function downloadTextFile(filename, content, mime = 'text/sql;charset=utf-8') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const syncEngine = {
    config: loadConfig(),

    saveConfig(partial = {}) {
      Object.assign(this.config, partial);
      try {
        global.localStorage.setItem(CFG_KEY, JSON.stringify(this.config));
      } catch (err) {
        console.warn('Could not save cloud config:', err);
      }
    },

    clearSyncHistory() {
      this.saveConfig({
        lastSyncAt: null,
        lastSyncStatus: 'Local Only',
        lastSyncRecords: 0,
        lastEnvelopePreview: null
      });
    },

    getCleanUrl() {
      return (this.config.supabaseUrl || '').trim().replace(/\/+$/, '');
    },

    async buildEncryptedPreview(passphrase) {
      const envelope = await KK.crypto.encryptVault(
        KK.store.state,
        passphrase,
        KK.localDb.deviceId
      );
      this.saveConfig({
        lastEnvelopePreview: {
          device_id: envelope.device_id,
          kdf_algo: envelope.kdf_algo,
          kdf_iterations: envelope.kdf_iterations,
          cipher_algo: envelope.cipher_algo,
          salt_b64: envelope.salt_b64,
          iv_b64: envelope.iv_b64,
          payload_sha256: envelope.payload_sha256,
          ciphertext_preview: envelope.ciphertext_b64.slice(0, 96) + '...',
          ciphertext_bytes: envelope.ciphertext_b64.length,
          encrypted_records_count: envelope.records.length
        }
      });
      return envelope;
    },

    async pumpToSupabase(passphrase) {
      if (global.navigator && global.navigator.onLine === false) {
        throw new Error('You are currently offline. Your Khata is saved locally in IndexedDB—connect to the internet to pump to Supabase.');
      }
      if (!this.config.cloudBackupEnabled) {
        throw new Error('Enable "Opt-in Cloud Backup" first before pumping data to Supabase.');
      }

      const url = this.getCleanUrl();
      const anonKey = (this.config.supabaseAnonKey || '').trim();
      const jwt = (this.config.authJwt || '').trim();

      if (!url || !/^https?:\/\/.+/.test(url)) {
        throw new Error('Enter a valid Supabase Project URL (e.g., https://xyz.supabase.co).');
      }
      if (!anonKey) {
        throw new Error('Enter your Supabase Anon Public Key.');
      }

      // Always ensure latest state is persisted locally first
      await KK.localDb.persistSnapshot(KK.store.state);

      // Encrypt entire local DB client-side (zero-knowledge)
      const envelope = await this.buildEncryptedPreview(passphrase);

      const endpoint = `${url}/rest/v1/rpc/pump_encrypted_backup`;
      const response = await global.fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${jwt || anonKey}`
        },
        body: JSON.stringify({
          p_device_id: envelope.device_id,
          p_schema_version: envelope.schema_version,
          p_kdf_algo: envelope.kdf_algo,
          p_kdf_iterations: envelope.kdf_iterations,
          p_salt_b64: envelope.salt_b64,
          p_cipher_algo: envelope.cipher_algo,
          p_iv_b64: envelope.iv_b64,
          p_ciphertext_b64: envelope.ciphertext_b64,
          p_payload_sha256: envelope.payload_sha256,
          p_records: envelope.records
        })
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Supabase RPC failed (${response.status}): ${errText || response.statusText}`);
      }

      const result = await response.json().catch(() => ({}));
      const nowIso = new Date().toISOString();
      this.saveConfig({
        lastSyncAt: nowIso,
        lastSyncStatus: 'Synced (E2EE)',
        lastSyncRecords: result.records_pumped ?? envelope.records.length
      });

      return {
        syncedAt: nowIso,
        recordsPumped: result.records_pumped ?? envelope.records.length,
        vaultId: result.vault_id || null,
        envelope
      };
    },

    async restoreFromSupabase(passphrase) {
      if (global.navigator && global.navigator.onLine === false) {
        throw new Error('You are currently offline. Connect to the internet to restore your encrypted vault from Supabase.');
      }
      const url = this.getCleanUrl();
      const anonKey = (this.config.supabaseAnonKey || '').trim();
      const jwt = (this.config.authJwt || '').trim();

      if (!url || !anonKey) {
        throw new Error('Enter Supabase Project URL and Anon Key to restore.');
      }

      const endpoint = `${url}/rest/v1/rpc/fetch_encrypted_vault`;
      const response = await global.fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${jwt || anonKey}`
        },
        body: JSON.stringify({
          p_device_id: KK.localDb.deviceId
        })
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Supabase restore failed (${response.status}): ${errText || response.statusText}`);
      }

      const rows = await response.json();
      const vaultRow = Array.isArray(rows) ? rows[0] : rows;
      if (!vaultRow) {
        throw new Error(`No encrypted cloud vault found for device_id: ${KK.localDb.deviceId}`);
      }

      const decrypted = await KK.crypto.decryptVault(vaultRow, passphrase);
      await KK.store.restoreDecryptedSnapshot(decrypted);

      this.saveConfig({
        lastSyncAt: new Date().toISOString(),
        lastSyncStatus: 'Restored (Decrypted Locally)'
      });

      return decrypted;
    },

    async generateEncryptedSqlDump(passphrase) {
      const envelope = await this.buildEncryptedPreview(passphrase);
      const recordsJson = JSON.stringify(envelope.records);

      const sql = [
        '-- ============================================================================',
        '-- Kisan Khata (FarmLedger) — Zero-Knowledge Encrypted SQL Pump',
        `-- Generated At : ${new Date().toISOString()}`,
        `-- Device ID    : ${envelope.device_id}`,
        `-- Cipher       : ${envelope.cipher_algo} (${envelope.kdf_algo}, ${envelope.kdf_iterations} iters)`,
        '-- NOTE: Safe for Supabase / Cloud Postgres. Income & ledger data is E2EE.',
        '-- ============================================================================',
        '',
        'SELECT public.pump_encrypted_backup(',
        `  ${sqlEscape(envelope.device_id)},`,
        `  ${envelope.schema_version},`,
        `  ${sqlEscape(envelope.kdf_algo)},`,
        `  ${envelope.kdf_iterations},`,
        `  ${sqlEscape(envelope.salt_b64)},`,
        `  ${sqlEscape(envelope.cipher_algo)},`,
        `  ${sqlEscape(envelope.iv_b64)},`,
        `  ${sqlEscape(envelope.ciphertext_b64)},`,
        `  ${sqlEscape(envelope.payload_sha256)},`,
        `  ${sqlEscape(recordsJson)}::jsonb`,
        ');',
        ''
      ].join('\n');

      return { sql, envelope };
    },

    generateLocalPlaintextSql() {
      const st = KK.store.state;
      const lines = [
        '-- ============================================================================',
        '-- Kisan Khata (FarmLedger) — LOCAL DEVICE SQL BACKUP (PLAINTEXT)',
        `-- Generated At : ${new Date().toISOString()}`,
        `-- Device ID    : ${KK.localDb.deviceId}`,
        '-- WARNING: Contains unencrypted farm income & ledger data. Keep offline only!',
        '-- ============================================================================',
        '',
        'BEGIN;',
        '',
        'CREATE TABLE IF NOT EXISTS local_farm_meta (',
        '  device_id TEXT PRIMARY KEY,',
        '  farmer_name TEXT NOT NULL,',
        '  total_land_bigha NUMERIC NOT NULL',
        ');',
        '',
        'CREATE TABLE IF NOT EXISTS local_store_inventory (',
        '  name TEXT PRIMARY KEY,',
        '  unit TEXT NOT NULL,',
        '  qty NUMERIC NOT NULL,',
        '  avg_cost NUMERIC NOT NULL',
        ');',
        '',
        'CREATE TABLE IF NOT EXISTS local_crops (',
        '  id TEXT PRIMARY KEY,',
        '  name TEXT NOT NULL,',
        '  hindi_name TEXT NOT NULL,',
        '  season TEXT NOT NULL,',
        '  bigha NUMERIC NOT NULL,',
        '  harvested_quintals NUMERIC NOT NULL,',
        '  sold_quintals NUMERIC NOT NULL',
        ');',
        '',
        'CREATE TABLE IF NOT EXISTS local_transactions (',
        '  id TEXT PRIMARY KEY,',
        '  type TEXT NOT NULL,',
        '  season TEXT NOT NULL,',
        '  crop_id TEXT,',
        '  category TEXT,',
        '  title TEXT NOT NULL,',
        '  amount NUMERIC,',
        '  net_payable NUMERIC,',
        '  received_amount NUMERIC,',
        '  pending_udhaar NUMERIC,',
        '  buyer TEXT,',
        '  payment_status TEXT,',
        '  tx_date TEXT NOT NULL',
        ');',
        '',
        `INSERT INTO local_farm_meta (device_id, farmer_name, total_land_bigha) VALUES (${sqlEscape(KK.localDb.deviceId)}, ${sqlEscape(st.farmerName)}, ${Number(st.totalLandBigha) || 0});`,
        ''
      ];

      Object.values(st.store || {}).forEach((it) => {
        lines.push(
          `INSERT INTO local_store_inventory (name, unit, qty, avg_cost) VALUES (${sqlEscape(it.name)}, ${sqlEscape(it.unit)}, ${Number(it.qty) || 0}, ${Number(it.avgCost) || 0});`
        );
      });

      if ((st.crops || []).length > 0) lines.push('');
      (st.crops || []).forEach((c) => {
        lines.push(
          `INSERT INTO local_crops (id, name, hindi_name, season, bigha, harvested_quintals, sold_quintals) VALUES (${sqlEscape(c.id)}, ${sqlEscape(c.name)}, ${sqlEscape(c.hindiName)}, ${sqlEscape(c.season)}, ${Number(c.bigha) || 0}, ${Number(c.harvestedQuintals) || 0}, ${Number(c.soldQuintals) || 0});`
        );
      });

      if ((st.transactions || []).length > 0) lines.push('');
      (st.transactions || []).forEach((t) => {
        lines.push(
          `INSERT INTO local_transactions (id, type, season, crop_id, category, title, amount, net_payable, received_amount, pending_udhaar, buyer, payment_status, tx_date) VALUES (${sqlEscape(t.id)}, ${sqlEscape(t.type)}, ${sqlEscape(t.season)}, ${t.cropId ? sqlEscape(t.cropId) : 'NULL'}, ${t.category ? sqlEscape(t.category) : 'NULL'}, ${sqlEscape(t.title)}, ${t.amount != null ? Number(t.amount) : 'NULL'}, ${t.netPayable != null ? Number(t.netPayable) : 'NULL'}, ${t.receivedAmount != null ? Number(t.receivedAmount) : 'NULL'}, ${t.pendingUdhaar != null ? Number(t.pendingUdhaar) : 'NULL'}, ${t.buyer ? sqlEscape(t.buyer) : 'NULL'}, ${t.paymentStatus ? sqlEscape(t.paymentStatus) : 'NULL'}, ${sqlEscape(t.date)});`
        );
      });

      lines.push('', 'COMMIT;', '');
      return lines.join('\n');
    },

    downloadFile: downloadTextFile
  };

  KK.sync = syncEngine;
})(window);
