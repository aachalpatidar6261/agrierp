/* ==========================================================================
   Tab 5: Bikri (Strictly Harvested Crop Sales)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const formState = {
    prefillCropId: null,
    showOldStockForm: false
  };

  function applyPrefill(opts = {}) {
    if (opts.cropId) {
      formState.prefillCropId = opts.cropId;
    }
    if (opts.openOldStock) {
      formState.showOldStockForm = true;
    }
  }

  function renderOldStockForm() {
    const { store, ui } = KK;
    const hasCrops = store.state.crops.length > 0;
    return `
      <form onsubmit="KisanKhata.tabs.entry.submitOldStock(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-extrabold text-slate-900">Purana Stock (Godam Mein Rakhi Fasal)</h3>
          <button type="button" onclick="KisanKhata.tabs.entry.toggleOldStock(false)" class="kk-btn kk-btn-sm kk-btn-ghost">Cancel</button>
        </div>

        <div>
          <label class="kk-label">1. Fasal Chunein ya Nayi Jodein</label>
          <select id="entryOldChoice" onchange="KisanKhata.tabs.entry.toggleOldNewFields(this.value)" class="kk-select">
            ${store.state.crops
              .map((c) => `<option value="${c.id}">${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${ui.escapeHtml(c.season)}</option>`)
              .join('')}
            <option value="__NEW__" ${!hasCrops ? 'selected' : ''}>+ Nayi Fasal Jodein</option>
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

  function renderFasalStockSection() {
    const { store, ui } = KK;
    const filteredCrops = store.getFilteredCrops();

    const headerHtml = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-base font-extrabold text-slate-900">Fasal Stock</h3>
        ${
          formState.showOldStockForm
            ? ''
            : `<button type="button" onclick="KisanKhata.tabs.entry.toggleOldStock(true)" class="kk-btn kk-btn-sm kk-btn-amber">+ Purana Stock</button>`
        }
      </div>
    `;

    const oldStockFormHtml = formState.showOldStockForm ? renderOldStockForm() : '';

    const cardsHtml =
      filteredCrops.length === 0
        ? ''
        : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            ${filteredCrops
              .map((crop) => {
                const m = store.getCropMetrics(crop.id);
                const availableQtl = Math.max(0, Number(m.remainingStock) || 0);
                const isWeightPending = Boolean(crop.weightPending);
                const canSell = availableQtl > 0 || isWeightPending;
                const pctSold =
                  crop.harvestedQuintals > 0
                    ? Math.min(100, Math.round((crop.soldQuintals / crop.harvestedQuintals) * 100))
                    : 0;
                const actionGridCls = canSell ? 'grid-cols-2' : 'grid-cols-1';
                const badgeText = isWeightPending
                  ? availableQtl > 0
                    ? `${availableQtl} Qtl + Weight Pending`
                    : 'Weight Pending'
                  : `${availableQtl} Qtl Baaki`;
                const katiHuiText =
                  isWeightPending && (Number(crop.harvestedQuintals) || 0) === 0
                    ? 'Weight Pending'
                    : `${crop.harvestedQuintals} Qtl`;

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
                            <p class="kk-text-13 text-slate-700 font-medium">${ui.escapeHtml(ui.getPeriodDisplayLabel(crop.season))} • ${crop.bigha} Bigha</p>
                          </div>
                        </div>
                        <span class="text-sm font-extrabold tabular-nums bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-xl">
                          ${badgeText}
                        </span>
                      </div>

                      <div class="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-sm">
                        <div>
                          <span class="kk-text-13 font-bold text-slate-700 block">Kati Hui</span>
                          <span class="font-extrabold tabular-nums text-slate-900">${katiHuiText}</span>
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

                    <div class="grid ${actionGridCls} gap-2 pt-2 border-t border-slate-100">
                      <button type="button" onclick="KisanKhata.modals.openHarvest('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm kk-btn-ghost">+ Nayi Upaj</button>
                      ${
                        canSell
                          ? `<button type="button" onclick="KisanKhata.tabs.entry.selectCropForBikri('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm kk-btn-primary">+ Mandi Bikri</button>`
                          : ''
                      }
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `;

    return `
      <section class="space-y-3">
        ${headerHtml}
        ${oldStockFormHtml}
        ${cardsHtml}
      </section>
    `;
  }

  function renderBikriForm() {
    const { store, ui } = KK;
    const sellableCrops = (store.state.crops || []).filter((c) => {
      const rem = Math.max(
        0,
        +((Number(c.harvestedQuintals) || 0) - (Number(c.soldQuintals) || 0)).toFixed(4)
      );
      return rem > 0 || Boolean(c.weightPending);
    });
    if (sellableCrops.length === 0) {
      const iconHtml = ui.svgIcon
        ? `<span class="text-slate-600">${ui.svgIcon('warehouse', 24)}</span>`
        : '🌾';
      return ui.renderEmptyState({
        icon: iconHtml,
        title: 'Mandi Bikri ke liye koi upaj nahi hai',
        subtitle: ''
      });
    }
    const candidateId =
      formState.prefillCropId ||
      (store.state.selectedCropId !== 'ALL' ? store.state.selectedCropId : '');
    const defaultCropId = sellableCrops.some((c) => c.id === candidateId)
      ? candidateId
      : sellableCrops[0].id;

    return `
      <form id="bikriSaleFormCard" onsubmit="KisanKhata.tabs.entry.submitBikri(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div>
          <label class="kk-label">Fasal Chunein (Godam Stock)</label>
          <select id="entryBikriCrop" onchange="KisanKhata.tabs.entry.updateBikriHint()" class="kk-select">
            ${sellableCrops
              .map((c) => {
                const rem = Math.max(0, +(c.harvestedQuintals - c.soldQuintals).toFixed(4));
                const stockLabel = c.weightPending
                  ? rem > 0
                    ? `${rem} Qtl + Weight Pending`
                    : 'Weight Pending (Direct to Mandi)'
                  : `${rem} Qtl Godam mein`;
                return `<option value="${c.id}" ${c.id === defaultCropId ? 'selected' : ''}>${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${stockLabel} [${ui.escapeHtml(c.season)}]</option>`;
              })
              .join('')}
          </select>
          <p id="entryBikriStockHint" class="kk-text-13 font-bold text-kisan-800 mt-1.5"></p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="kk-label">Kitna Bika (Quintal)</label>
            <input type="number" id="entryBikriQty" step="0.1" min="0.1" required placeholder="e.g., 5" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Mandi Bhaav (₹ / Qtl)</label>
            <input type="number" id="entryBikriRate" min="1" required placeholder="e.g., 11500" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Hammali / Tulai (₹)</label>
            <input type="number" id="entryBikriDed" min="0" value="0" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input" />
          </div>
          <div>
            <label class="kk-label">Nagad / Bank Mein Mila (₹)</label>
            <input type="number" id="entryBikriRec" min="0" required placeholder="e.g., 45000" oninput="KisanKhata.tabs.entry.recalcBikri()" class="kk-input bg-emerald-50 border-emerald-300" />
          </div>
        </div>

        <div>
          <label class="kk-label">Vyapari / Arhatiya Aur Mandi</label>
          <input type="text" id="entryBikriBuyer" required placeholder="e.g., Mahavir Traders, Indore Mandi" class="kk-input" />
        </div>

        <div class="bg-slate-900 text-white rounded-2xl p-4 space-y-2 text-sm">
          <div class="flex justify-between text-slate-200">
            <span>Kul Bikri:</span>
            <span id="entryBikriGross" class="font-bold text-white tabular-nums">₹0</span>
          </div>
          <div class="flex justify-between text-slate-200">
            <span>Haath Mein Mila (Hammali Kaat Kar):</span>
            <span id="entryBikriNet" class="font-extrabold text-emerald-300 text-base tabular-nums">₹0</span>
          </div>
          <div class="border-t border-slate-700 pt-2 flex justify-between items-center">
            <span class="font-bold text-amber-300">Lena Baaki (Udhaar):</span>
            <span id="entryBikriUdhaar" class="font-extrabold text-amber-300 text-base tabular-nums">₹0</span>
          </div>
        </div>

        <button type="submit" class="kk-btn kk-btn-lg kk-btn-primary w-full">Mandi Bikri Save Karein ✓</button>
      </form>
    `;
  }

  function updateBikriHint() {
    const cropId = document.getElementById('entryBikriCrop')?.value;
    const hintEl = document.getElementById('entryBikriStockHint');
    if (!cropId || !hintEl) return;
    const m = KK.store.getCropMetrics(cropId);
    if (m) {
      hintEl.textContent = m.crop.weightPending
        ? 'Direct to Mandi: Tulai parchi ke anusaar exact Quintal darj karein (Weight Pending).'
        : `Available in Godam: ${m.remainingStock} Quintals (Harvested: ${m.crop.harvestedQuintals} Qtl)`;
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
    KK.actions.switchTab('hisaab');
  }

  function renderBikriHistory() {
    const { store, ui } = KK;
    const sales = (store.state.transactions || [])
      .filter((t) => t && t.type === 'sale')
      .slice()
      .reverse();

    if (sales.length === 0) return '';

    return `
      <section class="space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-extrabold text-slate-900">Bikri History (${sales.length})</h3>
        </div>
        <div class="space-y-3">
          ${sales
            .map((tx) => {
              const crop = store.getCropById(tx.cropId);
              const cropBase = crop ? crop.hindiName || crop.name : tx.cropLabel || 'Fasal';
              const cropBadge =
                Number(tx.qtyQuintals) > 0 ? `${cropBase} (${tx.qtyQuintals} Qtl)` : cropBase;
              const pending = Math.max(0, Number(tx.pendingUdhaar) || 0);
              const hist = Array.isArray(tx.vasooliHistory) ? tx.vasooliHistory : [];
              const histHtml =
                hist.length > 0
                  ? `<div class="mt-2 space-y-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                      <div class="kk-text-13 font-extrabold text-slate-800">Payment History</div>
                      ${hist
                        .slice()
                        .reverse()
                        .map((h) => {
                          const when = ui.formatISTDateTime(h.createdAt, h.date || tx.date);
                          return `<div class="kk-text-13 text-slate-700 font-semibold">${ui.escapeHtml(when)} — <strong class="text-slate-900">${ui.formatINR(h.amount)}</strong></div>`;
                        })
                        .join('')}
                    </div>`
                  : '';

              return `
                <article class="kk-card p-4 space-y-2">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0 space-y-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="kk-text-13 font-extrabold bg-kisan-50 text-kisan-800 border border-kisan-200 px-2.5 py-0.5 rounded-lg">${ui.escapeHtml(cropBadge)}</span>
                        <span class="kk-text-13 font-semibold text-slate-700">${ui.escapeHtml(tx.date)}</span>
                      </div>
                      <div class="text-base font-extrabold text-slate-900">${ui.escapeHtml(tx.buyer || 'Local Mandi Vyapari')}</div>
                      <div class="kk-text-13 text-slate-700">${ui.escapeHtml(tx.title)} • Mila: <strong class="text-slate-900">${ui.formatINR(tx.receivedAmount)}</strong></div>
                    </div>
                    <div class="text-right shrink-0 space-y-1">
                      <div class="text-base font-extrabold text-emerald-700 tabular-nums">${ui.formatINR(tx.netPayable)}</div>
                      ${
                        pending > 0
                          ? `<button type="button" onclick="KisanKhata.modals.openVasooli('${ui.escapeHtml(tx.id)}')" class="kk-btn kk-btn-sm kk-btn-amber">Baaki ${ui.formatINR(pending)}</button>`
                          : `<span class="inline-flex items-center gap-1 kk-text-13 font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-lg">Paid / Poora Mila</span>`
                      }
                    </div>
                  </div>
                  ${histHtml}
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  function selectCropForBikri(cropId) {
    formState.prefillCropId = cropId;
    KK.app.renderActiveTab();
    const formEl = document.getElementById('bikriSaleFormCard');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderEntryTab() {
    return `
      <div class="space-y-5 animate-kk-panel">
        ${renderFasalStockSection()}
        ${renderBikriForm()}
        ${renderBikriHistory()}
      </div>
    `;
  }

  function afterRenderEntryTab() {
    updateBikriHint();
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.entry = {
    render: renderEntryTab,
    afterRender: afterRenderEntryTab,
    applyPrefill,
    openOldStock() {
      formState.showOldStockForm = true;
    },
    toggleOldStock(show) {
      formState.showOldStockForm = Boolean(show);
      KK.app.renderActiveTab();
    },
    toggleOldNewFields(val) {
      const box = document.getElementById('entryOldNewBox');
      if (box) box.classList.toggle('hidden', val !== '__NEW__');
    },
    selectCropForBikri,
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
        newCropSeason: document.getElementById('entryOldSeason')?.value || 'Rabi 2026-27',
        qty: parseFloat(document.getElementById('entryOldQty').value) || 0,
        pastCost: parseFloat(document.getElementById('entryOldCost').value) || 0,
        date: ui.getTodayFormatted(),
        createdAt: new Date().toISOString()
      });
      if (!res.ok) return ui.showToast(res.error, 'error');
      ui.showToast(`Added ${res.qty} Quintals of ${res.crop.hindiName} to Fasal Stock!`, 'success');
      formState.showOldStockForm = false;
      KK.app.renderActiveTab();
    }
  };
})(window);
