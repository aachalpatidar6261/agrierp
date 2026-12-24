/* ==========================================================================
   Tab 3: Godam & Store (Farm Input Store & Harvest Warehouse)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const GODAM_UNIT_OPTIONS = [
    { value: 'Kg', label: 'Kg', shortLabel: 'Kg' },
    { value: 'Bags', label: 'Bag (Bori)', shortLabel: 'Bag' },
    { value: 'Liter', label: 'Liter (L)', shortLabel: 'Liter' },
    { value: 'ml', label: 'ml', shortLabel: 'ml' },
    { value: 'Hour', label: 'Hour / Time (Tractor)', shortLabel: 'Hour' },
    { value: 'Piece', label: 'Piece / No.', shortLabel: 'Piece' },
    { value: '__OTHER__', label: 'Other (Manual)', shortLabel: 'Unit' }
  ];

  function normalizeGodamUnit(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return { selectVal: 'Kg', manualVal: '' };
    const lower = clean.toLowerCase();
    if (lower === 'kg') return { selectVal: 'Kg', manualVal: '' };
    if (lower === 'bags' || lower === 'bag' || lower === 'bori') {
      return { selectVal: 'Bags', manualVal: '' };
    }
    if (lower === 'liter' || lower === 'liters' || lower === 'l') {
      return { selectVal: 'Liter', manualVal: '' };
    }
    if (lower === 'ml') return { selectVal: 'ml', manualVal: '' };
    if (lower === 'hour' || lower === 'hours' || lower === 'time') {
      return { selectVal: 'Hour', manualVal: '' };
    }
    if (lower === 'piece' || lower === 'pieces' || lower === 'no' || lower === 'no.') {
      return { selectVal: 'Piece', manualVal: '' };
    }
    if (clean === '__OTHER__') return { selectVal: '__OTHER__', manualVal: '' };
    return { selectVal: '__OTHER__', manualVal: clean };
  }

  function resolveUnitDisplay(selectVal, manualVal) {
    if (selectVal === '__OTHER__') {
      const m = String(manualVal || '').trim();
      return {
        label: m || 'Unit',
        storageUnit: m
      };
    }
    const found = GODAM_UNIT_OPTIONS.find((o) => o.value === selectVal);
    return {
      label: found ? found.shortLabel : selectVal || 'Unit',
      storageUnit: selectVal || 'Kg'
    };
  }

  const formState = {
    cat: 'Seed',
    seedMode: 'buy_seed',      // 'buy_seed' | 'use_seed' | 'direct'
    seedItemKey: '',
    seedName: '',
    seedUnit: 'Kg',
    seedManualUnit: '',
    khadMode: 'buy',           // 'buy' | 'use'
    khadItem: 'Urea',
    khadUnit: 'Bags',
    khadManualUnit: '',
    machineryMode: 'buy_diesel', // 'own_tractor' | 'rented' | 'buy_diesel'
    dieselName: 'Diesel',
    dieselUnit: 'Liter',
    dieselManualUnit: '',
    mazdoorMode: 'daily',      // 'daily' | 'theka'
    splitByBigha: false,
    prefillCropId: null,
    kharchaCropChoice: '',
    resetAfterSave: false,
    savedBannerMsg: '',
    dawaiName: '',
    dawaiUnit: 'ml',
    dawaiManualUnit: '',
    isSaving: false,
    showOldStockForm: false,
    showAddCategoryInput: false,
    customItemName: '',
    customItemUnit: 'Piece',
    customManualUnit: ''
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
        formState.khadUnit = 'Bags';
        formState.khadManualUnit = '';
      } else if (opts.item === 'Diesel') {
        formState.dieselName = 'Diesel';
        formState.dieselUnit = 'Liter';
        formState.dieselManualUnit = '';
      } else if (KK.store.state.store[opts.item]) {
        const sItem = KK.store.state.store[opts.item];
        const norm = normalizeGodamUnit(sItem.unit);
        if (sItem.kind === 'custom') {
          if (sItem.customCategory === 'Dawai / Spray') {
            formState.cat = 'Dawai';
            formState.dawaiName = sItem.name;
            formState.dawaiUnit = norm.selectVal;
            formState.dawaiManualUnit = norm.manualVal;
          } else {
            const matchedCustom = KK.store
              .getCustomGodamCategories()
              .find((c) => c.label === sItem.customCategory);
            if (matchedCustom) formState.cat = matchedCustom.id;
            formState.customItemName = sItem.name;
            formState.customItemUnit = norm.selectVal;
            formState.customManualUnit = norm.manualVal;
          }
        } else {
          formState.seedItemKey = opts.item;
          formState.seedName = sItem.name;
          formState.seedUnit = norm.selectVal;
          formState.seedManualUnit = norm.manualVal;
        }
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

    const customCats = store.getCustomGodamCategories();
    const selectedCustomCat = customCats.find((c) => c.id === formState.cat) || null;
    const isAddOther = formState.cat === '__OTHER_ADD__';
    const isCustomCat = Boolean(selectedCustomCat) || isAddOther;

    const allowedGodamCats = ['Seed', 'Urea/Khad', 'Diesel/Machinery', 'Dawai'];
    if (!isCustomCat && !allowedGodamCats.includes(formState.cat)) {
      formState.cat = 'Seed';
    }
    const godamCategories = KK.EXPENSE_CATEGORIES.filter((c) => allowedGodamCats.includes(c.id));

    const catIconMap = {
      Seed: 'sprout',
      'Urea/Khad': 'layers',
      'Diesel/Machinery': 'tractor',
      Dawai: 'droplet'
    };

    const builtInCatButtonsHtml = godamCategories.map((c) => {
      const active = formState.cat === c.id;
      const svg = ui.svgIcon ? ui.svgIcon(catIconMap[c.id] || 'layers', 16) : '';
      return `
        <button type="button" onclick="KisanKhata.tabs.godam.setKharchaCat('${c.id}')"
          class="kk-godam-cat-btn ${active ? 'is-active' : ''}">
          ${svg}
          <span class="truncate">${c.label}</span>
        </button>
      `;
    }).join('');

    const customCatButtonsHtml = customCats
      .map((c) => {
        const active = formState.cat === c.id;
        const svg = ui.svgIcon ? ui.svgIcon('layers', 16) : '';
        return `
          <button type="button" onclick="KisanKhata.tabs.godam.setKharchaCat('${ui.escapeHtml(c.id)}')"
            class="kk-godam-cat-btn ${active ? 'is-active' : ''}">
            ${svg}
            <span class="truncate">${ui.escapeHtml(c.label)}</span>
          </button>
        `;
      })
      .join('');

    const addCatBtnHtml = `
      <button type="button" onclick="KisanKhata.tabs.godam.setKharchaCat('__OTHER_ADD__')" class="kk-godam-add-btn ${isAddOther ? 'is-active' : ''}">
        ${ui.svgIcon ? ui.svgIcon('plus', 15, 2.5) : '+'}
        <span>Add</span>
      </button>
    `;

    const catButtonsHtml = `${builtInCatButtonsHtml}${customCatButtonsHtml}${addCatBtnHtml}`;

    const rst = Boolean(formState.resetAfterSave);

    const renderUnitControlHtml = (selectedUnit, manualVal) => `
      <div>
        <label for="entryGodamUnit" class="kk-label">Unit</label>
        <select id="entryGodamUnit" onchange="KisanKhata.tabs.godam.onGodamUnitChange(this.value)" class="kk-select">
          ${GODAM_UNIT_OPTIONS.map(
            (u) =>
              `<option value="${u.value}" ${selectedUnit === u.value ? 'selected' : ''}>${ui.escapeHtml(u.label)}</option>`
          ).join('')}
        </select>
        ${
          selectedUnit === '__OTHER__'
            ? `<input type="text" id="entryGodamManualUnit" value="${ui.escapeHtml(manualVal)}" placeholder="e.g., Box, Feet, Bundle" oninput="KisanKhata.tabs.godam.onManualUnitInput(this.value)" class="kk-input mt-1.5" />`
            : ''
        }
      </div>
    `;

    let smartFlowHtml = '';
    if (isCustomCat) {
      const fallbackLabel = selectedCustomCat ? selectedCustomCat.label : '';
      const curName = rst ? fallbackLabel : formState.customItemName || fallbackLabel;
      smartFlowHtml = `
        <div class="kk-godam-form-box">
          <div class="kk-godam-form-4col">
            <div>
              <label for="entryCustomItemName" class="kk-label">Name</label>
              <input type="text" id="entryCustomItemName" value="${ui.escapeHtml(curName)}" placeholder="${selectedCustomCat ? `e.g., ${ui.escapeHtml(selectedCustomCat.label)}` : 'e.g., Pipe, Spray Machine'}" oninput="KisanKhata.tabs.godam.setCustomItemName(this.value)" class="kk-input" />
            </div>
            ${renderUnitControlHtml(formState.customItemUnit, formState.customManualUnit)}
            <div>
              <label id="entryGodamQtyLabel" for="entryCustomQty" class="kk-label">Quantity</label>
              <input type="number" id="entryCustomQty" step="0.5" min="0.5" value="" placeholder="e.g., 2" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
            <div>
              <label id="entryGodamRateLabel" for="entryCustomRate" class="kk-label">Rate (₹)</label>
              <input type="number" id="entryCustomRate" min="1" value="" placeholder="e.g., 500" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
          </div>
        </div>
      `;
    } else if (formState.cat === 'Seed') {
      smartFlowHtml = `
        <div class="kk-godam-form-box">
          <div class="kk-godam-form-4col">
            <div>
              <label for="entrySeedName" class="kk-label">Name</label>
              <input type="text" id="entrySeedName" value="${rst ? '' : ui.escapeHtml(formState.seedName)}" placeholder="e.g., Pipe, Garlic Seed, Urea" oninput="KisanKhata.tabs.godam.setSeedName(this.value)" class="kk-input" />
            </div>
            ${renderUnitControlHtml(formState.seedUnit, formState.seedManualUnit)}
            <div>
              <label id="entryGodamQtyLabel" for="entrySeedBuyQty" class="kk-label">Quantity</label>
              <input type="number" id="entrySeedBuyQty" step="0.5" min="0.5" value="" placeholder="e.g., 50" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
            <div>
              <label id="entryGodamRateLabel" for="entrySeedBuyRate" class="kk-label">Rate (₹)</label>
              <input type="number" id="entrySeedBuyRate" min="1" value="" placeholder="e.g., 120" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
          </div>
        </div>
      `;
    } else if (formState.cat === 'Urea/Khad') {
      smartFlowHtml = `
        <div class="kk-godam-form-box">
          <div class="kk-godam-form-4col">
            <div>
              <label for="entryKhadItem" class="kk-label">Name</label>
              <select id="entryKhadItem" onchange="KisanKhata.tabs.godam.onKhadItemChange(this.value)" class="kk-select">
                <option value="Urea" ${formState.khadItem === 'Urea' ? 'selected' : ''}>Urea</option>
                <option value="DAP" ${formState.khadItem === 'DAP' ? 'selected' : ''}>DAP</option>
              </select>
            </div>
            ${renderUnitControlHtml(formState.khadUnit, formState.khadManualUnit)}
            <div>
              <label id="entryGodamQtyLabel" for="entryKhadQty" class="kk-label">Quantity</label>
              <input type="number" id="entryKhadQty" step="0.5" min="0.5" value="" placeholder="e.g., 2" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
            <div>
              <label id="entryGodamRateLabel" for="entryKhadRate" class="kk-label">Rate (₹)</label>
              <input type="number" id="entryKhadRate" min="1" value="${rst ? '' : (formState.khadItem === 'DAP' ? 1350 : 270)}" placeholder="e.g., ${formState.khadItem === 'DAP' ? 1350 : 270}" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
          </div>
        </div>
      `;
    } else if (formState.cat === 'Diesel/Machinery') {
      smartFlowHtml = `
        <div class="kk-godam-form-box">
          <div class="kk-godam-form-4col">
            <div>
              <label for="entryDieselBuyName" class="kk-label">Name</label>
              <input type="text" id="entryDieselBuyName" value="${ui.escapeHtml(formState.dieselName || 'Diesel')}" placeholder="e.g., Diesel, Rotavator" oninput="KisanKhata.tabs.godam.setDieselName(this.value)" class="kk-input" />
            </div>
            ${renderUnitControlHtml(formState.dieselUnit, formState.dieselManualUnit)}
            <div>
              <label id="entryGodamQtyLabel" for="entryDieselBuyLiters" class="kk-label">Quantity</label>
              <input type="number" id="entryDieselBuyLiters" step="0.5" min="0.5" value="" placeholder="e.g., 20" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
            <div>
              <label id="entryGodamRateLabel" for="entryDieselBuyRate" class="kk-label">Rate (₹)</label>
              <input type="number" id="entryDieselBuyRate" step="0.5" min="1" value="${rst ? '' : '92'}" placeholder="e.g., 92" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
          </div>
        </div>
      `;
    } else {
      smartFlowHtml = `
        <div class="kk-godam-form-box">
          <div class="kk-godam-form-4col">
            <div>
              <label for="entryDawaiName" class="kk-label">Name</label>
              <input type="text" id="entryDawaiName" value="${rst ? '' : ui.escapeHtml(formState.dawaiName)}" placeholder="e.g., Spray / Roundup" oninput="KisanKhata.tabs.godam.setDawaiName(this.value)" class="kk-input" />
            </div>
            ${renderUnitControlHtml(formState.dawaiUnit, formState.dawaiManualUnit)}
            <div>
              <label id="entryGodamQtyLabel" for="entryDawaiQty" class="kk-label">Quantity</label>
              <input type="number" id="entryDawaiQty" step="0.5" min="0.5" value="" placeholder="e.g., 100" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
            <div>
              <label id="entryGodamRateLabel" for="entryDawaiRate" class="kk-label">Rate (₹)</label>
              <input type="number" id="entryDawaiRate" min="1" value="" placeholder="e.g., 450" oninput="KisanKhata.tabs.godam.recalcKharcha()" class="kk-input" />
            </div>
          </div>
        </div>
      `;
    }

    return `
      <form onsubmit="KisanKhata.tabs.godam.submitKharcha(event)" class="kk-godam-card">
        <div id="entrySavedBanner" class="${formState.savedBannerMsg ? '' : 'hidden'} p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-extrabold flex items-center justify-between gap-2 flex-wrap">
          <span>${ui.escapeHtml(formState.savedBannerMsg)}</span>
          <button type="button" onclick="KisanKhata.actions.switchTab('hisaab')" class="underline text-kisan-800 hover:text-kisan-950 whitespace-nowrap py-0.5">Hisaab →</button>
        </div>
        <div>
          <label class="kk-label">1. Kharcha / Store Chunein</label>
          <div class="kk-godam-cat-grid">
            ${catButtonsHtml}
          </div>
        </div>

        ${smartFlowHtml}

        <div class="kk-godam-footer-bar">
          <div class="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums">
            Total Cost: <span id="entryKharchaPreviewTotal" class="text-slate-900">₹0</span>
          </div>
          <button type="submit" id="entryKharchaSubmitBtn" ${formState.isSaving ? 'disabled' : ''} class="kk-godam-save-btn">${formState.isSaving ? 'Saved ✓' : 'Save Entry'}</button>
        </div>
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
    const customCat = store.getCustomGodamCategories().find((c) => c.id === formState.cat);
    if (customCat || formState.cat === '__OTHER_ADD__') {
      const fallbackName = customCat ? customCat.label : 'Item';
      const qty = parseFloat(document.getElementById('entryCustomQty')?.value) || 0;
      const rate = parseFloat(document.getElementById('entryCustomRate')?.value) || 0;
      const itemName = (document.getElementById('entryCustomItemName')?.value || fallbackName).trim();
      return {
        amount: qty * rate,
        sub: `Adding ${qty} ${formState.customItemUnit} ${itemName} to Godam`
      };
    }
    if (formState.cat === 'Seed') {
      const qty = parseFloat(document.getElementById('entrySeedBuyQty')?.value) || 0;
      const rate = parseFloat(document.getElementById('entrySeedBuyRate')?.value) || 0;
      const seedName = (document.getElementById('entrySeedName')?.value || formState.seedName || 'Seed').trim();
      return {
        amount: qty * rate,
        sub: `Adding ${qty} ${formState.seedUnit} ${seedName} to Godam`
      };
    }

    if (formState.cat === 'Urea/Khad') {
      const qty = parseFloat(document.getElementById('entryKhadQty')?.value) || 0;
      const rate = parseFloat(document.getElementById('entryKhadRate')?.value) || 0;
      return { amount: qty * rate, sub: `Adding ${qty} Bags ${formState.khadItem} to Godam` };
    }

    if (formState.cat === 'Diesel/Machinery') {
      const l = parseFloat(document.getElementById('entryDieselBuyLiters')?.value) || 0;
      const r = parseFloat(document.getElementById('entryDieselBuyRate')?.value) || 0;
      return { amount: l * r, sub: `Buying ${l}L Diesel to Store` };
    }

    const dQty = parseFloat(document.getElementById('entryDawaiQty')?.value) || 0;
    const dRate = parseFloat(document.getElementById('entryDawaiRate')?.value) || 0;
    const dName = (document.getElementById('entryDawaiName')?.value || formState.dawaiName || 'Dawai').trim();
    return {
      amount: dQty * dRate,
      sub: `Adding ${dQty} ${formState.dawaiUnit} ${dName} to Godam`
    };
  }

  function getGodamStockCheck() {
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
        curBtn.textContent = 'Save Entry';
      }
      if (
        KK.store.state.activeTab === 'more' &&
        (KK.store.state.moreSubTab || 'crops') === 'godam'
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
      submitBtn.textContent = formState.isSaving ? 'Saved ✓' : 'Save Entry';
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
    if (totalEl) totalEl.textContent = ui.formatINR(amount);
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

    const customCats = store.getCustomGodamCategories();
    const selectedCustomCat = customCats.find((c) => c.id === formState.cat) || null;
    const isAddOther = formState.cat === '__OTHER_ADD__';
    const isCustomCat = Boolean(selectedCustomCat) || isAddOther;

    const resolveActiveUnitForSubmit = () => {
      if (isCustomCat) {
        return resolveUnitDisplay(formState.customItemUnit, document.getElementById('entryGodamManualUnit')?.value ?? formState.customManualUnit);
      }
      if (formState.cat === 'Seed') {
        return resolveUnitDisplay(formState.seedUnit, document.getElementById('entryGodamManualUnit')?.value ?? formState.seedManualUnit);
      }
      if (formState.cat === 'Urea/Khad') {
        return resolveUnitDisplay(formState.khadUnit, document.getElementById('entryGodamManualUnit')?.value ?? formState.khadManualUnit);
      }
      if (formState.cat === 'Diesel/Machinery') {
        return resolveUnitDisplay(formState.dieselUnit, document.getElementById('entryGodamManualUnit')?.value ?? formState.dieselManualUnit);
      }
      return resolveUnitDisplay(formState.dawaiUnit, document.getElementById('entryGodamManualUnit')?.value ?? formState.dawaiManualUnit);
    };

    const unitResolved = resolveActiveUnitForSubmit();
    if (!unitResolved.storageUnit) {
      ui.showToast('Kripya manual unit likhein (e.g., Box, Feet).', 'error');
      document.getElementById('entryGodamManualUnit')?.focus();
      return;
    }

    const nowIso = new Date().toISOString();
    let res;
    if (isCustomCat) {
      const typedName = document.getElementById('entryCustomItemName')?.value.trim() || '';
      const resolvedName = typedName || (selectedCustomCat ? selectedCustomCat.label : '');
      if (!resolvedName) {
        ui.showToast('Kripya item ka Name likhein.', 'error');
        document.getElementById('entryCustomItemName')?.focus();
        return;
      }
      res = store.recordStorePurchase({
        kind: 'custom',
        customCategory: selectedCustomCat ? selectedCustomCat.label : 'Other',
        itemName: resolvedName,
        unit: unitResolved.storageUnit,
        qty: parseFloat(document.getElementById('entryCustomQty')?.value) || 0,
        rate: parseFloat(document.getElementById('entryCustomRate')?.value) || 0,
        season,
        date,
        createdAt: nowIso
      });
    } else if (formState.cat === 'Seed') {
      res = store.recordStorePurchase({
        kind: 'seed',
        itemName: document.getElementById('entrySeedName').value.trim(),
        unit: unitResolved.storageUnit,
        qty: parseFloat(document.getElementById('entrySeedBuyQty').value) || 0,
        rate: parseFloat(document.getElementById('entrySeedBuyRate').value) || 0,
        season,
        date,
        createdAt: nowIso
      });
    } else if (formState.cat === 'Urea/Khad') {
      if (unitResolved.storageUnit === 'Bags') {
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
          kind: 'custom',
          customCategory: 'Urea / Khad',
          itemName: `${formState.khadItem} (${unitResolved.storageUnit})`,
          unit: unitResolved.storageUnit,
          qty: parseFloat(document.getElementById('entryKhadQty').value) || 0,
          rate: parseFloat(document.getElementById('entryKhadRate').value) || 0,
          season,
          date,
          createdAt: nowIso
        });
      }
    } else if (formState.cat === 'Diesel/Machinery') {
      const dieselItemName =
        document.getElementById('entryDieselBuyName')?.value.trim() || 'Diesel';
      if (
        dieselItemName.toLowerCase() === 'diesel' &&
        unitResolved.storageUnit === 'Liter'
      ) {
        res = store.recordStorePurchase({
          itemKey: 'Diesel',
          qty: parseFloat(document.getElementById('entryDieselBuyLiters').value) || 0,
          rate: parseFloat(document.getElementById('entryDieselBuyRate').value) || 0,
          season,
          date,
          createdAt: nowIso
        });
      } else {
        res = store.recordStorePurchase({
          kind: 'custom',
          customCategory: 'Tractor/Diesel',
          itemName: dieselItemName,
          unit: unitResolved.storageUnit,
          qty: parseFloat(document.getElementById('entryDieselBuyLiters').value) || 0,
          rate: parseFloat(document.getElementById('entryDieselBuyRate').value) || 0,
          season,
          date,
          createdAt: nowIso
        });
      }
    } else {
      res = store.recordStorePurchase({
        kind: 'custom',
        customCategory: 'Dawai / Spray',
        itemName: document.getElementById('entryDawaiName')?.value.trim() || '',
        unit: unitResolved.storageUnit,
        qty: parseFloat(document.getElementById('entryDawaiQty')?.value) || 0,
        rate: parseFloat(document.getElementById('entryDawaiRate')?.value) || 0,
        season,
        date,
        createdAt: nowIso
      });
    }

    if (!res.ok) return ui.showToast(res.error, 'error');
    formState.dawaiName = '';
    formState.customItemName = '';
    completeKharchaSave();
  }

  function renderGodamTab() {
    const { store, ui } = KK;
    const period = store.state.selectedPeriod;
    const totals = store.getStoreTotals(period);

    const activeInputItems = totals.items.filter((item) => item.qty > 0);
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
            const isCustom = item.kind === 'custom';
            const itemKey = isSeed || isCustom ? item.key : item.name;
            const unitText = item.unit === 'Bags' ? 'bori' : item.unit === 'Liters' ? 'liter' : item.unit === 'Kg' ? 'kg' : item.unit;
            const rateText = item.avgCost > 0 ? `₹${Math.round(item.avgCost).toLocaleString('en-IN')} / ${ui.escapeHtml(unitText)}` : 'Rate darj nahi';
            const cat = isSeed
              ? 'Seed'
              : isCustom
              ? 'Dawai'
              : item.name === 'Diesel'
              ? 'Diesel/Machinery'
              : 'Urea/Khad';
            const buyMode = isSeed
              ? 'buy_seed'
              : item.name === 'Diesel'
              ? 'buy_diesel'
              : 'buy';

            return `
              <article class="kk-card kk-card-interactive p-3.5 space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    <div class="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xl">
                      ${item.icon}
                    </div>
                    <div>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <h4 class="text-base font-extrabold text-slate-900">${ui.escapeHtml(item.name)}</h4>
                        ${isSeed ? '<span class="kk-text-13 font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded">Beej</span>' : ''}
                        ${isCustom && item.customCategory ? `<span class="kk-text-13 font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">${ui.escapeHtml(item.customCategory)}</span>` : ''}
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
              </article>
            `;
          })
          .join('')}
      </div>
    `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${storeFormHtml}
        ${stockCardsHtml}
      </div>
    `;
  }

  function afterRenderGodamTab() {
    recalcKharcha();
    formState.resetAfterSave = false;
    formState.savedBannerMsg = '';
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
      if (cat === 'Seed') {
        formState.seedUnit = 'Kg';
        formState.seedManualUnit = '';
      } else if (cat === 'Urea/Khad') {
        formState.khadUnit = 'Bags';
        formState.khadManualUnit = '';
      } else if (cat === 'Diesel/Machinery') {
        formState.dieselName = 'Diesel';
        formState.dieselUnit = 'Liter';
        formState.dieselManualUnit = '';
      } else if (cat === 'Dawai') {
        formState.dawaiUnit = 'ml';
        formState.dawaiManualUnit = '';
      } else if (cat === '__OTHER_ADD__') {
        formState.customItemName = '';
        formState.customItemUnit = 'Piece';
        formState.customManualUnit = '';
      } else {
        const customCat = KK.store.getCustomGodamCategories().find((c) => c.id === cat);
        if (customCat) {
          formState.customItemName = customCat.label;
          formState.customItemUnit = 'Piece';
          formState.customManualUnit = '';
        }
      }
      KK.app.renderActiveTab();
      if (cat === '__OTHER_ADD__') {
        setTimeout(() => document.getElementById('entryCustomItemName')?.focus(), 20);
      }
    },
    onGodamUnitChange(val) {
      const unitFieldMap = {
        Seed: ['seedUnit', 'seedManualUnit'],
        'Urea/Khad': ['khadUnit', 'khadManualUnit'],
        'Diesel/Machinery': ['dieselUnit', 'dieselManualUnit'],
        Dawai: ['dawaiUnit', 'dawaiManualUnit']
      };
      const pair = unitFieldMap[formState.cat] || ['customItemUnit', 'customManualUnit'];
      formState[pair[0]] = val;
      if (val !== '__OTHER__') formState[pair[1]] = '';
      KK.app.renderActiveTab();
      if (val === '__OTHER__') {
        setTimeout(() => document.getElementById('entryGodamManualUnit')?.focus(), 20);
      }
    },
    onManualUnitInput(val) {
      const unitFieldMap = {
        Seed: 'seedManualUnit',
        'Urea/Khad': 'khadManualUnit',
        'Diesel/Machinery': 'dieselManualUnit',
        Dawai: 'dawaiManualUnit'
      };
      const key = unitFieldMap[formState.cat] || 'customManualUnit';
      formState[key] = val;
    },
    setDieselName(val) {
      formState.dieselName = val;
      recalcKharcha();
    },
    setDawaiName(val) {
      formState.dawaiName = val;
      recalcKharcha();
    },
    setDawaiUnit(val) {
      formState.dawaiUnit = val;
      KK.app.renderActiveTab();
    },
    toggleAddCategory(show) {
      formState.showAddCategoryInput = Boolean(show);
      KK.app.renderActiveTab();
      if (show) {
        setTimeout(() => {
          const el = document.getElementById('godamNewCatInput');
          if (el) el.focus();
        }, 20);
      }
    },
    saveCustomCategory() {
      const inputEl = document.getElementById('godamNewCatInput');
      const raw = inputEl ? inputEl.value : '';
      const res = KK.store.addCustomGodamCategory(raw);
      if (!res.ok) {
        KK.ui.showToast(res.error, 'error');
        if (inputEl) inputEl.focus();
        return;
      }
      formState.showAddCategoryInput = false;
      formState.cat = res.category.id;
      formState.customItemName = res.category.label;
      formState.customItemUnit = 'Piece';
      formState.customManualUnit = '';
      formState.resetAfterSave = false;
      formState.savedBannerMsg = '';
      KK.app.renderActiveTab();
      setTimeout(() => document.getElementById('entryCustomItemName')?.focus(), 20);
      KK.ui.showToast(`${res.category.label} category jodi gayi ✓`, 'success');
    },
    setCustomItemName(val) {
      formState.customItemName = val;
      recalcKharcha();
    },
    setCustomItemUnit(val) {
      formState.customItemUnit = val;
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
      formState.seedUnit = normalizeGodamUnit(unit).selectVal;
      formState.seedManualUnit = '';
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
