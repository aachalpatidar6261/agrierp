/* ==========================================================================
   Kisan Khata (FarmLedger) — Application Router, Shell & Modal Controllers
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function renderTopNavTabs() {
    const navEl = document.getElementById('distributedTabBar');
    if (!navEl) return;

    const activeTab = KK.store.state.activeTab || 'overview';
    const udhaar = KK.store.getAllUdhaarItems();

    navEl.innerHTML = KK.TABS.map((tab) => {
      const isActive = tab.id === activeTab;
      const badgeHtml =
        tab.id === 'ledger' && udhaar.count > 0
          ? `<span class="ml-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950">${udhaar.count}</span>`
          : '';

      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isActive}"
          onclick="KisanKhata.actions.switchTab('${tab.id}')"
          class="kk-tab-btn ${isActive ? 'is-active' : ''}">
          <span class="text-base leading-none">${tab.icon}</span>
          <span class="flex flex-col items-start leading-tight">
            <span>${tab.label}${badgeHtml}</span>
            <span class="text-[10px] font-medium opacity-70 hidden sm:inline">${tab.sub}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  function renderGlobalFilters() {
    const { store, ui } = KK;
    const period = store.state.selectedPeriod;
    const periodCrops = store.getCropsForPeriod(period);

    const periodSelect = document.getElementById('globalPeriodFilter');
    if (periodSelect) periodSelect.value = period;

    if (
      store.state.selectedCropId !== 'ALL' &&
      !periodCrops.some((c) => c.id === store.state.selectedCropId)
    ) {
      store.state.selectedCropId = 'ALL';
      store.save();
    }

    const cropSelect = document.getElementById('globalCropFilter');
    if (cropSelect) {
      let html = `<option value="ALL">🌾 All Crops (${periodCrops.length})</option>`;
      periodCrops.forEach((c) => {
        html += `<option value="${c.id}">${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</option>`;
      });
      html += `<option value="__ADD_NEW__">➕ Add New Crop (+ Nayi Fasal)</option>`;
      cropSelect.innerHTML = html;
      cropSelect.value = store.state.selectedCropId;
    }

    const summary = store.getPeriodSummary();
    const udhaarPill = document.getElementById('globalUdhaarPill');
    const udhaarAmtEl = document.getElementById('globalUdhaarAmt');
    if (udhaarPill && udhaarAmtEl) {
      if (summary.sumUdhaar > 0) {
        udhaarPill.classList.remove('hidden');
        udhaarAmtEl.textContent = ui.formatINR(summary.sumUdhaar);
      } else {
        udhaarPill.classList.add('hidden');
      }
    }
  }

  function renderActiveTab() {
    const activeTab = KK.store.state.activeTab || 'overview';
    const panel = document.getElementById('tabPanelContainer');
    if (!panel) return;

    renderTopNavTabs();
    renderGlobalFilters();

    const tabModule = KK.tabs[activeTab] || KK.tabs.overview;
    panel.innerHTML = tabModule.render();
    if (typeof tabModule.afterRender === 'function') {
      tabModule.afterRender();
    }
  }

  function syncHashFromTab(tabId) {
    try {
      if (global.location.hash !== `#${tabId}`) {
        global.history.replaceState(null, '', `#${tabId}`);
      }
    } catch (_) {
      // Ignore hash restrictions if any
    }
  }

  // --- Global Actions ---
  KK.actions = {
    switchTab(tabId) {
      if (!KK.TABS.some((t) => t.id === tabId)) tabId = 'overview';
      KK.store.state.activeTab = tabId;
      KK.store.save();
      syncHashFromTab(tabId);
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    goToEntry(subTab = 'kharcha', prefill = {}) {
      KK.store.state.entrySubTab = subTab;
      KK.store.state.activeTab = 'entry';
      KK.store.save();
      if (KK.tabs.entry && typeof KK.tabs.entry.applyPrefill === 'function') {
        KK.tabs.entry.applyPrefill(prefill);
      }
      syncHashFromTab('entry');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    goToLedger(filter = 'ALL') {
      KK.store.state.ledgerFilter = filter;
      KK.store.state.activeTab = 'ledger';
      KK.store.save();
      syncHashFromTab('ledger');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    setEntrySubTab(subTab) {
      KK.store.state.entrySubTab = subTab;
      KK.store.save();
      renderActiveTab();
    },

    setGodamSubTab(subTab) {
      KK.store.state.godamSubTab = subTab;
      KK.store.save();
      renderActiveTab();
    },

    setLedgerFilter(filter) {
      KK.store.state.ledgerFilter = filter;
      KK.store.save();
      renderActiveTab();
    },

    onPeriodChange(newPeriod) {
      KK.store.setPeriod(newPeriod);
      renderActiveTab();
    },

    onCropFilterChange(val) {
      if (val === '__ADD_NEW__') {
        const cropSelect = document.getElementById('globalCropFilter');
        if (cropSelect) cropSelect.value = KK.store.state.selectedCropId;
        KK.modals.openAddCrop();
        return;
      }
      KK.store.setCropFilter(val);
      renderActiveTab();
    },

    askCropSummary(cropHindiName) {
      KK.store.state.activeTab = 'assistant';
      KK.store.save();
      syncHashFromTab('assistant');
      KK.tabs.assistant.ask(`${cropHindiName} ka poora hisaab batao`);
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    settleUdhaar(txId) {
      const res = KK.store.settleUdhaarTx(txId);
      if (!res) return;
      renderActiveTab();
      KK.ui.showToast(`Received ${KK.ui.formatINR(res.amt)} from ${res.buyer}!`, 'success');
    },

    markExpensePaid(txId) {
      const res = KK.store.markExpensePaid(txId);
      if (!res) return;
      renderActiveTab();
      KK.ui.showToast(`Marked ${KK.ui.formatINR(res.amt)} vendor expense as Paid!`, 'success');
    },

    resetDemo() {
      KK.store.resetDemo();
      syncHashFromTab('overview');
      renderActiveTab();
      KK.ui.showToast('Demo data reset to Ramesh Patidar (10 Bigha)', 'info');
    }
  };

  // --- Shared Lightweight Modals (Add Crop & Add Harvest) ---
  KK.modals = {
    openAddCrop() {
      const season = KK.store.getActiveSeasonForWrite();
      document.getElementById('modalCropSeason').value = season;
      document.getElementById('modalCropName').value = '';
      document.getElementById('modalCropHindi').value = '';
      this.updateLandHint();
      document.getElementById('addCropModal').classList.remove('hidden');
    },

    closeAddCrop() {
      document.getElementById('addCropModal').classList.add('hidden');
    },

    fillSuggestion(en, hi) {
      document.getElementById('modalCropName').value = en;
      document.getElementById('modalCropHindi').value = hi;
    },

    updateLandHint() {
      const season = document.getElementById('modalCropSeason').value;
      const used = KK.store.getCropsForPeriod(season).reduce((s, c) => s + c.bigha, 0);
      const avail = Math.max(0, +(KK.store.state.totalLandBigha - used).toFixed(2));
      document.getElementById('modalCropLandHint').textContent =
        `Available Khali Zameen in ${season}: ${avail} Bigha (Total: ${KK.store.state.totalLandBigha} Bigha)`;
      document.getElementById('modalCropBigha').value = avail > 0 ? Math.min(2, avail) : 1;
    },

    submitNewCrop(e) {
      e.preventDefault();
      const res = KK.store.addCrop({
        name: document.getElementById('modalCropName').value.trim(),
        hindiName: document.getElementById('modalCropHindi').value.trim(),
        season: document.getElementById('modalCropSeason').value,
        bigha: parseFloat(document.getElementById('modalCropBigha').value) || 0
      });
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeAddCrop();
      renderActiveTab();
      KK.ui.showToast(`${res.crop.name} (${res.crop.hindiName}) added with ${res.crop.bigha} Bigha!`, 'success');
    },

    openHarvest(cropId) {
      const crop = KK.store.getCropById(cropId);
      if (!crop) return;
      const rem = +(crop.harvestedQuintals - crop.soldQuintals).toFixed(2);
      document.getElementById('modalHarvestCropId').value = cropId;
      document.getElementById('modalHarvestSubtitle').textContent =
        `${crop.icon} ${crop.name} (${crop.hindiName}) • Current Godam: ${rem} Qtl`;
      document.getElementById('modalHarvestQty').value = '';
      document.getElementById('harvestModal').classList.remove('hidden');
    },

    closeHarvest() {
      document.getElementById('harvestModal').classList.add('hidden');
    },

    submitHarvest(e) {
      e.preventDefault();
      const cropId = document.getElementById('modalHarvestCropId').value;
      const qty = parseFloat(document.getElementById('modalHarvestQty').value) || 0;
      const res = KK.store.addHarvest(cropId, qty);
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeHarvest();
      renderActiveTab();
      KK.ui.showToast(`Added ${qty} Quintals of ${res.crop.hindiName} to Godam!`, 'success');
    }
  };

  KK.app = {
    renderActiveTab,
    init() {
      const hashTab = (global.location.hash || '').replace('#', '');
      if (hashTab && KK.TABS.some((t) => t.id === hashTab)) {
        KK.store.state.activeTab = hashTab;
      }
      renderActiveTab();
    }
  };

  global.addEventListener('DOMContentLoaded', KK.app.init);
})(window);
