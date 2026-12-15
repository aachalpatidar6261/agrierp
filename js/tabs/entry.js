/* ==========================================================================
   Tab 5: Record Entry (+ Kharcha, + Bikri, + Old Stock Distributed Sub-Tabs)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  // Local entry form state
  const formState = {
    cat: 'Seed',
    seedMode: 'buy_seed',      // 'buy_seed' | 'use_seed' | 'direct'
    seedItemKey: '',
    seedName: '',
    seedUnit: 'kg',
    khadMode: 'use',           // 'buy' | 'use'
    khadItem: 'Urea',
    machineryMode: 'own_tractor', // 'own_tractor' | 'rented' | 'buy_diesel'
    mazdoorMode: 'daily',      // 'daily' | 'theka'
    splitByBigha: false,
    prefillCropId: null
  };

  function applyPrefill(opts = {}) {
    if (opts.cat) formState.cat = opts.cat;
    if (opts.mode) {
      if (opts.cat === 'Seed') formState.seedMode = opts.mode;
      if (opts.cat === 'Urea/Khad') formState.khadMode = opts.mode;
      if (opts.cat === 'Diesel/Machinery') formState.machineryMode = opts.mode;
    }
    if (opts.item) {
      if (opts.item === 'Urea' || opts.item === 'DAP') {
        formState.khadItem = opts.item;
      } else if (KK.store.state.store[opts.item]) {
        const sItem = KK.store.state.store[opts.item];
        formState.seedItemKey = opts.item;
        formState.seedName = sItem.name;
        formState.seedUnit = sItem.unit || 'kg';
      }
    }
    if (opts.cropId) {
      formState.prefillCropId = opts.cropId;
    }
  }

  function renderEntryTab() {
    const { store, ui } = KK;
    const subTab = store.state.entrySubTab || 'kharcha';
    const summary = store.getPeriodSummary();

    const headerHtml = ui.renderTabHeader({
      icon: '✍️',
      title: 'Record Entry (Naya Hisaab)',
      subtitle: `Recording for ${store.getActiveSeasonForWrite()}`,
      actionsHtml: `
        <button onclick="KisanKhata.actions.switchTab('ledger')" class="kk-btn kk-btn-sm kk-btn-ghost">View Ledger →</button>
      `
    });

    const subTabNavHtml = `
      <div class="kk-segmented grid-cols-3">
        <button onclick="KisanKhata.actions.setEntrySubTab('kharcha')" class="kk-seg-btn ${subTab === 'kharcha' ? 'is-active' : ''}">
          💸 + Kharcha / Store
        </button>
        <button onclick="KisanKhata.actions.setEntrySubTab('bikri')" class="kk-seg-btn ${subTab === 'bikri' ? 'is-active' : ''}">
          🌾 + Mandi Bikri
        </button>
        <button onclick="KisanKhata.actions.setEntrySubTab('oldstock')" class="kk-seg-btn ${subTab === 'oldstock' ? 'is-active' : ''}">
          🏚️ + Old Stock
        </button>
      </div>
    `;

    let formHtml = '';
    if (subTab === 'kharcha') formHtml = renderKharchaForm();
    else if (subTab === 'bikri') formHtml = renderBikriForm();
    else formHtml = renderOldStockForm();

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          ${ui.renderKpiCard({
            label: 'Scope Kharcha',
            sublabel: summary.period,
            value: ui.formatINR(summary.sumKharcha),
            tone: 'rose'
          })}
          ${ui.renderKpiCard({
            label: 'Scope Kamai',
            sublabel: summary.period,
            value: ui.formatINR(summary.sumKamai),
            tone: 'green'
          })}
          ${ui.renderKpiCard({
            label: 'Diesel / Urea Store',
            sublabel: 'Current Godam',
            value: `${store.state.store.Diesel.qty}L • ${store.state.store.Urea.qty}B`,
            tone: 'neutral'
          })}
        </div>
        ${subTabNavHtml}
        ${formHtml}
      </div>
    `;
  }

  // ------------------------------------------------------------------------
  // SUB-TAB A: + KHARCHA FORM
  // ------------------------------------------------------------------------
  function renderKharchaForm() {
    const { store, ui } = KK;
    const season = store.getActiveSeasonForWrite();
    const crops = store.getCropsForPeriod(season);
    const defaultCropId =
      formState.prefillCropId && crops.some((c) => c.id === formState.prefillCropId)
        ? formState.prefillCropId
        : store.state.selectedCropId !== 'ALL' && crops.some((c) => c.id === store.state.selectedCropId)
        ? store.state.selectedCropId
        : crops[0]
        ? crops[0].id
        : '';

    const isStorePurchase =
      (formState.cat === 'Seed' && formState.seedMode === 'buy_seed') ||
      (formState.cat === 'Urea/Khad' && formState.khadMode === 'buy') ||
      (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'buy_diesel');

    const catButtonsHtml = KK.EXPENSE_CATEGORIES.map((c) => {
      const active = formState.cat === c.id;
      return `
        <button type="button" onclick="KisanKhata.tabs.entry.setKharchaCat('${c.id}')"
          class="p-3 rounded-xl border-2 flex flex-col items-center gap-1 transition active:scale-95 ${
            active
              ? 'border-rose-600 bg-rose-50 text-rose-950 shadow-xs'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
          }">
          <span class="text-2xl">${c.icon}</span>
          <span class="text-xs font-extrabold">${c.label}</span>
        </button>
      `;
    }).join('');

    let smartFlowHtml = '';
    if (formState.cat === 'Seed') {
      const seedItems = store.getStoreTotals().seedItems;
      if (formState.seedMode === 'use_seed' && seedItems.length > 0 && !seedItems.some((s) => s.key === formState.seedItemKey)) {
        formState.seedItemKey = seedItems[0].key;
      }
      const selectedSeed = seedItems.find((s) => s.key === formState.seedItemKey) || seedItems[0] || null;

      smartFlowHtml = `
        <div class="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-3">
            <button type="button" onclick="KisanKhata.tabs.entry.setSeedMode('buy_seed')" class="kk-seg-btn ${formState.seedMode === 'buy_seed' ? 'is-active' : ''}">
              🛒 Buy Seed (Godam)
            </button>
            <button type="button" onclick="KisanKhata.tabs.entry.setSeedMode('use_seed')" class="kk-seg-btn ${formState.seedMode === 'use_seed' ? 'is-active' : ''}">
              🌾 Use Store Seed
            </button>
            <button type="button" onclick="KisanKhata.tabs.entry.setSeedMode('direct')" class="kk-seg-btn ${formState.seedMode === 'direct' ? 'is-active' : ''}">
              💸 Direct Cash
            </button>
          </div>
          ${
            formState.seedMode === 'buy_seed'
              ? `<div class="space-y-3">
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="KisanKhata.tabs.entry.fillSeedSuggestion('Garlic Seed','kg')" class="kk-btn kk-btn-sm bg-white border-emerald-200 text-emerald-900">🧄 Garlic Seed (kg)</button>
                    <button type="button" onclick="KisanKhata.tabs.entry.fillSeedSuggestion('Wheat Seed','kg')" class="kk-btn kk-btn-sm bg-white border-emerald-200 text-emerald-900">🌾 Wheat Seed (kg)</button>
                    <button type="button" onclick="KisanKhata.tabs.entry.fillSeedSuggestion('Soybean Seed','bags')" class="kk-btn kk-btn-sm bg-white border-emerald-200 text-emerald-900">🌱 Soybean Seed (bags)</button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="kk-label">Seed Name (Beej Ka Naam)</label>
                      <input type="text" id="entrySeedName" value="${ui.escapeHtml(formState.seedName)}" placeholder="e.g., Garlic Seed" oninput="KisanKhata.tabs.entry.setSeedName(this.value)" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Unit</label>
                      <select id="entrySeedUnit" onchange="KisanKhata.tabs.entry.setSeedUnit(this.value)" class="kk-select">
                        <option value="kg" ${formState.seedUnit === 'kg' ? 'selected' : ''}>Kilograms (kg)</option>
                        <option value="bags" ${formState.seedUnit === 'bags' ? 'selected' : ''}>Bags</option>
                      </select>
                    </div>
                    <div>
                      <label class="kk-label">Quantity (${ui.escapeHtml(formState.seedUnit)})</label>
                      <input type="number" id="entrySeedBuyQty" step="0.5" min="0.5" value="50" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Rate (₹ / ${ui.escapeHtml(formState.seedUnit)})</label>
                      <input type="number" id="entrySeedBuyRate" min="1" value="120" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                    </div>
                  </div>
                  <p class="text-[11px] text-emerald-800 font-medium">Adds seed stock to Godam Store & appears in Live Godam Stock.</p>
                </div>`
              : formState.seedMode === 'use_seed'
              ? seedItems.length === 0
                ? `<div class="bg-white border border-emerald-200 rounded-xl p-3 text-xs text-slate-700 flex items-center justify-between gap-2">
                    <span>No seeds in Godam Store yet. Buy seeds into Godam first or use Direct Cash.</span>
                    <button type="button" onclick="KisanKhata.tabs.entry.setSeedMode('buy_seed')" class="kk-btn kk-btn-sm kk-btn-primary shrink-0">+ Buy Seed</button>
                  </div>`
                : `<div class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label class="kk-label">Select Godam Seed</label>
                        <select id="entrySeedItemSelect" onchange="KisanKhata.tabs.entry.onSeedItemChange(this.value)" class="kk-select">
                          ${seedItems
                            .map(
                              (s) =>
                                `<option value="${s.key}" ${selectedSeed && s.key === selectedSeed.key ? 'selected' : ''}>${ui.escapeHtml(s.name)} (${s.qty} ${ui.escapeHtml(s.unit)})</option>`
                            )
                            .join('')}
                        </select>
                      </div>
                      <div>
                        <label class="kk-label">Quantity Used (${selectedSeed ? ui.escapeHtml(selectedSeed.unit) : 'kg'})</label>
                        <input type="number" id="entrySeedUseQty" step="0.5" min="0.5" value="10" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                      </div>
                    </div>
                    <div class="bg-white p-3 rounded-xl border border-emerald-200 text-xs flex justify-between">
                      <span class="font-bold text-slate-600">Godam Balance: <strong class="text-kisan-700">${selectedSeed ? `${selectedSeed.qty} ${ui.escapeHtml(selectedSeed.unit)}` : '0'}</strong></span>
                      <span class="font-bold text-slate-600">Avg Rate: <strong>₹${selectedSeed ? Math.round(selectedSeed.avgCost) : 0} / ${selectedSeed ? ui.escapeHtml(selectedSeed.unit) : 'kg'}</strong></span>
                    </div>
                  </div>`
              : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="kk-label">Total Seed Amount (₹)</label>
                    <input type="number" id="entryDirectAmt" min="1" placeholder="e.g., 2500" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input text-base font-extrabold" />
                  </div>
                  <div>
                    <label class="kk-label">Seed Variety / Note (Optional)</label>
                    <input type="text" id="entryDirectNote" placeholder="e.g., Riyawan Silver Lahsun" class="kk-input" />
                  </div>
                </div>`
          }
        </div>
      `;
    } else if (formState.cat === 'Urea/Khad') {
      const sItem = store.state.store[formState.khadItem] || store.state.store.Urea;
      smartFlowHtml = `
        <div class="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-2">
            <button type="button" onclick="KisanKhata.tabs.entry.setKhadMode('buy')" class="kk-seg-btn ${formState.khadMode === 'buy' ? 'is-active' : ''}">
              🛒 Naya Khareeda (Buy Bulk to Store)
            </button>
            <button type="button" onclick="KisanKhata.tabs.entry.setKhadMode('use')" class="kk-seg-btn ${formState.khadMode === 'use' ? 'is-active' : ''}">
              🌾 Stock Se Lagaya (Use from Godam)
            </button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="kk-label">Khad Type</label>
              <select id="entryKhadItem" onchange="KisanKhata.tabs.entry.onKhadItemChange(this.value)" class="kk-select">
                <option value="Urea" ${formState.khadItem === 'Urea' ? 'selected' : ''}>Urea (Bag)</option>
                <option value="DAP" ${formState.khadItem === 'DAP' ? 'selected' : ''}>DAP (Bag)</option>
              </select>
            </div>
            <div>
              <label class="kk-label">Quantity (Bags)</label>
              <input type="number" id="entryKhadQty" step="0.5" min="0.5" value="2" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
            </div>
          </div>
          ${
            formState.khadMode === 'buy'
              ? `<div>
                  <label class="kk-label">Rate per Bag (₹)</label>
                  <input type="number" id="entryKhadRate" min="1" value="${formState.khadItem === 'DAP' ? 1350 : 270}" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  <p class="text-[11px] text-amber-800 mt-1 font-medium">Adds bags to Godam Store & updates average bag cost.</p>
                </div>`
              : `<div class="bg-white p-3 rounded-xl border border-amber-200 text-xs flex justify-between">
                  <span class="font-bold text-slate-600">Godam Balance: <strong class="text-kisan-700">${sItem.qty} Bags</strong></span>
                  <span class="font-bold text-slate-600">Avg Rate: <strong>₹${Math.round(sItem.avgCost)} / bag</strong></span>
                </div>`
          }
        </div>
      `;
    } else if (formState.cat === 'Diesel/Machinery') {
      const diesel = store.state.store.Diesel;
      smartFlowHtml = `
        <div class="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-3">
            <button type="button" onclick="KisanKhata.tabs.entry.setMachineryMode('own_tractor')" class="kk-seg-btn ${formState.machineryMode === 'own_tractor' ? 'is-active' : ''}">
              🚜 Apna Tractor
            </button>
            <button type="button" onclick="KisanKhata.tabs.entry.setMachineryMode('rented')" class="kk-seg-btn ${formState.machineryMode === 'rented' ? 'is-active' : ''}">
              🤝 Kiraye Ka
            </button>
            <button type="button" onclick="KisanKhata.tabs.entry.setMachineryMode('buy_diesel')" class="kk-seg-btn ${formState.machineryMode === 'buy_diesel' ? 'is-active' : ''}">
              ⛽ Buy Diesel
            </button>
          </div>
          ${
            formState.machineryMode === 'own_tractor'
              ? `<div class="space-y-2.5">
                  <div class="bg-white p-3 rounded-xl border border-sky-200 flex justify-between text-xs">
                    <span class="font-bold text-slate-600">Store Diesel Balance:</span>
                    <span class="font-extrabold text-sky-800">${diesel.qty} Liters (₹${Math.round(diesel.avgCost)}/L)</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="kk-label">Diesel Used (Liters)</label>
                      <input type="number" id="entryMachLiters" step="0.5" min="0.5" value="10" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Work Note (Optional)</label>
                      <input type="text" id="entryMachNote" placeholder="e.g., Rotavator / Hakai" class="kk-input" />
                    </div>
                  </div>
                </div>`
              : formState.machineryMode === 'rented'
              ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="kk-label">Hours / Bigha</label>
                    <input type="number" id="entryRentUnits" step="0.5" min="0.5" value="3" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Rate (₹ / Hr or Bigha)</label>
                    <input type="number" id="entryRentRate" min="1" value="800" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Payment Status</label>
                    <select id="entryRentStatus" class="kk-select">
                      <option value="Paid">✅ Paid Now (Nagad)</option>
                      <option value="Udhaar">⏳ Pending Udhaar (Baaki)</option>
                    </select>
                  </div>
                  <div>
                    <label class="kk-label">Tractor Malik / Vendor</label>
                    <input type="text" id="entryRentVendor" placeholder="e.g., Suresh Patel" class="kk-input" />
                  </div>
                </div>`
              : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="kk-label">Diesel Liters</label>
                    <input type="number" id="entryDieselBuyLiters" step="1" min="1" value="20" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Rate (₹ / Liter)</label>
                    <input type="number" id="entryDieselBuyRate" step="0.5" min="1" value="92" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                </div>`
          }
        </div>
      `;
    } else if (formState.cat === 'Mazdoor') {
      smartFlowHtml = `
        <div class="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-2">
            <button type="button" onclick="KisanKhata.tabs.entry.setMazdoorMode('daily')" class="kk-seg-btn ${formState.mazdoorMode === 'daily' ? 'is-active' : ''}">
              👷 Rozana (Workers × Days × Rate)
            </button>
            <button type="button" onclick="KisanKhata.tabs.entry.setMazdoorMode('theka')" class="kk-seg-btn ${formState.mazdoorMode === 'theka' ? 'is-active' : ''}">
              📋 Contract (Theka + Peshgi)
            </button>
          </div>
          ${
            formState.mazdoorMode === 'daily'
              ? `<div class="grid grid-cols-3 gap-2.5">
                  <div>
                    <label class="kk-label">Mazdoor (Qty)</label>
                    <input type="number" id="entryMazWorkers" min="1" value="4" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Din (Days)</label>
                    <input type="number" id="entryMazDays" step="0.5" min="0.5" value="2" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Rozana (₹)</label>
                    <input type="number" id="entryMazRate" min="50" value="350" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                  </div>
                </div>`
              : `<div class="space-y-2.5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="kk-label">Total Theka (₹)</label>
                      <input type="number" id="entryMazThekaTotal" min="1" value="6000" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Advance / Peshgi (₹)</label>
                      <input type="number" id="entryMazPeshgi" min="0" value="2000" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input" />
                    </div>
                  </div>
                  <div class="flex justify-between items-center bg-white px-3 py-2 rounded-xl border border-purple-200 text-xs">
                    <span class="font-bold text-slate-600">Baaki Theka Balance:</span>
                    <span id="entryMazBalance" class="font-extrabold text-purple-800">₹4,000</span>
                  </div>
                </div>`
          }
        </div>
      `;
    } else {
      smartFlowHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="kk-label">Total Amount (₹)</label>
            <input type="number" id="entryDirectAmt" min="1" placeholder="e.g., 2500" oninput="KisanKhata.tabs.entry.recalcKharcha()" class="kk-input text-base font-extrabold" />
          </div>
          <div>
            <label class="kk-label">Details / Note (Optional)</label>
            <input type="text" id="entryDirectNote" placeholder="e.g., Nindaai / Spray / Motor bill" class="kk-input" />
          </div>
        </div>
      `;
    }

    const fieldAllocHtml = isStorePurchase
      ? ''
      : crops.length === 0
      ? `
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="text-xs text-amber-950">
            <strong>No crops added in ${ui.escapeHtml(season)} yet.</strong>
            <p class="text-amber-800/90 mt-0.5">Add a crop first to record field expenses, or switch to Buy Bulk to stock Godam inputs.</p>
          </div>
          <button type="button" onclick="KisanKhata.modals.openAddCrop()" class="kk-btn kk-btn-sm kk-btn-primary shrink-0">+ Nayi Fasal</button>
        </div>
      `
      : `
        <div class="space-y-3 pt-3 border-t border-slate-200">
          <div>
            <label class="kk-label">Kaunsi Fasal? (Target Crop)</label>
            <select id="entryKharchaCrop" ${formState.splitByBigha ? 'disabled' : ''} onchange="KisanKhata.tabs.entry.recalcKharcha()" class="kk-select">
              ${crops
                .map(
                  (c) =>
                    `<option value="${c.id}" ${c.id === defaultCropId ? 'selected' : ''}>${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${c.bigha} Bigha</option>`
                )
                .join('')}
            </select>
          </div>
          <label class="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
            <input type="checkbox" id="entrySplitBigha" ${formState.splitByBigha ? 'checked' : ''} onchange="KisanKhata.tabs.entry.toggleSplit(this.checked)" class="mt-0.5 w-4 h-4 accent-kisan-600 shrink-0" />
            <div class="text-xs">
              <span class="font-extrabold text-slate-900 block">Split across all active crops by Bigha</span>
              <span class="text-slate-500">Sabhi fasalon mein Bigha ke hisaab se barabar baantein</span>
            </div>
          </label>
          <div id="entrySplitPreview" class="${formState.splitByBigha ? '' : 'hidden'} bg-kisan-50 border border-kisan-200 rounded-xl p-3 text-xs space-y-1"></div>
        </div>
      `;

    return `
      <form onsubmit="KisanKhata.tabs.entry.submitKharcha(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div>
          <label class="kk-label">1. Select Kharcha / Store Category</label>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            ${catButtonsHtml}
          </div>
        </div>

        ${smartFlowHtml}
        ${fieldAllocHtml}

        <div class="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div class="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Calculated Total</div>
            <div id="entryKharchaPreviewSub" class="text-xs text-slate-300 mt-0.5">Direct crop expense</div>
          </div>
          <div id="entryKharchaPreviewTotal" class="text-2xl font-extrabold tabular-nums text-amber-300">₹0</div>
        </div>

        <button type="submit" class="kk-btn kk-btn-lg kk-btn-danger w-full">Save Kharcha Entry ✓</button>
      </form>
    `;
  }

  function computeKharcha() {
    const { store } = KK;
    if (formState.cat === 'Seed') {
      if (formState.seedMode === 'buy_seed') {
        const qty = parseFloat(document.getElementById('entrySeedBuyQty')?.value) || 0;
        const rate = parseFloat(document.getElementById('entrySeedBuyRate')?.value) || 0;
        const seedName = (document.getElementById('entrySeedName')?.value || formState.seedName || 'Seed').trim();
        return {
          amount: qty * rate,
          sub: `Adding ${qty} ${formState.seedUnit} ${seedName} to Godam`
        };
      }
      if (formState.seedMode === 'use_seed') {
        const seedItems = store.getStoreTotals().seedItems;
        const selectedSeed = seedItems.find((s) => s.key === formState.seedItemKey) || seedItems[0];
        if (!selectedSeed) return { amount: 0, sub: 'No seed in Godam' };
        const qty = parseFloat(document.getElementById('entrySeedUseQty')?.value) || 0;
        return {
          amount: qty * selectedSeed.avgCost,
          sub: `Using ${qty} ${selectedSeed.unit} ${selectedSeed.name} from Godam`
        };
      }
      const amt = parseFloat(document.getElementById('entryDirectAmt')?.value) || 0;
      return { amount: amt, sub: 'Seed direct lagat' };
    }

    if (formState.cat === 'Urea/Khad') {
      const qty = parseFloat(document.getElementById('entryKhadQty')?.value) || 0;
      const item = store.state.store[formState.khadItem];
      if (formState.khadMode === 'buy') {
        const rate = parseFloat(document.getElementById('entryKhadRate')?.value) || 0;
        return { amount: qty * rate, sub: `Adding ${qty} Bags ${formState.khadItem} to Godam` };
      }
      return { amount: qty * item.avgCost, sub: `Using ${qty} Bags ${formState.khadItem} from Godam` };
    }

    if (formState.cat === 'Diesel/Machinery') {
      if (formState.machineryMode === 'own_tractor') {
        const liters = parseFloat(document.getElementById('entryMachLiters')?.value) || 0;
        return {
          amount: liters * store.state.store.Diesel.avgCost,
          sub: `Apna Tractor: ${liters}L Diesel from Store`
        };
      }
      if (formState.machineryMode === 'rented') {
        const u = parseFloat(document.getElementById('entryRentUnits')?.value) || 0;
        const r = parseFloat(document.getElementById('entryRentRate')?.value) || 0;
        return { amount: u * r, sub: `Kiraya: ${u} × ₹${r}` };
      }
      const l = parseFloat(document.getElementById('entryDieselBuyLiters')?.value) || 0;
      const r = parseFloat(document.getElementById('entryDieselBuyRate')?.value) || 0;
      return { amount: l * r, sub: `Buying ${l}L Diesel to Store` };
    }

    if (formState.cat === 'Mazdoor') {
      if (formState.mazdoorMode === 'daily') {
        const w = parseFloat(document.getElementById('entryMazWorkers')?.value) || 0;
        const d = parseFloat(document.getElementById('entryMazDays')?.value) || 0;
        const r = parseFloat(document.getElementById('entryMazRate')?.value) || 0;
        return { amount: w * d * r, sub: `${w} Workers × ${d} Days × ₹${r}` };
      }
      const total = parseFloat(document.getElementById('entryMazThekaTotal')?.value) || 0;
      const peshgi = parseFloat(document.getElementById('entryMazPeshgi')?.value) || 0;
      const balEl = document.getElementById('entryMazBalance');
      if (balEl) balEl.textContent = KK.ui.formatINR(Math.max(0, total - peshgi));
      return { amount: total, sub: `Theka ₹${total} (Peshgi Paid: ₹${peshgi})` };
    }

    const amt = parseFloat(document.getElementById('entryDirectAmt')?.value) || 0;
    return { amount: amt, sub: `${formState.cat} direct lagat` };
  }

  function recalcKharcha() {
    const { store, ui } = KK;
    const { amount, sub } = computeKharcha();
    const totalEl = document.getElementById('entryKharchaPreviewTotal');
    const subEl = document.getElementById('entryKharchaPreviewSub');
    if (totalEl) totalEl.textContent = ui.formatINR(amount);
    if (subEl) subEl.textContent = sub;

    const splitBox = document.getElementById('entrySplitPreview');
    if (splitBox && formState.splitByBigha) {
      const crops = store.getCropsForPeriod(store.getActiveSeasonForWrite());
      const totalBigha = crops.reduce((acc, c) => acc + c.bigha, 0);
      if (totalBigha > 0) {
        splitBox.innerHTML =
          `<div class="font-extrabold text-kisan-900 mb-1">Bigha Split Preview:</div>` +
          crops
            .map((c) => {
              const share = amount * (c.bigha / totalBigha);
              return `<div class="flex justify-between"><span>${c.icon} ${ui.escapeHtml(c.hindiName)} (${c.bigha}/${totalBigha} Bigha):</span><strong>${ui.formatINR(share)}</strong></div>`;
            })
            .join('');
      } else {
        splitBox.innerHTML = '<span>No active crops with Bigha in this season.</span>';
      }
    }
  }

  function submitKharcha(e) {
    e.preventDefault();
    const { store, ui } = KK;
    const { amount } = computeKharcha();
    const season = store.getActiveSeasonForWrite();
    const date = ui.getTodayFormatted();

    const isStorePurchase =
      (formState.cat === 'Seed' && formState.seedMode === 'buy_seed') ||
      (formState.cat === 'Urea/Khad' && formState.khadMode === 'buy') ||
      (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'buy_diesel');

    if (isStorePurchase) {
      let res;
      if (formState.cat === 'Seed') {
        res = store.recordStorePurchase({
          kind: 'seed',
          itemName: document.getElementById('entrySeedName').value.trim(),
          unit: document.getElementById('entrySeedUnit').value,
          qty: parseFloat(document.getElementById('entrySeedBuyQty').value) || 0,
          rate: parseFloat(document.getElementById('entrySeedBuyRate').value) || 0,
          season,
          date
        });
      } else if (formState.cat === 'Urea/Khad') {
        res = store.recordStorePurchase({
          itemKey: formState.khadItem,
          qty: parseFloat(document.getElementById('entryKhadQty').value) || 0,
          rate: parseFloat(document.getElementById('entryKhadRate').value) || 0,
          season,
          date
        });
      } else {
        res = store.recordStorePurchase({
          itemKey: 'Diesel',
          qty: parseFloat(document.getElementById('entryDieselBuyLiters').value) || 0,
          rate: parseFloat(document.getElementById('entryDieselBuyRate').value) || 0,
          season,
          date
        });
      }

      if (!res.ok) return ui.showToast(res.error, 'error');
      const itemLabel =
        res.item && res.item.kind === 'seed'
          ? `${res.qty} ${res.item.unit} ${res.item.name}`
          : res.itemKey === 'Diesel'
          ? `${res.qty} Liters Diesel`
          : `${res.qty} Bags ${res.itemKey}`;
      ui.showToast(`Added ${itemLabel} to Godam!`, 'success');
      KK.actions.switchTab('godam');
      return;
    }

    let title = '';
    let paymentStatus = 'Paid';
    let storeDeduction = null;

    if (formState.cat === 'Seed' && formState.seedMode === 'use_seed') {
      const seedKey = document.getElementById('entrySeedItemSelect')?.value || formState.seedItemKey;
      const seedItem = store.state.store[seedKey];
      const qty = parseFloat(document.getElementById('entrySeedUseQty')?.value) || 0;
      if (!seedItem) {
        return ui.showToast('Please select a seed from Godam Store.', 'error');
      }
      storeDeduction = { itemKey: seedKey, qty };
      title = `${seedItem.name} (${qty} ${seedItem.unit} from Godam)`;
    } else if (formState.cat === 'Urea/Khad' && formState.khadMode === 'use') {
      const qty = parseFloat(document.getElementById('entryKhadQty').value) || 0;
      storeDeduction = { itemKey: formState.khadItem, qty };
      title = `${formState.khadItem} (${qty} Bags from Godam)`;
    } else if (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'own_tractor') {
      const liters = parseFloat(document.getElementById('entryMachLiters').value) || 0;
      const note = document.getElementById('entryMachNote').value.trim();
      storeDeduction = { itemKey: 'Diesel', qty: liters };
      title = `Apna Tractor (${liters}L Store Diesel)${note ? ' - ' + note : ''}`;
    } else if (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'rented') {
      const u = parseFloat(document.getElementById('entryRentUnits').value) || 0;
      const r = parseFloat(document.getElementById('entryRentRate').value) || 0;
      paymentStatus = document.getElementById('entryRentStatus').value;
      const vendor = document.getElementById('entryRentVendor').value.trim();
      title = `Kiraya Tractor (${u} × ₹${r})${vendor ? ' - ' + vendor : ''}`;
    } else if (formState.cat === 'Mazdoor') {
      if (formState.mazdoorMode === 'daily') {
        const w = document.getElementById('entryMazWorkers').value;
        const d = document.getElementById('entryMazDays').value;
        const r = document.getElementById('entryMazRate').value;
        title = `Mazdoor (${w} Workers × ${d} Days × ₹${r})`;
      } else {
        const peshgi = document.getElementById('entryMazPeshgi').value;
        title = `Mazdoor Contract (Theka) • Peshgi Paid: ₹${peshgi}`;
      }
    } else {
      const note = document.getElementById('entryDirectNote').value.trim();
      title = `${formState.cat}${note ? ' - ' + note : ' Expense'}`;
    }

    const cropId = document.getElementById('entryKharchaCrop')?.value;
    if (!formState.splitByBigha && !cropId) {
      return ui.showToast('Please add a crop first before recording field expenses.', 'error');
    }
    const res = store.recordFieldExpense({
      category: formState.cat,
      title,
      amount,
      paymentStatus,
      cropId,
      splitAcrossBigha: formState.splitByBigha,
      season,
      date,
      storeDeduction
    });

    if (!res.ok) return ui.showToast(res.error, 'error');
    formState.prefillCropId = null;
    ui.showToast(
      res.splitCount
        ? `Split ${ui.formatINR(res.amount)} across ${res.splitCount} crops by Bigha!`
        : `Saved ${ui.formatINR(res.amount)} kharcha on ${res.crop ? res.crop.hindiName : 'Crop'}!`,
      'success'
    );
    KK.actions.switchTab('ledger');
  }

  // ------------------------------------------------------------------------
  // SUB-TAB B: + BIKRI FORM
  // ------------------------------------------------------------------------
  function renderBikriForm() {
    const { store, ui } = KK;
    const crops = store.state.crops;
    if (crops.length === 0) {
      return ui.renderEmptyState({
        icon: '🌾',
        title: 'No crops available for Mandi Bikri',
        subtitle: 'Add a crop or onboard Old Warehouse Stock first to record sales.',
        actionHtml: `
          <div class="flex items-center justify-center gap-2 flex-wrap">
            <button type="button" onclick="KisanKhata.modals.openAddCrop()" class="kk-btn kk-btn-md kk-btn-primary">+ Nayi Fasal</button>
            <button type="button" onclick="KisanKhata.actions.setEntrySubTab('oldstock')" class="kk-btn kk-btn-md kk-btn-amber">+ Old Stock</button>
          </div>
        `
      });
    }
    const defaultCropId =
      formState.prefillCropId ||
      (store.state.selectedCropId !== 'ALL' ? store.state.selectedCropId : crops[0]?.id || '');

    return `
      <form onsubmit="KisanKhata.tabs.entry.submitBikri(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div>
          <label class="kk-label">Select Fasal (Warehouse Stock)</label>
          <select id="entryBikriCrop" onchange="KisanKhata.tabs.entry.updateBikriHint()" class="kk-select">
            ${crops
              .map((c) => {
                const rem = Math.max(0, +(c.harvestedQuintals - c.soldQuintals).toFixed(2));
                return `<option value="${c.id}" ${c.id === defaultCropId ? 'selected' : ''}>${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${rem} Qtl in Godam [${ui.escapeHtml(c.season)}]</option>`;
              })
              .join('')}
          </select>
          <p id="entryBikriStockHint" class="text-xs font-bold text-kisan-700 mt-1.5"></p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="kk-label">Quantity Sold (Quintal)</label>
            <input type="number" id="entryBikriQty" step="0.1" min="0.1" required placeholder="e.g., 5" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Mandi Rate (₹ / Qtl)</label>
            <input type="number" id="entryBikriRate" min="1" required placeholder="e.g., 11500" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Hammali / Tulai Cut (₹)</label>
            <input type="number" id="entryBikriDed" min="0" value="0" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Cash / Bank Received (₹)</label>
            <input type="number" id="entryBikriRec" min="0" required placeholder="e.g., 45000" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input bg-emerald-50 border-emerald-300" />
          </div>
        </div>

        <div>
          <label class="kk-label">Arhatiya / Vyapari Name & Mandi</label>
          <input type="text" id="entryBikriBuyer" required placeholder="e.g., Mahavir Traders, Indore Mandi" class="kk-input" />
        </div>

        <div class="bg-slate-900 text-white rounded-2xl p-4 space-y-2 text-xs">
          <div class="flex justify-between text-slate-300">
            <span>Gross Sale (Kul Rakam):</span>
            <span id="entryBikriGross" class="font-bold text-white tabular-nums">₹0</span>
          </div>
          <div class="flex justify-between text-slate-300">
            <span>Net Payable (Hammali Kaat Kar):</span>
            <span id="entryBikriNet" class="font-extrabold text-emerald-300 text-sm tabular-nums">₹0</span>
          </div>
          <div class="border-t border-slate-700 pt-2 flex justify-between items-center">
            <span class="font-bold text-amber-300">Pending Udhaar (Baaki Lena):</span>
            <span id="entryBikriUdhaar" class="font-extrabold text-amber-300 text-base tabular-nums">₹0</span>
          </div>
        </div>

        <button type="submit" class="kk-btn kk-btn-lg kk-btn-primary w-full">Record Mandi Bikri ✓</button>
      </form>
    `;
  }

  function updateBikriHint() {
    const cropId = document.getElementById('entryBikriCrop')?.value;
    const hintEl = document.getElementById('entryBikriStockHint');
    if (!cropId || !hintEl) return;
    const m = KK.store.getCropMetrics(cropId);
    if (m) {
      hintEl.textContent = `Available in Godam: ${m.remainingStock} Quintals (Harvested: ${m.crop.harvestedQuintals} Qtl)`;
    }
    recalcBikri();
  }

  function recalcBikri() {
    const { ui } = KK;
    const qty = parseFloat(document.getElementById('entryBikriQty')?.value) || 0;
    const rate = parseFloat(document.getElementById('entryBikriRate')?.value) || 0;
    const ded = parseFloat(document.getElementById('entryBikriDed')?.value) || 0;
    const gross = qty * rate;
    const net = Math.max(0, gross - ded);
    const recRaw = document.getElementById('entryBikriRec')?.value;
    const rec = recRaw === '' ? 0 : parseFloat(recRaw) || 0;
    const udhaar = Math.max(0, net - rec);

    const gEl = document.getElementById('entryBikriGross');
    const nEl = document.getElementById('entryBikriNet');
    const uEl = document.getElementById('entryBikriUdhaar');
    if (gEl) gEl.textContent = ui.formatINR(gross);
    if (nEl) nEl.textContent = ui.formatINR(net);
    if (uEl) uEl.textContent = ui.formatINR(udhaar);
  }

  function submitBikri(e) {
    e.preventDefault();
    const { store, ui } = KK;
    const res = store.recordBikri({
      cropId: document.getElementById('entryBikriCrop').value,
      qty: parseFloat(document.getElementById('entryBikriQty').value) || 0,
      rate: parseFloat(document.getElementById('entryBikriRate').value) || 0,
      deductions: parseFloat(document.getElementById('entryBikriDed').value) || 0,
      received: parseFloat(document.getElementById('entryBikriRec').value) || 0,
      buyer: document.getElementById('entryBikriBuyer').value.trim(),
      date: ui.getTodayFormatted()
    });
    if (!res.ok) return ui.showToast(res.error, 'error');
    formState.prefillCropId = null;
    ui.showToast(
      res.udhaar > 0
        ? `Bikri saved! ${ui.formatINR(res.received)} received, ${ui.formatINR(res.udhaar)} Udhaar logged.`
        : `Bikri saved! Full ${ui.formatINR(res.net)} received.`,
      'success'
    );
    KK.actions.switchTab('ledger');
  }

  // ------------------------------------------------------------------------
  // SUB-TAB C: + OLD STOCK FORM
  // ------------------------------------------------------------------------
  function renderOldStockForm() {
    const { store, ui } = KK;
    const hasCrops = store.state.crops.length > 0;
    return `
      <form onsubmit="KisanKhata.tabs.entry.submitOldStock(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 leading-relaxed">
          <strong>Beech season mein jud rahe hain?</strong> Purani kati hui fasal jo abhi Godam mein rakhi hai, uska seedha Quintal stock aur andazan kharcha yahan daalein.
        </div>

        <div>
          <label class="kk-label">1. Select Existing Crop OR Add New</label>
          <select id="entryOldChoice" onchange="KisanKhata.tabs.entry.toggleOldNewFields(this.value)" class="kk-select">
            ${store.state.crops
              .map((c) => `<option value="${c.id}">${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${ui.escapeHtml(c.season)}</option>`)
              .join('')}
            <option value="__NEW__" ${!hasCrops ? 'selected' : ''}>➕ Add New Harvested Crop (Nayi Fasal)</option>
          </select>
        </div>

        <div id="entryOldNewBox" class="${hasCrops ? 'hidden' : ''} grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <label class="kk-label">Crop Name (English)</label>
            <input type="text" id="entryOldEn" placeholder="e.g., Chickpea" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Hindi Name</label>
            <input type="text" id="entryOldHi" placeholder="e.g., Chana" class="kk-input" />
          </div>
          <div class="sm:col-span-2">
            <label class="kk-label">Season</label>
            <select id="entryOldSeason" class="kk-select">
              <option value="Kharif 2026">Kharif 2026</option>
              <option value="Rabi 2026-27">Rabi 2026-27</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="kk-label">Opening Stock (Quintal) *</label>
            <input type="number" id="entryOldQty" step="0.5" min="0.5" required placeholder="e.g., 18" class="kk-input border-amber-400" />
          </div>
          <div>
            <label class="kk-label">Past Lump-Sum Cost (₹)</label>
            <input type="number" id="entryOldCost" min="0" placeholder="Optional e.g. 15000" class="kk-input" />
          </div>
        </div>

        <button type="submit" class="kk-btn kk-btn-lg kk-btn-amber w-full">Add to Warehouse Stock ✓</button>
      </form>
    `;
  }

  function afterRenderEntryTab() {
    const subTab = KK.store.state.entrySubTab || 'kharcha';
    if (subTab === 'kharcha') recalcKharcha();
    if (subTab === 'bikri') updateBikriHint();
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.entry = {
    render: renderEntryTab,
    afterRender: afterRenderEntryTab,
    applyPrefill,
    setKharchaCat(cat) {
      formState.cat = cat;
      KK.app.renderActiveTab();
    },
    setSeedMode(mode) {
      formState.seedMode = mode;
      KK.app.renderActiveTab();
    },
    setSeedName(val) {
      formState.seedName = val;
      recalcKharcha();
    },
    setSeedUnit(val) {
      formState.seedUnit = val;
      KK.app.renderActiveTab();
    },
    fillSeedSuggestion(name, unit) {
      formState.seedName = name;
      formState.seedUnit = unit;
      KK.app.renderActiveTab();
    },
    onSeedItemChange(key) {
      formState.seedItemKey = key;
      KK.app.renderActiveTab();
    },
    setKhadMode(mode) {
      formState.khadMode = mode;
      KK.app.renderActiveTab();
    },
    onKhadItemChange(item) {
      formState.khadItem = item;
      KK.app.renderActiveTab();
    },
    setMachineryMode(mode) {
      formState.machineryMode = mode;
      KK.app.renderActiveTab();
    },
    setMazdoorMode(mode) {
      formState.mazdoorMode = mode;
      KK.app.renderActiveTab();
    },
    toggleSplit(checked) {
      formState.splitByBigha = checked;
      KK.app.renderActiveTab();
    },
    toggleOldNewFields(val) {
      const box = document.getElementById('entryOldNewBox');
      if (box) box.classList.toggle('hidden', val !== '__NEW__');
    },
    recalcKharcha,
    submitKharcha,
    updateBikriHint,
    recalcBikri,
    submitBikri,
    submitOldStock(e) {
      e.preventDefault();
      const { store, ui } = KK;
      const res = store.recordOldStock({
        choice: document.getElementById('entryOldChoice').value,
        newCropEn: document.getElementById('entryOldEn')?.value.trim() || '',
        newCropHi: document.getElementById('entryOldHi')?.value.trim() || '',
        newCropSeason: document.getElementById('entryOldSeason')?.value || 'Kharif 2026',
        qty: parseFloat(document.getElementById('entryOldQty').value) || 0,
        pastCost: parseFloat(document.getElementById('entryOldCost').value) || 0,
        date: ui.getTodayFormatted()
      });
      if (!res.ok) return ui.showToast(res.error, 'error');
      ui.showToast(`Added ${res.qty} Quintals of ${res.crop.hindiName} to Godam!`, 'success');
      store.state.godamSubTab = 'harvest';
      store.save();
      KK.actions.switchTab('godam');
    }
  };
})(window);
