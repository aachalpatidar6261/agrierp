/* ==========================================================================
   Tab 7: Backup & Sync (On-Device Local DB + Zero-Knowledge Supabase Pump)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  let sessionPassphrase = '';
  let showPassphrase = false;
  let isBusy = false;
  let lastSqlPreview = '';

  function renderBackupTab() {
    const { store, ui, sync, localDb, crypto } = KK;
    const cfg = sync.config;
    const subTab = store.state.backupSubTab || 'pump';
    const totalLocalRecords =
      1 +
      Object.keys(store.state.store || {}).length +
      (store.state.crops || []).length +
      (store.state.transactions || []).length;

    const headerHtml = ui.renderTabHeader({
      icon: '☁️',
      title: 'Backup & Sync (Local DB & Cloud Vault)',
      subtitle: 'On-device IndexedDB first • Zero-knowledge AES-256-GCM Supabase backup',
      actionsHtml: `
        <button onclick="KisanKhata.tabs.backup.handlePumpSupabase()" ${isBusy ? 'disabled' : ''} class="kk-btn kk-btn-sm kk-btn-primary">
          🔐 Pump to Supabase
        </button>
        <button onclick="KisanKhata.tabs.backup.handleDownloadEncryptedSql()" ${isBusy ? 'disabled' : ''} class="kk-btn kk-btn-sm kk-btn-dark">
          💾 Export .SQL
        </button>
      `
    });

    const syncSub = cfg.lastSyncAt
      ? `Last: ${new Date(cfg.lastSyncAt).toLocaleString('en-IN')}`
      : cfg.cloudBackupEnabled
      ? 'Ready to pump'
      : 'Cloud backup off';

    const kpisHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${ui.renderKpiCard({
          label: 'On-Device Local DB',
          sublabel: `Device: ${localDb.deviceId}`,
          value: `IndexedDB (${totalLocalRecords})`,
          tone: 'green',
          badge: localDb.available ? 'Active' : 'Fallback'
        })}
        ${ui.renderKpiCard({
          label: 'Zero-Knowledge E2EE',
          sublabel: 'PBKDF2-SHA256 (210k)',
          value: crypto.isSupported() ? 'AES-256-GCM' : 'Needs HTTPS/Localhost',
          tone: crypto.isSupported() ? 'neutral' : 'amber'
        })}
        ${ui.renderKpiCard({
          label: 'Cloud Backup Status',
          sublabel: syncSub,
          value: cfg.lastSyncStatus || 'Local Only',
          tone: cfg.cloudBackupEnabled ? 'amber' : 'neutral',
          badge: cfg.cloudBackupEnabled ? 'Opted-In' : 'Private'
        })}
      </div>
    `;

    const subTabNavHtml = `
      <div class="kk-segmented grid-cols-2">
        <button onclick="KisanKhata.actions.setBackupSubTab('pump')" class="kk-seg-btn ${subTab === 'pump' ? 'is-active' : ''}">
          🚀 Cloud Pump & Zero-Knowledge Backup
        </button>
        <button onclick="KisanKhata.actions.setBackupSubTab('localdb')" class="kk-seg-btn ${subTab === 'localdb' ? 'is-active' : ''}">
          🗄️ Local DB Inspector & SQL Pump
        </button>
      </div>
    `;

    const bodyHtml = subTab === 'pump' ? renderPumpSubTab(cfg) : renderLocalDbSubTab();

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        ${kpisHtml}
        ${subTabNavHtml}
        ${bodyHtml}
      </div>
    `;
  }

  function renderPumpSubTab(cfg) {
    const { ui, crypto } = KK;
    const preview = cfg.lastEnvelopePreview;

    return `
      <div class="space-y-4">
        <!-- Privacy Notice + Opt-in Toggle -->
        <section class="kk-card p-4 space-y-3 border-kisan-200 bg-kisan-50/40">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">🔒 Zero-Knowledge Hybrid Architecture</h3>
              <p class="text-xs text-slate-600 mt-0.5">
                Your farm ledger stays 100% on your mobile device by default. If you opt in to cloud backup, all income, expenses, crops, and buyer names are encrypted with your secret passphrase <strong>before</strong> reaching Supabase—we cannot read your data.
              </p>
            </div>
            <label class="inline-flex items-center gap-2.5 bg-white border border-slate-300 px-3.5 py-2 rounded-xl cursor-pointer shrink-0">
              <input
                type="checkbox"
                ${cfg.cloudBackupEnabled ? 'checked' : ''}
                onchange="KisanKhata.tabs.backup.toggleCloudOptIn(this.checked)"
                class="w-4 h-4 accent-kisan-600"
              />
              <span class="text-xs font-extrabold text-slate-900">Opt-in Cloud Backup</span>
            </label>
          </div>
          ${
            !crypto.isSupported()
              ? `<div class="bg-amber-100 border border-amber-300 text-amber-950 rounded-xl p-3 text-xs font-semibold">
                  ⚠️ Web Crypto API (<code>crypto.subtle</code>) is disabled on plain HTTP or restricted origins. Open via <code>https://</code> or <code>http://localhost</code> to encrypt/decrypt.
                </div>`
              : ''
          }
        </section>

        <!-- Supabase Credentials & Secret Passphrase -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section class="kk-card p-4 space-y-3">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">1. Supabase Cloud Target</h3>
              <p class="text-[11px] text-slate-500">Connect your Supabase project running <code>supabase/schema.sql</code></p>
            </div>

            <div>
              <label class="kk-label">Supabase Project URL</label>
              <input
                type="url"
                id="backupSupabaseUrl"
                value="${ui.escapeHtml(cfg.supabaseUrl)}"
                oninput="KisanKhata.tabs.backup.updateCfg('supabaseUrl', this.value)"
                placeholder="https://your-project-ref.supabase.co"
                class="kk-input"
              />
            </div>

            <div>
              <label class="kk-label">Supabase Anon Public Key</label>
              <input
                type="password"
                id="backupSupabaseKey"
                value="${ui.escapeHtml(cfg.supabaseAnonKey)}"
                oninput="KisanKhata.tabs.backup.updateCfg('supabaseAnonKey', this.value)"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                class="kk-input"
              />
            </div>

            <div>
              <label class="kk-label">Supabase User JWT (Optional, if Auth enabled)</label>
              <input
                type="password"
                id="backupSupabaseJwt"
                value="${ui.escapeHtml(cfg.authJwt)}"
                oninput="KisanKhata.tabs.backup.updateCfg('authJwt', this.value)"
                placeholder="Leave blank for device-key RPC mode"
                class="kk-input"
              />
            </div>
          </section>

          <section class="kk-card p-4 space-y-3 flex flex-col justify-between">
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <h3 class="text-sm font-extrabold text-slate-900">2. Secret Encryption Key (Device Only)</h3>
                  <p class="text-[11px] text-slate-500">Never saved to cloud or localStorage. Remember this to restore!</p>
                </div>
                <button type="button" onclick="KisanKhata.tabs.backup.generateStrongPassphrase()" class="kk-btn kk-btn-sm kk-btn-ghost shrink-0">
                  🎲 Generate
                </button>
              </div>

              <div>
                <label class="kk-label">Secret Backup Passphrase (Min 6 chars)</label>
                <div class="flex gap-2">
                  <input
                    type="${showPassphrase ? 'text' : 'password'}"
                    id="backupPassphraseInput"
                    value="${ui.escapeHtml(sessionPassphrase)}"
                    oninput="KisanKhata.tabs.backup.setPassphrase(this.value)"
                    placeholder="Enter secret passphrase..."
                    class="kk-input flex-1"
                  />
                  <button type="button" onclick="KisanKhata.tabs.backup.toggleShowPassphrase()" class="kk-btn kk-btn-md kk-btn-ghost shrink-0">
                    ${showPassphrase ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
            </div>

            <!-- Action Buttons -->
            <div class="space-y-2 pt-2 border-t border-slate-100">
              <button type="button" onclick="KisanKhata.tabs.backup.handlePumpSupabase()" ${isBusy ? 'disabled' : ''} class="kk-btn kk-btn-lg kk-btn-primary w-full">
                ${isBusy ? '⏳ Encrypting & Pumping...' : '🚀 Pump Local DB → Supabase (E2EE)'}
              </button>
              <div class="grid grid-cols-2 gap-2">
                <button type="button" onclick="KisanKhata.tabs.backup.handleRestoreSupabase()" ${isBusy ? 'disabled' : ''} class="kk-btn kk-btn-md kk-btn-amber">
                  📥 Restore & Decrypt
                </button>
                <button type="button" onclick="KisanKhata.tabs.backup.handlePreviewEncryption()" ${isBusy ? 'disabled' : ''} class="kk-btn kk-btn-md kk-btn-ghost">
                  🔐 Test Encrypt Preview
                </button>
              </div>
            </div>
          </section>
        </div>

        <!-- Zero-Knowledge Encrypted Envelope Inspector -->
        <section class="kk-card p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">🛡️ Zero-Knowledge Cloud Payload Inspector</h3>
              <p class="text-[11px] text-slate-500">Exact opaque structure sent to Supabase — zero readable income or crop fields</p>
            </div>
            <div class="flex gap-2 flex-wrap">
              <button type="button" onclick="KisanKhata.tabs.backup.handleDownloadEncryptedSql()" class="kk-btn kk-btn-sm kk-btn-dark">
                💾 Download Encrypted .SQL
              </button>
              <button type="button" onclick="KisanKhata.tabs.backup.handleDownloadPlaintextSql()" class="kk-btn kk-btn-sm kk-btn-ghost">
                📄 Local Plaintext .SQL
              </button>
            </div>
          </div>

          ${
            preview
              ? `<div class="bg-slate-900 text-slate-100 rounded-xl p-3.5 text-xs font-mono space-y-1.5 overflow-x-auto">
                  <div><span class="text-slate-400">device_id:</span> <span class="text-amber-300">${ui.escapeHtml(preview.device_id)}</span></div>
                  <div><span class="text-slate-400">cipher:</span> <span class="text-emerald-300">${ui.escapeHtml(preview.cipher_algo)}</span> • <span class="text-slate-400">kdf:</span> ${ui.escapeHtml(preview.kdf_algo)} (${preview.kdf_iterations})</div>
                  <div><span class="text-slate-400">salt_b64:</span> ${ui.escapeHtml(preview.salt_b64)}</div>
                  <div><span class="text-slate-400">iv_b64:</span> ${ui.escapeHtml(preview.iv_b64)}</div>
                  <div><span class="text-slate-400">payload_sha256:</span> ${ui.escapeHtml(preview.payload_sha256)}</div>
                  <div><span class="text-slate-400">encrypted_rows:</span> <span class="text-amber-300">${preview.encrypted_records_count}</span> • <span class="text-slate-400">ciphertext_len:</span> ${preview.ciphertext_bytes} chars</div>
                  <div class="pt-1 border-t border-slate-800 break-all"><span class="text-slate-400">ciphertext_b64:</span> <span class="text-rose-300">${ui.escapeHtml(preview.ciphertext_preview)}</span></div>
                </div>`
              : `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-500 text-center">
                  Enter a passphrase above and click <strong>Test Encrypt Preview</strong> or <strong>Pump Local DB → Supabase</strong> to inspect the encrypted zero-knowledge payload.
                </div>`
          }
        </section>
      </div>
    `;
  }

  function formatStorageBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  function renderPwaDiagnosticsCard() {
    const { pwa, ui } = KK;
    if (!pwa) return '';

    const modeLabel = pwa.isStandalone ? 'Installed App (Standalone)' : 'Browser Tab';
    const swLabel = !pwa.secureOrigin
      ? 'Needs HTTPS / localhost'
      : pwa.swState === 'waiting'
      ? 'Update Ready'
      : pwa.swState === 'active'
      ? 'Active (Offline Ready)'
      : pwa.swState === 'registering'
      ? 'Caching Shell...'
      : pwa.swState === 'error'
      ? 'Unavailable'
      : 'Initializing';
    const cachedFilesLabel = pwa.cacheInfo
      ? `${pwa.cacheInfo.cachedCount} files (${ui.escapeHtml(pwa.cacheInfo.version)})`
      : 'Pending';
    const persistLabel =
      pwa.storagePersisted === true
        ? 'Protected (Persistent)'
        : pwa.storagePersisted === false
        ? 'Standard (Best Effort)'
        : 'Checking...';
    const usageLabel = pwa.storageEstimate
      ? `${formatStorageBytes(pwa.storageEstimate.usageBytes)} used`
      : 'Local IndexedDB';

    return `
      <section class="kk-card p-4 space-y-3 border-kisan-200 bg-kisan-50/40">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900">📲 Offline PWA &amp; Device Storage</h3>
            <p class="text-[11px] text-slate-500">App shell caching, install state, and persistent IndexedDB protection</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            ${
              pwa.updateAvailable
                ? `<button type="button" onclick="KisanKhata.pwa.applyUpdate()" class="kk-btn kk-btn-sm kk-btn-amber">Update App ↻</button>`
                : ''
            }
            ${
              pwa.canInstall()
                ? `<button type="button" onclick="KisanKhata.pwa.promptInstall()" class="kk-btn kk-btn-sm kk-btn-primary">📲 Install App</button>`
                : ''
            }
            <button type="button" onclick="KisanKhata.pwa.checkForUpdates()" class="kk-btn kk-btn-sm kk-btn-ghost">
              🔄 Check Updates
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="bg-white border border-slate-200 rounded-xl p-3 text-xs">
            <div class="text-slate-500 font-bold">Connectivity</div>
            <div class="text-sm font-extrabold ${pwa.isOnline ? 'text-kisan-700' : 'text-amber-800'} mt-1">
              ${pwa.isOnline ? '🟢 Online' : '📡 Offline'}
            </div>
            <div class="text-[10px] text-slate-400 mt-0.5">${ui.escapeHtml(modeLabel)}</div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-3 text-xs">
            <div class="text-slate-500 font-bold">Service Worker</div>
            <div class="text-sm font-extrabold text-slate-900 mt-1">${ui.escapeHtml(swLabel)}</div>
            <div class="text-[10px] text-slate-400 mt-0.5">${cachedFilesLabel}</div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-3 text-xs">
            <div class="text-slate-500 font-bold">DB Persistence</div>
            <div class="text-sm font-extrabold ${pwa.storagePersisted ? 'text-emerald-700' : 'text-slate-900'} mt-1">${ui.escapeHtml(persistLabel)}</div>
            <div class="text-[10px] text-slate-400 mt-0.5">IndexedDB safety</div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-3 text-xs">
            <div class="text-slate-500 font-bold">Device Usage</div>
            <div class="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">${ui.escapeHtml(usageLabel)}</div>
            <div class="text-[10px] text-slate-400 mt-0.5">On-device quota</div>
          </div>
        </div>
      </section>
    `;
  }

  function renderLocalDbSubTab() {
    const { store, ui, localDb } = KK;
    return `
      <div class="space-y-4">
        ${renderPwaDiagnosticsCard()}

        <section class="kk-card p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">📱 On-Device IndexedDB Tables</h3>
              <p class="text-[11px] text-slate-500">Database: <code>${localDb.DB_NAME}</code> • Device ID: <code>${localDb.deviceId}</code></p>
            </div>
            <div class="flex gap-2">
              <button type="button" onclick="KisanKhata.tabs.backup.handleDownloadEncryptedSql()" class="kk-btn kk-btn-sm kk-btn-primary">
                💾 Export Encrypted .SQL
              </button>
              <button type="button" onclick="KisanKhata.tabs.backup.handleDownloadPlaintextSql()" class="kk-btn kk-btn-sm kk-btn-ghost">
                📄 Export Local .SQL
              </button>
            </div>
          </div>

          <div id="localDbTableStatsGrid" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <div class="text-slate-500 font-bold">meta</div>
              <div class="text-lg font-extrabold text-slate-900 mt-1">1</div>
            </div>
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <div class="text-slate-500 font-bold">crops</div>
              <div class="text-lg font-extrabold text-slate-900 mt-1">${(store.state.crops || []).length}</div>
            </div>
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <div class="text-slate-500 font-bold">store_inventory</div>
              <div class="text-lg font-extrabold text-slate-900 mt-1">${Object.keys(store.state.store || {}).length}</div>
            </div>
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <div class="text-slate-500 font-bold">transactions</div>
              <div class="text-lg font-extrabold text-slate-900 mt-1">${(store.state.transactions || []).length}</div>
            </div>
          </div>
        </section>

        <section class="kk-card p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">🧾 Generated SQL Pump Preview</h3>
              <p class="text-[11px] text-slate-500">Generate encrypted or local SQL ready to run in Supabase SQL Editor or SQLite/Postgres</p>
            </div>
            <div class="flex gap-2">
              <button type="button" onclick="KisanKhata.tabs.backup.previewEncryptedSql()" class="kk-btn kk-btn-sm kk-btn-dark">
                🔐 Generate E2EE SQL
              </button>
              <button type="button" onclick="KisanKhata.tabs.backup.previewPlaintextSql()" class="kk-btn kk-btn-sm kk-btn-ghost">
                📄 Generate Local SQL
              </button>
            </div>
          </div>

          <textarea
            id="sqlPreviewArea"
            readonly
            rows="12"
            placeholder="Click 'Generate E2EE SQL' (requires passphrase in Pump tab) or 'Generate Local SQL' to inspect the SQL pump script..."
            class="w-full bg-slate-900 text-emerald-300 font-mono text-xs p-3.5 rounded-xl border border-slate-800"
          >${ui.escapeHtml(lastSqlPreview)}</textarea>
        </section>
      </div>
    `;
  }

  async function afterRenderBackupTab() {
    if (KK.store.state.backupSubTab !== 'localdb') return;
    const grid = document.getElementById('localDbTableStatsGrid');
    if (!grid) return;

    const stats = await KK.localDb.getTableStats();
    const entries = Object.entries(stats.counts);
    grid.innerHTML = entries
      .map(
        ([tbl, cnt]) => `
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
          <div class="text-slate-500 font-bold">${tbl}</div>
          <div class="text-lg font-extrabold text-slate-900 mt-1 tabular-nums">${cnt}</div>
          <div class="text-[10px] text-slate-400">${stats.available ? 'IndexedDB' : 'Local'}</div>
        </div>
      `
      )
      .join('');
  }

  function requirePassphrase() {
    if (!sessionPassphrase || sessionPassphrase.length < 6) {
      KK.ui.showToast('Enter a secret passphrase (6+ chars) in Backup & Sync first.', 'error');
      return false;
    }
    return true;
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.backup = {
    render: renderBackupTab,
    afterRender: afterRenderBackupTab,

    toggleCloudOptIn(enabled) {
      KK.sync.saveConfig({ cloudBackupEnabled: enabled });
      KK.app.renderActiveTab();
      KK.ui.showToast(
        enabled ? 'Cloud Backup opted in (Zero-Knowledge E2EE).' : 'Switched to Local-Only mode.',
        'info'
      );
    },

    updateCfg(key, value) {
      KK.sync.saveConfig({ [key]: value });
    },

    setPassphrase(val) {
      sessionPassphrase = val;
    },

    toggleShowPassphrase() {
      showPassphrase = !showPassphrase;
      KK.app.renderActiveTab();
    },

    generateStrongPassphrase() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
      const bytes = new Uint8Array(18);
      if (global.crypto && global.crypto.getRandomValues) {
        global.crypto.getRandomValues(bytes);
      }
      sessionPassphrase = Array.from(bytes, (b) => chars[b % chars.length]).join('');
      showPassphrase = true;
      KK.app.renderActiveTab();
      KK.ui.showToast('Generated strong secret passphrase — save it safely!', 'info');
    },

    async handlePreviewEncryption() {
      if (!requirePassphrase()) return;
      isBusy = true;
      KK.app.renderActiveTab();
      try {
        await KK.sync.buildEncryptedPreview(sessionPassphrase);
        KK.ui.showToast('Encrypted local DB preview generated (AES-256-GCM)!', 'success');
      } catch (err) {
        KK.ui.showToast(err.message, 'error');
      } finally {
        isBusy = false;
        KK.app.renderActiveTab();
      }
    },

    async handlePumpSupabase() {
      if (!requirePassphrase()) return;
      isBusy = true;
      KK.app.renderActiveTab();
      try {
        const res = await KK.sync.pumpToSupabase(sessionPassphrase);
        KK.ui.showToast(
          `Pumped ${res.recordsPumped} encrypted records to Supabase!`,
          'success'
        );
      } catch (err) {
        KK.ui.showToast(err.message, 'error');
      } finally {
        isBusy = false;
        KK.app.renderActiveTab();
      }
    },

    async handleRestoreSupabase() {
      if (!requirePassphrase()) return;
      isBusy = true;
      KK.app.renderActiveTab();
      try {
        await KK.sync.restoreFromSupabase(sessionPassphrase);
        KK.ui.showToast('Restored & decrypted farm vault from Supabase!', 'success');
      } catch (err) {
        KK.ui.showToast(err.message, 'error');
      } finally {
        isBusy = false;
        KK.app.renderActiveTab();
      }
    },

    async handleDownloadEncryptedSql() {
      if (!requirePassphrase()) return;
      try {
        const { sql } = await KK.sync.generateEncryptedSqlDump(sessionPassphrase);
        lastSqlPreview = sql;
        KK.sync.downloadFile(`kisan_khata_e2ee_${KK.localDb.deviceId}.sql`, sql);
        KK.ui.showToast('Downloaded Zero-Knowledge Encrypted .SQL pump file!', 'success');
        if (KK.store.state.backupSubTab === 'localdb') KK.app.renderActiveTab();
      } catch (err) {
        KK.ui.showToast(err.message, 'error');
      }
    },

    handleDownloadPlaintextSql() {
      const sql = KK.sync.generateLocalPlaintextSql();
      lastSqlPreview = sql;
      KK.sync.downloadFile(`kisan_khata_local_backup.sql`, sql);
      KK.ui.showToast('Downloaded local device .SQL backup.', 'info');
      if (KK.store.state.backupSubTab === 'localdb') KK.app.renderActiveTab();
    },

    async previewEncryptedSql() {
      if (!requirePassphrase()) return;
      try {
        const { sql } = await KK.sync.generateEncryptedSqlDump(sessionPassphrase);
        lastSqlPreview = sql;
        KK.app.renderActiveTab();
        KK.ui.showToast('Generated E2EE SQL pump script.', 'success');
      } catch (err) {
        KK.ui.showToast(err.message, 'error');
      }
    },

    previewPlaintextSql() {
      lastSqlPreview = KK.sync.generateLocalPlaintextSql();
      KK.app.renderActiveTab();
      KK.ui.showToast('Generated local plaintext SQL script.', 'info');
    }
  };
})(window);
