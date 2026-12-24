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

    const tabIconMap = {
      diary: 'bookOpen',
      hisaab: 'fileText',
      more: 'sliders'
    };

    navEl.innerHTML = KK.TABS.map((tab) => {
      const isActive = tab.id === activeTab;
      const badgeHtml =
        tab.id === 'hisaab' && hisaabBadgeCount > 0
          ? `<span class="ml-1.5 text-xs font-extrabold px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-950 leading-none">${hisaabBadgeCount}</span>`
          : '';
      const iconHtml = KK.ui.svgIcon ? KK.ui.svgIcon(tabIconMap[tab.id] || 'bookOpen', 18) : '';

      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isActive}"
          onclick="KisanKhata.actions.switchTab('${tab.id}')"
          class="kk-tab-btn ${isActive ? 'is-active' : ''}">
          ${iconHtml}
          <span class="inline-flex items-center">${tab.label}${badgeHtml}</span>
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
    const landStats = store.getLandStats(store.state);
    if (nameEl) nameEl.textContent = store.state.farmerName || 'My Farm';
    if (landEl) landEl.textContent = landStats.totalBigha;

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
      let html = `<option value="ALL">Sabhi Fasalein (${periodCrops.length})</option>`;
      periodCrops.forEach((c) => {
        html += `<option value="${c.id}">${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</option>`;
      });
      html += `<option value="__ADD_NEW__">+ Nayi Fasal Jodein</option>`;
      cropSelect.innerHTML = html;
      cropSelect.value = store.state.selectedCropId || 'ALL';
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
      if (['godam', 'entry', 'backup'].includes(tabId)) {
        KK.store.state.moreSubTab = tabId;
      }
      if (legacyMap[tabId]) tabId = legacyMap[tabId];
      if (!KK.TABS.some((t) => t.id === tabId)) tabId = 'diary';
      if (tabId === 'more' && !['godam', 'entry', 'backup'].includes(KK.store.state.moreSubTab)) {
        KK.store.state.moreSubTab = 'godam';
      }
      KK.store.state.activeTab = tabId;
      KK.store.save();
      syncHashFromTab(tabId);
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    openMoreSection(subTab = 'godam') {
      KK.store.state.moreSubTab = ['godam', 'entry', 'backup'].includes(subTab) ? subTab : 'godam';
      KK.store.state.activeTab = 'more';
      KK.store.save();
      syncHashFromTab('more');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    setMoreSubTab(subTab) {
      KK.store.state.moreSubTab = ['godam', 'entry', 'backup'].includes(subTab) ? subTab : 'godam';
      KK.store.save();
      renderActiveTab();
    },

    goToGodam(action = '', opts = {}) {
      if (action === 'oldstock') {
        return this.goToEntry('oldstock', opts);
      }
      KK.store.state.moreSubTab = 'godam';
      KK.store.state.activeTab = 'more';
      KK.store.state.godamSubTab = 'inputs';
      KK.store.save();
      if (KK.tabs.godam && typeof KK.tabs.godam.applyPrefill === 'function') {
        KK.tabs.godam.applyPrefill(opts);
      }
      syncHashFromTab('more');
      renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    goToEntry(subTab = 'bikri', prefill = {}) {
      if (subTab === 'oldstock') {
        KK.store.state.entrySubTab = 'bikri';
        KK.store.state.moreSubTab = 'entry';
        KK.store.state.activeTab = 'more';
        KK.store.save();
        if (KK.tabs.entry && typeof KK.tabs.entry.openOldStock === 'function') {
          KK.tabs.entry.openOldStock();
        }
        syncHashFromTab('more');
        renderActiveTab();
        global.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (subTab === 'kharcha') {
        if (
          prefill.mode === 'buy_seed' ||
          prefill.mode === 'buy' ||
          prefill.mode === 'buy_diesel' ||
          prefill.mode === 'use' ||
          prefill.mode === 'use_seed' ||
          prefill.mode === 'own_tractor'
        ) {
          return this.goToGodam('inputs', prefill);
        }
        KK.store.state.activeTab = 'diary';
        KK.store.save();
        syncHashFromTab('diary');
        renderActiveTab();
        global.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      KK.store.state.entrySubTab = 'bikri';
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
      KK.modals.openVasooli(txId);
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
    _cropSeedSource: 'later',

    setCropSeedSource(source) {
      const next = source === 'market' || source === 'godam' ? source : 'later';
      this._cropSeedSource = next;
      const box = document.getElementById('modalCropSeedBox');
      if (box) {
        box.querySelectorAll('[data-seed-source]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.seedSource === next);
        });
      }
      const marketEl = document.getElementById('modalSeedMarketFields');
      const godamEl = document.getElementById('modalSeedGodamFields');
      const isMarket = next === 'market';
      const isGodam = next === 'godam';
      if (marketEl) {
        marketEl.classList.toggle('hidden', !isMarket);
        marketEl.querySelectorAll('input, select').forEach((el) => {
          el.disabled = !isMarket;
        });
      }
      if (godamEl) {
        godamEl.classList.toggle('hidden', !isGodam);
        godamEl.querySelectorAll('input, select').forEach((el) => {
          el.disabled = !isGodam;
        });
      }
      if (isGodam) {
        this.populateCropSeedGodamSelect();
      }
    },

    populateCropSeedGodamSelect() {
      const selectEl = document.getElementById('modalSeedGodamItem');
      const inputsWrap = document.getElementById('modalSeedGodamInputs');
      const emptyEl = document.getElementById('modalSeedGodamEmpty');
      const qtyEl = document.getElementById('modalSeedGodamQty');
      if (!selectEl) return;

      const availableSeeds = KK.store
        .getStoreTotals()
        .seedItems.filter((it) => Number(it.qty) > 0);

      if (availableSeeds.length === 0) {
        selectEl.innerHTML = '';
        selectEl.disabled = true;
        if (inputsWrap) inputsWrap.classList.add('hidden');
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (qtyEl) {
          qtyEl.value = '';
          qtyEl.disabled = true;
          qtyEl.removeAttribute('max');
          qtyEl.placeholder = 'e.g., 10';
        }
        return;
      }

      const prevVal = selectEl.value;
      selectEl.disabled = false;
      selectEl.innerHTML = availableSeeds
        .map((it) => {
          const itemTitle = it.name || it.label || it.key;
          return `<option value="${KK.ui.escapeHtml(it.key)}">${KK.ui.escapeHtml(itemTitle)} — ${it.qty} ${KK.ui.escapeHtml(it.unit || 'kg')}</option>`;
        })
        .join('');
      if (prevVal && availableSeeds.some((it) => it.key === prevVal)) {
        selectEl.value = prevVal;
      }
      if (inputsWrap) inputsWrap.classList.remove('hidden');
      if (emptyEl) emptyEl.classList.add('hidden');
      if (qtyEl) qtyEl.disabled = false;
      this.onCropSeedGodamChange();
    },

    onCropSeedGodamChange() {
      const selectEl = document.getElementById('modalSeedGodamItem');
      const qtyEl = document.getElementById('modalSeedGodamQty');
      if (!selectEl || !qtyEl) return;
      const item = KK.store.state.store[selectEl.value];
      qtyEl.setCustomValidity('');
      if (item && Number(item.qty) > 0) {
        qtyEl.max = String(item.qty);
        qtyEl.placeholder = `Max: ${item.qty} ${item.unit || 'kg'}`;
      } else {
        qtyEl.removeAttribute('max');
        qtyEl.placeholder = 'e.g., 10';
      }
    },

    openAddCrop(prefill = {}) {
      const season = KK.store.getActiveSeasonForWrite();
      document.getElementById('modalCropId').value = '';
      document.getElementById('modalCropTitle').textContent = '+ Nayi Fasal Jodein';
      const subEl = document.getElementById('modalCropSubtitle');
      if (subEl) subEl.textContent = '';
      document.getElementById('modalCropSubmitBtn').textContent = 'Fasal Save Karein ✓';
      document.getElementById('modalCropSuggestions').classList.remove('hidden');
      const seedBox = document.getElementById('modalCropSeedBox');
      if (seedBox) seedBox.classList.remove('hidden');

      document.getElementById('modalCropSeason').value = season;
      document.getElementById('modalCropName').value = prefill.en || '';
      document.getElementById('modalCropHindi').value = prefill.hi || '';
      const marketQtyEl = document.getElementById('modalSeedMarketQty');
      const marketCostEl = document.getElementById('modalSeedMarketCost');
      const godamQtyEl = document.getElementById('modalSeedGodamQty');
      const quickLandEl = document.getElementById('modalQuickTotalLand');
      if (marketQtyEl) marketQtyEl.value = '';
      if (marketCostEl) marketCostEl.value = '';
      if (godamQtyEl) godamQtyEl.value = '';
      if (quickLandEl) quickLandEl.value = '';
      this.populateCropSeedGodamSelect();
      this.setCropSeedSource('later');
      this.updateLandHint();
      setModalVisible('addCropModal', true);
    },

    openEditCrop(cropId) {
      const crop = KK.store.getCropById(cropId);
      if (!crop) return;

      document.getElementById('modalCropId').value = crop.id;
      document.getElementById('modalCropTitle').textContent = `Edit Fasal / Crop: ${crop.name}`;
      const subEl = document.getElementById('modalCropSubtitle');
      if (subEl) subEl.textContent = 'Update crop details & Bigha allocation';
      document.getElementById('modalCropSubmitBtn').textContent = 'Save Changes ✓';
      document.getElementById('modalCropSuggestions').classList.add('hidden');
      const seedBox = document.getElementById('modalCropSeedBox');
      if (seedBox) seedBox.classList.add('hidden');
      this._cropSeedSource = 'later';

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

    updateLandHint(opts = {}) {
      const preserveInput = Boolean(opts && opts.preserveInput);
      const season = document.getElementById('modalCropSeason').value;
      const editingCropId = document.getElementById('modalCropId').value.trim() || null;
      const { totalBigha, lockedBigha, availableBigha } = KK.store.getLandStats(season, editingCropId);
      const bighaInput = document.getElementById('modalCropBigha');
      const hintEl = document.getElementById('modalCropLandHint');
      const quickBox = document.getElementById('modalQuickLandBox');
      const quickInput = document.getElementById('modalQuickTotalLand');

      if (!preserveInput && !editingCropId && bighaInput) {
        bighaInput.value = totalBigha > 0 && availableBigha >= 0.5 ? Math.min(2, availableBigha) : 1;
      }

      const enteredBigha = bighaInput ? parseFloat(bighaInput.value) || 0 : 0;

      if (bighaInput) {
        bighaInput.setCustomValidity('');
        if (totalBigha > 0 && availableBigha >= 0.5) {
          bighaInput.max = String(availableBigha);
        } else {
          bighaInput.removeAttribute('max');
        }
      }

      const needsMoreLand =
        totalBigha === 0 || availableBigha < 0.5 || enteredBigha > availableBigha;

      if (hintEl) {
        if (totalBigha === 0) {
          hintEl.className = 'bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5 text-sm font-bold text-amber-950';
          hintEl.textContent = `Total : ${availableBigha} Bigha`;
        } else if (availableBigha < 0.5) {
          hintEl.className = 'bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5 text-sm font-bold text-amber-950';
          hintEl.textContent = `Total : ${availableBigha} Bigha (Khali zameen nahi bachi)`;
        } else if (enteredBigha > availableBigha) {
          hintEl.className = 'bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5 text-sm font-bold text-amber-950';
          hintEl.textContent = `Total : ${availableBigha} Bigha (Sirf ${availableBigha} Bigha khali)`;
        } else {
          hintEl.className = 'bg-kisan-50 border border-kisan-200 rounded-xl px-3 py-1.5 text-sm font-bold text-kisan-900';
          hintEl.textContent = `Total : ${availableBigha} Bigha`;
        }
      }

      if (quickBox && quickInput) {
        quickBox.classList.toggle('hidden', !needsMoreLand);
        quickInput.step = 'any';
        quickInput.min = '0.01';
        quickInput.setCustomValidity('');
      }
    },

    applyQuickTotalLand() {
      const quickInput = document.getElementById('modalQuickTotalLand');
      const season = document.getElementById('modalCropSeason').value;
      const editingCropId = document.getElementById('modalCropId').value.trim() || null;
      const { totalBigha: currentTotalBigha } = KK.store.getLandStats(season, editingCropId);
      const addVal = parseFloat(quickInput ? quickInput.value : '');
      if (Number.isNaN(addVal) || addVal <= 0) {
        KK.ui.showToast('Sahi Bigha number daalein (e.g., 0.5 ya 1).', 'error');
        if (quickInput) quickInput.focus();
        return;
      }
      const newTotal = +(Number(currentTotalBigha) + addVal).toFixed(2);
      const res = KK.store.updateFarmProfile({ totalLandBigha: newTotal });
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      if (quickInput) quickInput.value = '';
      this.updateLandHint({ preserveInput: true });
      renderActiveTab();
      KK.ui.showToast(`Total Zameen ${res.totalLandBigha} Bigha set ho gayi ✓`, 'success');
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

      const seedSource = editingCropId ? 'later' : this._cropSeedSource || 'later';
      let marketQty = 0;
      let marketCost = 0;
      let godamItemKey = '';
      let godamQty = 0;
      let godamItem = null;

      if (!editingCropId && seedSource === 'market') {
        const marketQtyEl = document.getElementById('modalSeedMarketQty');
        const marketCostEl = document.getElementById('modalSeedMarketCost');
        marketQty = marketQtyEl ? parseFloat(marketQtyEl.value) || 0 : 0;
        marketCost = marketCostEl ? parseFloat(marketCostEl.value) || 0 : 0;
        if (marketCost <= 0) {
          KK.ui.showToast('Kripya Seed Cost (₹) daalein.', 'error');
          if (marketCostEl) marketCostEl.focus();
          return;
        }
      } else if (!editingCropId && seedSource === 'godam') {
        const godamSelectEl = document.getElementById('modalSeedGodamItem');
        const godamQtyEl = document.getElementById('modalSeedGodamQty');
        godamItemKey = godamSelectEl ? godamSelectEl.value : '';
        godamQty = godamQtyEl ? parseFloat(godamQtyEl.value) || 0 : 0;
        godamItem = godamItemKey ? KK.store.state.store[godamItemKey] : null;
        if (!godamItem || Number(godamItem.qty) <= 0) {
          KK.ui.showToast('Godam mein koi Beej stock nahi hai.', 'error');
          return;
        }
        if (godamQty <= 0) {
          KK.ui.showToast('Kripya Godam se lagaye Beej ki Qty daalein.', 'error');
          if (godamQtyEl) godamQtyEl.focus();
          return;
        }
        if (godamQty > Number(godamItem.qty)) {
          const godamLabel = godamItem.name || godamItem.label || godamItemKey;
          KK.ui.showToast(
            `Sirf ${godamItem.qty} ${godamItem.unit || 'kg'} ${godamLabel} bacha hai.`,
            'error'
          );
          if (godamQtyEl) godamQtyEl.focus();
          return;
        }
      }

      const res = editingCropId
        ? KK.store.updateCrop(editingCropId, payload)
        : KK.store.addCrop(payload);

      if (!res.ok) return KK.ui.showToast(res.error, 'error');

      const cropLabel = res.crop.hindiName || res.crop.name;
      const today = KK.ui.getTodayFormatted();
      const nowIso = new Date().toISOString();
      let seedMsg = '';

      if (!editingCropId && seedSource === 'market') {
        const seedRes = KK.store.recordFieldExpense({
          category: 'Seed',
          title: marketQty > 0
            ? `Market Purchase: ${cropLabel} Beej (${marketQty} kg)`
            : `Market Purchase: ${cropLabel} Beej`,
          amount: marketCost,
          paymentStatus: 'Paid',
          cropId: res.crop.id,
          season: res.crop.season,
          date: today,
          createdAt: nowIso
        });
        if (!seedRes.ok) {
          KK.ui.showToast(seedRes.error, 'error');
        } else {
          seedMsg = ` • Beej ₹${Math.round(marketCost)} added`;
        }
      } else if (!editingCropId && seedSource === 'godam' && godamItem) {
        const unit = godamItem.unit || 'kg';
        const godamLabel = godamItem.name || godamItem.label || godamItemKey;
        const transferAmt = Math.round(godamQty * (Number(godamItem.avgCost) || 0));
        const seedRes = KK.store.recordFieldExpense({
          category: 'Seed',
          title: `${cropLabel} Beej — ${godamLabel} (${godamQty} ${unit})`,
          amount: transferAmt,
          paymentStatus: 'Paid',
          cropId: res.crop.id,
          season: res.crop.season,
          date: today,
          createdAt: nowIso,
          storeDeduction: { itemKey: godamItemKey, qty: godamQty },
          allowZero: true
        });
        if (!seedRes.ok) {
          KK.ui.showToast(seedRes.error, 'error');
        } else {
          seedMsg = ` • Godam se ${godamQty} ${unit} ${godamLabel} kam kiya`;
        }
      } else if (!editingCropId && seedSource === 'later') {
        const pendingSeedRes = KK.store.recordPendingSeedExpense({
          cropId: res.crop.id,
          season: res.crop.season,
          cropLabel,
          date: today,
          createdAt: nowIso
        });
        if (pendingSeedRes.ok) {
          seedMsg = ' • Beej payment Baad Mein diary mein joda gaya';
        }
      }

      this.closeAddCrop();
      renderActiveTab();
      KK.ui.showToast(
        editingCropId
          ? `Updated ${res.crop.name} (${res.crop.hindiName}) — ${res.crop.bigha} Bigha ✓`
          : `${res.crop.name} (${res.crop.hindiName}) added with ${res.crop.bigha} Bigha!${seedMsg}`,
        'success'
      );
    },

    submitNewCrop(e) {
      return this.submitCropForm(e);
    },

    getHarvestDestination() {
      const mandiRadio = document.getElementById('harvestDestMandi');
      return mandiRadio && mandiRadio.checked ? 'mandi_direct' : 'godam';
    },

    onHarvestDestChange() {
      const dest = this.getHarvestDestination();
      const isGodam = dest === 'godam';
      const cardGodam = document.getElementById('harvestCardGodam');
      const cardMandi = document.getElementById('harvestCardMandi');
      const godamFields = document.getElementById('harvestGodamFields');
      const qtyInput = document.getElementById('modalHarvestQty');

      if (cardGodam) {
        cardGodam.classList.toggle('is-selected', isGodam);
      }
      if (cardMandi) {
        cardMandi.classList.toggle('is-selected', !isGodam);
      }
      if (godamFields) {
        godamFields.classList.toggle('opacity-55', !isGodam);
      }
      if (qtyInput) {
        qtyInput.required = isGodam;
      }
    },

    selectGodamHarvestOption() {
      const godamRadio = document.getElementById('harvestDestGodam');
      if (godamRadio && !godamRadio.checked) {
        godamRadio.checked = true;
        this.onHarvestDestChange();
      }
    },

    openHarvest(cropId, { mode = 'add' } = {}) {
      const crop = KK.store.getCropById(cropId);
      if (!crop) return;
      const cropDisplayName =
        crop.hindiName && crop.hindiName.toLowerCase() !== crop.name.toLowerCase()
          ? `${crop.name} (${crop.hindiName})`
          : crop.name;
      document.getElementById('modalHarvestCropId').value = cropId;
      document.getElementById('modalHarvestMode').value = mode;
      document.getElementById('modalHarvestTitle').textContent = 'Nayi Upaj (Add Harvest)';
      document.getElementById('modalHarvestSubtitle').textContent =
        `${cropDisplayName} • ${crop.bigha} Bigha`;

      const godamRadio = document.getElementById('harvestDestGodam');
      if (godamRadio) godamRadio.checked = true;
      const unitSelect = document.getElementById('modalHarvestUnit');
      if (unitSelect) unitSelect.value = 'qtl';
      const qtyInput = document.getElementById('modalHarvestQty');
      if (qtyInput) {
        qtyInput.min = '0.01';
        qtyInput.step = 'any';
        qtyInput.required = true;
        qtyInput.value = '';
      }
      document.getElementById('modalHarvestSubmitBtn').textContent = 'Save Upaj ✓';
      this.onHarvestDestChange();
      setModalVisible('harvestModal', true);
    },

    closeHarvest() {
      setModalVisible('harvestModal', false);
    },

    submitHarvest(e) {
      e.preventDefault();
      const cropId = document.getElementById('modalHarvestCropId').value;
      const mode = document.getElementById('modalHarvestMode').value || 'add';
      const destination = this.getHarvestDestination();
      const unit = document.getElementById('modalHarvestUnit')?.value || 'qtl';
      const qty = parseFloat(document.getElementById('modalHarvestQty')?.value) || 0;

      if (destination === 'godam' && qty <= 0) {
        return KK.ui.showToast('Kitna nikla sahi matra darj karein.', 'error');
      }

      const payload = {
        qty,
        unit,
        destination,
        complete: mode === 'complete' || destination === 'mandi_direct'
      };
      const res =
        mode === 'complete'
          ? KK.store.markCropHarvested(cropId, payload)
          : KK.store.addHarvest(cropId, payload);
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeHarvest();
      renderActiveTab();

      const cropLabel = res.crop.hindiName || res.crop.name;
      if (destination === 'mandi_direct') {
        KK.ui.showToast(
          `${cropLabel} Direct to Mandi saved (Weight Pending — Bikri mein exact quintal likhein) ✓`,
          'success'
        );
      } else if (unit === 'kg') {
        KK.ui.showToast(
          `${cropLabel}: ${qty} Kg (${res.addedQtl} Qtl) Godam mein save ho gaya ✓`,
          'success'
        );
      } else {
        KK.ui.showToast(`${cropLabel}: ${qty} Qtl Godam mein save ho gaya ✓`, 'success');
      }
    },

    openDestroyCrop(cropId) {
      const crop = KK.store.getCropById(cropId);
      if (!crop) return;
      document.getElementById('modalDestroyCropId').value = cropId;
      document.getElementById('modalDestroySubtitle').textContent =
        `${crop.name} (${crop.hindiName}) • ${crop.bigha} Bigha`;
      document.getElementById('modalDestroyReason').value = '';
      setModalVisible('destroyCropModal', true);
    },

    closeDestroyCrop() {
      setModalVisible('destroyCropModal', false);
    },

    submitDestroyCrop(e) {
      e.preventDefault();
      const cropId = document.getElementById('modalDestroyCropId').value;
      const reason = document.getElementById('modalDestroyReason').value.trim();
      const res = KK.store.markCropDestroyed(cropId, reason);
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeDestroyCrop();
      renderActiveTab();
      KK.ui.showToast(
        `${res.crop.hindiName} Destroy mark ho gayi — ${res.crop.bigha} Bigha ab khali hai (kharcha Hisaab mein hai).`,
        'info'
      );
    },

    confirmDeleteCrop(cropId) {
      const res = KK.store.deleteCrop(cropId);
      if (!res.ok) {
        KK.ui.showToast(res.error, 'error');
        return;
      }
      renderActiveTab();
      KK.ui.showToast(`${res.crop.hindiName} card hata diya gaya (Hisaab history surakshit hai).`, 'info');
    },

    openFarmSetup() {
      const { totalBigha, lockedBigha } = KK.store.getLandStats(KK.store.state);
      const landInput = document.getElementById('modalFarmLand');
      const lockHint = document.getElementById('modalFarmLandLockHint');
      document.getElementById('modalFarmName').value = KK.store.state.farmerName || 'My Farm';
      landInput.value = totalBigha;
      landInput.min = String(lockedBigha > 0 ? lockedBigha : 0);
      if (lockHint) {
        lockHint.classList.toggle('hidden', lockedBigha <= 0);
        lockHint.textContent =
          lockedBigha > 0
            ? `Abhi ${lockedBigha} Bigha mein chalu fasal khadi hai (is se kam nahi kar sakte).`
            : '';
      }
      setModalVisible('farmSetupModal', true);
    },

    closeFarmSetup() {
      setModalVisible('farmSetupModal', false);
    },

    submitFarmSetup(e) {
      e.preventDefault();
      const farmerName = document.getElementById('modalFarmName').value.trim() || 'My Farm';
      const parsedLand = parseFloat(document.getElementById('modalFarmLand').value);
      const totalLandBigha = Number.isFinite(parsedLand) && parsedLand >= 0 ? parsedLand : 0;
      const res = KK.store.updateFarmProfile({ farmerName, totalLandBigha });
      if (!res.ok) return KK.ui.showToast(res.error, 'error');
      this.closeFarmSetup();
      renderActiveTab();
      KK.ui.showToast(`Updated farm profile: ${farmerName} (${res.totalLandBigha} Bigha)`, 'success');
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

    renderBreakdownModal(b, { title, subtitle, totalLabel, emptySubtitle }) {
      const { ui } = KK;
      const titleEl = document.getElementById('modalBreakdownTitle');
      const subEl = document.getElementById('modalBreakdownSubtitle');
      const bodyEl = document.getElementById('modalBreakdownBody');
      const totalLabelEl = document.getElementById('modalBreakdownTotalLabel');
      const totalEl = document.getElementById('modalBreakdownGrandTotal');

      if (titleEl) titleEl.textContent = title;
      if (subEl) {
        subEl.textContent = subtitle || '';
        subEl.classList.toggle('hidden', !subtitle);
      }
      if (totalLabelEl) totalLabelEl.textContent = totalLabel;
      if (totalEl) totalEl.textContent = ui.formatINR(b.totalAmount);

      if (bodyEl) {
        if (b.items.length === 0) {
          bodyEl.innerHTML = ui.renderEmptyState({
            icon: '💸',
            title: 'Koi Kharcha Nahi Mila',
            subtitle: emptySubtitle
          });
        } else {
          const excludedBannerHtml =
            b.allCrops && b.excludedStoreTransferCount > 0
              ? `<div class="bg-amber-50 border border-amber-200 rounded-xl p-3 kk-text-13 text-amber-950 font-semibold">
                  ℹ️ Godam se liya gaya ${b.excludedStoreTransferCount} samaan (${ui.formatINR(b.excludedStoreTransferTotal)}) yahan nahi gina — Godam kharid alag se jodi hai.
                </div>`
              : '';

          const catHtml = b.categories
            .map((c) => {
              const pct = b.totalAmount > 0 ? Math.round((c.total / b.totalAmount) * 100) : 0;
              return `
                <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1.5">
                  <div class="flex items-center justify-between gap-2 text-sm">
                    <div class="flex items-center gap-2 font-extrabold text-slate-900 min-w-0">
                      <span>${c.icon}</span>
                      <span class="truncate">${ui.escapeHtml(c.label)}</span>
                      <span class="kk-text-13 font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-full">${c.count}</span>
                    </div>
                    <div class="font-extrabold text-rose-700 tabular-nums shrink-0">${ui.formatINR(c.total)} <span class="kk-text-13 font-semibold text-slate-700">(${pct}%)</span></div>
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
              const meta = b.categoryMeta[it.category] || { icon: '💸', label: it.category || 'Anya' };
              const rightHtml = it.isPending
                ? `<div class="flex items-center gap-2 shrink-0">
                    <span class="kk-text-13 font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-full">Baaki ₹</span>
                    <button type="button" onclick="KisanKhata.modals.openPendingAmount('${ui.escapeHtml(it.tx.id)}')" class="kk-pending-pill">₹ Daalein</button>
                  </div>`
                : `<div class="text-base font-extrabold tabular-nums text-rose-700 shrink-0">${ui.formatINR(it.amount)}</div>`;

              return `
                <div class="py-3 px-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div class="min-w-0 space-y-1.5">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="kk-text-13 font-semibold text-slate-700">${ui.escapeHtml(it.date)}</span>
                      <span class="kk-text-13 font-bold bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-md">${meta.icon} ${ui.escapeHtml(meta.label)}</span>
                      <span class="kk-text-13 font-extrabold bg-slate-100 text-slate-800 border border-slate-200 px-2.5 py-0.5 rounded-md">${ui.escapeHtml(it.targetLabel)}</span>
                    </div>
                    <div class="text-sm font-bold text-slate-900">${ui.escapeHtml(it.description)}</div>
                  </div>
                  ${rightHtml}
                </div>
              `;
            })
            .join('');

          bodyEl.innerHTML = `
            ${excludedBannerHtml}
            <section class="space-y-2.5">
              <h4 class="text-sm font-extrabold text-slate-800">Kis Cheez Par Kitna Kharcha</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${catHtml}
              </div>
            </section>
            <section class="space-y-2.5">
              <div class="flex items-center justify-between">
                <h4 class="text-sm font-extrabold text-slate-800">Sabhi Kharche</h4>
                <span class="kk-text-13 font-bold text-slate-700">${b.items.length} entries</span>
              </div>
              <div class="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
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
      const periodLabel = KK.ui.getPeriodDisplayLabel(b.period);
      this.renderBreakdownModal(b, {
        title: `Kul Kharcha — ${periodLabel}`,
        subtitle: '',
        totalLabel: 'Kul Kharcha',
        emptySubtitle: ''
      });
    },

    openCropBreakdown(cropId) {
      const b = KK.store.getCropKharchaBreakdown(cropId);
      if (!b) return;
      this._breakdownCropId = cropId;
      const pendingNote = b.pendingCount > 0 ? ` • ${b.pendingCount} Baaki ₹` : '';
      this.renderBreakdownModal(b, {
        title: `${b.cropDisplayName} — Kharcha`,
        subtitle: `${b.items.length} entries • ${b.crop.bigha} Bigha${pendingNote}`,
        totalLabel: `Kul Kharcha (${b.cropDisplayName})`,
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
      document.getElementById('modalPendingCategory').textContent = KK.store.getCategoryDisplayLabel(tx.category);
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
    },

    _vasooliSelectedTxId: '',
    _vasooliOption: 'full',

    openVasooli(txId = '') {
      const receivables = KK.store
        .getAllUdhaarItems()
        .receivables.slice()
        .reverse();

      const emptyEl = document.getElementById('vasooliEmptyState');
      const wrapEl = document.getElementById('vasooliContentWrap');
      const subEl = document.getElementById('vasooliModalSubtitle');
      const amtInput = document.getElementById('vasooliAmountInput');

      if (receivables.length === 0) {
        this._vasooliSelectedTxId = '';
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (wrapEl) wrapEl.classList.add('hidden');
        if (subEl) subEl.textContent = '0 pending sales';
        setModalVisible('vasooliModal', true);
        return;
      }

      if (emptyEl) emptyEl.classList.add('hidden');
      if (wrapEl) wrapEl.classList.remove('hidden');

      const preferred =
        (txId && receivables.find((t) => t.id === txId)) ||
        (this._vasooliSelectedTxId &&
          receivables.find((t) => t.id === this._vasooliSelectedTxId)) ||
        receivables[0];

      this._vasooliSelectedTxId = preferred.id;
      if (amtInput) amtInput.value = '';
      this.renderVasooliSaleDetails(receivables);
      this.setVasooliOption('full');
      setModalVisible('vasooliModal', true);
    },

    renderVasooliSaleDetails(receivablesList = null) {
      const receivables =
        receivablesList ||
        KK.store
          .getAllUdhaarItems()
          .receivables.slice()
          .reverse();
      const emptyEl = document.getElementById('vasooliEmptyState');
      const wrapEl = document.getElementById('vasooliContentWrap');
      const subEl = document.getElementById('vasooliModalSubtitle');

      if (receivables.length === 0) {
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (wrapEl) wrapEl.classList.add('hidden');
        if (subEl) subEl.textContent = '0 pending sales';
        return;
      }

      const selected =
        receivables.find((t) => t.id === this._vasooliSelectedTxId) || receivables[0];
      this._vasooliSelectedTxId = selected.id;

      const totalUdhaar = receivables.reduce(
        (sum, t) => sum + (Number(t.pendingUdhaar) || 0),
        0
      );
      if (subEl) {
        subEl.textContent = `${receivables.length} pending sale${receivables.length === 1 ? '' : 's'} • Baaki ${KK.ui.formatINR(totalUdhaar)}`;
      }

      const selectorWrap = document.getElementById('vasooliSaleSelectorWrap');
      const listEl = document.getElementById('vasooliSaleList');
      if (selectorWrap && listEl) {
        selectorWrap.classList.toggle('hidden', receivables.length <= 1);
        listEl.innerHTML = receivables
          .map((tx) => {
            const c = KK.store.getCropById(tx.cropId);
            const cropName = c ? c.hindiName || c.name : tx.cropLabel || 'Fasal';
            const isSel = tx.id === selected.id;
            return `
              <button
                type="button"
                onclick="KisanKhata.modals.selectVasooliSale('${KK.ui.escapeHtml(tx.id)}')"
                class="kk-vasooli-sale-pill ${isSel ? 'is-active' : ''}"
              >
                <span>${KK.ui.escapeHtml(tx.buyer || 'Mandi')} • ${KK.ui.escapeHtml(cropName)}</span>
                <span>${KK.ui.formatINR(tx.pendingUdhaar)}</span>
              </button>
            `;
          })
          .join('');
      }

      const crop = KK.store.getCropById(selected.cropId);
      const cropBase = crop
        ? crop.hindiName || crop.name
        : selected.cropLabel || 'Fasal';
      const cropWithQty =
        Number(selected.qtyQuintals) > 0
          ? `${cropBase} (${selected.qtyQuintals} Qtl)`
          : cropBase;
      const remaining = Math.max(0, Number(selected.pendingUdhaar) || 0);

      document.getElementById('vasooliTxId').value = selected.id;
      document.getElementById('vasooliVyapari').textContent =
        selected.buyer || 'Local Mandi Vyapari';
      document.getElementById('vasooliCrop').textContent = cropWithQty;
      document.getElementById('vasooliTotalSale').textContent = KK.ui.formatINR(
        selected.netPayable
      );
      document.getElementById('vasooliRemainingBaaki').textContent = KK.ui.formatINR(remaining);

      const fullBtn = document.getElementById('vasooliFullOptionBtn');
      if (fullBtn) {
        fullBtn.textContent = `Full Payment (${KK.ui.formatINR(remaining)})`;
      }

      const amtInput = document.getElementById('vasooliAmountInput');
      if (amtInput) {
        amtInput.max = String(Math.max(1, remaining));
      }

      const historyWrap = document.getElementById('vasooliHistoryWrap');
      const historyList = document.getElementById('vasooliHistoryList');
      const hist = Array.isArray(selected.vasooliHistory) ? selected.vasooliHistory : [];
      if (historyWrap && historyList) {
        if (hist.length === 0) {
          historyWrap.classList.add('hidden');
          historyList.innerHTML = '';
        } else {
          historyWrap.classList.remove('hidden');
          historyList.innerHTML = hist
            .slice()
            .reverse()
            .map((h) => {
              const when = KK.ui.formatISTDateTime(h.createdAt, h.date || selected.date);
              return `<div class="kk-text-13 text-slate-700 font-semibold">${KK.ui.escapeHtml(when)} — <strong class="text-slate-900">${KK.ui.formatINR(h.amount)}</strong></div>`;
            })
            .join('');
        }
      }

      this.updateVasooliLiveState();
    },

    selectVasooliSale(txId) {
      this._vasooliSelectedTxId = txId;
      const amtInput = document.getElementById('vasooliAmountInput');
      if (amtInput) amtInput.value = '';
      this.renderVasooliSaleDetails();
    },

    setVasooliOption(option) {
      const next = option === 'part' ? 'part' : 'full';
      this._vasooliOption = next;
      const fullBtn = document.getElementById('vasooliFullOptionBtn');
      const partBtn = document.getElementById('vasooliPartOptionBtn');
      const partWrap = document.getElementById('vasooliPartWrap');
      const amtInput = document.getElementById('vasooliAmountInput');

      if (fullBtn) fullBtn.classList.toggle('is-active', next === 'full');
      if (partBtn) partBtn.classList.toggle('is-active', next === 'part');
      if (partWrap) partWrap.classList.toggle('hidden', next !== 'part');
      if (amtInput) {
        amtInput.disabled = next !== 'part';
        amtInput.required = next === 'part';
      }
      this.updateVasooliLiveState();
      if (next === 'part' && amtInput) {
        setTimeout(() => amtInput.focus(), 20);
      }
    },

    onVasooliAmountInput() {
      this.updateVasooliLiveState();
    },

    updateVasooliLiveState() {
      const txId = document.getElementById('vasooliTxId')?.value;
      const tx = txId ? KK.store.getTransactionById(txId) : null;
      const remaining = Math.max(0, Number(tx && tx.pendingUdhaar) || 0);
      const amtInput = document.getElementById('vasooliAmountInput');
      const hintEl = document.getElementById('vasooliRemainingHint');
      const submitBtn = document.getElementById('vasooliSubmitBtn');

      if (this._vasooliOption === 'full') {
        if (submitBtn) {
          submitBtn.textContent = `Vasooli Save Karein (${KK.ui.formatINR(remaining)})`;
        }
        return;
      }

      const raw = amtInput ? parseFloat(amtInput.value) : 0;
      const entered = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
      const afterLeft = Math.max(0, remaining - entered);

      if (hintEl) {
        hintEl.textContent =
          entered > remaining
            ? `Sirf ${KK.ui.formatINR(remaining)} baaki hai.`
            : `Baaki bachega: ${KK.ui.formatINR(afterLeft)}`;
      }
      if (submitBtn) {
        submitBtn.textContent = `Vasooli Save Karein (${KK.ui.formatINR(entered)})`;
      }
    },

    closeVasooli() {
      this._vasooliSelectedTxId = '';
      setModalVisible('vasooliModal', false);
    },

    submitVasooli(e) {
      e.preventDefault();
      const txId = document.getElementById('vasooliTxId').value;
      const tx = KK.store.getTransactionById(txId);
      const amtInput = document.getElementById('vasooliAmountInput');
      const remaining = Math.max(0, Number(tx && tx.pendingUdhaar) || 0);
      const amount =
        this._vasooliOption === 'full'
          ? remaining
          : amtInput
          ? parseFloat(amtInput.value) || 0
          : 0;

      const res = KK.store.recordSaleVasooli({
        txId,
        amount,
        createdAt: new Date().toISOString()
      });
      if (!res.ok) {
        KK.ui.showToast(res.error, 'error');
        if (amtInput && this._vasooliOption === 'part') amtInput.focus();
        return;
      }

      if (amtInput) amtInput.value = '';
      renderActiveTab();

      if (res.remaining > 0) {
        this._vasooliSelectedTxId = res.tx.id;
        this.renderVasooliSaleDetails();
        this.setVasooliOption('part');
        KK.ui.showToast(
          `${KK.ui.formatINR(res.paid)} mila • Baaki ${KK.ui.formatINR(res.remaining)} ✓`,
          'success'
        );
      } else {
        this.closeVasooli();
        KK.ui.showToast(
          `${KK.ui.formatINR(res.paid)} vasooli save • Paid / Poora Mila ✓`,
          'success'
        );
      }
    },

    openCropDetailModal(cropId) {
      const { store, ui } = KK;
      const crop = store.getCropById(cropId);
      if (!crop) return;

      const cap = (s) =>
        String(s || '')
          .trim()
          .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());

      const dispName = cap(crop.name);
      const dispHindi = cap(crop.hindiName);
      const fullCropTitle = `${dispName} (${dispHindi})`;
      const m = store.getCropMetrics(crop.id);
      const status = ui.getCropStatusDisplay(m);
      const cropStatus = store.getCropStatus(crop);
      const isActive = cropStatus === 'active';
      const isHarvested = cropStatus === 'harvested';
      const isDestroyed = cropStatus === 'destroyed';
      const catEntries = Object.entries(m.categoryBreakdown || {});

      const isWeightPending = Boolean(crop.weightPending);
      const statusPillHtml = isHarvested
        ? `<span class="kk-text-13 font-extrabold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-lg border border-emerald-200">Upaj Ho Gayi</span>${isWeightPending ? '<span class="kk-text-13 font-extrabold bg-amber-100 text-amber-950 px-2.5 py-0.5 rounded-lg border border-amber-300">Weight Pending</span>' : ''}`
        : isDestroyed
        ? '<span class="kk-text-13 font-extrabold bg-rose-100 text-rose-900 px-2.5 py-0.5 rounded-lg border border-rose-200">Destroy / Kharabi</span>'
        : '';

      const destroyedWhen =
        isDestroyed && crop.destroyedAt
          ? ui.formatISTDateTime(crop.destroyedAt, crop.destroyedAt)
          : '';
      const destroyedLossAmt = isDestroyed
        ? Math.max(0, Number(m.totalExpense) || Number(crop.totalExpenseLoss) || 0)
        : 0;
      const netProfitDisplay =
        isDestroyed && m.netProfit < 0
          ? `${ui.formatINR(m.netProfit)} (Net Nuksaan)`
          : ui.escapeHtml(status.netProfitColText);

      const detailsSectionHtml = isActive
        ? `
          <div class="space-y-2">
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.modals.openHarvest('${ui.escapeHtml(crop.id)}', { mode: 'complete' })" class="kk-btn kk-btn-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300">Upaj Ho Gayi</button>
              <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.modals.openDestroyCrop('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300">Kharab / Destroy</button>
            </div>
            <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
              <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.actions.goToEntry('kharcha', { cropId: '${ui.escapeHtml(crop.id)}' })" class="kk-btn kk-btn-sm bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200">+ Kharcha</button>
              <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.actions.goToEntry('bikri', { cropId: '${ui.escapeHtml(crop.id)}' })" class="kk-btn kk-btn-sm bg-kisan-50 hover:bg-kisan-100 text-kisan-800 border-kisan-200">+ Bikri</button>
              <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm kk-btn-ghost">Hisaab</button>
            </div>
          </div>
        `
        : isDestroyed
        ? `
          <div class="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2">
            <div class="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span class="kk-text-13 font-bold text-rose-800 block">Destroy Date &amp; Time (IST)</span>
                <span class="font-extrabold text-slate-900">${ui.escapeHtml(destroyedWhen || 'Darj nahi')}</span>
              </div>
              <div>
                <span class="kk-text-13 font-bold text-rose-800 block">Reason</span>
                <span class="font-extrabold text-slate-900">${ui.escapeHtml(crop.destroyReason || 'Koi kaaran nahi')}</span>
              </div>
              <div>
                <span class="kk-text-13 font-bold text-rose-800 block">Bigha Freed</span>
                <span class="font-extrabold text-slate-900 tabular-nums">${crop.bigha} Bigha</span>
              </div>
              <div>
                <span class="kk-text-13 font-bold text-rose-800 block">Total Loss</span>
                <span class="font-extrabold text-rose-700 tabular-nums">${destroyedLossAmt > 0 ? `-${ui.formatINR(destroyedLossAmt)}` : ui.formatINR(0)}</span>
              </div>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-200">
            <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm kk-btn-ghost w-full">Sabhi Kharche</button>
          </div>
        `
        : `
          <div class="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm">
            <span class="kk-text-13 font-semibold text-slate-700">${isWeightPending && crop.harvestedQuintals === 0 ? 'Tulai Status: <strong>Weight Pending</strong>' : `Kati Hui: <strong>${crop.harvestedQuintals} Qtl</strong>`} • Biki Hui: <strong>${crop.soldQuintals} Qtl</strong></span>
          </div>
          <div class="pt-2 border-t border-slate-200 ${isWeightPending ? 'grid grid-cols-2 gap-2' : ''}">
            ${isWeightPending ? `<button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.actions.goToEntry('bikri', { cropId: '${ui.escapeHtml(crop.id)}' })" class="kk-btn kk-btn-sm kk-btn-primary w-full">+ Bikri</button>` : ''}
            <button type="button" onclick="KisanKhata.modals.closeCropDetailModal(); KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm kk-btn-ghost w-full">Sabhi Kharche</button>
          </div>
        `;

      document.getElementById('cropDetailModalTitle').textContent = fullCropTitle;
      document.getElementById('cropDetailModalBody').innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-kisan-50 border border-kisan-200 flex items-center justify-center text-xl shrink-0">
              ${crop.icon || '🌿'}
            </div>
            <div class="min-w-0 flex items-center gap-2 flex-wrap">
              <span class="text-sm font-extrabold text-slate-900">${crop.bigha} Bigha • ${ui.escapeHtml(ui.getPeriodDisplayLabel(crop.season))}</span>
              ${statusPillHtml}
            </div>
          </div>

          ${
            m.remainingStock > 0
              ? `<div class="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-950 px-2.5 py-1 rounded-xl kk-text-13 font-extrabold tabular-nums shrink-0">
                  ${m.remainingStock} Qtl
                </div>`
              : ''
          }
        </div>

        <div class="grid grid-cols-3 items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm">
          <div class="text-left">
            <span class="kk-text-13 font-bold text-slate-700 block">Kul Kharcha</span>
            <span class="font-extrabold text-rose-700 text-base tabular-nums">${ui.formatINR(m.totalExpense)}</span>
          </div>
          <div class="text-center">
            <span class="kk-text-13 font-bold text-slate-700 block">Kul Bikri</span>
            <span class="font-extrabold text-kisan-700 text-base tabular-nums">${ui.formatINR(m.totalRevenue)}</span>
          </div>
          <div class="text-right">
            <span class="kk-text-13 font-bold text-slate-700 block">${isDestroyed && m.netProfit < 0 ? 'Net Nuksaan' : 'Shuddh Munafa'}</span>
            <span class="font-extrabold tabular-nums ${status.netProfitColorCls} text-base">${netProfitDisplay}</span>
          </div>
        </div>

        ${
          catEntries.length > 0
            ? `<div class="flex flex-wrap gap-1.5">
                ${catEntries
                  .map(
                    ([cat, amt]) =>
                      `<span class="kk-text-13 font-bold bg-slate-100 text-slate-800 border border-slate-200 px-2.5 py-0.5 rounded-full">${ui.escapeHtml(store.getCategoryDisplayLabel(cat))}: ${ui.formatINR(amt)}</span>`
                  )
                  .join('')}
              </div>`
            : `<p class="kk-text-13 text-slate-700 font-semibold">Abhi koi kharcha entry nahi hai.</p>`
        }

        ${detailsSectionHtml}
      `;

      setModalVisible('cropDetailModal', true);
    },

    closeCropDetailModal() {
      setModalVisible('cropDetailModal', false);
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
      if (['godam', 'entry', 'backup'].includes(rawTab)) {
        KK.store.state.moreSubTab = rawTab;
      } else if (rawTab === 'crops') {
        KK.store.state.moreSubTab = 'godam';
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
      ['cropDetailModal', () => KK.modals.closeCropDetailModal()],
      ['vasooliModal', () => KK.modals.closeVasooli()],
      ['pendingAmountModal', () => KK.modals.closePendingAmount()],
      ['clearDataModal', () => KK.modals.closeClearData()],
      ['pwaIosInstallModal', () => KK.pwa && KK.pwa.closeIosInstallModal()],
      ['kharchaBreakdownModal', () => KK.modals.closeKharchaBreakdown()],
      ['deleteTxModal', () => KK.modals.closeDeleteTx()],
      ['editTxModal', () => KK.modals.closeEditTx()],
      ['farmSetupModal', () => KK.modals.closeFarmSetup()],
      ['destroyCropModal', () => KK.modals.closeDestroyCrop()],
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
