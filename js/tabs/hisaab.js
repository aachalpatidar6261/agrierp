/* ==========================================================================
   Tab 2: Hisaab (Overview KPIs + Khata Bahi Ledger)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let searchQuery = '';
  let hisaabChartInstance = null;

  function drawHisaabDoughnutFallback(canvas, values, colors) {
    const size = canvas.parentElement ? canvas.parentElement.clientWidth || 100 : 100;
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
    const outerR = Math.max(10, size / 2 - 3);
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

  function afterRenderHisaabTab() {
    const canvas = document.getElementById('hisaabLandChartCanvas');
    if (!canvas) return;

    const { store } = KK;
    const land = store.getLandStats(store.state);

    const labels = [];
    const dataValues = [];
    const bgColors = [];

    land.periodCrops.forEach((c) => {
      labels.push(`${c.hindiName || c.name} (${c.season.split(' ')[0]})`);
      dataValues.push(c.bigha);
      bgColors.push(c.color || '#16a34a');
    });

    if (land.otherSeasonLockedBigha > 0) {
      labels.push('Doosre Season');
      dataValues.push(land.otherSeasonLockedBigha);
      bgColors.push('#64748b');
    }

    if (land.availableBigha > 0) {
      labels.push('Available');
      dataValues.push(land.availableBigha);
      bgColors.push('#cbd5e1');
    }

    if (typeof global.Chart === 'undefined') {
      drawHisaabDoughnutFallback(canvas, dataValues, bgColors);
      return;
    }

    if (hisaabChartInstance) {
      hisaabChartInstance.destroy();
      hisaabChartInstance = null;
    }

    hisaabChartInstance = new global.Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: dataValues,
            backgroundColor: bgColors,
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 3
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

  function capitalizeWords(str) {
    return String(str || '')
      .trim()
      .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
  }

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
      <section id="hisaabScopeBar" class="kk-hisaab-scope-row">
        <div class="kk-hisaab-scope-field">
          <label for="globalPeriodFilter" class="kk-hisaab-scope-label">Samay:</label>
          <select id="globalPeriodFilter" onchange="KisanKhata.actions.onPeriodChange(this.value)" class="kk-select">
            ${(KK.SEASONS || [])
              .map(
                (s) =>
                  `<option value="${ui.escapeHtml(s.value)}" ${period === s.value ? 'selected' : ''}>${ui.escapeHtml(ui.getPeriodDisplayLabel(s.value))}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="kk-hisaab-scope-field">
          <label for="globalCropFilter" class="kk-hisaab-scope-label">Fasal:</label>
          <select id="globalCropFilter" onchange="KisanKhata.actions.onCropFilterChange(this.value)" class="kk-select">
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

    const land = store.getLandStats(store.state);
    const legendChipsHtml =
      land.periodCrops
        .map(
          (c) => `
            <span class="kk-hisaab-legend-chip">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${ui.escapeHtml(c.color || '#16a34a')}"></span>
              <span>${ui.escapeHtml(c.hindiName || c.name)} (${ui.escapeHtml(c.season.split(' ')[0])}) • ${c.bigha} Bigha</span>
            </span>
          `
        )
        .join('') +
      (land.otherSeasonLockedBigha > 0
        ? `<span class="kk-hisaab-legend-chip">
            <span class="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0"></span>
            <span>Doosre Season • ${land.otherSeasonLockedBigha} Bigha</span>
          </span>`
        : '') +
      (land.availableBigha > 0 || land.totalBigha === 0
        ? `<span class="kk-hisaab-legend-chip is-available">
            <span class="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0"></span>
            <span>Available • ${land.availableBigha} Bigha</span>
          </span>`
        : '');

    const landDonutCardHtml = `
      <section class="kk-card kk-hisaab-donut-card">
        <div class="kk-hisaab-donut-wrap">
          <canvas id="hisaabLandChartCanvas"></canvas>
          <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span class="text-base font-extrabold text-slate-900 leading-none tabular-nums">${land.totalBigha} Bigha</span>
          </div>
        </div>
        <div class="kk-hisaab-legend-list">
          ${legendChipsHtml}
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

    const activeSectionCrops = summary.crops.filter(
      (c) => store.getCropStatus(c) === 'active'
    );
    const cropsQuickHtml = `
      <section class="space-y-2.5">
        <div class="flex items-center gap-2 text-slate-900">
          ${ui.svgIcon('sprout', 18)}
          <h3 class="text-base font-extrabold text-slate-900">Crops &amp; Zameen</h3>
        </div>
        ${
          activeSectionCrops.length === 0
            ? `<p class="kk-text-13 font-semibold text-slate-700">Abhi koi chalu fasal nahi hai.</p>`
            : `<div class="kk-hisaab-crops-grid">
                ${activeSectionCrops
                  .map((c) => {
                    const m = store.getCropMetrics(c.id);
                    const status = ui.getCropStatusDisplay(m);
                    const dispName = capitalizeWords(c.name);
                    const dispHindi = capitalizeWords(c.hindiName);
                    return `
                      <div
                        role="button"
                        tabindex="0"
                        onclick="KisanKhata.modals.openCropDetailModal('${ui.escapeHtml(c.id)}')"
                        onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); KisanKhata.modals.openCropDetailModal('${ui.escapeHtml(c.id)}'); }"
                        title="Tap to view ${ui.escapeHtml(dispName)} Details"
                        class="kk-diary-paper-card hover:border-kisan-300 px-3.5 py-3 flex flex-col justify-between gap-2 cursor-pointer transition active:scale-[0.99]"
                      >
                        <div class="flex items-start justify-between gap-2">
                          <div class="min-w-0">
                            <div class="text-sm font-extrabold text-slate-900 truncate">${ui.escapeHtml(dispName)} (${ui.escapeHtml(dispHindi)})</div>
                            <div class="kk-text-13 text-slate-700 font-semibold">${c.bigha} Bigha • ${m.remainingStock} Qtl</div>
                          </div>
                          <div class="text-right shrink-0">
                            <div class="text-sm font-extrabold tabular-nums ${status.colorCls}">${ui.escapeHtml(status.valueText)}</div>
                            <div class="kk-text-13 font-bold ${status.sublabelColorCls}">${ui.escapeHtml(status.label)}</div>
                          </div>
                        </div>
                        <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                          <span class="kk-text-13 font-extrabold bg-kisan-50 text-kisan-800 px-2 py-0.5 rounded border border-kisan-200">Active</span>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </section>
    `;

    const destroyedCrops = (store.state.crops || []).filter(
      (c) =>
        (store.getCropStatus(c) === 'destroyed' || Boolean(c.destroyedAt)) &&
        (cropFilter === 'ALL' || c.id === cropFilter)
    );

    const renderDestroyedLedgerRow = (c) => {
      const m = store.getCropMetrics(c.id);
      const lossAmt = Math.max(0, Number(m.totalExpense) || Number(c.totalExpenseLoss) || 0);
      const whenText = c.destroyedAt ? ui.formatISTDateTime(c.destroyedAt, c.destroyedAt) : '';
      const lossDisplay = lossAmt > 0 ? `-${ui.formatINR(lossAmt)}` : ui.formatINR(0);
      const dispName = capitalizeWords(c.name);
      const dispHindi = capitalizeWords(c.hindiName);
      return `
        <div
          role="button"
          tabindex="0"
          onclick="KisanKhata.modals.openCropDetailModal('${ui.escapeHtml(c.id)}')"
          onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); KisanKhata.modals.openCropDetailModal('${ui.escapeHtml(c.id)}'); }"
          title="Tap to view ${ui.escapeHtml(dispName)} Details"
          class="py-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-rose-50/50 transition cursor-pointer"
        >
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="kk-text-13 font-extrabold bg-rose-100 text-rose-900 border border-rose-200 px-2.5 py-0.5 rounded-lg">Destroy / Kharab</span>
              ${whenText ? `<span class="kk-text-13 text-slate-700 font-semibold">${ui.escapeHtml(whenText)}</span>` : ''}
            </div>
            <div class="text-base font-extrabold text-slate-900">${ui.escapeHtml(dispName)} (${ui.escapeHtml(dispHindi)}) • ${c.bigha} Bigha</div>
            <div class="kk-text-13 text-slate-700 font-semibold">Reason: <strong class="text-slate-900">${ui.escapeHtml(c.destroyReason || 'Koi kaaran nahi')}</strong></div>
          </div>
          <div class="sm:text-right shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
            <div class="text-base font-extrabold tabular-nums text-rose-700">${ui.escapeHtml(lossDisplay)}</div>
            <div class="kk-text-13 font-bold text-rose-700">Total Loss</div>
          </div>
        </div>
      `;
    };

    let filtered =
      activeFilter === 'destroyed'
        ? []
        : cashLedgerTxs.filter((t) => {
            if (activeFilter === 'expense') return t.type === 'expense';
            if (activeFilter === 'sale') return t.type === 'sale';
            if (activeFilter === 'store_purchase') return t.type === 'store_purchase';
            if (activeFilter === 'pending_amount') {
              return (
                t.type === 'expense' &&
                (t.amount === null || t.amount === undefined || t.status === 'pending_amount')
              );
            }
            if (activeFilter === 'udhaar') {
              return (
                (t.type === 'sale' && t.pendingUdhaar > 0) ||
                (t.type === 'expense' && t.paymentStatus === 'Udhaar' && (Number(t.amount) || 0) > 0)
              );
            }
            return true;
          });

    let filteredDestroyed =
      activeFilter === 'ALL' || activeFilter === 'destroyed' ? destroyedCrops.slice() : [];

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
      filteredDestroyed = filteredDestroyed.filter((c) => {
        const hay = [c.name, c.hindiName, c.destroyReason, c.destroyedAt, 'destroy', 'kharab']
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    const counts = {
      ALL: cashLedgerTxs.length + destroyedCrops.length,
      pending_amount: pendingItems.length,
      expense: cashLedgerTxs.filter((t) => t.type === 'expense').length,
      sale: cashLedgerTxs.filter((t) => t.type === 'sale').length,
      store_purchase: cashLedgerTxs.filter((t) => t.type === 'store_purchase').length,
      udhaar: cashLedgerTxs.filter(
        (t) =>
          (t.type === 'sale' && t.pendingUdhaar > 0) ||
          (t.type === 'expense' && t.paymentStatus === 'Udhaar' && (Number(t.amount) || 0) > 0)
      ).length,
      destroyed: destroyedCrops.length
    };

    const filterButtons = [
      { id: 'ALL', label: `All (${counts.ALL})` },
      { id: 'pending_amount', label: `₹ Baaki (${counts.pending_amount})` },
      { id: 'expense', label: `Kharcha (${counts.expense})` },
      { id: 'sale', label: `Bikri (${counts.sale})` },
      { id: 'store_purchase', label: `Store (${counts.store_purchase})` },
      { id: 'udhaar', label: `${ui.svgIcon('clock', 15)}<span>Udhaar (${counts.udhaar})</span>` },
      { id: 'destroyed', label: `Destroy / Kharab (${counts.destroyed})` }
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

    const listRowsHtml =
      filteredDestroyed.map(renderDestroyedLedgerRow).join('') +
      filtered
        .map((t) =>
          ui.renderTransactionRow(t, store.getCropById(t.cropId), {
            showActions: true,
            openCropDetailOnTap: true
          })
        )
        .join('');

    const listHtml =
      filtered.length === 0 && filteredDestroyed.length === 0
        ? `<p class="text-sm font-medium text-slate-700 py-2">No entry</p>`
        : `
          <section class="kk-card overflow-hidden">
            <div class="divide-y divide-slate-200">
              ${listRowsHtml}
            </div>
          </section>
        `;

    return `
      <div class="space-y-4 animate-kk-panel">
        ${kpisHtml}
        ${scopeFiltersHtml}
        ${landDonutCardHtml}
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
    afterRender: afterRenderHisaabTab,
    onSearch
  };
})(window);
