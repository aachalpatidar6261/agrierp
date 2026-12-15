/* ==========================================================================
   Tab 4: Khata Bahi (Transactions Ledger & Udhaar Settlement)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let searchQuery = '';

  function renderLedgerTab() {
    const { store, ui } = KK;
    const period = store.state.selectedPeriod;
    const cropFilter = store.state.selectedCropId;
    const activeFilter = store.state.ledgerFilter || 'ALL';
    const allScopedTxs = store.getTransactionsForScope(period, cropFilter);
    const udhaar = store.getAllUdhaarItems();

    // Filter by type / udhaar
    let filtered = allScopedTxs.filter((t) => {
      if (activeFilter === 'expense') return t.type === 'expense';
      if (activeFilter === 'sale') return t.type === 'sale';
      if (activeFilter === 'store_purchase') return t.type === 'store_purchase';
      if (activeFilter === 'udhaar') {
        return (t.type === 'sale' && t.pendingUdhaar > 0) || (t.type === 'expense' && t.paymentStatus === 'Udhaar');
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
      expense: allScopedTxs.filter((t) => t.type === 'expense').length,
      sale: allScopedTxs.filter((t) => t.type === 'sale').length,
      store_purchase: allScopedTxs.filter((t) => t.type === 'store_purchase').length,
      udhaar: allScopedTxs.filter(
        (t) => (t.type === 'sale' && t.pendingUdhaar > 0) || (t.type === 'expense' && t.paymentStatus === 'Udhaar')
      ).length
    };

    const headerHtml = ui.renderTabHeader({
      icon: '📒',
      title: 'Khata Bahi (Ledger & Udhaar)',
      subtitle: `${period} • Tap pending Udhaar to settle immediately`,
      actionsHtml: `
        <button onclick="KisanKhata.actions.goToEntry('kharcha')" class="kk-btn kk-btn-sm kk-btn-danger">+ Kharcha</button>
        <button onclick="KisanKhata.actions.goToEntry('bikri')" class="kk-btn kk-btn-sm kk-btn-primary">+ Bikri</button>
      `
    });

    const kpisHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${ui.renderKpiCard({
          label: 'Ledger Entries',
          sublabel: 'Matching active filter',
          value: String(filtered.length),
          tone: 'neutral'
        })}
        ${ui.renderKpiCard({
          label: 'Mandi Udhaar (Lena)',
          sublabel: `${udhaar.receivables.length} pending buyer(s)`,
          value: ui.formatINR(udhaar.totalReceivable),
          tone: udhaar.totalReceivable > 0 ? 'amber' : 'green'
        })}
        ${ui.renderKpiCard({
          label: 'Vendor Udhaar (Dena)',
          sublabel: `${udhaar.payables.length} unpaid bill(s)`,
          value: ui.formatINR(udhaar.totalPayable),
          tone: udhaar.totalPayable > 0 ? 'rose' : 'neutral'
        })}
      </div>
    `;

    const filterButtons = [
      { id: 'ALL', label: `All (${counts.ALL})` },
      { id: 'expense', label: `Kharcha (${counts.expense})` },
      { id: 'sale', label: `Bikri (${counts.sale})` },
      { id: 'store_purchase', label: `Store (${counts.store_purchase})` },
      { id: 'udhaar', label: `⏳ Udhaar (${counts.udhaar})` }
    ];

    const controlsHtml = `
      <section class="kk-card p-3.5 space-y-3">
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          ${filterButtons
            .map(
              (fb) => `
              <button onclick="KisanKhata.actions.setLedgerFilter('${fb.id}')" class="kk-btn kk-btn-sm ${
                activeFilter === fb.id
                  ? 'kk-btn-primary'
                  : 'kk-btn-ghost'
              } shrink-0">
                ${fb.label}
              </button>
            `
            )
            .join('')}
        </div>
        <div class="relative">
          <input
            type="text"
            id="ledgerSearchInput"
            value="${ui.escapeHtml(searchQuery)}"
            oninput="KisanKhata.tabs.ledger.onSearch(this.value)"
            placeholder="Search by crop, category, vyapari, or note..."
            class="kk-input pl-9"
          />
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
        </div>
      </section>
    `;

    let udhaarBannerHtml = '';
    if (activeFilter === 'udhaar' && (udhaar.receivables.length > 0 || udhaar.payables.length > 0)) {
      udhaarBannerHtml = `
        <section class="kk-card border-amber-300 bg-amber-50/70 p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-amber-950">⏳ Open Udhaar Settlements (All Seasons)</h3>
            <span class="text-xs font-extrabold text-amber-900">${udhaar.count} Open</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${udhaar.receivables
              .map((t) => {
                const crop = store.getCropById(t.cropId);
                return `
                  <div class="bg-white border border-amber-300 rounded-xl p-3 flex flex-col justify-between gap-2">
                    <div class="flex justify-between items-start gap-2">
                      <div>
                        <span class="text-[10px] font-extrabold uppercase bg-amber-100 text-amber-950 px-2 py-0.5 rounded">Mandi Receivable</span>
                        <h4 class="text-sm font-extrabold text-slate-900 mt-1">${ui.escapeHtml(t.buyer)}</h4>
                        <p class="text-[11px] text-slate-500">${crop ? ui.escapeHtml(crop.hindiName) : ''} • ${ui.escapeHtml(t.date)}</p>
                      </div>
                      <div class="text-base font-extrabold tabular-nums text-amber-900">${ui.formatINR(t.pendingUdhaar)}</div>
                    </div>
                    <button onclick="KisanKhata.actions.settleUdhaar('${t.id}')" class="kk-btn kk-btn-sm kk-btn-primary w-full">
                      ✓ Receive Full Payment (${ui.formatINR(t.pendingUdhaar)})
                    </button>
                  </div>
                `;
              })
              .join('')}
            ${udhaar.payables
              .map(
                (t) => `
                  <div class="bg-white border border-rose-200 rounded-xl p-3 flex flex-col justify-between gap-2">
                    <div class="flex justify-between items-start gap-2">
                      <div>
                        <span class="text-[10px] font-extrabold uppercase bg-rose-100 text-rose-900 px-2 py-0.5 rounded">Vendor Payable</span>
                        <h4 class="text-sm font-extrabold text-slate-900 mt-1">${ui.escapeHtml(t.title)}</h4>
                        <p class="text-[11px] text-slate-500">${ui.escapeHtml(t.date)}</p>
                      </div>
                      <div class="text-base font-extrabold tabular-nums text-rose-700">${ui.formatINR(t.amount)}</div>
                    </div>
                    <button onclick="KisanKhata.actions.markExpensePaid('${t.id}')" class="kk-btn kk-btn-sm kk-btn-dark w-full">
                      ✓ Mark Paid Now
                    </button>
                  </div>
                `
              )
              .join('')}
          </div>
        </section>
      `;
    }

    const listHtml =
      filtered.length === 0
        ? ui.renderEmptyState({
            icon: '📒',
            title: 'Koi entry nahi mili',
            subtitle: 'Try clearing the search box or switching to All entries.'
          })
        : `
          <section class="kk-card overflow-hidden">
            <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <span class="text-xs font-extrabold uppercase tracking-wider text-slate-600">Transactions Chronology</span>
              <span class="text-xs font-bold text-slate-500">${filtered.length} entries</span>
            </div>
            <div class="divide-y divide-slate-100">
              ${filtered.map((t) => ui.renderTransactionRow(t, store.getCropById(t.cropId), { showActions: true })).join('')}
            </div>
          </section>
        `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        ${kpisHtml}
        ${controlsHtml}
        ${udhaarBannerHtml}
        ${listHtml}
      </div>
    `;
  }

  function onSearch(val) {
    searchQuery = val;
    KK.app.renderActiveTab();
    const input = document.getElementById('ledgerSearchInput');
    if (input) {
      input.focus();
      input.setSelectionRange(val.length, val.length);
    }
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.ledger = {
    render: renderLedgerTab,
    onSearch
  };
})(window);
