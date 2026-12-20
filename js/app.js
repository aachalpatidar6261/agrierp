/* ==========================================================================
   Kisan Khata (FarmLedger) — Application Router, Shell & Modal Controllers
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function renderTopNavTabs() {
    const navEl = document.getElementById('distributedTabBar');
    if (!navEl) return;

    const activeTab = KK.store.state.activeTab || 'diary';
    const udhaar = KK.store.getAllUdhaarItems();
    const pendingAmtCount = KK.store.getPendingAmountItems('FY 2026-27', 'ALL').length;
    const hisaabBadgeCount = udhaar.count + pendingAmtCount;

    navEl.innerHTML = KK.TABS.map((tab) => {
      const isActive = tab.id === activeTab;
      const badgeHtml =
        tab.id === 'hisaab' && hisaabBadgeCount > 0
          ? `<span class="ml-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950">${hisaabBadgeCount}</span>`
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
            <span class="text-[10px] font-medium opacity-75 hidden sm:inline">${tab.sub}</span>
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

    if (KK.pwa && typeof KK.pwa.updateDomControls === 'function') {
      KK.pwa.updateDomControls();
    }

    if (
      !store.state.selectedCropId ||
      (store.state.selectedCropId !== 'ALL' &&
        !periodCrops.some((c) => c.id === store.state.selectedCropId))
    ) {
      store.state.selectedCropId = 'ALL';
      store.save();
    }

    const periodSelect = document.getElementById('globalPeriodFilter');
    if (periodSelect) periodSelect.value = period;

    const cropSelect = document.getElementById('globalCropFilter');
    if (cropSelect) {
      let html = `<option value="ALL">🌾 Sabhi Fasalein (${periodCrops.length})</option>`;
      periodCrops.forEach((c) => {
        html += `<option value="${c.id}">${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</option>`;
      });
      html += `<option value="__ADD_NEW__">➕ Nayi Fasal Jodein (+ Add Crop)</option>`;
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
    const activeTab = KK.store.state.activeTab || 'diary';
    const panel = document.getElementById('tabPanelContainer');
    if (!panel) return;

    renderTopNavTabs();
    renderGlobalFilters();

    const tabModule = KK.tabs[activeTab] || KK.tabs.diary;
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
      const legacyMap = {
        overview: 'diary',
        ledger: 'hisaab',
        crops: 'more',
        godam: 'more',
        entry: 'more',
        backup: 'more',
        assistant: 'more'
      };
      if (['crops', 'godam', 'entry', 'backup'].includes(tabId)) {
        KK.store.state.moreSubTab = tabId;
      }
      if (legacyMap[tabId]) tabId = legacyMap[tabId];
      if (!KK.TABS.some((t) => t.id === tabId)) tabId = 'diary';
      KK.store.state.activeTab = tabId;
      KK.store.save();
      syncHashFromTab(tabId);
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    openMoreSection(subTab = 'crops') {
      KK.store.state.moreSubTab = subTab;
      KK.store.state.activeTab = 'more';
      KK.store.save();
      syncHashFromTab('more');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    setMoreSubTab(subTab) {
      KK.store.state.moreSubTab = subTab;
      KK.store.save();
      renderActiveTab();
    },

    goToEntry(subTab = 'kharcha', prefill = {}) {
      KK.store.state.entrySubTab = subTab;
      KK.store.state.moreSubTab = 'entry';
      KK.store.state.activeTab = 'more';
      KK.store.save();
      if (KK.tabs.entry && typeof KK.tabs.entry.applyPrefill === 'function') {
        KK.tabs.entry.applyPrefill(prefill);
      }
      syncHashFromTab('more');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    goToLedger(filter = 'ALL') {
      KK.store.state.ledgerFilter = filter;
      KK.store.state.activeTab = 'hisaab';
      KK.store.save();
      syncHashFromTab('hisaab');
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
      const match = KK.store.state.crops.find(
        (c) =>
          (c.hindiName || '').toLowerCase() === String(cropHindiName || '').toLowerCase() ||
          (c.name || '').toLowerCase() === String(cropHindiName || '').toLowerCase()
      );
      if (match) {
        KK.store.setCropFilter(match.id);
      }
      KK.store.state.activeTab = 'hisaab';
      KK.store.save();
      syncHashFromTab('hisaab');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    openInlineAmount(txId) {
      KK.modals.openPendingAmount(txId);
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
      syncHashFromTab('diary');
      renderActiveTab();
      KK.ui.showToast('All farm data cleared to a clean slate.', 'info');
    }
  };

  function syncModalBodyLock() {
    const hasOpenModal = Boolean(document.querySelector('[id$="Modal"]:not(.hidden)'));
    document.body.classList.toggle('overflow-hidden', hasOpenModal);
  }

  function setModalVisible(id, visible) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    syncModalBodyLock();
  }

  // --- Shared Lightweight Modals (Add / Edit Crop & Add Harvest) ---
  KK.modals = {
    syncScrollLock: syncModalBodyLock,

    openAddCrop(prefill = {}) {
      const season = KK.store.getActiveSeasonForWrite();
      document.getElementById('modalCropId').value = '';
      document.getElementById('modalCropTitle').textContent = '+ Nayi Fasal Jodein (Add Crop)';
      document.getElementById('modalCropSubtitle').textContent = 'Allocate Bigha from Khali Zameen';
      document.getElementById('modalCropSubmitBtn').textContent = 'Create Crop & Allocate Land ✓';
      document.getElementById('modalCropSuggestions').classList.remove('hidden');

      document.getElementById('modalCropSeason').value = season;
      document.getElementById('modalCropName').value = prefill.en || '';
      document.getElementById('modalCropHindi').value = prefill.hi || '';
      this.updateLandHint();
      setModalVisible('addCropModal', true);
    },

    openEditCrop(cropId) {
      const crop = KK.store.getCropById(cropId);
      if (!crop) return;

      document.getElementById('modalCropId').value = crop.id;
      document.getElementById('modalCropTitle').textContent = `Edit Fasal / Crop: ${crop.name}`;
      document.getElementById('modalCropSubtitle').textContent = 'Update crop details & Bigha allocation';
      document.getElementById('modalCropSubmitBtn').textContent = 'Save Changes ✓';
      document.getElementById('modalCropSuggestions').classList.add('hidden');

      const seasonSelect = document.getElementById('modalCropSeason');
      const hasSeasonOpt = Array.from(seasonSelect.options).some((o) => o.value === crop.season);
      if (!hasSeasonOpt && crop.season) {
        const opt = document.createElement('option');
        opt.value = crop.season;
        opt.textContent = crop.season;
        seasonSelect.appendChild(opt);
      }
      seasonSelect.value = crop.season || KK.store.getActiveSeasonForWrite();

      document.getElementById('modalCropName').value = crop.name || '';
      document.getElementById('modalCropHindi').value = crop.hindiName || '';
      document.getElementById('modalCropBigha').value = crop.bigha;
      this.updateLandHint();
      setModalVisible('addCropModal', true);
    },

    closeAddCrop() {
      document.getElementById('modalCropId').value = '';
      setModalVisible('addCropModal', false);
    },

    fillSuggestion(en, hi) {
      document.getElementById('modalCropName').value = en;
      document.getElementById('modalCropHindi').value = hi;
    },

    updateLandHint() {
      const season = document.getElementById('modalCropSeason').value;
      const editingCropId = document.getElementById('modalCropId').value.trim() || null;
      const { totalLand, available } = KK.store.getAvailableBigha(season, editingCropId);
      const bighaInput = document.getElementById('modalCropBigha');

      if (bighaInput) {
        bighaInput.max = String(available);
      }

      document.getElementById('modalCropLandHint').textContent = editingCropId
        ? `Available Khali Zameen in ${season} (excl. this crop): ${available} Bigha (Total: ${totalLand} Bigha)`
        : `Available Khali Zameen in ${season}: ${available} Bigha (Total: ${totalLand} Bigha)`;

      if (!editingCropId && bighaInput) {
        bighaInput.value = available > 0 ? Math.min(2, available) : 1;
      }
    },

    submitCropForm(e) {
      e.preventDefault();
      const editingCropId = document.getElementById('modalCropId').value.trim();
      const payload = {
        name: document.getElementById('modalCropName').value.trim(),
        hindiName: document.getElementById('modalCropHindi').value.trim(),
        season: document.getElementById('modalCropSeason').value,
        bigha: parseFloat(document.getElementById('modalCropBigha').value) || 0
      };

      const res = editingCropId
        ? KK.store.updateCrop(editingCropId, payload)
        : KK.store.addCrop(payload);

      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeAddCrop();
      renderActiveTab();
      KK.ui.showToast(
        editingCropId
          ? `Updated ${res.crop.name} (${res.crop.hindiName}) — ${res.crop.bigha} Bigha ✓`
          : `${res.crop.name} (${res.crop.hindiName}) added with ${res.crop.bigha} Bigha!`,
        'success'
      );
    },

    submitNewCrop(e) {
      return this.submitCropForm(e);
    },

    openHarvest(cropId) {
      const crop = KK.store.getCropById(cropId);
      if (!crop) return;
      const rem = +(crop.harvestedQuintals - crop.soldQuintals).toFixed(2);
      document.getElementById('modalHarvestCropId').value = cropId;
      document.getElementById('modalHarvestSubtitle').textContent =
        `${crop.icon} ${crop.name} (${crop.hindiName}) • Current Godam: ${rem} Qtl`;
      document.getElementById('modalHarvestQty').value = '';
      setModalVisible('harvestModal', true);
    },

    closeHarvest() {
      setModalVisible('harvestModal', false);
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
      setModalVisible('farmSetupModal', true);
    },

    closeFarmSetup() {
      setModalVisible('farmSetupModal', false);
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
      if (KK.store.isEntryLocked(tx)) {
        KK.ui.showToast('Yeh entry 🔒 Final (lock) hai. Delete nahi ho sakti.', 'error');
        return;
      }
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
      setModalVisible('deleteTxModal', true);
    },

    closeDeleteTx() {
      setModalVisible('deleteTxModal', false);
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
      if (KK.store.isEntryLocked(tx)) {
        KK.ui.showToast('Yeh entry 🔒 Final (lock) hai. Edit nahi ho sakti.', 'error');
        return;
      }
      if (tx.status === 'pending_amount' || tx.amount === null) {
        this.openPendingAmount(txId);
        return;
      }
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
        const generalOpt = `<option value="__GENERAL__" ${!tx.cropId ? 'selected' : ''}>🌾 General / Common</option>`;
        cropSelect.innerHTML =
          generalOpt +
          KK.store.state.crops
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
        document.getElementById('modalEditAmount').value = tx.amount != null ? tx.amount : '';
        document.getElementById('modalEditDate').value = tx.date || '';
        document.getElementById('modalEditTitle').required = true;
        document.getElementById('modalEditAmount').required = true;
        document.getElementById('modalEditDate').required = true;
      }

      setModalVisible('editTxModal', true);
    },

    closeEditTx() {
      setModalVisible('editTxModal', false);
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

    renderBreakdownModal(b, { title, subtitle, totalLabel, showLedgerBtn, emptySubtitle }) {
      const { ui } = KK;
      const titleEl = document.getElementById('modalBreakdownTitle');
      const subEl = document.getElementById('modalBreakdownSubtitle');
      const bodyEl = document.getElementById('modalBreakdownBody');
      const totalLabelEl = document.getElementById('modalBreakdownTotalLabel');
      const totalEl = document.getElementById('modalBreakdownGrandTotal');
      const ledgerBtn = document.getElementById('modalBreakdownLedgerBtn');

      if (titleEl) titleEl.textContent = title;
      if (subEl) subEl.textContent = subtitle;
      if (totalLabelEl) totalLabelEl.textContent = totalLabel;
      if (totalEl) totalEl.textContent = ui.formatINR(b.totalAmount);
      if (ledgerBtn) ledgerBtn.classList.toggle('hidden', !showLedgerBtn);

      if (bodyEl) {
        if (b.items.length === 0) {
          bodyEl.innerHTML = ui.renderEmptyState({
            icon: '💸',
            title: 'No Expenses Found',
            subtitle: emptySubtitle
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
              const rightHtml = it.isPending
                ? `<div class="flex items-center gap-2 shrink-0">
                    <span class="text-xs font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">Baaki ₹</span>
                    <button type="button" onclick="KisanKhata.modals.openPendingAmount('${ui.escapeHtml(it.tx.id)}')" class="kk-pending-pill">₹ Daalein</button>
                  </div>`
                : `<div class="text-sm font-extrabold tabular-nums text-rose-700 shrink-0">${ui.formatINR(it.amount)}</div>`;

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
                  ${rightHtml}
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

      setModalVisible('kharchaBreakdownModal', true);
    },

    openKharchaBreakdown() {
      this._breakdownCropId = null;
      const b = KK.store.getKulKharchaBreakdown();
      this.renderBreakdownModal(b, {
        title: `Kul Kharcha Breakdown — ${b.scopeLabel}`,
        subtitle: b.allCrops
          ? `${b.items.length} contributing entr${b.items.length === 1 ? 'y' : 'ies'} • Excludes internal Godam transfers`
          : `${b.items.length} entr${b.items.length === 1 ? 'y' : 'ies'} • Crop-level Lagat Breakdown`,
        totalLabel: 'Grand Total (Matches Kul Kharcha)',
        showLedgerBtn: true,
        emptySubtitle: `Koi kharcha entry "${b.scopeLabel}" mein abhi nahi mili.`
      });
    },

    openCropBreakdown(cropId) {
      const b = KK.store.getCropKharchaBreakdown(cropId);
      if (!b) return;
      this._breakdownCropId = cropId;
      const pendingNote = b.pendingCount > 0 ? ` • ${b.pendingCount} Baaki ₹` : '';
      this.renderBreakdownModal(b, {
        title: `${b.cropDisplayName} — Kharcha Breakdown`,
        subtitle: `${b.items.length} contributing ${b.items.length === 1 ? 'entry' : 'entries'} • ${b.crop.bigha} Bigha${pendingNote}`,
        totalLabel: `Total Kharcha (${b.cropDisplayName})`,
        showLedgerBtn: false,
        emptySubtitle: `${b.cropDisplayName} mein abhi koi kharcha entry nahi hai.`
      });
    },

    closeKharchaBreakdown() {
      this._breakdownCropId = null;
      setModalVisible('kharchaBreakdownModal', false);
    },

    openClearData() {
      setModalVisible('clearDataModal', true);
    },

    closeClearData() {
      setModalVisible('clearDataModal', false);
    },

    confirmClearData() {
      this.closeClearData();
      KK.actions.resetDemo();
    },

    openPendingAmount(txId) {
      const tx = KK.store.getTransactionById(txId);
      if (!tx) return;
      if (KK.store.isEntryLocked(tx)) {
        KK.ui.showToast('Yeh entry pehle se 🔒 Final (lock) hai.', 'info');
        return;
      }

      const crop = tx.cropId ? KK.store.getCropById(tx.cropId) : null;
      const cropText = crop
        ? `${crop.icon || '🌾'} ${crop.hindiName || crop.name}`
        : `🌾 ${tx.cropLabel || 'General / Common'}`;

      document.getElementById('modalPendingTxId').value = tx.id;
      document.getElementById('modalPendingCrop').textContent = cropText;
      document.getElementById('modalPendingCategory').textContent = tx.category || 'Other (Anya)';
      document.getElementById('modalPendingDesc').textContent = tx.title || '';

      const amtInput = document.getElementById('modalPendingAmountInput');
      amtInput.value = '';
      setModalVisible('pendingAmountModal', true);
      setTimeout(() => amtInput.focus(), 20);
    },

    closePendingAmount() {
      document.getElementById('modalPendingTxId').value = '';
      setModalVisible('pendingAmountModal', false);
    },

    submitPendingAmount(e) {
      e.preventDefault();
      const txId = document.getElementById('modalPendingTxId').value;
      const amount = document.getElementById('modalPendingAmountInput').value;
      const res = KK.store.setPendingAmount(txId, amount);
      if (!res.ok) {
        KK.ui.showToast(res.error, 'error');
        return;
      }
      this.closePendingAmount();
      renderActiveTab();
      const breakdownModal = document.getElementById('kharchaBreakdownModal');
      if (this._breakdownCropId && breakdownModal && !breakdownModal.classList.contains('hidden')) {
        this.openCropBreakdown(this._breakdownCropId);
      }
      KK.ui.showToast(
        `₹${res.tx.amount.toLocaleString('en-IN')} save aur 🔒 Final lock ho gaya ✓`,
        'success'
      );
    }
  };

  function resolveTabFromLocation() {
    const legacyMap = {
      overview: 'diary',
      ledger: 'hisaab',
      crops: 'more',
      godam: 'more',
      entry: 'more',
      backup: 'more',
      assistant: 'more'
    };
    const normalizeRoute = (rawTab) => {
      if (!rawTab) return '';
      if (['crops', 'godam', 'entry', 'backup'].includes(rawTab)) {
        KK.store.state.moreSubTab = rawTab;
      }
      const mapped = legacyMap[rawTab] || rawTab;
      return KK.TABS.some((t) => t.id === mapped) ? mapped : '';
    };
    const hashTab = normalizeRoute((global.location.hash || '').replace('#', '').trim());
    if (hashTab) return hashTab;
    try {
      const params = new URLSearchParams(global.location.search || '');
      const qTab = normalizeRoute((params.get('tab') || '').trim());
      if (qTab) return qTab;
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
    const rawHash = (global.location.hash || '').replace('#', '').trim();
    if (!rawHash) return;
    KK.actions.switchTab(rawHash);
  });

  global.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const stack = [
      ['pendingAmountModal', () => KK.modals.closePendingAmount()],
      ['clearDataModal', () => KK.modals.closeClearData()],
      ['pwaIosInstallModal', () => KK.pwa && KK.pwa.closeIosInstallModal()],
      ['kharchaBreakdownModal', () => KK.modals.closeKharchaBreakdown()],
      ['deleteTxModal', () => KK.modals.closeDeleteTx()],
      ['editTxModal', () => KK.modals.closeEditTx()],
      ['farmSetupModal', () => KK.modals.closeFarmSetup()],
      ['harvestModal', () => KK.modals.closeHarvest()],
      ['addCropModal', () => KK.modals.closeAddCrop()]
    ];
    for (const [id, closeFn] of stack) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) {
        closeFn();
        break;
      }
    }
  });

  global.addEventListener('DOMContentLoaded', KK.app.init);
})(window);
