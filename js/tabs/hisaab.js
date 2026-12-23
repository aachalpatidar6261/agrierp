/* ==========================================================================
   Tab 2: Hisaab (Overview KPIs + Khata Bahi Ledger)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let searchQuery = '';

  function renderHisaabTab() {
    const { store, ui } = KK;
    const summary = store.getPeriodSummary();
    const period = store.state.selectedPeriod;
    const cropFilter = store.state.selectedCropId;
    const activeFilter = store.state.ledgerFilter || 'ALL';
    const allScopedTxs = store.getTransactionsForScope(period, cropFilter);
    const cashLedgerTxs = allScopedTxs.filter((t) => !store.isFromStoreExpense(t));
    const pendingItems = store.getPendingAmountItems(period, cropFilter);
    const totalIncome = Number(summary.sumKamai) || 0;
    const totalExpense = Number(summary.sumKharcha) || 0;
    const netValue = totalIncome > 0 ? totalIncome - totalExpense : 0;
    const isLoss = totalIncome > 0 && netValue < 0;

    const periodCrops = store.getCropsForPeriod(period);
    const scopeFiltersHtml = `
      <section id="hisaabScopeBar" class="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200">
        <div>
          <label for="globalPeriodFilter" class="kk-label mb-1">Samay</label>
          <select id="globalPeriodFilter" onchange="KisanKhata.actions.onPeriodChange(this.value)" class="kk-select bg-white">
            ${(KK.SEASONS || [])
              .map(
                (s) =>
                  `<option value="${ui.escapeHtml(s.value)}" ${period === s.value ? 'selected' : ''}>${ui.escapeHtml(ui.getPeriodDisplayLabel(s.value))}</option>`
              )
              .join('')}
          </select>
        </div>
        <div>
          <label for="globalCropFilter" class="kk-label mb-1">Fasal</label>
          <select id="globalCropFilter" onchange="KisanKhata.actions.onCropFilterChange(this.value)" class="kk-select bg-white">
            <option value="ALL" ${cropFilter === 'ALL' ? 'selected' : ''}>Sabhi Fasalein (${periodCrops.length})</option>
            ${periodCrops
              .map(
                (c) =>
                  `<option value="${ui.escapeHtml(c.id)}" ${cropFilter === c.id ? 'selected' : ''}>${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</option>`
              )
              .join('')}
            <option value="__ADD_NEW__">+ Nayi Fasal Jodein</option>
          </select>
        </div>
      </section>
    `;

    const kpisHtml = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        ${ui.renderKpiCard({
          label: 'Kul Kharcha',
          sublabel: '',
          value: ui.formatINR(summary.sumKharcha),
          tone: 'rose',
          onClick: 'KisanKhata.modals.openKharchaBreakdown()'
        })}
        ${ui.renderKpiCard({
          label: 'Kul Kamai',
          sublabel: '',
          value: ui.formatINR(summary.sumKamai),
          tone: 'green'
        })}
        ${ui.renderKpiCard({
          label: isLoss ? 'Net Nuksaan' : 'Shuddh Munafa',
          sublabel: '',
          value: ui.formatINR(netValue),
          tone: isLoss ? 'loss' : totalIncome > 0 ? 'profit' : 'neutral'
        })}
        ${ui.renderKpiCard({
          label: 'Baaki Lena',
          sublabel: '',
          value: ui.formatINR(summary.sumUdhaar),
          tone: summary.sumUdhaar > 0 ? 'amber' : 'neutral',
          badge: summary.sumUdhaar > 0 ? 'Vasooli →' : '',
          onClick: 'KisanKhata.modals.openVasooli()'
        })}
      </div>
    `;

    const cropsQuickHtml = `
      <section class="space-y-2.5">
        <div class="flex items-center gap-2 text-slate-900">
          ${ui.svgIcon('sprout', 18)}
          <h3 class="text-base font-extrabold text-slate-900">Crops &amp; Zameen</h3>
        </div>
        ${
          summary.crops.length === 0
            ? ''
            : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${summary.crops
                  .map((c) => {
                    const m = store.getCropMetrics(c.id);
                    const status = ui.getCropStatusDisplay(m);
                    const cropLifecycle = store.getCropStatus(c);
                    const lifecycleTag =
                      cropLifecycle === 'harvested'
                        ? ' • Upaj Ho Gayi'
                        : cropLifecycle === 'destroyed'
                        ? ' • Destroy'
                        : '';
                    return `
                      <div
                        role="button"
                        tabindex="0"
                        onclick="KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(c.id)}')"
                        onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(c.id)}'); }"
                        title="Tap to view ${ui.escapeHtml(c.name)} Kharcha Breakdown"
                        class="kk-diary-paper-card hover:border-kisan-300 px-3.5 py-3 flex items-center justify-between gap-2 cursor-pointer transition active:scale-[0.99]"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span class="w-9 h-9 rounded-lg bg-kisan-50 border border-kisan-200 text-kisan-700 flex items-center justify-center shrink-0">
                            ${ui.svgIcon('sprout', 18)}
                          </span>
                          <div class="min-w-0">
                            <div class="text-sm font-extrabold text-slate-900 truncate">${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</div>
                            <div class="kk-text-13 text-slate-700 font-semibold">${c.bigha} Bigha • ${m.remainingStock} Qtl${lifecycleTag}</div>
                          </div>
                        </div>
                        <div class="text-right shrink-0">
                          <div class="text-sm font-extrabold tabular-nums ${status.colorCls}">${ui.escapeHtml(status.valueText)}</div>
                          <div class="kk-text-13 font-bold ${status.sublabelColorCls}">${ui.escapeHtml(status.label)}</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </section>
    `;

    const destroyedCrops = summary.crops.filter((c) => store.getCropStatus(c) === 'destroyed');
    const destroyHistoryHtml =
      destroyedCrops.length === 0
        ? ''
        : `
          <section class="kk-card p-3.5 sm:p-4 space-y-2.5">
            <details open class="space-y-2.5">
              <summary class="cursor-pointer flex items-center justify-between gap-2 text-base font-extrabold text-rose-800 list-none">
                <span class="inline-flex items-center gap-2">
                  <span>Destroy / Kharabi History (${destroyedCrops.length})</span>
                </span>
                <span class="kk-text-13 font-bold text-slate-700">Tap item for Sabhi Kharche →</span>
              </summary>
              <div class="space-y-2 pt-1">
                ${destroyedCrops
                  .map((c) => {
                    const m = store.getCropMetrics(c.id);
                    const lossAmt = Math.max(0, Number(m.totalExpense) || Number(c.totalExpenseLoss) || 0);
                    const whenText = c.destroyedAt
                      ? ui.formatISTDateTime(c.destroyedAt, c.destroyedAt)
                      : '';
                    const lossDisplay = lossAmt > 0 ? `-${ui.formatINR(lossAmt)}` : ui.formatINR(0);
                    return `
                      <div
                        role="button"
                        tabindex="0"
                        onclick="KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(c.id)}')"
                        onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(c.id)}'); }"
                        title="Tap to view ${ui.escapeHtml(c.name)} Sabhi Kharche"
                        class="bg-rose-50/70 hover:bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition active:scale-[0.99]"
                      >
                        <div class="min-w-0 space-y-0.5">
                          <div class="text-sm font-extrabold text-slate-900 truncate">${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)}) • ${c.bigha} Bigha</div>
                          <div class="kk-text-13 text-slate-700 font-semibold">${whenText ? `${ui.escapeHtml(whenText)} • ` : ''}Reason: <strong class="text-slate-900">${ui.escapeHtml(c.destroyReason || 'Koi kaaran nahi')}</strong></div>
                        </div>
                        <div class="text-right shrink-0">
                          <div class="text-sm font-extrabold tabular-nums text-rose-700">${ui.escapeHtml(lossDisplay)}</div>
                          <div class="kk-text-13 font-bold text-rose-700">Total Loss</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </details>
          </section>
        `;

    let filtered = cashLedgerTxs.filter((t) => {
      if (activeFilter === 'expense') return t.type === 'expense';
      if (activeFilter === 'sale') return t.type === 'sale';
      if (activeFilter === 'store_purchase') return t.type === 'store_purchase';
      if (activeFilter === 'pending_amount') {
        return t.type === 'expense' && (t.amount === null || t.amount === undefined || t.status === 'pending_amount');
      }
      if (activeFilter === 'udhaar') {
        return (
          (t.type === 'sale' && t.pendingUdhaar > 0) ||
          (t.type === 'expense' && t.paymentStatus === 'Udhaar' && (Number(t.amount) || 0) > 0)
        );
      }
      return true;
    });

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter((t) => {
        const crop = store.getCropById(t.cropId);
        const hay = [
          t.title,
          t.category,
          t.buyer,
          t.date,
          t.cropLabel,
          crop ? crop.name : '',
          crop ? crop.hindiName : ''
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    const counts = {
      ALL: cashLedgerTxs.length,
      pending_amount: pendingItems.length,
      expense: cashLedgerTxs.filter((t) => t.type === 'expense').length,
      sale: cashLedgerTxs.filter((t) => t.type === 'sale').length,
      store_purchase: cashLedgerTxs.filter((t) => t.type === 'store_purchase').length,
      udhaar: cashLedgerTxs.filter(
        (t) =>
          (t.type === 'sale' && t.pendingUdhaar > 0) ||
          (t.type === 'expense' && t.paymentStatus === 'Udhaar' && (Number(t.amount) || 0) > 0)
      ).length
    };

    const filterButtons = [
      { id: 'ALL', label: `All (${counts.ALL})` },
      { id: 'pending_amount', label: `₹ Baaki (${counts.pending_amount})` },
      { id: 'expense', label: `Kharcha (${counts.expense})` },
      { id: 'sale', label: `Bikri (${counts.sale})` },
      { id: 'store_purchase', label: `Store (${counts.store_purchase})` },
      { id: 'udhaar', label: `${ui.svgIcon('clock', 15)}<span>Udhaar (${counts.udhaar})</span>` }
    ];

    const ledgerControlsHtml = `
      <section class="space-y-3">
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          ${filterButtons
            .map(
              (fb) => `
              <button onclick="KisanKhata.actions.setLedgerFilter('${fb.id}')" class="kk-btn kk-btn-sm ${
                activeFilter === fb.id ? 'kk-btn-primary' : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              } shrink-0">
                ${fb.label}
              </button>
            `
            )
            .join('')}
        </div>
        <div>
          <input
            type="text"
            id="hisaabSearchInput"
            value="${ui.escapeHtml(searchQuery)}"
            oninput="KisanKhata.tabs.hisaab.onSearch(this.value)"
            placeholder="Khojein (naam ya fasal)..."
            class="kk-input bg-white"
          />
        </div>
      </section>
    `;

    const listHtml =
      filtered.length === 0
        ? `<p class="text-sm font-medium text-slate-700 py-2">No entry</p>`
        : `
          <section class="kk-card overflow-hidden">
            <div class="divide-y divide-slate-200">
              ${filtered
                .map((t) => ui.renderTransactionRow(t, store.getCropById(t.cropId), { showActions: true }))
                .join('')}
            </div>
          </section>
        `;

    return `
      <div class="space-y-5 animate-kk-panel">
        ${kpisHtml}
        ${scopeFiltersHtml}
        ${cropsQuickHtml}
        ${destroyHistoryHtml}
        ${ledgerControlsHtml}
        ${listHtml}
      </div>
    `;
  }

  function onSearch(val) {
    searchQuery = val;
    KK.app.renderActiveTab();
    const input = document.getElementById('hisaabSearchInput');
    if (input) {
      input.focus();
      input.setSelectionRange(val.length, val.length);
    }
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.hisaab = {
    render: renderHisaabTab,
    onSearch
  };
})(window);
