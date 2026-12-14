/* ==========================================================================
   Tab 1: Overview (Hisaab Summary & Cross-Tab Launchpad)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function renderOverviewTab() {
    const { store, ui } = KK;
    const summary = store.getPeriodSummary();
    const storeTotals = store.getStoreTotals();
    const land = store.getLandStats();
    const udhaar = store.getAllUdhaarItems();
    const recentTxs = store.getTransactionsForScope().slice(0, 4);

    const selectedCropObj =
      summary.crops.length === 1 && store.state.selectedCropId !== 'ALL'
        ? summary.crops[0]
        : null;
    const scopeLabel = `${summary.period} • ${selectedCropObj ? selectedCropObj.hindiName : 'All Crops'}`;
    const isProfit = summary.netMunafa >= 0;

    const headerHtml = ui.renderTabHeader({
      icon: '📊',
      title: 'Farm Overview (Paisa Hisaab)',
      subtitle: `Active Scope: ${scopeLabel}`,
      actionsHtml: `
        <button onclick="KisanKhata.actions.goToEntry('kharcha')" class="kk-btn kk-btn-sm kk-btn-danger">+ Kharcha</button>
        <button onclick="KisanKhata.actions.goToEntry('bikri')" class="kk-btn kk-btn-sm kk-btn-primary">+ Bikri</button>
      `
    });

    const kpisHtml = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        ${ui.renderKpiCard({
          label: 'Kul Kharcha',
          sublabel: 'Total Lagat + Store',
          value: ui.formatINR(summary.sumKharcha),
          tone: 'rose'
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
          label: 'Pending Udhaar',
          sublabel: `${udhaar.count} open settlement(s)`,
          value: ui.formatINR(summary.sumUdhaar),
          tone: summary.sumUdhaar > 0 ? 'amber' : 'neutral',
          badge: summary.sumUdhaar > 0 ? 'Settle →' : 'Clear',
          onClick: "KisanKhata.actions.goToLedger('udhaar')"
        })}
      </div>
    `;

    const quickLaunchHtml = `
      <section class="kk-card p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-600">⚡ Quick Actions (Turant Entry)</h3>
          <span class="text-[11px] font-semibold text-slate-400">Opens dedicated tab</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button onclick="KisanKhata.actions.goToEntry('kharcha')" class="p-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-left transition active:scale-[0.98]">
            <div class="text-lg">💸</div>
            <div class="text-xs font-extrabold text-rose-900 mt-1">+ Kharcha</div>
            <div class="text-[11px] text-rose-700/80">Seed, Khad, Mazdoor</div>
          </button>
          <button onclick="KisanKhata.actions.goToEntry('bikri')" class="p-3 rounded-xl bg-kisan-50 hover:bg-kisan-100 border border-kisan-200 text-left transition active:scale-[0.98]">
            <div class="text-lg">🌾</div>
            <div class="text-xs font-extrabold text-kisan-900 mt-1">+ Bikri</div>
            <div class="text-[11px] text-kisan-700/80">Mandi Sale & Udhaar</div>
          </button>
          <button onclick="KisanKhata.actions.goToEntry('oldstock')" class="p-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-left transition active:scale-[0.98]">
            <div class="text-lg">🏚️</div>
            <div class="text-xs font-extrabold text-amber-950 mt-1">+ Old Stock</div>
            <div class="text-[11px] text-amber-800/80">Purana Godam Setup</div>
          </button>
          <button onclick="KisanKhata.actions.switchTab('assistant')" class="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left transition active:scale-[0.98]">
            <div class="text-lg">💬</div>
            <div class="text-xs font-extrabold text-amber-300 mt-1">Ask Hisaab</div>
            <div class="text-[11px] text-slate-300">Hindi/Hinglish Query</div>
          </button>
        </div>
      </section>
    `;

    const cropsPreviewHtml = `
      <section class="kk-card flex flex-col">
        <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900">🌾 Crops & Zameen</h3>
            <p class="text-[11px] text-slate-500">${land.allocated} / ${land.totalLand} Bigha allocated</p>
          </div>
          <button onclick="KisanKhata.actions.switchTab('crops')" class="kk-btn kk-btn-sm kk-btn-ghost">Open Crops →</button>
        </div>
        <div class="p-4 space-y-2.5 flex-1">
          ${
            summary.crops.length === 0
              ? `<p class="text-xs text-slate-500">No crops in this filter scope.</p>`
              : summary.crops
                  .map((c) => {
                    const m = store.getCropMetrics(c.id);
                    const cls = m.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700';
                    return `
                      <div class="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="text-lg">${c.icon}</span>
                          <div class="min-w-0">
                            <div class="text-xs font-extrabold text-slate-900 truncate">${ui.escapeHtml(c.name)} (${ui.escapeHtml(c.hindiName)})</div>
                            <div class="text-[11px] text-slate-500">${c.bigha} Bigha • ${m.remainingStock} Qtl in Godam</div>
                          </div>
                        </div>
                        <div class="text-right shrink-0">
                          <div class="text-xs font-extrabold tabular-nums ${cls}">${ui.formatINR(m.netProfit)}</div>
                          <div class="text-[10px] text-slate-400">${m.netProfit >= 0 ? 'Munafa' : 'Lagat'}</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </section>
    `;

    const godamPreviewHtml = `
      <section class="kk-card flex flex-col">
        <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900">🏚️ Godam & Inputs</h3>
            <p class="text-[11px] text-slate-500">Store Value: ${ui.formatINR(storeTotals.inputValue)} • ${storeTotals.totalHarvestRemaining} Qtl Harvest</p>
          </div>
          <button onclick="KisanKhata.actions.switchTab('godam')" class="kk-btn kk-btn-sm kk-btn-ghost">Open Godam →</button>
        </div>
        <div class="p-4 grid grid-cols-3 gap-2.5 flex-1 items-center">
          ${storeTotals.items
            .map(
              (item) => `
              <div class="bg-slate-900 text-white rounded-xl p-3 border border-slate-800">
                <div class="flex items-center justify-between">
                  <span>${item.icon}</span>
                  <span class="text-[10px] text-slate-400">₹${Math.round(item.avgCost)}</span>
                </div>
                <div class="text-base font-extrabold tabular-nums mt-1.5">${item.qty} <span class="text-[11px] text-amber-300">${item.unit}</span></div>
                <div class="text-[11px] font-bold text-slate-300">${item.name}</div>
              </div>
            `
            )
            .join('')}
        </div>
      </section>
    `;

    const recentLedgerHtml = `
      <section class="kk-card">
        <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900">📒 Recent Khata Bahi</h3>
            <p class="text-[11px] text-slate-500">Latest ${recentTxs.length} entries in current scope</p>
          </div>
          <button onclick="KisanKhata.actions.switchTab('ledger')" class="kk-btn kk-btn-sm kk-btn-ghost">Full Ledger →</button>
        </div>
        <div class="divide-y divide-slate-100">
          ${
            recentTxs.length === 0
              ? `<p class="p-6 text-center text-xs text-slate-400">Is scope mein koi entry nahi hai.</p>`
              : recentTxs.map((t) => ui.renderTransactionRow(t, store.getCropById(t.cropId))).join('')
          }
        </div>
      </section>
    `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        ${kpisHtml}
        ${quickLaunchHtml}
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          ${cropsPreviewHtml}
          ${godamPreviewHtml}
        </div>
        ${recentLedgerHtml}
      </div>
    `;
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.overview = { render: renderOverviewTab };
})(window);
