/* ==========================================================================
   Tab 3: Godam & Store (Farm Input Store & Harvest Warehouse)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function renderGodamTab() {
    const { store, ui } = KK;
    const summary = store.getPeriodSummary();
    const totals = store.getStoreTotals();
    const subTab = store.state.godamSubTab || 'inputs';
    const filteredCrops = store.getFilteredCrops();

    const headerHtml = ui.renderTabHeader({
      icon: '🏚️',
      title: 'Godam & Farm Store',
      subtitle: 'Khad, Diesel & Harvested Crop Warehouse',
      actionsHtml: `
        <button onclick="KisanKhata.actions.goToEntry('kharcha', { cat: 'Urea/Khad', mode: 'buy' })" class="kk-btn kk-btn-sm kk-btn-dark">+ Buy Inputs</button>
        <button onclick="KisanKhata.actions.goToEntry('oldstock')" class="kk-btn kk-btn-sm kk-btn-amber">+ Old Stock</button>
      `
    });

    const kpisHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${ui.renderKpiCard({
          label: 'Input Store Value',
          sublabel: 'Urea + DAP + Diesel',
          value: ui.formatINR(totals.inputValue),
          tone: 'neutral'
        })}
        ${ui.renderKpiCard({
          label: 'Harvest Warehouse',
          sublabel: 'Available across all crops',
          value: `${totals.totalHarvestRemaining} Qtl`,
          tone: 'amber'
        })}
        ${ui.renderKpiCard({
          label: 'Store Buys (Scope)',
          sublabel: `${summary.period}`,
          value: ui.formatINR(summary.storePurchaseTotal),
          tone: 'rose'
        })}
      </div>
    `;

    const subTabNavHtml = `
      <div class="kk-segmented grid-cols-2">
        <button onclick="KisanKhata.actions.setGodamSubTab('inputs')" class="kk-seg-btn ${subTab === 'inputs' ? 'is-active' : ''}">
          🧪 Farm Input Store (Khad & Diesel)
        </button>
        <button onclick="KisanKhata.actions.setGodamSubTab('harvest')" class="kk-seg-btn ${subTab === 'harvest' ? 'is-active' : ''}">
          🌾 Harvest Warehouse (Upaj Godam)
        </button>
      </div>
    `;

    let bodyHtml = '';

    if (subTab === 'inputs') {
      bodyHtml = `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          ${totals.items
            .map((item) => {
              const totalVal = item.qty * item.avgCost;
              const isLow = item.qty <= (item.lowThreshold || 2);
              const cat = item.name === 'Diesel' ? 'Diesel/Machinery' : 'Urea/Khad';
              const buyMode = item.name === 'Diesel' ? 'buy_diesel' : 'buy';
              const useMode = item.name === 'Diesel' ? 'own_tractor' : 'use';

              return `
                <article class="kk-card kk-card-interactive p-4 flex flex-col justify-between gap-3">
                  <div class="space-y-2.5">
                    <div class="flex items-start justify-between">
                      <div class="flex items-center gap-2.5">
                        <div class="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xl">
                          ${item.icon}
                        </div>
                        <div>
                          <h4 class="text-sm font-extrabold text-slate-900">${ui.escapeHtml(item.name)}</h4>
                          <p class="text-[11px] text-slate-500">Avg: ₹${Math.round(item.avgCost)} / ${item.unit === 'Bags' ? 'Bag' : 'Liter'}</p>
                        </div>
                      </div>
                      <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${isLow ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-emerald-100 text-emerald-800 border border-emerald-200'}">
                        ${isLow ? 'Low Stock' : 'In Stock'}
                      </span>
                    </div>

                    <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-baseline justify-between">
                      <div>
                        <span class="text-[10px] font-bold uppercase text-slate-500 block">Available</span>
                        <span class="text-xl font-extrabold tabular-nums text-slate-900">${item.qty}</span>
                        <span class="text-xs font-bold text-slate-600">${item.unit}</span>
                      </div>
                      <div class="text-right">
                        <span class="text-[10px] font-bold uppercase text-slate-500 block">Est. Value</span>
                        <span class="text-sm font-extrabold tabular-nums text-slate-800">${ui.formatINR(totalVal)}</span>
                      </div>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button onclick="KisanKhata.actions.goToEntry('kharcha', { cat: '${cat}', mode: '${buyMode}', item: '${item.name}' })" class="kk-btn kk-btn-sm kk-btn-dark">+ Buy Bulk</button>
                    <button onclick="KisanKhata.actions.goToEntry('kharcha', { cat: '${cat}', mode: '${useMode}', item: '${item.name}' })" class="kk-btn kk-btn-sm kk-btn-ghost">Use in Field</button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      bodyHtml =
        filteredCrops.length === 0
          ? ui.renderEmptyState({
              icon: '🌾',
              title: 'No crops in selected filter',
              subtitle: 'Switch season/crop filter or onboard Old Warehouse Stock.',
              actionHtml: `<button onclick="KisanKhata.actions.goToEntry('oldstock')" class="kk-btn kk-btn-md kk-btn-amber">+ Add Old Stock</button>`
            })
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
                              <h4 class="text-sm font-extrabold text-slate-900">${ui.escapeHtml(crop.name)} (${ui.escapeHtml(crop.hindiName)})</h4>
                              <p class="text-[11px] text-slate-500">${ui.escapeHtml(crop.season)} • ${crop.bigha} Bigha</p>
                            </div>
                          </div>
                          <span class="text-xs font-extrabold tabular-nums bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-xl">
                            ${m.remainingStock} Qtl Left
                          </span>
                        </div>

                        <div class="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 text-xs">
                          <div>
                            <span class="text-[10px] font-bold text-slate-500 uppercase block">Harvested</span>
                            <span class="font-extrabold tabular-nums text-slate-900">${crop.harvestedQuintals} Qtl</span>
                          </div>
                          <div>
                            <span class="text-[10px] font-bold text-slate-500 uppercase block">Sold</span>
                            <span class="font-extrabold tabular-nums text-kisan-700">${crop.soldQuintals} Qtl</span>
                          </div>
                          <div class="text-right">
                            <span class="text-[10px] font-bold text-slate-500 uppercase block">Sold %</span>
                            <span class="font-extrabold tabular-nums text-slate-700">${pctSold}%</span>
                          </div>
                        </div>

                        <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div class="h-full bg-kisan-600 rounded-full transition-all" style="width:${pctSold}%"></div>
                        </div>
                      </div>

                      <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                        <button onclick="KisanKhata.modals.openHarvest('${crop.id}')" class="kk-btn kk-btn-sm kk-btn-ghost">+ Add Upaj</button>
                        <button onclick="KisanKhata.actions.goToEntry('bikri', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm kk-btn-primary">+ Sell in Mandi</button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `;
    }

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        ${kpisHtml}
        ${subTabNavHtml}
        ${bodyHtml}
      </div>
    `;
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.godam = { render: renderGodamTab };
})(window);
