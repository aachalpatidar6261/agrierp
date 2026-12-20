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
    const land = store.getLandStats();
    const udhaar = store.getAllUdhaarItems();
    const period = store.state.selectedPeriod;
    const cropFilter = store.state.selectedCropId;
    const activeFilter = store.state.ledgerFilter || 'ALL';
    const allScopedTxs = store.getTransactionsForScope(period, cropFilter);
    const pendingItems = store.getPendingAmountItems(period, cropFilter);
    const isProfit = summary.netMunafa >= 0;

    const periodCrops = store.getCropsForPeriod(period);
    const scopeFiltersHtml = `
      <section id="hisaabScopeBar" class="kk-card p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label for="globalPeriodFilter" class="kk-label mb-1">Season / Samay</label>
          <select id="globalPeriodFilter" onchange="KisanKhata.actions.onPeriodChange(this.value)" class="kk-select py-2 text-xs sm:text-sm">
            ${(KK.SEASONS || [])
              .map(
                (s) =>
                  `<option value="${ui.escapeHtml(s.value)}" ${period === s.value ? 'selected' : ''}>${ui.escapeHtml(s.label)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div>
          <label for="globalCropFilter" class="kk-label mb-1">Fasal (Crop Filter)</label>
          <select id="globalCropFilter" onchange="KisanKhata.actions.onCropFilterChange(this.value)" class="kk-select py-2 text-xs sm:text-sm bg-kisan-50 border-kisan-200 text-kisan-900">
            <option value="ALL" ${cropFilter === 'ALL' ? 'selected' : ''}>🌾 Sabhi Fasalein (${periodCrops.length})</option>
            ${periodCrops
              .map(
                (c) =>
                  `<option value="${ui.escapeHtml(c.id)}" ${cropFilter === c.id ? 'selected' : ''}>${c.icon} ${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</option>`
              )
              .join('')}
            <option value="__ADD_NEW__">➕ Nayi Fasal Jodein (+ Add Crop)</option>
          </select>
        </div>
      </section>
    `;

    const kpisHtml = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        ${ui.renderKpiCard({
          label: 'Kul Kharcha',
          sublabel: 'Total Lagat + Store',
          value: ui.formatINR(summary.sumKharcha),
          tone: 'rose',
          hint: 'Breakdown dekhein →',
          onClick: 'KisanKhata.modals.openKharchaBreakdown()'
        })}
        ${ui.renderKpiCard({
          label: 'Kul Kamai',
          sublabel: 'Total Mandi Bikri',
          value: ui.formatINR(summary.sumKamai),
          tone: 'green'
        })}
        ${ui.renderKpiCard({
          label: isProfit ? 'Shuddh Munafa' : 'Net Lagat / Loss',
          sublabel: isProfit ? 'Net Profit' : 'Pending Recovery',
          value: ui.formatINR(summary.netMunafa),
          tone: isProfit ? 'profit' : 'loss'
        })}
        ${ui.renderKpiCard({
          label: 'Baaki Lena',
          sublabel: `Baaki Lena: ${ui.formatINR(udhaar.totalReceivable)}`,
          value: ui.formatINR(summary.sumUdhaar),
          tone: summary.sumUdhaar > 0 ? 'amber' : 'neutral',
          badge: summary.sumUdhaar > 0 ? 'Settle →' : 'Clear',
          onClick: "KisanKhata.actions.goToLedger('udhaar')"
        })}
      </div>
    `;

    const pendingBannerHtml =
      pendingItems.length > 0
        ? `
          <section class="kk-card bg-amber-50 border-amber-300 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div class="text-xs sm:text-sm font-extrabold text-amber-950">
              ⏳ ${pendingItems.length} diary entr${pendingItems.length === 1 ? 'y' : 'ies'} mein abhi ₹ amount daalna baaki hai
            </div>
            <button
              type="button"
              onclick="KisanKhata.actions.setLedgerFilter('${activeFilter === 'pending_amount' ? 'ALL' : 'pending_amount'}')"
              class="kk-pending-pill"
            >
              ${activeFilter === 'pending_amount' ? 'Sabhi Entries Dekhein' : `₹ Daalein (${pendingItems.length})`}
            </button>
          </section>
        `
        : '';

    const cropsQuickHtml = `
      <section class="kk-card p-3.5 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900">🌾 Crops & Zameen</h3>
            <p class="text-[11px] text-slate-500">${land.allocated} / ${land.totalLand} Bigha allocated</p>
          </div>
          <button onclick="KisanKhata.actions.openMoreSection('crops')" class="kk-btn kk-btn-sm kk-btn-ghost">Manage Crops →</button>
        </div>
        ${
          summary.crops.length === 0
            ? `<p class="text-xs text-slate-500">Abhi koi fasal nahi jodi gayi hai. <button type="button" onclick="KisanKhata.modals.openAddCrop()" class="font-extrabold text-kisan-700 underline">+ Nayi Fasal Jodein</button></p>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${summary.crops
                  .map((c) => {
                    const m = store.getCropMetrics(c.id);
                    const status = ui.getCropStatusDisplay(m);
                    return `
                      <div
                        role="button"
                        tabindex="0"
                        onclick="KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(c.id)}')"
                        onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(c.id)}'); }"
                        title="Tap to view ${ui.escapeHtml(c.name)} Kharcha Breakdown"
                        class="flex items-center justify-between gap-2 bg-slate-50 hover:bg-white border border-slate-200/80 hover:border-kisan-300 hover:shadow-xs rounded-xl px-3 py-2 cursor-pointer transition active:scale-[0.99]"
                      >
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="text-lg">${c.icon}</span>
                          <div class="min-w-0">
                            <div class="text-xs font-extrabold text-slate-900 truncate">${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</div>
                            <div class="text-[11px] text-slate-500">${c.bigha} Bigha • ${m.remainingStock} Qtl</div>
                          </div>
                        </div>
                        <div class="text-right shrink-0">
                          <div class="text-xs font-extrabold tabular-nums ${status.colorCls}">${ui.escapeHtml(status.valueText)}</div>
                          <div class="text-[10px] font-semibold ${status.sublabelColorCls}">${ui.escapeHtml(status.label)}</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </section>
    `;

    let filtered = allScopedTxs.filter((t) => {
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
      ALL: allScopedTxs.length,
      pending_amount: pendingItems.length,
      expense: allScopedTxs.filter((t) => t.type === 'expense').length,
      sale: allScopedTxs.filter((t) => t.type === 'sale').length,
      store_purchase: allScopedTxs.filter((t) => t.type === 'store_purchase').length,
      udhaar: allScopedTxs.filter(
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
      { id: 'udhaar', label: `⏳ Udhaar (${counts.udhaar})` }
    ];

    const ledgerControlsHtml = `
      <section class="kk-card p-3.5 space-y-3">
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          ${filterButtons
            .map(
              (fb) => `
              <button onclick="KisanKhata.actions.setLedgerFilter('${fb.id}')" class="kk-btn kk-btn-sm ${
                activeFilter === fb.id ? 'kk-btn-primary' : 'kk-btn-ghost'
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
            placeholder="Search entries..."
            class="kk-input"
          />
        </div>
      </section>
    `;

    const listHtml =
      filtered.length === 0
        ? ui.renderEmptyState({
            icon: '📒',
            title: 'Koi entry nahi mili',
            subtitle: 'Diary mein entry likhein ya filter badlein.'
          })
        : `
          <section class="kk-card overflow-hidden">
            <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <span class="text-xs font-extrabold uppercase tracking-wider text-slate-600">Khata Bahi Entries</span>
              <span class="text-xs font-bold text-slate-500">${filtered.length} entries</span>
            </div>
            <div class="divide-y divide-slate-100">
              ${filtered
                .map((t) => ui.renderTransactionRow(t, store.getCropById(t.cropId), { showActions: true }))
                .join('')}
            </div>
          </section>
        `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${kpisHtml}
        ${scopeFiltersHtml}
        ${pendingBannerHtml}
        ${cropsQuickHtml}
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
