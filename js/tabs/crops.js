/* ==========================================================================
   Tab 2: Crops & Land (Fasalein & Zameen Allocation)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let landChartInstance = null;

  function renderCropsTab() {
    const { store, ui } = KK;
    const period = store.state.selectedPeriod;
    const land = store.getLandStats(period);
    const seasonCrops = store.getCropsForPeriod(period);
    const visibleCrops = store.getFilteredCrops();

    const headerHtml = ui.renderTabHeader({
      icon: '🌾',
      title: 'Crops & Land (Fasalein & Zameen)',
      subtitle: `${land.totalLand} Bigha Total • ${period}`,
      actionsHtml: `
        <button onclick="KisanKhata.modals.openAddCrop()" class="kk-btn kk-btn-sm kk-btn-primary">+ Nayi Fasal</button>
      `
    });

    const kpisHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${ui.renderKpiCard({
          label: 'Active Crops',
          sublabel: `In ${period}`,
          value: String(seasonCrops.length),
          tone: 'green'
        })}
        ${ui.renderKpiCard({
          label: 'Allocated Zameen',
          sublabel: `Out of ${land.totalLand} Bigha`,
          value: `${land.allocated} Bigha`,
          tone: 'neutral'
        })}
        ${ui.renderKpiCard({
          label: 'Khali Zameen',
          sublabel: period === 'FY 2026-27' ? 'Multi-season view' : 'Available for new crop',
          value: `${land.unallocated} Bigha`,
          tone: land.unallocated > 0 ? 'amber' : 'neutral'
        })}
      </div>
    `;

    const legendHtml =
      land.periodCrops
        .map(
          (c) => `
        <div class="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/80 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${c.color}"></span>
            <span class="font-bold text-slate-800 truncate">${c.icon} ${ui.escapeHtml(c.hindiName)} <span class="text-slate-400 font-normal">(${ui.escapeHtml(c.season.split(' ')[0])})</span></span>
          </div>
          <span class="font-extrabold text-slate-900 tabular-nums shrink-0">${c.bigha} Bigha</span>
        </div>
      `
        )
        .join('') +
      (land.unallocated > 0
        ? `
        <div class="flex items-center justify-between bg-amber-50/80 px-3 py-2 rounded-xl border border-amber-200 text-xs">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-slate-300 shrink-0"></span>
            <span class="font-bold text-amber-900">Khali Zameen (Unallocated)</span>
          </div>
          <span class="font-extrabold text-amber-900 tabular-nums">${land.unallocated} Bigha</span>
        </div>
      `
        : '');

    const landCardHtml = `
      <section class="kk-card p-4 space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-sm font-extrabold text-slate-900">🗺️ Zameen Allocation Breakdown</h3>
            <p class="text-xs text-slate-500">${period === 'FY 2026-27' ? 'Multi-season acreage sum' : `${land.totalLand} Bigha Farm Footprint`}</p>
          </div>
          <button onclick="KisanKhata.modals.openAddCrop()" class="kk-btn kk-btn-sm kk-btn-ghost">+ Allocate Land</button>
        </div>

        <div class="flex flex-col sm:flex-row items-center gap-5 pt-1">
          <div class="w-32 h-32 relative shrink-0">
            <canvas id="landChartCanvas"></canvas>
            <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span class="text-lg font-extrabold text-slate-900 leading-none tabular-nums">${period === 'FY 2026-27' ? land.allocated : land.totalLand}</span>
              <span class="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Bigha</span>
            </div>
          </div>
          <div class="w-full flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${legendHtml || '<p class="text-xs text-slate-400">No land allocated yet.</p>'}
          </div>
        </div>
      </section>
    `;

    const cropCardsHtml =
      visibleCrops.length === 0
        ? ui.renderEmptyState({
            icon: '🌱',
            title: 'Is season mein koi fasal nahi hai',
            subtitle: 'Add a crop and allocate Bigha from your Khali Zameen.',
            actionHtml: `<button onclick="KisanKhata.modals.openAddCrop()" class="kk-btn kk-btn-md kk-btn-primary">+ Nayi Fasal Jodein</button>`
          })
        : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            ${visibleCrops
              .map((crop) => {
                const m = store.getCropMetrics(crop.id);
                const status = ui.getCropStatusDisplay(m);
                const catEntries = Object.entries(m.categoryBreakdown);

                return `
                  <article class="kk-card kk-card-interactive p-4 flex flex-col justify-between gap-3.5">
                    <div class="space-y-3">
                      <!-- Card Top -->
                      <div class="flex items-start justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                          <div class="w-11 h-11 rounded-xl bg-kisan-50 border border-kisan-200 flex items-center justify-center text-2xl shrink-0">
                            ${crop.icon}
                          </div>
                          <div class="min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap">
                              <h4 class="text-base font-extrabold text-slate-900">${ui.escapeHtml(crop.name)} (${ui.escapeHtml(crop.hindiName)})</h4>
                              <span class="text-[11px] font-extrabold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg border border-slate-200">${crop.bigha} Bigha</span>
                            </div>
                            <p class="text-[11px] text-slate-500 font-medium mt-0.5">${ui.escapeHtml(crop.season)}</p>
                          </div>
                        </div>

                        <div class="text-right shrink-0">
                          <div class="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-950 px-2.5 py-1 rounded-xl text-xs font-extrabold tabular-nums">
                            🏚️ ${m.remainingStock} Qtl
                          </div>
                          <button onclick="KisanKhata.modals.openHarvest('${crop.id}')" class="block ml-auto mt-1 text-[11px] font-bold text-kisan-700 hover:underline">
                            + Add Upaj
                          </button>
                        </div>
                      </div>

                      <!-- 3-Col Financial Strip -->
                      <div class="grid grid-cols-3 items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-xs">
                        <div class="text-left">
                          <span class="text-[10px] font-bold text-slate-500 uppercase block">Total Lagat</span>
                          <span class="font-extrabold text-rose-700 text-sm tabular-nums">${ui.formatINR(m.totalExpense)}</span>
                        </div>
                        <div class="text-center">
                          <span class="text-[10px] font-bold text-slate-500 uppercase block">Total Bikri</span>
                          <span class="font-extrabold text-kisan-700 text-sm tabular-nums">${ui.formatINR(m.totalRevenue)}</span>
                        </div>
                        <div class="text-right">
                          <span class="text-[10px] font-bold text-slate-500 uppercase block">Net Profit</span>
                          <span class="font-extrabold tabular-nums ${status.netProfitColorCls} text-sm">${ui.escapeHtml(status.netProfitColText)}</span>
                        </div>
                      </div>

                      <!-- Expense Category Pills -->
                      ${
                        catEntries.length > 0
                          ? `<div class="flex flex-wrap gap-1.5">
                              ${catEntries
                                .map(
                                  ([cat, amt]) =>
                                    `<span class="text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-full">${ui.escapeHtml(cat)}: ${ui.formatINR(amt)}</span>`
                                )
                                .join('')}
                            </div>`
                          : `<p class="text-[11px] text-slate-400">Abhi koi lagat entry nahi hai.</p>`
                      }

                      ${
                        m.pendingUdhaar > 0
                          ? `<div class="flex items-center justify-between bg-amber-100/80 border border-amber-300 px-3 py-2 rounded-xl text-xs">
                              <span class="font-bold text-amber-950">⏳ Mandi Udhaar: <strong>${ui.formatINR(m.pendingUdhaar)}</strong></span>
                              <button onclick="KisanKhata.actions.goToLedger('udhaar')" class="kk-btn kk-btn-sm kk-btn-amber">Settle</button>
                            </div>`
                          : ''
                      }
                    </div>

                    <!-- Uniform Footer Action Row -->
                    <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                      <button onclick="KisanKhata.actions.goToEntry('kharcha', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200">+ Kharcha</button>
                      <button onclick="KisanKhata.actions.goToEntry('bikri', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm bg-kisan-50 hover:bg-kisan-100 text-kisan-800 border-kisan-200">+ Bikri</button>
                      <button onclick="KisanKhata.actions.askCropSummary('${ui.escapeHtml(crop.hindiName)}')" class="kk-btn kk-btn-sm kk-btn-ghost">📊 Hisaab</button>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        ${kpisHtml}
        ${landCardHtml}
        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-slate-900">Fasal-War Khata Cards</h3>
            <span class="text-xs font-semibold text-slate-500">${
              store.state.selectedCropId === 'ALL'
                ? `${visibleCrops.length} Crop(s)`
                : `${visibleCrops.length} of ${seasonCrops.length} Crop(s)`
            }</span>
          </div>
          ${cropCardsHtml}
        </section>
      </div>
    `;
  }

  function drawOfflineDoughnutFallback(canvas, values, colors) {
    const size = canvas.parentElement ? canvas.parentElement.clientWidth || 128 : 128;
    const dpr = global.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const outerR = Math.max(10, size / 2 - 4);
    const innerR = outerR * 0.68;
    const total = values.reduce((acc, v) => acc + (Number(v) || 0), 0);

    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, (outerR + innerR) / 2, 0, Math.PI * 2);
      ctx.lineWidth = outerR - innerR;
      ctx.strokeStyle = '#e2e8f0';
      ctx.stroke();
      return;
    }

    let startAngle = -Math.PI / 2;
    values.forEach((val, idx) => {
      const v = Number(val) || 0;
      if (v <= 0) return;
      const slice = (v / total) * Math.PI * 2;
      const endAngle = startAngle + slice;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = colors[idx] || '#16a34a';
      ctx.fill();
      if (values.length > 1) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      startAngle = endAngle;
    });
  }

  function afterRenderCropsTab() {
    const canvas = document.getElementById('landChartCanvas');
    if (!canvas) return;

    const { store } = KK;
    const period = store.state.selectedPeriod;
    const land = store.getLandStats(period);

    const labels = [];
    const dataValues = [];
    const bgColors = [];

    land.periodCrops.forEach((c) => {
      labels.push(`${c.name} (${c.hindiName})`);
      dataValues.push(c.bigha);
      bgColors.push(c.color || '#16a34a');
    });

    if (land.unallocated > 0) {
      labels.push('Khali Zameen');
      dataValues.push(land.unallocated);
      bgColors.push('#cbd5e1');
    }

    if (typeof global.Chart === 'undefined') {
      drawOfflineDoughnutFallback(canvas, dataValues, bgColors);
      return;
    }

    if (landChartInstance) {
      landChartInstance.destroy();
      landChartInstance = null;
    }

    landChartInstance = new global.Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: dataValues,
            backgroundColor: bgColors,
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${ctx.parsed} Bigha`
            }
          }
        }
      }
    });
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.crops = {
    render: renderCropsTab,
    afterRender: afterRenderCropsTab
  };
})(window);
