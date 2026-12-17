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

    const nameEl = document.getElementById('headerFarmerName');
    const landEl = document.getElementById('headerTotalLand');
    if (nameEl) nameEl.textContent = store.state.farmerName || 'My Farm';
    if (landEl) landEl.textContent = store.state.totalLandBigha;

    const syncBtn = document.getElementById('headerSyncStatusBtn');
    if (syncBtn && KK.sync) {
      const cfg = KK.sync.config;
      syncBtn.textContent = cfg.cloudBackupEnabled
        ? `☁️ ${cfg.lastSyncStatus || 'Cloud On'}`
        : '💾 Local DB';
    }
    if (KK.pwa && typeof KK.pwa.updateDomControls === 'function') {
      KK.pwa.updateDomControls();
    }

    const periodSelect = document.getElementById('globalPeriodFilter');
    if (periodSelect) periodSelect.value = period;

    if (
      !store.state.selectedCropId ||
      (store.state.selectedCropId !== 'ALL' &&
        !periodCrops.some((c) => c.id === store.state.selectedCropId))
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
      cropSelect.value = store.state.selectedCropId || 'ALL';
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

    setBackupSubTab(subTab) {
      KK.store.state.backupSubTab = subTab;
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
      KK.ui.showToast('All farm data cleared to a clean slate.', 'info');
    }
  };

  // --- Shared Lightweight Modals (Add Crop & Add Harvest) ---
  KK.modals = {
    openAddCrop(prefill = {}) {
      const season = KK.store.getActiveSeasonForWrite();
      document.getElementById('modalCropSeason').value = season;
      document.getElementById('modalCropName').value = prefill.en || '';
      document.getElementById('modalCropHindi').value = prefill.hi || '';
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
    },

    openFarmSetup() {
      document.getElementById('modalFarmName').value = KK.store.state.farmerName || 'My Farm';
      document.getElementById('modalFarmLand').value = KK.store.state.totalLandBigha || 10;
      document.getElementById('farmSetupModal').classList.remove('hidden');
    },

    closeFarmSetup() {
      document.getElementById('farmSetupModal').classList.add('hidden');
    },

    submitFarmSetup(e) {
      e.preventDefault();
      const farmerName = document.getElementById('modalFarmName').value.trim() || 'My Farm';
      const totalLandBigha = parseFloat(document.getElementById('modalFarmLand').value) || 10;
      KK.store.updateFarmProfile({ farmerName, totalLandBigha });
      this.closeFarmSetup();
      renderActiveTab();
      KK.ui.showToast(`Updated farm profile: ${farmerName} (${totalLandBigha} Bigha)`, 'success');
    },

    openDeleteTx(txId) {
      const tx = KK.store.getTransactionById(txId);
      if (!tx) return;
      document.getElementById('modalDeleteTxId').value = tx.id;
      document.getElementById('modalDeleteTxTitle').textContent = tx.title;
      const amt = tx.type === 'sale' ? tx.netPayable : tx.amount;
      document.getElementById('modalDeleteTxMeta').textContent =
        `${tx.date} • ${KK.ui.formatINR(amt)} • ${tx.category || 'Mandi Bikri'}`;

      const impact = KK.store.getDeleteImpactText(tx.id);
      const impactBox = document.getElementById('modalDeleteImpactBox');
      if (impact) {
        impactBox.textContent = `⚠️ ${impact}`;
        impactBox.classList.remove('hidden');
      } else {
        impactBox.classList.add('hidden');
      }
      document.getElementById('deleteTxModal').classList.remove('hidden');
    },

    closeDeleteTx() {
      document.getElementById('deleteTxModal').classList.add('hidden');
    },

    confirmDeleteTx() {
      const txId = document.getElementById('modalDeleteTxId').value;
      const res = KK.store.deleteTransaction(txId);
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeDeleteTx();
      renderActiveTab();
      KK.ui.showToast(
        res.impactNote ? `Entry deleted! ${res.impactNote}` : 'Entry deleted from Khata Bahi.',
        'success'
      );
    },

    openEditTx(txId) {
      const tx = KK.store.getTransactionById(txId);
      if (!tx) return;
      document.getElementById('modalEditTxId').value = tx.id;
      document.getElementById('modalEditTxType').value = tx.type;

      const isSale = tx.type === 'sale';
      document.getElementById('modalEditExpenseFields').classList.toggle('hidden', isSale);
      document.getElementById('modalEditSaleFields').classList.toggle('hidden', !isSale);

      if (isSale) {
        document.getElementById('modalEditTxSubtitle').textContent = 'Edit Mandi Bikri entry';
        document.getElementById('modalEditSaleQty').value = tx.qtyQuintals || 0;
        document.getElementById('modalEditSaleRate').value = tx.ratePerQuintal || 0;
        document.getElementById('modalEditSaleDed').value = tx.deductions || 0;
        document.getElementById('modalEditSaleRec').value = tx.receivedAmount || 0;
        document.getElementById('modalEditSaleBuyer').value = tx.buyer || '';
        document.getElementById('modalEditSaleDate').value = tx.date || '';
        document.getElementById('modalEditTitle').required = false;
        document.getElementById('modalEditAmount').required = false;
        document.getElementById('modalEditDate').required = false;
      } else {
        const isStoreBuy = tx.type === 'store_purchase';
        const isFromStore = KK.store.isFromStoreExpense(tx);
        const meta = KK.store.resolveStoreMeta(tx);
        document.getElementById('modalEditTxSubtitle').textContent = isStoreBuy
          ? 'Edit Godam bulk purchase'
          : isFromStore
          ? 'Edit Godam-issued field Lagat'
          : 'Edit field expense entry';

        document.getElementById('modalEditCropRow').classList.toggle('hidden', isStoreBuy);
        document.getElementById('modalEditMetaRow').classList.toggle('hidden', isStoreBuy);

        const cropSelect = document.getElementById('modalEditCropId');
        cropSelect.innerHTML = KK.store.state.crops
          .map(
            (c) =>
              `<option value="${c.id}" ${c.id === tx.cropId ? 'selected' : ''}>${c.icon} ${KK.ui.escapeHtml(c.name)} (${KK.ui.escapeHtml(c.hindiName)})</option>`
          )
          .join('');

        document.getElementById('modalEditCategory').value = tx.category || 'Seed';
        document.getElementById('modalEditStatus').value = tx.paymentStatus || 'Paid';

        const qtyRow = document.getElementById('modalEditStoreQtyRow');
        if (meta && KK.store.state.store[meta.itemKey]) {
          const item = KK.store.state.store[meta.itemKey];
          qtyRow.classList.remove('hidden');
          document.getElementById('modalEditStoreLabel').textContent = `${item.icon} ${item.name} (${item.unit})`;
          document.getElementById('modalEditStoreHint').textContent = `Current Godam: ${item.qty} ${item.unit}`;
          document.getElementById('modalEditStoreQty').value = meta.qty;
        } else {
          qtyRow.classList.add('hidden');
          document.getElementById('modalEditStoreQty').value = '';
        }

        document.getElementById('modalEditTitle').value = tx.title || '';
        document.getElementById('modalEditAmount').value = tx.amount || 0;
        document.getElementById('modalEditDate').value = tx.date || '';
        document.getElementById('modalEditTitle').required = true;
        document.getElementById('modalEditAmount').required = true;
        document.getElementById('modalEditDate').required = true;
      }

      document.getElementById('editTxModal').classList.remove('hidden');
    },

    closeEditTx() {
      document.getElementById('editTxModal').classList.add('hidden');
    },

    onEditQtyChange() {
      const txId = document.getElementById('modalEditTxId').value;
      const tx = KK.store.getTransactionById(txId);
      if (!tx) return;
      const meta = KK.store.resolveStoreMeta(tx);
      if (!meta) return;
      const item = KK.store.state.store[meta.itemKey];
      const newQty = parseFloat(document.getElementById('modalEditStoreQty').value) || 0;
      if (item && KK.store.isFromStoreExpense(tx)) {
        document.getElementById('modalEditAmount').value = Math.round(newQty * item.avgCost);
      }
    },

    submitEditTx(e) {
      e.preventDefault();
      const txId = document.getElementById('modalEditTxId').value;
      const type = document.getElementById('modalEditTxType').value;

      let updates;
      if (type === 'sale') {
        updates = {
          qtyQuintals: document.getElementById('modalEditSaleQty').value,
          ratePerQuintal: document.getElementById('modalEditSaleRate').value,
          deductions: document.getElementById('modalEditSaleDed').value,
          receivedAmount: document.getElementById('modalEditSaleRec').value,
          buyer: document.getElementById('modalEditSaleBuyer').value,
          date: document.getElementById('modalEditSaleDate').value
        };
      } else {
        const qtyHidden = document.getElementById('modalEditStoreQtyRow').classList.contains('hidden');
        updates = {
          cropId: document.getElementById('modalEditCropId').value,
          category: document.getElementById('modalEditCategory').value,
          paymentStatus: document.getElementById('modalEditStatus').value,
          title: document.getElementById('modalEditTitle').value,
          amount: document.getElementById('modalEditAmount').value,
          date: document.getElementById('modalEditDate').value,
          storeQty: qtyHidden ? undefined : document.getElementById('modalEditStoreQty').value
        };
      }

      const res = KK.store.updateTransaction(txId, updates);
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeEditTx();
      renderActiveTab();
      KK.ui.showToast('Updated transaction entry ✓', 'success');
    },

    openKharchaBreakdown() {
      const { store, ui } = KK;
      const b = store.getKulKharchaBreakdown();
      const titleEl = document.getElementById('modalBreakdownTitle');
      const subEl = document.getElementById('modalBreakdownSubtitle');
      const bodyEl = document.getElementById('modalBreakdownBody');
      const totalEl = document.getElementById('modalBreakdownGrandTotal');

      if (titleEl) titleEl.textContent = `Kul Kharcha Breakdown — ${b.scopeLabel}`;
      if (subEl) {
        subEl.textContent = b.allCrops
          ? `${b.items.length} contributing entr${b.items.length === 1 ? 'y' : 'ies'} • Excludes internal Godam transfers`
          : `${b.items.length} entr${b.items.length === 1 ? 'y' : 'ies'} • Crop-level Lagat Breakdown`;
      }
      if (totalEl) totalEl.textContent = ui.formatINR(b.totalAmount);

      if (bodyEl) {
        if (b.items.length === 0) {
          bodyEl.innerHTML = ui.renderEmptyState({
            icon: '💸',
            title: 'No Expenses in Active Filter',
            subtitle: `Koi kharcha entry "${b.scopeLabel}" mein abhi nahi mili.`
          });
        } else {
          const excludedBannerHtml =
            b.allCrops && b.excludedStoreTransferCount > 0
              ? `<div class="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 font-semibold">
                  ℹ️ ${b.excludedStoreTransferCount} internal Godam-to-field transfer(s) (${ui.formatINR(b.excludedStoreTransferTotal)}) excluded so bulk Godam purchases are not double-counted.
                </div>`
              : '';

          const catHtml = b.categories
            .map((c) => {
              const pct = b.totalAmount > 0 ? Math.round((c.total / b.totalAmount) * 100) : 0;
              return `
                <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1.5">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <div class="flex items-center gap-2 font-extrabold text-slate-900 min-w-0">
                      <span>${c.icon}</span>
                      <span class="truncate">${ui.escapeHtml(c.label)}</span>
                      <span class="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded-full">${c.count}</span>
                    </div>
                    <div class="font-extrabold text-rose-700 tabular-nums shrink-0">${ui.formatINR(c.total)} <span class="text-[10px] font-semibold text-slate-400">(${pct}%)</span></div>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div class="h-full rounded-full bg-rose-500" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('');

          const listHtml = b.items
            .map((it) => {
              const meta = b.categoryMeta[it.category] || { icon: '💸', label: it.category || 'Other' };
              return `
                <div class="py-2.5 px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[10px] font-bold text-slate-500">${ui.escapeHtml(it.date)}</span>
                      <span class="text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md">${meta.icon} ${ui.escapeHtml(meta.label)}</span>
                      <span class="text-[11px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md">${ui.escapeHtml(it.targetLabel)}</span>
                    </div>
                    <div class="text-xs font-bold text-slate-800">${ui.escapeHtml(it.description)}</div>
                  </div>
                  <div class="text-sm font-extrabold tabular-nums text-rose-700 shrink-0">${ui.formatINR(it.amount)}</div>
                </div>
              `;
            })
            .join('');

          bodyEl.innerHTML = `
            ${excludedBannerHtml}
            <section class="space-y-2.5">
              <div class="flex items-center justify-between">
                <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">Section 1 — Category Summary (Highest to Lowest)</h4>
                <span class="text-[11px] font-bold text-slate-500">${b.categories.length} categor${b.categories.length === 1 ? 'y' : 'ies'}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${catHtml}
              </div>
            </section>
            <section class="space-y-2.5">
              <div class="flex items-center justify-between">
                <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">Section 2 — Itemized Expense List</h4>
                <span class="text-[11px] font-bold text-slate-500">${b.items.length} entr${b.items.length === 1 ? 'y' : 'ies'}</span>
              </div>
              <div class="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
                ${listHtml}
              </div>
            </section>
          `;
        }
      }

      document.getElementById('kharchaBreakdownModal').classList.remove('hidden');
    },

    closeKharchaBreakdown() {
      document.getElementById('kharchaBreakdownModal').classList.add('hidden');
    }
  };

  function resolveTabFromLocation() {
    const hashTab = (global.location.hash || '').replace('#', '').trim();
    if (hashTab && KK.TABS.some((t) => t.id === hashTab)) {
      return hashTab;
    }
    try {
      const params = new URLSearchParams(global.location.search || '');
      const qTab = (params.get('tab') || '').trim();
      if (qTab && KK.TABS.some((t) => t.id === qTab)) {
        return qTab;
      }
    } catch (_) {}
    return '';
  }

  KK.app = {
    renderActiveTab,
    async init() {
      const routeTab = resolveTabFromLocation();
      if (routeTab) {
        KK.store.state.activeTab = routeTab;
      }
      renderActiveTab();
      if (KK.pwa && typeof KK.pwa.init === 'function') {
        KK.pwa.init();
      }
      const hydrated = await KK.store.hydrateFromIndexedDb();
      if (hydrated) {
        renderActiveTab();
      }
    }
  };

  global.addEventListener('hashchange', () => {
    const hashTab = (global.location.hash || '').replace('#', '').trim();
    if (hashTab && KK.TABS.some((t) => t.id === hashTab) && KK.store.state.activeTab !== hashTab) {
      KK.store.state.activeTab = hashTab;
      KK.store.save();
      renderActiveTab();
    }
  });

  global.addEventListener('DOMContentLoaded', KK.app.init);
})(window);
