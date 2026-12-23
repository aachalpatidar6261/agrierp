/* ==========================================================================
   Tab 3: Godam & Store (Farm Input Store & Harvest Warehouse)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const formState = {
    cat: 'Seed',
    seedMode: 'buy_seed',      // 'buy_seed' | 'use_seed' | 'direct'
    seedItemKey: '',
    seedName: '',
    seedUnit: 'kg',
    khadMode: 'buy',           // 'buy' | 'use'
    khadItem: 'Urea',
    machineryMode: 'buy_diesel', // 'own_tractor' | 'rented' | 'buy_diesel'
    mazdoorMode: 'daily',      // 'daily' | 'theka'
    splitByBigha: false,
    prefillCropId: null,
    kharchaCropChoice: '',
    resetAfterSave: false,
    savedBannerMsg: '',
    isSaving: false,
    showOldStockForm: false
  };
  let saveLockTimer = null;

  function cleanSeedToCropName(seedName) {
    return String(seedName || '')
      .replace(/\b(seed|seeds|beej)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findMatchingCropForSeed(seedName, crops) {
    const cleaned = cleanSeedToCropName(seedName).toLowerCase();
    if (!cleaned || !Array.isArray(crops)) return null;
    const pairMap = {
      garlic: 'lahsun',
      lahsun: 'garlic',
      wheat: 'gehun',
      gehun: 'wheat',
      onion: 'pyaz',
      pyaz: 'onion',
      chickpea: 'chana',
      chana: 'chickpea',
      mustard: 'sarson',
      sarson: 'mustard',
      potato: 'aloo',
      aloo: 'potato',
      maize: 'makka',
      makka: 'maize',
      paddy: 'dhan',
      dhan: 'paddy',
      rice: 'dhan'
    };
    const alt = pairMap[cleaned] || '';
    return (
      crops.find((c) => {
        const en = (c.name || '').toLowerCase();
        const hi = (c.hindiName || '').toLowerCase();
        return (
          en === cleaned ||
          hi === cleaned ||
          (alt && (en === alt || hi === alt)) ||
          (en && (en.includes(cleaned) || cleaned.includes(en))) ||
          (hi && (hi.includes(cleaned) || cleaned.includes(hi)))
        );
      }) || null
    );
  }

  function applyPrefill(opts = {}) {
    formState.savedBannerMsg = '';
    formState.resetAfterSave = false;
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
      formState.kharchaCropChoice = opts.cropId;
    } else {
      formState.kharchaCropChoice = '';
    }
  }

  function renderKharchaStoreForm() {
    const { store, ui } = KK;
    const season = store.getActiveSeasonForWrite();
    const crops = store.getActiveCropsForPeriod(season);
    const defaultCropId =
      formState.prefillCropId && crops.some((c) => c.id === formState.prefillCropId)
        ? formState.prefillCropId
        : store.state.selectedCropId !== 'ALL' && crops.some((c) => c.id === store.state.selectedCropId)
        ? store.state.selectedCropId
        : crops[0]
        ? crops[0].id
        : '__GENERAL__';

    const isStorePurchase =
      (formState.cat === 'Seed' && formState.seedMode === 'buy_seed') ||
      (formState.cat === 'Urea/Khad' && formState.khadMode === 'buy') ||
      (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'buy_diesel');

    const catButtonsHtml = KK.EXPENSE_CATEGORIES.map((c) => {
      const active = formState.cat === c.id;
      return `
        <button type="button" onclick="KisanKhata.tabs.godam.setKharchaCat('${c.id}')"
          class="p-3 rounded-xl border-2 flex flex-col items-center gap-1 transition active:scale-95 ${
            active
              ? 'border-rose-600 bg-rose-50 text-rose-950 shadow-xs'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
          }">
          <span class="text-2xl">${c.icon}</span>
          <span class="text-sm font-extrabold">${c.label}</span>
        </button>
      `;
    }).join('');

    const rst = Boolean(formState.resetAfterSave);
    if (formState.cat === 'Seed') {
      formState.splitByBigha = false;
    }
    const seedItems = store.getStoreTotals().seedItems;
    if (
      formState.cat === 'Seed' &&
      formState.seedMode === 'use_seed' &&
      seedItems.length > 0 &&
      !seedItems.some((s) => s.key === formState.seedItemKey)
    ) {
      formState.seedItemKey = seedItems[0].key;
    }
    const selectedSeed =
      formState.cat === 'Seed'
        ? seedItems.find((s) => s.key === formState.seedItemKey) || seedItems[0] || null
        : null;

    let smartFlowHtml = '';
    if (formState.cat === 'Seed') {
      smartFlowHtml = `
        <div class="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-3">
            <button type="button" onclick="KisanKhata.tabs.godam.setSeedMode('buy_seed')" class="kk-seg-btn py-2.5 text-sm ${formState.seedMode === 'buy_seed' ? 'is-active' : ''}">
              🛒 Beej Khareedein
            </button>
            <button type="button" onclick="KisanKhata.tabs.godam.setSeedMode('use_seed')" class="kk-seg-btn py-2.5 text-sm ${formState.seedMode === 'use_seed' ? 'is-active' : ''}">
              🌾 Godam Se Beej
            </button>
            <button type="button" onclick="KisanKhata.tabs.godam.setSeedMode('direct')" class="kk-seg-btn py-2.5 text-sm ${formState.seedMode === 'direct' ? 'is-active' : ''}">
              💸 Seedha Nagad
            </button>
          </div>
          ${
            formState.seedMode === 'buy_seed'
              ? `<div class="space-y-3">
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="KisanKhata.tabs.godam.fillSeedSuggestion('Garlic Seed','kg')" class="kk-btn kk-btn-sm bg-white border-emerald-200 text-emerald-900">🧄 Garlic Seed (kg)</button>
                    <button type="button" onclick="KisanKhata.tabs.godam.fillSeedSuggestion('Wheat Seed','kg')" class="kk-btn kk-btn-sm bg-white border-emerald-200 text-emerald-900">🌾 Wheat Seed (kg)</button>
                    <button type="button" onclick="KisanKhata.tabs.godam.fillSeedSuggestion('Soybean Seed','bags')" class="kk-btn kk-btn-sm bg-white border-emerald-200 text-emerald-900">🌱 Soybean Seed (bags)</button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="kk-label">Seed Name (Beej Ka Naam)</label>
                      <input type="text" id="entrySeedName" value="${rst ? '' : ui.escapeHtml(formState.seedName)}" placeholder="e.g., Garlic Seed" oninput="KisanKhata.tabs.godam.setSeedName(this.value)" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Unit</label>
                      <select id="entrySeedUnit" onchange="KisanKhata.tabs.godam.setSeedUnit(this.value)" class="kk-select">
                        <option value="kg" ${formState.seedUnit === 'kg' ? 'selected' : ''}>Kg</option>
                        <option value="bags" ${formState.seedUnit === 'bags' ? 'selected' : ''}>Bags (Bori)</option>
                      </select>
                    </div>
                    <div>
                      <label class="kk-label">Quantity (${ui.escapeHtml(formState.seedUnit)})</label>
                      <input type="number" id="entrySeedBuyQty" step="0.5" min="0.5" value="" placeholder="e.g., 50" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Rate (₹ / ${ui.escapeHtml(formState.seedUnit)})</label>
                      <input type="number" id="entrySeedBuyRate" min="1" value="" placeholder="e.g., 120" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                    </div>
                  </div>
                  <p class="kk-text-13 text-emerald-900 font-medium">Godam mein Beej stock jud jayega aur baki stock dikhega.</p>
                </div>`
              : formState.seedMode === 'use_seed'
              ? seedItems.length === 0
                ? `<div class="bg-white border border-emerald-200 rounded-xl p-3 text-sm text-slate-800 flex items-center justify-between gap-2 flex-wrap">
                    <span>Godam mein abhi koi Beej nahi hai. Pehle Beej khareedein ya Seedha Nagad chunein.</span>
                    <button type="button" onclick="KisanKhata.tabs.godam.setSeedMode('buy_seed')" class="kk-btn kk-btn-sm kk-btn-primary shrink-0">+ Beej Khareedein</button>
                  </div>`
                : `<div class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label class="kk-label">Godam Se Beej Chunein</label>
                        <select id="entrySeedItemSelect" onchange="KisanKhata.tabs.godam.onSeedItemChange(this.value)" class="kk-select">
                          ${seedItems
                            .map(
                              (s) =>
                                `<option value="${s.key}" ${selectedSeed && s.key === selectedSeed.key ? 'selected' : ''}>${ui.escapeHtml(s.name)} (${s.qty} ${ui.escapeHtml(s.unit)})</option>`
                            )
                            .join('')}
                        </select>
                      </div>
                      <div>
                        <label class="kk-label">Kitna Beej Lagaya (${selectedSeed ? ui.escapeHtml(selectedSeed.unit) : 'kg'})</label>
                        <input type="number" id="entrySeedUseQty" step="0.5" min="0.5" max="${selectedSeed ? selectedSeed.qty : 0}" value="" required placeholder="Total balance: ${selectedSeed ? `${selectedSeed.qty} ${ui.escapeHtml(selectedSeed.unit)}` : '0 kg'}" oninput="KisanKhata.tabs.godam.onGodamQtyInput(this)" onchange="KisanKhata.tabs.godam.onGodamQtyInput(this)" class="kk-input" />
                      </div>
                    </div>
                  </div>`
              : `<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="kk-label">Kul Beej Kharcha (₹) — Chahe To Likhein</label>
                    <input type="number" id="entryDirectAmt" min="0" value="" placeholder="e.g., 2500 (Ghar ka Beej ho to 0)" oninput="KisanKhata.tabs.godam.syncSeedAmountFromMain(this.value)" class="kk-input text-base font-extrabold" />
                    <p class="kk-text-13 text-emerald-900 mt-1 font-medium">Ghar ka beej ho to khali ya 0 chhodein.</p>
                  </div>
                  <div>
                    <label class="kk-label">Matra (Chahe To Likhein)</label>
                    <input type="text" id="entryDirectQty" value="" placeholder="e.g., 15 kg" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                    <p class="kk-text-13 text-slate-700 mt-1 font-medium">Matra aur ikai (kg / bori)</p>
                  </div>
                  <div>
                    <label class="kk-label">Beej Kism / Note (Chahe To Likhein)</label>
                    <input type="text" id="entryDirectNote" value="" placeholder="e.g., Riyawan Silver / Ghar ka Beej" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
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
            <button type="button" onclick="KisanKhata.tabs.godam.setKhadMode('buy')" class="kk-seg-btn py-2.5 text-sm ${formState.khadMode === 'buy' ? 'is-active' : ''}">
              🛒 Naya Khareeda (Godam)
            </button>
            <button type="button" onclick="KisanKhata.tabs.godam.setKhadMode('use')" class="kk-seg-btn py-2.5 text-sm ${formState.khadMode === 'use' ? 'is-active' : ''}">
              🌾 Stock Se Lagaya
            </button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="kk-label">Khad Type</label>
              <select id="entryKhadItem" onchange="KisanKhata.tabs.godam.onKhadItemChange(this.value)" class="kk-select">
                <option value="Urea" ${formState.khadItem === 'Urea' ? 'selected' : ''}>Urea (Bori)</option>
                <option value="DAP" ${formState.khadItem === 'DAP' ? 'selected' : ''}>DAP (Bori)</option>
              </select>
            </div>
            <div>
              <label class="kk-label">Quantity (Bags)</label>
              <input type="number" id="entryKhadQty" step="0.5" min="1" ${formState.khadMode === 'use' ? `max="${sItem.qty}"` : ''} value="" required placeholder="${formState.khadMode === 'use' ? `Total balance: ${sItem.qty} Bags` : 'e.g., 2'}" oninput="KisanKhata.tabs.godam.onGodamQtyInput(this)" onchange="KisanKhata.tabs.godam.onGodamQtyInput(this)" class="kk-input" />
            </div>
          </div>
          ${
            formState.khadMode === 'buy'
              ? `<div>
                  <label class="kk-label">Ek Bori Ka Rate (₹)</label>
                  <input type="number" id="entryKhadRate" min="1" value="${rst ? '' : (formState.khadItem === 'DAP' ? 1350 : 270)}" placeholder="e.g., ${formState.khadItem === 'DAP' ? 1350 : 270}" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  <p class="kk-text-13 text-amber-900 mt-1 font-medium">Godam mein bori aur ausat rate jud jayega.</p>
                </div>`
              : ''
          }
        </div>
      `;
    } else if (formState.cat === 'Diesel/Machinery') {
      const diesel = store.state.store.Diesel;
      smartFlowHtml = `
        <div class="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-3">
            <button type="button" onclick="KisanKhata.tabs.godam.setMachineryMode('own_tractor')" class="kk-seg-btn py-2.5 text-sm ${formState.machineryMode === 'own_tractor' ? 'is-active' : ''}">
              🚜 Apna Tractor
            </button>
            <button type="button" onclick="KisanKhata.tabs.godam.setMachineryMode('rented')" class="kk-seg-btn py-2.5 text-sm ${formState.machineryMode === 'rented' ? 'is-active' : ''}">
              🤝 Kiraye Ka
            </button>
            <button type="button" onclick="KisanKhata.tabs.godam.setMachineryMode('buy_diesel')" class="kk-seg-btn py-2.5 text-sm ${formState.machineryMode === 'buy_diesel' ? 'is-active' : ''}">
              ⛽ Diesel Khareedein
            </button>
          </div>
          ${
            formState.machineryMode === 'own_tractor'
              ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="kk-label">Diesel Used (Liters)</label>
                    <input type="number" id="entryMachLiters" step="0.5" min="1" max="${diesel.qty}" value="" required placeholder="Total balance: ${diesel.qty} Liters" oninput="KisanKhata.tabs.godam.onGodamQtyInput(this)" onchange="KisanKhata.tabs.godam.onGodamQtyInput(this)" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Work Note (Optional)</label>
                    <input type="text" id="entryMachNote" value="" placeholder="e.g., Rotavator / Hakai" class="kk-input" />
                  </div>
                </div>`
              : formState.machineryMode === 'rented'
              ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="kk-label">Hours / Bigha</label>
                    <input type="number" id="entryRentUnits" step="0.5" min="0.5" value="${rst ? '' : '3'}" placeholder="e.g., 3" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Rate (₹ / Hr or Bigha)</label>
                    <input type="number" id="entryRentRate" min="1" value="${rst ? '' : '800'}" placeholder="e.g., 800" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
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
                    <input type="text" id="entryRentVendor" value="" placeholder="e.g., Suresh Patel" class="kk-input" />
                  </div>
                </div>`
              : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="kk-label">Diesel Liters</label>
                    <input type="number" id="entryDieselBuyLiters" step="1" min="1" value="${rst ? '' : '20'}" placeholder="e.g., 20" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Rate (₹ / Liter)</label>
                    <input type="number" id="entryDieselBuyRate" step="0.5" min="1" value="${rst ? '' : '92'}" placeholder="e.g., 92" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  </div>
                </div>`
          }
        </div>
      `;
    } else if (formState.cat === 'Mazdoor') {
      smartFlowHtml = `
        <div class="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-3">
          <div class="kk-segmented grid-cols-2">
            <button type="button" onclick="KisanKhata.tabs.godam.setMazdoorMode('daily')" class="kk-seg-btn py-2.5 text-sm ${formState.mazdoorMode === 'daily' ? 'is-active' : ''}">
              👷 Rozana (Mazdoor × Din)
            </button>
            <button type="button" onclick="KisanKhata.tabs.godam.setMazdoorMode('theka')" class="kk-seg-btn py-2.5 text-sm ${formState.mazdoorMode === 'theka' ? 'is-active' : ''}">
              📋 Theka (Contract)
            </button>
          </div>
          ${
            formState.mazdoorMode === 'daily'
              ? `<div class="grid grid-cols-3 gap-2.5">
                  <div>
                    <label class="kk-label">Mazdoor (Qty)</label>
                    <input type="number" id="entryMazWorkers" min="1" value="${rst ? '' : '4'}" placeholder="e.g., 4" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Din (Days)</label>
                    <input type="number" id="entryMazDays" step="0.5" min="0.5" value="${rst ? '' : '2'}" placeholder="e.g., 2" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  </div>
                  <div>
                    <label class="kk-label">Rozana (₹)</label>
                    <input type="number" id="entryMazRate" min="50" value="${rst ? '' : '350'}" placeholder="e.g., 350" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                  </div>
                </div>`
              : `<div class="space-y-2.5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="kk-label">Total Theka (₹)</label>
                      <input type="number" id="entryMazThekaTotal" min="1" value="${rst ? '' : '6000'}" placeholder="e.g., 6000" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
                    </div>
                    <div>
                      <label class="kk-label">Advance / Peshgi (₹)</label>
                      <input type="number" id="entryMazPeshgi" min="0" value="${rst ? '' : '2000'}" placeholder="e.g., 2000" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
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
            <input type="number" id="entryDirectAmt" min="1" placeholder="e.g., 2500" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input text-base font-extrabold" />
          </div>
          <div>
            <label class="kk-label">Details / Note (Optional)</label>
            <input type="text" id="entryDirectNote" placeholder="e.g., Nindaai / Spray / Motor bill" class="kk-input" />
          </div>
        </div>
      `;
    }

    const isSeedDirect = formState.cat === 'Seed' && formState.seedMode === 'direct';
    const isSeedUse = formState.cat === 'Seed' && formState.seedMode === 'use_seed';
    const supportsInlineNewCrop = isSeedDirect || (isSeedUse && seedItems.length > 0);
    if (!supportsInlineNewCrop && formState.kharchaCropChoice === '__NEW__') {
      formState.kharchaCropChoice = '';
    }

    const matchedSeedCrop =
      isSeedUse && selectedSeed ? findMatchingCropForSeed(selectedSeed.name, crops) : null;
    const autoSeedCropSuggestion =
      isSeedUse && selectedSeed && !matchedSeedCrop ? cleanSeedToCropName(selectedSeed.name) : '';

    const selectedCropVal = supportsInlineNewCrop
      ? formState.kharchaCropChoice === '__NEW__'
        ? '__NEW__'
        : formState.kharchaCropChoice && crops.some((c) => c.id === formState.kharchaCropChoice)
        ? formState.kharchaCropChoice
        : isSeedUse
        ? matchedSeedCrop
          ? matchedSeedCrop.id
          : '__NEW__'
        : crops.length === 0
        ? '__NEW__'
        : defaultCropId
      : defaultCropId;

    const isNewCropSelected = supportsInlineNewCrop && selectedCropVal === '__NEW__';
    const showSplitBigha = formState.cat !== 'Seed' && !isNewCropSelected && crops.length > 0;
    const landInfo = store.getLandStats(season);
    const totalBigha = landInfo.totalBigha;
    const availBigha = landInfo.availableBigha;
    const prefilledInlineCropName =
      !rst && isNewCropSelected && isSeedUse && autoSeedCropSuggestion
        ? autoSeedCropSuggestion
        : '';

    const fieldAllocHtml = isStorePurchase
      ? ''
      : `
        <div class="space-y-3 pt-3 border-t border-slate-200">
          <div>
            <label class="kk-label">Kaunsi Fasal? (Target Crop)</label>
            <select id="entryKharchaCrop" ${showSplitBigha && formState.splitByBigha ? 'disabled' : ''} onchange="KisanKhata.tabs.godam.onKharchaCropChange(this.value)" class="kk-select">
              ${crops
                .map(
                  (c) =>
                    `<option value="${c.id}" ${c.id === selectedCropVal ? 'selected' : ''}>${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${c.bigha} Bigha</option>`
                )
                .join('')}
              <option value="__GENERAL__" ${selectedCropVal === '__GENERAL__' ? 'selected' : ''}>General / Aam Kharcha (Poora Khet)</option>
              ${
                supportsInlineNewCrop
                  ? `<option value="__NEW__" ${selectedCropVal === '__NEW__' ? 'selected' : ''}>+ Nayi Fasal Add Karein</option>`
                  : ''
              }
            </select>
            ${
              crops.length === 0 && !isNewCropSelected
                ? `<p class="kk-text-13 text-slate-700 mt-1.5 font-medium">Chalu fasal nahi hone par <strong>General / Aam Kharcha</strong> chunein, ya <button type="button" onclick="KisanKhata.modals.openAddCrop()" class="underline font-bold text-kisan-800">+ Nayi Fasal Jodein</button>.</p>`
                : ''
            }
            ${
              isSeedUse && autoSeedCropSuggestion && isNewCropSelected
                ? `<p class="kk-text-13 text-emerald-900 mt-1 font-semibold">Nayi fasal: <strong>${ui.escapeHtml(selectedSeed.name)}</strong> — niche Bigha likhein.</p>`
                : ''
            }
          </div>

          <div id="entryNewCropInlineBox" class="${isNewCropSelected ? '' : 'hidden'} bg-emerald-50/80 border border-emerald-200 rounded-xl p-3.5 space-y-3">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-sm font-extrabold text-emerald-950">🌱 Nayi Fasal (${ui.escapeHtml(season)})</span>
              <span class="kk-text-13 font-bold text-emerald-900">Khali Zameen: ${availBigha} Bigha (Total: ${totalBigha} Bigha)</span>
            </div>
            ${
              totalBigha === 0 || availBigha < 0.5
                ? `<div class="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-center justify-between gap-2 flex-wrap">
                    <span class="kk-text-13 font-bold text-amber-950">${
                      totalBigha === 0
                        ? 'Abhi Total Zameen 0 Bigha hai. Nayi fasal ke liye pehle Total Bigha set karein.'
                        : `Khali zameen nahi bachi hai (${availBigha} / ${totalBigha} Bigha). Pehle Total Bigha badhayein.`
                    }</span>
                    <button type="button" onclick="KisanKhata.modals.openFarmSetup()" class="kk-btn kk-btn-sm kk-btn-amber shrink-0">Total Bigha Set Karein</button>
                  </div>`
                : ''
            }
            <div class="grid grid-cols-1 ${isSeedDirect ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3">
              <div>
                <label class="kk-label">Fasal Ka Naam *</label>
                <input type="text" id="entryNewCropName" value="${ui.escapeHtml(prefilledInlineCropName)}" placeholder="${isSeedUse ? 'e.g., Kabuli Chana' : 'e.g., Moong'}" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input bg-white" />
              </div>
              <div>
                <label class="kk-label">Kitna Bigha *</label>
                <input type="number" id="entryNewCropBigha" step="0.5" min="0.5" value="" placeholder="${isSeedUse ? 'e.g., 3' : 'e.g., 2'}" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input bg-white" />
              </div>
              <div class="${isSeedDirect ? '' : 'hidden'}">
                <label class="kk-label">Beej Kharcha (₹) — Chahe To</label>
                <input type="number" id="entryNewCropSeedAmt" min="0" value="" placeholder="0 (Ghar ka Beej) ya 2500" oninput="KisanKhata.tabs.godam.syncSeedAmountFromInline(this.value)" class="kk-input bg-white font-extrabold" />
              </div>
            </div>
            <p class="kk-text-13 text-emerald-900 font-medium">${
              isSeedUse
                ? 'Save karne par Godam se Beej ghat jayega aur fasal ke kharche mein judega.'
                : 'Agar ghar ka beej hai to khali ya 0 chhodein; bahar se kharida ho to rakam likhein.'
            }</p>
          </div>

          <div id="entrySplitBighaWrap" class="${showSplitBigha ? '' : 'hidden'} space-y-3">
            <label class="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer min-h-[44px]">
              <input type="checkbox" id="entrySplitBigha" ${formState.splitByBigha ? 'checked' : ''} onchange="KisanKhata.tabs.godam.toggleSplit(this.checked)" class="mt-0.5 w-5 h-5 accent-kisan-600 shrink-0" />
              <div class="text-sm">
                <span class="font-extrabold text-slate-900 block">Bigha ke hisaab se baantein</span>
                <span class="kk-text-13 text-slate-700">Sabhi chalu fasalon mein barabar batwara</span>
              </div>
            </label>
            <div id="entrySplitPreview" class="${formState.splitByBigha ? '' : 'hidden'} bg-kisan-50 border border-kisan-200 rounded-xl p-3 text-sm space-y-1"></div>
          </div>
        </div>
      `;

    return `
      <form onsubmit="KisanKhata.tabs.godam.submitKharcha(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div id="entrySavedBanner" class="${formState.savedBannerMsg ? '' : 'hidden'} p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-extrabold flex items-center justify-between gap-2 flex-wrap">
          <span>${ui.escapeHtml(formState.savedBannerMsg)}</span>
          <button type="button" onclick="KisanKhata.actions.switchTab('hisaab')" class="underline text-kisan-800 hover:text-kisan-950 whitespace-nowrap py-1">Hisaab →</button>
        </div>
        <div>
          <label class="kk-label">1. Kharcha / Store Chunein</label>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            ${catButtonsHtml}
          </div>
        </div>

        ${smartFlowHtml}
        ${fieldAllocHtml}

        <div class="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div class="kk-text-13 uppercase tracking-wider text-slate-200 font-bold">Kul Rakam</div>
            <div id="entryKharchaPreviewSub" class="text-sm text-slate-200 mt-0.5">Fasal ka kharcha</div>
          </div>
          <div id="entryKharchaPreviewTotal" class="text-2xl font-extrabold tabular-nums text-amber-300">₹0</div>
        </div>

        <button type="submit" id="entryKharchaSubmitBtn" ${formState.isSaving ? 'disabled' : ''} class="kk-btn kk-btn-lg kk-btn-danger w-full disabled:opacity-50 disabled:cursor-not-allowed">${formState.isSaving ? 'Saved ✓' : 'Save Kharcha Entry ✓'}</button>
      </form>
    `;
  }

  function renderOldStockForm() {
    const { store, ui } = KK;
    const hasCrops = store.state.crops.length > 0;
    return `
      <form onsubmit="KisanKhata.tabs.godam.submitOldStock(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-extrabold text-slate-900">Purana Stock (Godam Mein Rakhi Fasal)</h3>
          ${
            hasCrops
              ? `<button type="button" onclick="KisanKhata.tabs.godam.toggleOldStock(false)" class="kk-btn kk-btn-sm kk-btn-ghost">Cancel</button>`
              : ''
          }
        </div>
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-sm text-amber-950 leading-relaxed">
          <strong>Purana stock aur pichhla kharcha jodein:</strong> Agar kati hui fasal Godam mein rakhi hai, to uska Quintal stock aur pichhla kharcha yahan daalein.
        </div>

        <div>
          <label class="kk-label">1. Fasal Chunein ya Nayi Jodein</label>
          <select id="entryOldChoice" onchange="KisanKhata.tabs.godam.toggleOldNewFields(this.value)" class="kk-select">
            ${store.state.crops
              .map((c) => `<option value="${c.id}">${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${ui.escapeHtml(c.season)}</option>`)
              .join('')}
            <option value="__NEW__" ${!hasCrops ? 'selected' : ''}>➕ Nayi Fasal Jodein</option>
          </select>
        </div>

        <div id="entryOldNewBox" class="${hasCrops ? 'hidden' : ''} grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <label class="kk-label">Fasal (English Naam)</label>
            <input type="text" id="entryOldEn" placeholder="e.g., Chickpea" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Hindi Naam</label>
            <input type="text" id="entryOldHi" placeholder="e.g., Chana" class="kk-input" />
          </div>
          <div class="sm:col-span-2">
            <label class="kk-label">Season</label>
            <select id="entryOldSeason" class="kk-select">
              <option value="Rabi 2026-27">Rabi 2026</option>
              <option value="Kharif 2026">Kharif 2026</option>
              <option value="Zaid 2026">Zaid 2026</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="kk-label">Purana Stock (Quintal) *</label>
            <input type="number" id="entryOldQty" step="0.5" min="0.5" required placeholder="e.g., 18" class="kk-input border-amber-400" />
          </div>
          <div>
            <label class="kk-label">Pichhla Kharcha Jodein (₹)</label>
            <input type="number" id="entryOldCost" min="0" placeholder="Optional e.g. 15000" class="kk-input" />
          </div>
        </div>

        <button type="submit" class="kk-btn kk-btn-lg kk-btn-amber w-full">Godam Stock Save Karein ✓</button>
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
      const cropChoice = document.getElementById('entryKharchaCrop')?.value;
      const mainRaw = document.getElementById('entryDirectAmt')?.value ?? '';
      const inlineEl = document.getElementById('entryNewCropSeedAmt');
      const inlineRaw = cropChoice === '__NEW__' && inlineEl ? inlineEl.value : '';
      const chosenRaw = inlineRaw !== '' ? inlineRaw : mainRaw;
      const amt = chosenRaw === '' ? 0 : Math.max(0, parseFloat(chosenRaw) || 0);
      const cropLabel =
        cropChoice === '__NEW__'
          ? document.getElementById('entryNewCropName')?.value.trim() || 'New Crop'
          : 'Seed';
      const sub =
        amt === 0
          ? `Ghar ka Beej (₹0 cash spend)${cropChoice === '__NEW__' ? ` • Adding ${cropLabel}` : ''}`
          : `Outside Seed Purchase${cropChoice === '__NEW__' ? ` • Adding ${cropLabel}` : ''}`;
      return { amount: amt, sub };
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

  function getGodamStockCheck() {
    const { store } = KK;
    if (formState.cat === 'Seed' && formState.seedMode === 'use_seed') {
      const seedItems = store.getStoreTotals().items.filter((i) => i.kind === 'seed');
      const selectedSeed = seedItems.find((s) => s.key === formState.seedItemKey) || seedItems[0] || null;
      return {
        inputId: 'entrySeedUseQty',
        availableStoreQty: selectedSeed ? Number(selectedSeed.qty) || 0 : 0,
        unit: selectedSeed && selectedSeed.unit ? selectedSeed.unit : 'kg',
        enteredQty: parseFloat(document.getElementById('entrySeedUseQty')?.value) || 0
      };
    }
    if (formState.cat === 'Urea/Khad' && formState.khadMode === 'use') {
      const sItem = store.state.store[formState.khadItem];
      return {
        inputId: 'entryKhadQty',
        availableStoreQty: sItem ? Number(sItem.qty) || 0 : 0,
        unit: 'Bags',
        enteredQty: parseFloat(document.getElementById('entryKhadQty')?.value) || 0
      };
    }
    if (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'own_tractor') {
      const diesel = store.state.store.Diesel;
      return {
        inputId: 'entryMachLiters',
        availableStoreQty: diesel ? Number(diesel.qty) || 0 : 0,
        unit: 'Liters',
        enteredQty: parseFloat(document.getElementById('entryMachLiters')?.value) || 0
      };
    }
    return null;
  }

  function hasDirectSeedDetails(amount) {
    const qtyText = (document.getElementById('entryDirectQty')?.value || '').trim();
    const noteText = (document.getElementById('entryDirectNote')?.value || '').trim();
    const cropChoice = document.getElementById('entryKharchaCrop')?.value;
    const isNewCrop = cropChoice === '__NEW__';
    const hasPositiveQty =
      qtyText.length > 0 &&
      (!/^\s*[\d.]+\s*[a-z]*\s*$/i.test(qtyText) || parseFloat(qtyText) > 0);
    return isNewCrop || amount > 0 || hasPositiveQty || noteText.length > 0;
  }

  function engageSaveLock() {
    formState.isSaving = true;
    const btn = document.getElementById('entryKharchaSubmitBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving...';
    }
    if (saveLockTimer) clearTimeout(saveLockTimer);
    saveLockTimer = setTimeout(() => {
      formState.isSaving = false;
      const curBtn = document.getElementById('entryKharchaSubmitBtn');
      if (curBtn) {
        curBtn.textContent = 'Save Kharcha Entry ✓';
      }
      if (
        KK.store.state.activeTab === 'more' &&
        (KK.store.state.moreSubTab || 'crops') === 'godam' &&
        (KK.store.state.godamSubTab || 'inputs') === 'inputs'
      ) {
        recalcKharcha();
      }
    }, 1000);
  }

  function completeKharchaSave() {
    const { ui } = KK;
    engageSaveLock();
    formState.seedName = '';
    formState.prefillCropId = null;
    formState.kharchaCropChoice = '';
    formState.splitByBigha = false;
    formState.resetAfterSave = true;
    formState.savedBannerMsg = '✓ Entry saved! Godam & Khata Bahi updated.';
    ui.showToast('✓ Entry saved! Godam & Khata Bahi updated.', 'success');
    KK.app.renderActiveTab();
  }

  function applyGodamCustomValidity(check, inputEl) {
    if (!inputEl || typeof inputEl.setCustomValidity !== 'function') return;
    if (!check) {
      inputEl.setCustomValidity('');
      return;
    }
    const rawVal = String(inputEl.value || '').trim();
    const val = parseFloat(rawVal);

    if (check.availableStoreQty <= 0) {
      inputEl.setCustomValidity(`Godam mein stock nahi hai (0 ${check.unit}).`);
    } else if (rawVal !== '' && !Number.isNaN(val) && val > check.availableStoreQty) {
      inputEl.setCustomValidity(`Sirf ${check.availableStoreQty} ${check.unit} bache hain.`);
    } else {
      inputEl.setCustomValidity('');
    }
  }

  function syncGodamStockValidation(amount) {
    const check = getGodamStockCheck();
    const isStockError = Boolean(
      check && (check.availableStoreQty <= 0 || check.enteredQty > check.availableStoreQty)
    );
    const message = check
      ? check.availableStoreQty <= 0
        ? `Godam mein stock nahi hai (0 ${check.unit}).`
        : `Sirf ${check.availableStoreQty} ${check.unit} bache hain.`
      : '';

    const khadInput = document.getElementById('entryKhadQty');
    if (khadInput && (!check || check.inputId !== 'entryKhadQty')) {
      khadInput.setCustomValidity('');
    }
    if (check) {
      applyGodamCustomValidity(check, document.getElementById(check.inputId));
    }

    const isBlankSeedDirect =
      formState.cat === 'Seed' &&
      formState.seedMode === 'direct' &&
      !hasDirectSeedDetails(amount);
    const allowZeroSubmit =
      Boolean(check) ||
      (formState.cat === 'Seed' &&
        formState.seedMode === 'direct' &&
        !(amount < 0) &&
        !isBlankSeedDirect);
    const submitBtn = document.getElementById('entryKharchaSubmitBtn');
    if (submitBtn) {
      submitBtn.disabled = Boolean(
        formState.isSaving || (!allowZeroSubmit && !(amount > 0))
      );
      submitBtn.textContent = formState.isSaving ? 'Saved ✓' : 'Save Kharcha Entry ✓';
    }

    return { isStockError, isBlankSeedDirect, message };
  }

  function onGodamQtyInput(inputEl) {
    recalcKharcha();
    const check = getGodamStockCheck();
    if (!check || !inputEl) return;
    applyGodamCustomValidity(check, inputEl);
    const rawVal = String(inputEl.value || '').trim();
    if (!rawVal) return;
    const val = parseFloat(rawVal);
    if (check.availableStoreQty <= 0 || (!Number.isNaN(val) && val > check.availableStoreQty)) {
      inputEl.reportValidity();
    }
  }

  function recalcKharcha() {
    const { store, ui } = KK;
    const { amount, sub } = computeKharcha();
    const totalEl = document.getElementById('entryKharchaPreviewTotal');
    const subEl = document.getElementById('entryKharchaPreviewSub');
    if (totalEl) totalEl.textContent = ui.formatINR(amount);
    if (subEl) subEl.textContent = sub;
    syncGodamStockValidation(amount);

    const splitBox = document.getElementById('entrySplitPreview');
    if (splitBox && formState.splitByBigha) {
      const crops = store.getActiveCropsForPeriod(store.getActiveSeasonForWrite());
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
    if (formState.isSaving) return;
    const { store, ui } = KK;
    const { amount } = computeKharcha();
    const stockValidation = syncGodamStockValidation(amount);
    const allowZeroSeedDirect = formState.cat === 'Seed' && formState.seedMode === 'direct';
    const allowZeroGodamUse = Boolean(getGodamStockCheck() && !stockValidation.isStockError && amount === 0);
    const check = getGodamStockCheck();
    if (stockValidation.isStockError && check) {
      const targetInput = document.getElementById(check.inputId);
      if (targetInput && typeof targetInput.reportValidity === 'function') {
        targetInput.reportValidity();
      }
      return;
    }
    if (stockValidation.isBlankSeedDirect) {
      ui.showToast(
        'Enter Seed Amount, Quantity, or a Variety/Note (or select + Nayi Fasal) before saving.',
        'error'
      );
      return;
    }
    if (Number.isNaN(amount) || amount < 0 || (!allowZeroSeedDirect && !allowZeroGodamUse && !(amount > 0))) {
      ui.showToast('Please enter a valid non-zero amount.', 'error');
      return;
    }
    const season = store.getActiveSeasonForWrite();
    const date = ui.getTodayFormatted();

    const isStorePurchase =
      (formState.cat === 'Seed' && formState.seedMode === 'buy_seed') ||
      (formState.cat === 'Urea/Khad' && formState.khadMode === 'buy') ||
      (formState.cat === 'Diesel/Machinery' && formState.machineryMode === 'buy_diesel');

    if (isStorePurchase) {
      const nowIso = new Date().toISOString();
      let res;
      if (formState.cat === 'Seed') {
        res = store.recordStorePurchase({
          kind: 'seed',
          itemName: document.getElementById('entrySeedName').value.trim(),
          unit: document.getElementById('entrySeedUnit').value,
          qty: parseFloat(document.getElementById('entrySeedBuyQty').value) || 0,
          rate: parseFloat(document.getElementById('entrySeedBuyRate').value) || 0,
          season,
          date,
          createdAt: nowIso
        });
      } else if (formState.cat === 'Urea/Khad') {
        res = store.recordStorePurchase({
          itemKey: formState.khadItem,
          qty: parseFloat(document.getElementById('entryKhadQty').value) || 0,
          rate: parseFloat(document.getElementById('entryKhadRate').value) || 0,
          season,
          date,
          createdAt: nowIso
        });
      } else {
        res = store.recordStorePurchase({
          itemKey: 'Diesel',
          qty: parseFloat(document.getElementById('entryDieselBuyLiters').value) || 0,
          rate: parseFloat(document.getElementById('entryDieselBuyRate').value) || 0,
          season,
          date,
          createdAt: nowIso
        });
      }

      if (!res.ok) return ui.showToast(res.error, 'error');
      completeKharchaSave();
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

    let cropId = document.getElementById('entryKharchaCrop')?.value;
    let createdNewCrop = null;
    const supportsInlineNewCrop =
      formState.cat === 'Seed' &&
      (formState.seedMode === 'direct' || formState.seedMode === 'use_seed');
    if (supportsInlineNewCrop && cropId === '__NEW__') {
      const rawName = (document.getElementById('entryNewCropName')?.value || '').trim();
      const newBigha = parseFloat(document.getElementById('entryNewCropBigha')?.value) || 0;
      if (!rawName) {
        ui.showToast('Please enter the New Crop Name.', 'error');
        document.getElementById('entryNewCropName')?.focus();
        return;
      }
      const parenMatch = rawName.match(/^(.+?)\s*\((.+?)\)\s*$/);
      const cropHindi = parenMatch ? parenMatch[1].trim() : rawName;
      const cropEn = parenMatch ? parenMatch[2].trim() : rawName;
      const cropRes = store.addCrop({
        name: cropEn,
        hindiName: cropHindi,
        season,
        bigha: newBigha
      });
      if (!cropRes.ok) {
        ui.showToast(cropRes.error, 'error');
        return;
      }
      createdNewCrop = cropRes.crop;
      cropId = createdNewCrop.id;
    }

    if (allowZeroSeedDirect) {
      const qtyText = document.getElementById('entryDirectQty')?.value.trim() || '';
      const note = document.getElementById('entryDirectNote')?.value.trim() || '';
      const targetCrop = createdNewCrop || store.getCropById(cropId);
      const targetName = targetCrop ? targetCrop.hindiName : 'Crop';
      const qtyPart = qtyText ? ` (${qtyText})` : '';
      const notePart = note ? ` - ${note}` : '';
      title =
        amount === 0
          ? `Seed Sown: ${targetName}${qtyPart} — Ghar ka Beej (₹0)`
          : `Seed Purchase: ${targetName}${qtyPart}${notePart || ' (Direct Cash)'}`;
    }

    if (!formState.splitByBigha && !cropId) {
      return ui.showToast('Please add a crop first before recording field expenses.', 'error');
    }
    const res = store.recordFieldExpense({
      category: formState.cat,
      title,
      amount,
      paymentStatus,
      cropId,
      splitAcrossBigha: formState.cat !== 'Seed' && formState.splitByBigha && !createdNewCrop,
      season,
      date,
      createdAt: new Date().toISOString(),
      storeDeduction,
      allowZero: allowZeroSeedDirect || allowZeroGodamUse
    });

    if (!res.ok) return ui.showToast(res.error, 'error');
    completeKharchaSave();
  }

  function renderGodamTab() {
    const { store, ui } = KK;
    const period = store.state.selectedPeriod;
    const totals = store.getStoreTotals(period);
    const subTab = store.state.godamSubTab || 'inputs';
    const filteredCrops = store.getFilteredCrops();

    const activeInputItems = totals.items.filter((item) => item.qty > 0);

    const subTabNavHtml = `
      <div class="kk-segmented grid-cols-2">
        <button onclick="KisanKhata.actions.setGodamSubTab('inputs')" class="kk-seg-btn py-2.5 text-sm ${subTab === 'inputs' ? 'is-active' : ''}">
          🧪 Khad, Diesel &amp; Beej
        </button>
        <button onclick="KisanKhata.actions.setGodamSubTab('harvest')" class="kk-seg-btn py-2.5 text-sm ${subTab === 'harvest' ? 'is-active' : ''}">
          🌾 Fasal Stock
        </button>
      </div>
    `;

    let bodyHtml = '';

    if (subTab === 'inputs') {
      const storeFormHtml = renderKharchaStoreForm();
      const stockCardsHtml =
        activeInputItems.length === 0
          ? ''
          : `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          ${activeInputItems
            .map((item) => {
              const totalVal = item.qty * item.avgCost;
              const isLow = item.qty <= (item.lowThreshold || 2);
              const isSeed = item.kind === 'seed';
              const itemKey = isSeed ? item.key : item.name;
              const unitText = item.unit === 'Bags' ? 'bori' : item.unit === 'Liters' ? 'liter' : item.unit === 'Kg' ? 'kg' : item.unit;
              const rateText = item.avgCost > 0 ? `₹${Math.round(item.avgCost).toLocaleString('en-IN')} / ${ui.escapeHtml(unitText)}` : 'Rate darj nahi';
              const cat = isSeed
                ? 'Seed'
                : item.name === 'Diesel'
                ? 'Diesel/Machinery'
                : 'Urea/Khad';
              const buyMode = isSeed
                ? 'buy_seed'
                : item.name === 'Diesel'
                ? 'buy_diesel'
                : 'buy';
              const useMode = isSeed
                ? 'use_seed'
                : item.name === 'Diesel'
                ? 'own_tractor'
                : 'use';

              return `
                <article class="kk-card kk-card-interactive p-4 flex flex-col justify-between gap-3">
                  <div class="space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2.5">
                        <div class="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xl">
                          ${item.icon}
                        </div>
                        <div>
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <h4 class="text-base font-extrabold text-slate-900">${ui.escapeHtml(item.name)}</h4>
                            ${isSeed ? '<span class="kk-text-13 font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded">Beej</span>' : ''}
                          </div>
                          <p class="kk-text-13 text-slate-700 font-semibold">${rateText}</p>
                        </div>
                      </div>
                      <span class="kk-text-13 font-extrabold px-2.5 py-0.5 rounded-full ${isLow ? 'bg-rose-100 text-rose-900 border border-rose-200' : 'bg-emerald-100 text-emerald-900 border border-emerald-200'}">
                        ${isLow ? 'Kam Stock' : 'Maujood'}
                      </span>
                    </div>

                    <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-baseline justify-between">
                      <div>
                        <span class="kk-text-13 font-bold text-slate-700 block">Bacha Hua</span>
                        <span class="text-xl font-extrabold tabular-nums text-slate-900">${item.qty}</span>
                        <span class="text-sm font-bold text-slate-700">${ui.escapeHtml(unitText)}</span>
                      </div>
                      <div class="text-right">
                        <span class="kk-text-13 font-bold text-slate-700 block">Stock Ki Keemat</span>
                        <span class="text-base font-extrabold tabular-nums text-slate-900">${ui.formatINR(totalVal)}</span>
                      </div>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button type="button" onclick="KisanKhata.tabs.godam.startCardAction('${cat}', '${buyMode}', '${ui.escapeHtml(itemKey)}')" class="kk-btn kk-btn-sm kk-btn-dark">+ Aur Khareedein</button>
                    <button type="button" onclick="KisanKhata.tabs.godam.startCardAction('${cat}', '${useMode}', '${ui.escapeHtml(itemKey)}')" class="kk-btn kk-btn-sm kk-btn-ghost">Khet Mein Lagaya</button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;

      bodyHtml = `
        <div class="space-y-4">
          ${storeFormHtml}
          ${stockCardsHtml}
        </div>
      `;
    } else {
      const oldStockSectionHtml =
        filteredCrops.length === 0 || formState.showOldStockForm
          ? renderOldStockForm()
          : `
            <div class="flex justify-end">
              <button type="button" onclick="KisanKhata.tabs.godam.toggleOldStock(true)" class="kk-btn kk-btn-sm kk-btn-amber">+ Purana Stock</button>
            </div>
          `;

      const harvestCardsHtml =
        filteredCrops.length === 0
          ? ''
          : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              ${filteredCrops
                .map((crop) => {
                  const m = store.getCropMetrics(crop.id);
                  const pctSold =
                    crop.harvestedQuintals > 0
                      ? Math.min(100, Math.round((crop.soldQuintals / crop.harvestedQuintals) * 100))
                      : 0;

                  return `
                    <article class="kk-card kk-card-interactive p-4 flex flex-col justify-between gap-3">
                      <div class="space-y-3">
                        <div class="flex items-start justify-between gap-2">
                          <div class="flex items-center gap-2.5">
                            <div class="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-xl">
                              ${crop.icon}
                            </div>
                            <div>
                              <h4 class="text-base font-extrabold text-slate-900">${ui.escapeHtml(crop.name)} (${ui.escapeHtml(crop.hindiName)})</h4>
                              <p class="kk-text-13 text-slate-700 font-medium">${ui.escapeHtml(crop.season)} • ${crop.bigha} Bigha</p>
                            </div>
                          </div>
                          <span class="text-sm font-extrabold tabular-nums bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-xl">
                            ${m.remainingStock} Qtl Baaki
                          </span>
                        </div>

                        <div class="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-sm">
                          <div>
                            <span class="kk-text-13 font-bold text-slate-700 block">Kati Hui</span>
                            <span class="font-extrabold tabular-nums text-slate-900">${crop.harvestedQuintals} Qtl</span>
                          </div>
                          <div>
                            <span class="kk-text-13 font-bold text-slate-700 block">Biki Hui</span>
                            <span class="font-extrabold tabular-nums text-kisan-700">${crop.soldQuintals} Qtl</span>
                          </div>
                          <div class="text-right">
                            <span class="kk-text-13 font-bold text-slate-700 block">Biki Hui %</span>
                            <span class="font-extrabold tabular-nums text-slate-900">${pctSold}%</span>
                          </div>
                        </div>

                        <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div class="h-full bg-kisan-600 rounded-full transition-all" style="width:${pctSold}%"></div>
                        </div>
                      </div>

                      <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                        <button onclick="KisanKhata.modals.openHarvest('${crop.id}')" class="kk-btn kk-btn-sm kk-btn-ghost">+ Nayi Upaj</button>
                        <button onclick="KisanKhata.actions.goToEntry('bikri', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm kk-btn-primary">+ Mandi Bikri</button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `;

      bodyHtml = `
        <div class="space-y-4">
          ${oldStockSectionHtml}
          ${harvestCardsHtml}
        </div>
      `;
    }

    return `
      <div class="space-y-4 animate-kk-panel">
        ${subTabNavHtml}
        ${bodyHtml}
      </div>
    `;
  }

  function afterRenderGodamTab() {
    const subTab = KK.store.state.godamSubTab || 'inputs';
    if (subTab === 'inputs') {
      recalcKharcha();
      formState.resetAfterSave = false;
      formState.savedBannerMsg = '';
    }
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.godam = {
    render: renderGodamTab,
    afterRender: afterRenderGodamTab,
    applyPrefill,
    openOldStock() {
      formState.showOldStockForm = true;
    },
    toggleOldStock(show) {
      formState.showOldStockForm = Boolean(show);
      KK.app.renderActiveTab();
    },
    startCardAction(cat, mode, item) {
      applyPrefill({ cat, mode, item });
      KK.app.renderActiveTab();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },
    setKharchaCat(cat) {
      formState.cat = cat;
      formState.kharchaCropChoice = '';
      formState.resetAfterSave = false;
      formState.savedBannerMsg = '';
      KK.app.renderActiveTab();
    },
    setSeedMode(mode) {
      formState.seedMode = mode;
      formState.kharchaCropChoice = '';
      formState.resetAfterSave = false;
      formState.savedBannerMsg = '';
      KK.app.renderActiveTab();
    },
    onKharchaCropChange(val) {
      formState.kharchaCropChoice = val;
      const supportsInlineNew =
        formState.cat === 'Seed' &&
        (formState.seedMode === 'direct' || formState.seedMode === 'use_seed');
      const isNew = supportsInlineNew && val === '__NEW__';
      const newBox = document.getElementById('entryNewCropInlineBox');
      const splitWrap = document.getElementById('entrySplitBighaWrap');
      const splitCb = document.getElementById('entrySplitBigha');
      const cropSel = document.getElementById('entryKharchaCrop');
      if (isNew) {
        formState.splitByBigha = false;
        if (splitCb) splitCb.checked = false;
        if (cropSel) cropSel.disabled = false;
        if (formState.seedMode === 'direct') {
          const mainAmt = document.getElementById('entryDirectAmt')?.value ?? '';
          const inlineAmtEl = document.getElementById('entryNewCropSeedAmt');
          if (inlineAmtEl && mainAmt !== '') inlineAmtEl.value = mainAmt;
        } else if (formState.seedMode === 'use_seed') {
          const nameInput = document.getElementById('entryNewCropName');
          const seedKey = document.getElementById('entrySeedItemSelect')?.value || formState.seedItemKey;
          const seedItem = KK.store.state.store[seedKey];
          if (nameInput && !nameInput.value.trim() && seedItem) {
            nameInput.value = cleanSeedToCropName(seedItem.name);
          }
        }
      }
      if (newBox) newBox.classList.toggle('hidden', !isNew);
      if (splitWrap) splitWrap.classList.toggle('hidden', formState.cat === 'Seed' || isNew);
      recalcKharcha();
    },
    syncSeedAmountFromMain(val) {
      const inlineEl = document.getElementById('entryNewCropSeedAmt');
      const cropChoice = document.getElementById('entryKharchaCrop')?.value;
      if (inlineEl && cropChoice === '__NEW__') {
        inlineEl.value = val;
      }
      recalcKharcha();
    },
    syncSeedAmountFromInline(val) {
      const mainEl = document.getElementById('entryDirectAmt');
      if (mainEl && formState.cat === 'Seed' && formState.seedMode === 'direct') {
        mainEl.value = val;
      }
      recalcKharcha();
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
      formState.kharchaCropChoice = '';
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
    onGodamQtyInput,
    recalcKharcha,
    submitKharcha,
    submitOldStock(e) {
      e.preventDefault();
      const { store, ui } = KK;
      const res = store.recordOldStock({
        choice: document.getElementById('entryOldChoice').value,
        newCropEn: document.getElementById('entryOldEn')?.value.trim() || '',
        newCropHi: document.getElementById('entryOldHi')?.value.trim() || '',
        newCropSeason: document.getElementById('entryOldSeason')?.value || 'Rabi 2026-27',
        qty: parseFloat(document.getElementById('entryOldQty').value) || 0,
        pastCost: parseFloat(document.getElementById('entryOldCost').value) || 0,
        date: ui.getTodayFormatted(),
        createdAt: new Date().toISOString()
      });
      if (!res.ok) return ui.showToast(res.error, 'error');
      ui.showToast(`Added ${res.qty} Quintals of ${res.crop.hindiName} to Godam!`, 'success');
      formState.showOldStockForm = false;
      store.state.godamSubTab = 'harvest';
      store.save();
      KK.app.renderActiveTab();
    }
  };
})(window);
