/* ==========================================================================
   Tab 5: Bikri (Strictly Harvested Crop Sales)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const formState = {
    prefillCropId: null
  };

  function applyPrefill(opts = {}) {
    if (opts.cropId) {
      formState.prefillCropId = opts.cropId;
    }
  }

  function renderBikriForm() {
    const { store, ui } = KK;
    const sellableCrops = (store.state.crops || []).filter((c) => {
      const rem = Math.max(
        0,
        +((Number(c.harvestedQuintals) || 0) - (Number(c.soldQuintals) || 0)).toFixed(2)
      );
      return rem > 0;
    });
    if (sellableCrops.length === 0) {
      const iconHtml = ui.svgIcon
        ? `<span class="text-slate-600">${ui.svgIcon('warehouse', 24)}</span>`
        : '🌾';
      return ui.renderEmptyState({
        icon: iconHtml,
        title: 'Mandi Bikri ke liye koi upaj nahi hai',
        subtitle: 'Abhi Godam mein bechne ke liye koi kata hua stock (> 0 Qtl) nahi hai.'
      });
    }
    const candidateId =
      formState.prefillCropId ||
      (store.state.selectedCropId !== 'ALL' ? store.state.selectedCropId : '');
    const defaultCropId = sellableCrops.some((c) => c.id === candidateId)
      ? candidateId
      : sellableCrops[0].id;

    return `
      <form onsubmit="KisanKhata.tabs.entry.submitBikri(event)" class="kk-card p-4 sm:p-5 space-y-4">
        <div>
          <label class="kk-label">Fasal Chunein (Godam Stock)</label>
          <select id="entryBikriCrop" onchange="KisanKhata.tabs.entry.updateBikriHint()" class="kk-select">
            ${sellableCrops
              .map((c) => {
                const rem = Math.max(0, +(c.harvestedQuintals - c.soldQuintals).toFixed(2));
                return `<option value="${c.id}" ${c.id === defaultCropId ? 'selected' : ''}>${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) — ${rem} Qtl Godam mein [${ui.escapeHtml(c.season)}]</option>`;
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

  function renderEntryTab() {
    return `
      <div class="space-y-5 animate-kk-panel">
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
    updateBikriHint,
    recalcBikri,
    submitBikri
  };
})(window);
