/* ==========================================================================
   Kisan Khata (FarmLedger) — PWA Lifecycle, Install & Offline Diagnostics
   Manages Service Worker registration, update prompts, A2HS/install UX,
   connectivity state, and persistent storage guarantees for IndexedDB.
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  let deferredInstallPrompt = null;
  let swRegistration = null;
  let reloadingForUpdate = false;
  let initialized = false;
  const trackedWorkers = new WeakSet();

  function detectStandalone() {
    try {
      return Boolean(
        (global.matchMedia &&
          global.matchMedia('(display-mode: standalone)').matches) ||
          global.navigator.standalone === true
      );
    } catch (_) {
      return false;
    }
  }

  function detectIOS() {
    const ua = (global.navigator && global.navigator.userAgent) || '';
    const platform = (global.navigator && global.navigator.platform) || '';
    const touchPoints = (global.navigator && global.navigator.maxTouchPoints) || 0;
    return /iphone|ipad|ipod/i.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
  }

  function isSecureSwOrigin() {
    const proto = global.location && global.location.protocol;
    const host = global.location && global.location.hostname;
    return (
      proto === 'https:' ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '[::1]'
    );
  }

  const pwa = {
    supported: Boolean(global.navigator && 'serviceWorker' in global.navigator),
    secureOrigin: isSecureSwOrigin(),
    isOnline: global.navigator ? global.navigator.onLine !== false : true,
    isStandalone: detectStandalone(),
    isIOS: detectIOS(),
    swState: 'idle', // 'idle' | 'registering' | 'active' | 'waiting' | 'unsupported' | 'error'
    updateAvailable: false,
    storagePersisted: null,
    storageEstimate: null,
    cacheInfo: null,

    canInstall() {
      if (this.isStandalone) return false;
      return Boolean(deferredInstallPrompt) || this.isIOS;
    },

    hasNativePrompt() {
      return Boolean(deferredInstallPrompt);
    },

    updateDomControls() {
      const offlineBadge = document.getElementById('pwaOfflineBadge');
      if (offlineBadge) {
        if (this.isOnline) {
          offlineBadge.classList.add('hidden');
        } else {
          offlineBadge.classList.remove('hidden');
        }
      }

      const installBtn = document.getElementById('pwaInstallBtn');
      if (installBtn) {
        if (this.canInstall()) {
          installBtn.classList.remove('hidden');
          installBtn.textContent = this.isIOS && !deferredInstallPrompt
            ? '📲 Add to Home'
            : '📲 Install App';
        } else {
          installBtn.classList.add('hidden');
        }
      }

      const updateBanner = document.getElementById('pwaUpdateBanner');
      if (updateBanner) {
        updateBanner.classList.toggle('hidden', !this.updateAvailable);
      }
    },

    notifyBackupTabIfActive() {
      const st = KK.store && KK.store.state;
      const inBackupView =
        st &&
        (st.activeTab === 'backup' || (st.activeTab === 'more' && st.moreSubTab === 'backup'));
      if (
        inBackupView &&
        KK.app &&
        typeof KK.app.renderActiveTab === 'function'
      ) {
        KK.app.renderActiveTab();
      }
    },

    async refreshDiagnostics() {
      try {
        if (global.navigator && global.navigator.storage) {
          if (typeof global.navigator.storage.persisted === 'function') {
            this.storagePersisted = await global.navigator.storage.persisted();
          }
          if (typeof global.navigator.storage.estimate === 'function') {
            const est = await global.navigator.storage.estimate();
            this.storageEstimate = {
              usageBytes: est.usage || 0,
              quotaBytes: est.quota || 0
            };
          }
        }
      } catch (_) {}

      try {
        if (global.caches) {
          const keys = await global.caches.keys();
          const shellKey = keys.find((k) => k.startsWith('kisan-khata-shell-'));
          if (shellKey) {
            const cache = await global.caches.open(shellKey);
            const entries = await cache.keys();
            this.cacheInfo = {
              version: shellKey.replace('kisan-khata-shell-', ''),
              shellCacheName: shellKey,
              cachedCount: entries.length
            };
          }
        }
      } catch (_) {}

      this.notifyBackupTabIfActive();
    },

    async requestPersistentStorage() {
      try {
        if (
          global.navigator &&
          global.navigator.storage &&
          typeof global.navigator.storage.persist === 'function'
        ) {
          const already =
            typeof global.navigator.storage.persisted === 'function'
              ? await global.navigator.storage.persisted()
              : false;
          this.storagePersisted = already || (await global.navigator.storage.persist());
        }
      } catch (_) {}
      return this.storagePersisted;
    },

    markUpdateReady(reg) {
      swRegistration = reg || swRegistration;
      this.updateAvailable = true;
      this.swState = 'waiting';
      this.updateDomControls();
      this.notifyBackupTabIfActive();
      if (KK.ui) {
        KK.ui.showToast('New app update ready! Tap Update App to reload.', 'info');
      }
    },

    async registerServiceWorker() {
      if (!this.supported || !this.secureOrigin) {
        this.swState = 'unsupported';
        this.updateDomControls();
        return null;
      }

      this.swState = 'registering';
      try {
        const reg = await global.navigator.serviceWorker.register('./sw.js', {
          updateViaCache: 'none'
        });
        swRegistration = reg;

        if (reg.waiting && global.navigator.serviceWorker.controller) {
          this.markUpdateReady(reg);
        } else if (reg.active) {
          this.swState = 'active';
        }

        const trackWorker = (worker) => {
          if (!worker || trackedWorkers.has(worker)) return;
          trackedWorkers.add(worker);
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed') {
              if (global.navigator.serviceWorker.controller) {
                this.markUpdateReady(reg);
              } else {
                this.swState = 'active';
                this.refreshDiagnostics();
                if (KK.ui) {
                  KK.ui.showToast('Offline mode ready! Kisan Khata works without internet.', 'success');
                }
              }
            } else if (worker.state === 'activated') {
              this.swState = 'active';
              this.refreshDiagnostics();
            }
          });
        };

        if (reg.installing) trackWorker(reg.installing);
        reg.addEventListener('updatefound', () => trackWorker(reg.installing));

        await this.requestPersistentStorage();
        await this.refreshDiagnostics();
        return reg;
      } catch (err) {
        console.warn('Service Worker registration failed:', err);
        this.swState = 'error';
        this.updateDomControls();
        return null;
      }
    },

    async promptInstall() {
      if (this.isStandalone) {
        if (KK.ui) KK.ui.showToast('Kisan Khata is already installed on your device.', 'info');
        return;
      }

      if (deferredInstallPrompt) {
        try {
          await deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice;
          if (choice && choice.outcome === 'accepted') {
            deferredInstallPrompt = null;
            this.updateDomControls();
            if (KK.ui) KK.ui.showToast('Installing Kisan Khata app...', 'success');
          }
        } catch (err) {
          console.warn('Install prompt error:', err);
        }
        return;
      }

      if (this.isIOS) {
        const modal = document.getElementById('pwaIosInstallModal');
        if (modal) {
          modal.classList.remove('hidden');
          if (KK.modals && typeof KK.modals.syncScrollLock === 'function') {
            KK.modals.syncScrollLock();
          }
        }
        return;
      }

      if (KK.ui) {
        KK.ui.showToast('Use your browser menu (Install / Add to Home Screen) to install Kisan Khata.', 'info');
      }
    },

    closeIosInstallModal() {
      const modal = document.getElementById('pwaIosInstallModal');
      if (modal) {
        modal.classList.add('hidden');
        if (KK.modals && typeof KK.modals.syncScrollLock === 'function') {
          KK.modals.syncScrollLock();
        }
      }
    },

    applyUpdate() {
      if (swRegistration && swRegistration.waiting) {
        reloadingForUpdate = true;
        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
        return;
      }
      global.location.reload();
    },

    async checkForUpdates() {
      if (!swRegistration) {
        if (KK.ui) {
          KK.ui.showToast(
            this.secureOrigin
              ? 'Offline cache initializing...'
              : 'Service Worker requires HTTPS or localhost.',
            'info'
          );
        }
        return;
      }
      try {
        await swRegistration.update();
        await this.refreshDiagnostics();
        if (swRegistration.waiting) {
          this.markUpdateReady(swRegistration);
        } else if (KK.ui) {
          KK.ui.showToast('Kisan Khata offline app is up to date ✓', 'success');
        }
      } catch (err) {
        if (KK.ui) {
          KK.ui.showToast(
            this.isOnline ? 'Could not check for updates right now.' : 'You are offline — running cached app.',
            'info'
          );
        }
      }
    },

    init() {
      if (initialized) return;
      initialized = true;

      this.isOnline = global.navigator ? global.navigator.onLine !== false : true;
      this.isStandalone = detectStandalone();
      this.updateDomControls();

      global.addEventListener('online', () => {
        this.isOnline = true;
        this.updateDomControls();
        this.notifyBackupTabIfActive();
        if (KK.ui) KK.ui.showToast('Back online! Cloud backup is available.', 'success');
      });

      global.addEventListener('offline', () => {
        this.isOnline = false;
        this.updateDomControls();
        this.notifyBackupTabIfActive();
        if (KK.ui) KK.ui.showToast('Offline mode active — your Khata saves locally on-device.', 'info');
      });

      global.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        this.updateDomControls();
        this.notifyBackupTabIfActive();
      });

      global.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        this.isStandalone = true;
        this.requestPersistentStorage();
        this.updateDomControls();
        this.notifyBackupTabIfActive();
        if (KK.ui) KK.ui.showToast('✓ Kisan Khata installed as an app!', 'success');
      });

      if (global.matchMedia) {
        const mq = global.matchMedia('(display-mode: standalone)');
        const onModeChange = (e) => {
          this.isStandalone = Boolean(e.matches || global.navigator.standalone === true);
          this.updateDomControls();
          this.notifyBackupTabIfActive();
        };
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', onModeChange);
        } else if (typeof mq.addListener === 'function') {
          mq.addListener(onModeChange);
        }
      }

      if (this.supported) {
        global.navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (reloadingForUpdate) {
            reloadingForUpdate = false;
            global.location.reload();
          } else {
            this.swState = 'active';
            this.refreshDiagnostics();
          }
        });
      }

      this.registerServiceWorker();
    }
  };

  KK.pwa = pwa;
})(window);
