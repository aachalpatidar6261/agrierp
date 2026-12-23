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
    const land = store.getLandStats(store.state);
    const visibleCrops = store.getFilteredCrops();

    const periodLabel = ui.getPeriodDisplayLabel(period);
    const kpisHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
        ${ui.renderKpiCard({
          label: 'Active Fasal',
          sublabel: periodLabel,
          value: String(land.periodCrops.length),
          tone: 'green'
        })}
        ${ui.renderKpiCard({
          label: 'Used Bigha',
          sublabel: '',
          value: `${land.lockedBigha} Bigha`,
          tone: 'neutral'
        })}
        ${ui.renderKpiCard({
          label: 'Available Bigha',
          sublabel: '',
          value: `${land.availableBigha} Bigha`,
          tone: land.availableBigha > 0 ? 'amber' : 'neutral'
        })}
      </div>
    `;

    const legendHtml =
      land.periodCrops
        .map(
          (c) => `
        <div class="flex items-center justify-between bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-3 h-3 rounded-full shrink-0" style="background:${c.color}"></span>
            <span class="font-bold text-slate-900 truncate">${c.icon} ${ui.escapeHtml(c.hindiName)} <span class="text-slate-700 font-semibold">(${ui.escapeHtml(c.season.split(' ')[0])})</span></span>
          </div>
          <span class="font-extrabold text-slate-900 tabular-nums shrink-0">${c.bigha} Bigha</span>
        </div>
      `
        )
        .join('') +
      (land.otherSeasonLockedBigha > 0
        ? `
        <div class="flex items-center justify-between bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full bg-slate-500 shrink-0"></span>
            <span class="font-bold text-slate-800">Doosre Season Ki Chalu Fasal</span>
          </div>
          <span class="font-extrabold text-slate-900 tabular-nums">${land.otherSeasonLockedBigha} Bigha</span>
        </div>
      `
        : '') +
      (land.availableBigha > 0
        ? `
        <div class="flex items-center justify-between bg-amber-50 px-3 py-2.5 rounded-xl border border-amber-200 text-sm">
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full bg-slate-400 shrink-0"></span>
            <span class="font-bold text-amber-950">Available Bigha</span>
          </div>
          <span class="font-extrabold text-amber-950 tabular-nums">${land.availableBigha} Bigha</span>
        </div>
      `
        : '');

    const landCardHtml = `
      <section class="kk-card p-4 space-y-3">
        <div>
          <h3 class="text-base font-extrabold text-slate-900">Bigha and Crop</h3>
          <p class="kk-text-13 font-semibold text-slate-700">Total: ${land.totalBigha} Bigha</p>
        </div>

        <div class="flex flex-col sm:flex-row items-center gap-5 pt-1">
          <div class="w-32 h-32 relative shrink-0">
            <canvas id="landChartCanvas"></canvas>
            <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span class="text-lg font-extrabold text-slate-900 leading-none tabular-nums">${land.totalBigha}</span>
              <span class="kk-text-13 font-bold text-slate-700 mt-0.5">Bigha</span>
            </div>
          </div>
          <div class="w-full flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${legendHtml || '<p class="text-sm text-slate-700">No Bigha allocated yet.</p>'}
          </div>
        </div>
      </section>
    `;

    const cropCardsHtml =
      visibleCrops.length === 0
        ? ui.renderEmptyState({
            icon: '🌱',
            title: 'Is season mein koi fasal nahi hai',
            subtitle: 'Aaj ki Diary se nayi fasal jodein.'
          })
        : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            ${visibleCrops
              .map((crop) => {
                const m = store.getCropMetrics(crop.id);
                const status = ui.getCropStatusDisplay(m);
                const catEntries = Object.entries(m.categoryBreakdown);
                const cropStatus = store.getCropStatus(crop);
                const isActive = cropStatus === 'active';
                const isHarvested = cropStatus === 'harvested';
                const isDestroyed = cropStatus === 'destroyed';
                const statusPillHtml = isHarvested
                  ? '<span class="kk-text-13 font-extrabold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-lg border border-emerald-200">Upaj Ho Gayi</span>'
                  : isDestroyed
                  ? '<span class="kk-text-13 font-extrabold bg-rose-100 text-rose-900 px-2.5 py-0.5 rounded-lg border border-rose-200">Destroy / Kharabi</span>'
                  : `<span class="kk-text-13 font-extrabold bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-200">${crop.bigha} Bigha</span>`;

                const destroyedWhen =
                  isDestroyed && crop.destroyedAt
                    ? ui.formatISTDateTime(crop.destroyedAt, crop.destroyedAt)
                    : '';
                const destroyedLossAmt = isDestroyed
                  ? Math.max(0, Number(m.totalExpense) || Number(crop.totalExpenseLoss) || 0)
                  : 0;
                const lifecycleRowHtml = isActive
                  ? `
                    <div class="grid grid-cols-3 gap-2">
                      <button type="button" onclick="KisanKhata.modals.openHarvest('${crop.id}', { mode: 'complete' })" class="kk-btn kk-btn-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300">
                        Upaj Ho Gayi
                      </button>
                      <button type="button" onclick="KisanKhata.modals.openDestroyCrop('${crop.id}')" class="kk-btn kk-btn-sm bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300">
                        Destroy
                      </button>
                      <button type="button" onclick="KisanKhata.modals.confirmDeleteCrop('${crop.id}')" class="kk-btn kk-btn-sm kk-btn-ghost text-slate-700">
                        Delete
                      </button>
                    </div>
                  `
                  : isDestroyed
                  ? `
                    <div class="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2">
                      <div class="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span class="kk-text-13 font-bold text-rose-800 block">Destroy Date &amp; Time (IST)</span>
                          <span class="font-extrabold text-slate-900">${ui.escapeHtml(destroyedWhen || 'Darj nahi')}</span>
                        </div>
                        <div>
                          <span class="kk-text-13 font-bold text-rose-800 block">Reason</span>
                          <span class="font-extrabold text-slate-900">${ui.escapeHtml(crop.destroyReason || 'Koi kaaran nahi')}</span>
                        </div>
                        <div>
                          <span class="kk-text-13 font-bold text-rose-800 block">Bigha Freed</span>
                          <span class="font-extrabold text-slate-900 tabular-nums">${crop.bigha} Bigha</span>
                        </div>
                        <div>
                          <span class="kk-text-13 font-bold text-rose-800 block">Total Loss</span>
                          <span class="font-extrabold text-rose-700 tabular-nums">${ui.formatINR(destroyedLossAmt)}</span>
                        </div>
                      </div>
                      <div class="flex justify-end pt-1 border-t border-rose-200/80">
                        <button type="button" onclick="KisanKhata.modals.confirmDeleteCrop('${crop.id}')" class="kk-btn kk-btn-sm kk-btn-ghost text-rose-700 shrink-0">
                          Delete
                        </button>
                      </div>
                    </div>
                  `
                  : `
                    <div class="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                      <span class="kk-text-13 font-semibold text-slate-700">Zameen khali (${crop.bigha} Bigha)</span>
                      <button type="button" onclick="KisanKhata.modals.confirmDeleteCrop('${crop.id}')" class="kk-btn kk-btn-sm kk-btn-ghost text-rose-700 shrink-0">
                        Delete
                      </button>
                    </div>
                  `;

                const footerActionsHtml = isActive
                  ? `
                    <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                      <button onclick="KisanKhata.actions.goToEntry('kharcha', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200">+ Kharcha</button>
                      <button onclick="KisanKhata.actions.goToEntry('bikri', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm bg-kisan-50 hover:bg-kisan-100 text-kisan-800 border-kisan-200">+ Bikri</button>
                      <button onclick="KisanKhata.actions.askCropSummary('${ui.escapeHtml(crop.hindiName)}')" class="kk-btn kk-btn-sm kk-btn-ghost">Hisaab</button>
                    </div>
                  `
                  : isDestroyed
                  ? `
                    <div class="pt-2 border-t border-slate-200">
                      <button onclick="KisanKhata.modals.openCropBreakdown('${ui.escapeHtml(crop.id)}')" class="kk-btn kk-btn-sm kk-btn-ghost w-full">Hisaab</button>
                    </div>
                  `
                  : `
                    <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                      <button onclick="KisanKhata.actions.goToEntry('bikri', { cropId: '${crop.id}' })" class="kk-btn kk-btn-sm bg-kisan-50 hover:bg-kisan-100 text-kisan-800 border-kisan-200">+ Bikri</button>
                      <button onclick="KisanKhata.actions.askCropSummary('${ui.escapeHtml(crop.hindiName)}')" class="kk-btn kk-btn-sm kk-btn-ghost">Hisaab</button>
                    </div>
                  `;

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
                              ${statusPillHtml}
                            </div>
                            <p class="kk-text-13 text-slate-700 font-semibold mt-0.5">${ui.escapeHtml(ui.getPeriodDisplayLabel(crop.season))}</p>
                          </div>
                        </div>

                        <div class="text-right shrink-0 flex flex-col items-end gap-1.5">
                          <div class="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-950 px-2.5 py-1 rounded-xl kk-text-13 font-extrabold tabular-nums">
                            ${m.remainingStock} Qtl
                          </div>
                          ${
                            isActive
                              ? `<button type="button" onclick="KisanKhata.modals.openHarvest('${crop.id}')" class="kk-btn kk-btn-sm kk-btn-ghost">
                                  + Add Upaj
                                </button>`
                              : ''
                          }
                        </div>
                      </div>

                      <!-- 3-Col Financial Strip -->
                      <div class="grid grid-cols-3 items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm">
                        <div class="text-left">
                          <span class="kk-text-13 font-bold text-slate-700 block">Kul Kharcha</span>
                          <span class="font-extrabold text-rose-700 text-base tabular-nums">${ui.formatINR(m.totalExpense)}</span>
                        </div>
                        <div class="text-center">
                          <span class="kk-text-13 font-bold text-slate-700 block">Kul Bikri</span>
                          <span class="font-extrabold text-kisan-700 text-base tabular-nums">${ui.formatINR(m.totalRevenue)}</span>
                        </div>
                        <div class="text-right">
                          <span class="kk-text-13 font-bold text-slate-700 block">${isDestroyed && m.netProfit < 0 ? 'Net Nuksaan' : 'Shuddh Munafa'}</span>
                          <span class="font-extrabold tabular-nums ${status.netProfitColorCls} text-base">${ui.escapeHtml(status.netProfitColText)}${isDestroyed && m.netProfit < 0 ? ' <span class="kk-text-13 font-bold">(Net Nuksaan)</span>' : ''}</span>
                        </div>
                      </div>

                      <!-- Expense Category Pills -->
                      ${
                        catEntries.length > 0
                          ? `<div class="flex flex-wrap gap-1.5">
                              ${catEntries
                                .map(
                                  ([cat, amt]) =>
                                    `<span class="kk-text-13 font-bold bg-slate-100 text-slate-800 border border-slate-200 px-2.5 py-0.5 rounded-full">${ui.escapeHtml(store.getCategoryDisplayLabel(cat))}: ${ui.formatINR(amt)}</span>`
                                )
                                .join('')}
                            </div>`
                          : `<p class="kk-text-13 text-slate-700 font-semibold">Abhi koi kharcha entry nahi hai.</p>`
                      }

                      ${
                        m.pendingUdhaar > 0
                          ? `<div class="flex items-center justify-between bg-amber-100/80 border border-amber-300 px-3 py-2 rounded-xl text-sm">
                              <span class="font-bold text-amber-950">Baaki Lena: <strong>${ui.formatINR(m.pendingUdhaar)}</strong></span>
                              <button onclick="KisanKhata.actions.goToLedger('udhaar')" class="kk-btn kk-btn-sm kk-btn-amber">Vasooli</button>
                            </div>`
                          : ''
                      }

                      ${lifecycleRowHtml}
                    </div>

                    ${footerActionsHtml}
                  </article>
                `;
              })
              .join('')}
          </div>
        `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${kpisHtml}
        ${landCardHtml}
        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-extrabold text-slate-900">Fasal Ka Hisaab</h3>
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
    const land = store.getLandStats(store.state);

    const labels = [];
    const dataValues = [];
    const bgColors = [];

    land.periodCrops.forEach((c) => {
      labels.push(`${c.name} (${c.hindiName})`);
      dataValues.push(c.bigha);
      bgColors.push(c.color || '#16a34a');
    });

    if (land.otherSeasonLockedBigha > 0) {
      labels.push('Doosre Season Ki Chalu Fasal');
      dataValues.push(land.otherSeasonLockedBigha);
      bgColors.push('#64748b');
    }

    if (land.availableBigha > 0) {
      labels.push('Available Bigha');
      dataValues.push(land.availableBigha);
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
