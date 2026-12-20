/* ==========================================================================
   Kisan Khata (FarmLedger) — Uniform UI Kit & Shared Render Primitives
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function formatINR(num) {
    const val = Math.round(Number(num) || 0);
    const isNeg = val < 0;
    const absStr = Math.abs(val).toLocaleString('en-IN');
    return (isNeg ? '-₹' : '₹') + absStr;
  }

  function formatRateWithUnit(rate, unit) {
    const unitRaw = String(unit || '').trim().toLowerCase();
    const rateUnit =
      unitRaw === 'bags'
        ? 'bag'
        : unitRaw === 'liters'
        ? 'liter'
        : unitRaw || 'unit';
    return `${formatINR(Math.round(Number(rate) || 0))}/${rateUnit}`;
  }

  function getCropStatusDisplay(metrics) {
    const bikri = Number(metrics && metrics.totalRevenue) || 0;
    const lagat = Number(metrics && metrics.totalExpense) || 0;
    const net = Number(metrics && metrics.netProfit) || 0;

    if (bikri === 0 && lagat === 0) {
      return {
        valueText: formatINR(0),
        netProfitColText: '—',
        netProfitColorCls: 'text-slate-500',
        label: 'Abhi Koi Entry Nahi',
        colorCls: 'text-slate-600',
        sublabelColorCls: 'text-slate-400'
      };
    }
    if (bikri === 0 && lagat > 0) {
      return {
        valueText: formatINR(lagat),
        netProfitColText: '—',
        netProfitColorCls: 'text-slate-500',
        label: 'Lagat (Stock Baaki)',
        colorCls: 'text-amber-600',
        sublabelColorCls: 'text-amber-700'
      };
    }
    if (bikri > 0 && bikri < lagat) {
      return {
        valueText: formatINR(net),
        netProfitColText: formatINR(net),
        netProfitColorCls: 'text-rose-700',
        label: 'Nuksan / Loss',
        colorCls: 'text-rose-700',
        sublabelColorCls: 'text-rose-600'
      };
    }
    return {
      valueText: formatINR(net),
      netProfitColText: `+${formatINR(net)}`,
      netProfitColorCls: 'text-emerald-700',
      label: 'Munafa',
      colorCls: 'text-emerald-700',
      sublabelColorCls: 'text-emerald-600'
    };
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  function getTodayFormatted() {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function getTodayDisplay() {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const d = new Date();
    return `${days[d.getDay()]}, ${getTodayFormatted()}`;
  }

  function getPeriodDisplayLabel(period) {
    if (period === 'Rabi 2026-27') return 'Rabi 2026';
    if (period === 'FY 2026-27') return 'Poora Saal (2026-27)';
    return period || 'Rabi 2026';
  }

  function renderPendingAmountControl(txId) {
    const safeId = escapeHtml(txId);
    return `
      <div class="mt-1.5">
        <button
          type="button"
          onclick="KisanKhata.modals.openPendingAmount('${safeId}')"
          class="kk-pending-pill"
        >
          ₹ Daalein
        </button>
      </div>
    `;
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    const styleMap = {
      success: 'bg-slate-900 text-emerald-300 border-emerald-500',
      error: 'bg-rose-900 text-white border-rose-400',
      info: 'bg-slate-900 text-amber-300 border-amber-400'
    };
    toast.className = `${styleMap[type] || styleMap.success} border-l-4 px-4 py-3 rounded-2xl shadow-xl text-xs font-extrabold flex items-center justify-between gap-2 animate-kk-fade pointer-events-auto`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.22s ease';
      setTimeout(() => toast.remove(), 240);
    }, 3000);
  }

  // Uniform Tab Header across all 6 distributed tabs
  function renderTabHeader({ icon, title, subtitle, actionsHtml = '' }) {
    return `
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200/90">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-kisan-50 border border-kisan-200 flex items-center justify-center text-xl shrink-0">
            ${icon}
          </div>
          <div class="min-w-0">
            <h2 class="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-tight">${escapeHtml(title)}</h2>
            <p class="text-xs text-slate-500 font-medium truncate mt-0.5">${escapeHtml(subtitle)}</p>
          </div>
        </div>
        ${actionsHtml ? `<div class="flex items-center gap-2 flex-wrap shrink-0">${actionsHtml}</div>` : ''}
      </div>
    `;
  }

  // Uniform KPI Tile across all tabs
  function renderKpiCard({ label, sublabel, value, tone = 'neutral', badge = '', onClick = '', hint = '' }) {
    const toneMap = {
      neutral: {
        card: 'bg-white border-slate-200',
        label: 'text-slate-600',
        dot: 'bg-slate-400',
        val: 'text-slate-900',
        hover: 'hover:border-slate-300 hover:bg-slate-50/60'
      },
      rose: {
        card: 'bg-white border-rose-200/80',
        label: 'text-rose-700',
        dot: 'bg-rose-500',
        val: 'text-rose-700',
        hover: 'hover:border-rose-300 hover:bg-rose-50/40'
      },
      green: {
        card: 'bg-white border-kisan-200/80',
        label: 'text-kisan-700',
        dot: 'bg-kisan-500',
        val: 'text-kisan-700',
        hover: 'hover:border-kisan-300 hover:bg-kisan-50/40'
      },
      profit: {
        card: 'bg-emerald-50 border-emerald-300',
        label: 'text-emerald-800',
        dot: 'bg-emerald-500',
        val: 'text-emerald-800',
        hover: 'hover:border-emerald-400'
      },
      loss: {
        card: 'bg-rose-50 border-rose-300',
        label: 'text-rose-800',
        dot: 'bg-rose-500',
        val: 'text-rose-800',
        hover: 'hover:border-rose-400'
      },
      amber: {
        card: 'bg-amber-50 border-amber-300',
        label: 'text-amber-900',
        dot: 'bg-amber-500',
        val: 'text-amber-900',
        hover: 'hover:border-amber-400'
      }
    };

    const t = toneMap[tone] || toneMap.neutral;
    const clickableCls = onClick ? `cursor-pointer hover:shadow-md ${t.hover} active:scale-[0.99] transition` : '';
    const clickAttr = onClick ? `style="cursor: pointer;" onclick="${onClick}"` : '';

    return `
      <div ${clickAttr} class="kk-kpi ${t.card} ${clickableCls}">
        <div class="flex items-center justify-between gap-2">
          <div class="text-[11px] font-bold uppercase tracking-wider ${t.label} flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full ${t.dot} shrink-0"></span>
            <span class="truncate">${escapeHtml(label)}</span>
          </div>
          ${badge ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 border border-slate-200 text-slate-700 shrink-0">${escapeHtml(badge)}</span>` : ''}
        </div>
        <div class="mt-2">
          <div class="text-lg sm:text-xl font-extrabold tabular-nums tracking-tight ${t.val}">${escapeHtml(value)}</div>
          <div class="text-[11px] text-slate-500 font-medium mt-0.5">${escapeHtml(sublabel)}</div>
          ${hint ? `<div class="text-[11px] font-extrabold ${t.label} mt-1.5">${escapeHtml(hint)}</div>` : ''}
        </div>
      </div>
    `;
  }

  function renderEmptyState({ icon = '🌾', title, subtitle, actionHtml = '' }) {
    return `
      <div class="kk-card p-8 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-2xl mx-auto">
          ${icon}
        </div>
        <div>
          <h3 class="text-sm font-extrabold text-slate-900">${escapeHtml(title)}</h3>
          <p class="text-xs text-slate-500 mt-1">${escapeHtml(subtitle)}</p>
        </div>
        ${actionHtml ? `<div class="pt-1">${actionHtml}</div>` : ''}
      </div>
    `;
  }

  function renderTransactionRow(t, crop, opts = {}) {
    const cropBadge = crop
      ? `${crop.icon} ${crop.hindiName}`
      : t.type === 'store_purchase'
      ? '🏚️ Godam Store'
      : `🌾 ${t.cropLabel || 'General / Common'}`;
    const isLocked = Boolean(KK.store && KK.store.isEntryLocked(t));

    if (t.type === 'sale') {
      return `
        <div class="py-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/80 transition">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[11px] font-extrabold bg-kisan-50 text-kisan-800 border border-kisan-200 px-2 py-0.5 rounded-lg">${cropBadge}</span>
              <span class="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">Mandi Bikri</span>
              <span class="text-[11px] text-slate-400 font-medium">${escapeHtml(t.date)}</span>
            </div>
            <div class="text-sm font-bold text-slate-900">${escapeHtml(t.title)}</div>
            <div class="text-xs text-slate-500">${escapeHtml(t.buyer)} • Received: <strong class="text-slate-700">${formatINR(t.receivedAmount)}</strong></div>
            ${
              t.pendingUdhaar > 0
                ? `<button onclick="KisanKhata.actions.settleUdhaar('${t.id}')" class="mt-1 kk-btn kk-btn-sm kk-btn-amber">
                    ⏳ Udhaar ${formatINR(t.pendingUdhaar)} • Mark Received ✓
                  </button>`
                : ''
            }
          </div>
          <div class="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
            <div>
              <div class="flex items-center sm:justify-end gap-1.5">
                <div class="text-base font-extrabold tabular-nums text-kisan-700">+${formatINR(t.netPayable)}</div>
                ${isLocked ? '<span class="kk-locked-badge">🔒 Final</span>' : ''}
              </div>
              <div class="text-[11px] font-semibold text-slate-400">Net Payable</div>
            </div>
          </div>
        </div>
      `;
    }

    const isUdhaar = t.paymentStatus === 'Udhaar';
    const isPendingAmount =
      !isLocked && (t.amount === null || t.amount === undefined || t.status === 'pending_amount');
    const isFromStore = KK.store && KK.store.isFromStoreExpense(t);
    const isZeroHomeSeed = !isPendingAmount && t.amount === 0 && /ghar ka beej/i.test(t.title || '');
    const typeLabel = isPendingAmount
      ? 'Baaki ₹'
      : isZeroHomeSeed
      ? 'Home Seed (Sowing)'
      : t.type === 'store_purchase'
      ? 'Store Buy'
      : isFromStore
      ? 'From Godam (Crop Lagat)'
      : 'Field Lagat';
    const amtText = isPendingAmount
      ? '₹ ?'
      : t.amount === 0
      ? formatINR(0)
      : `-${formatINR(t.amount)}`;
    const amtTone = isPendingAmount
      ? 'text-amber-700'
      : t.amount === 0
      ? 'text-emerald-700'
      : 'text-rose-700';
    return `
      <div class="py-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/80 transition">
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-lg">${escapeHtml(cropBadge)}</span>
            <span class="text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md">${escapeHtml(t.category)}</span>
            ${t.qtyText ? `<span class="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md">${escapeHtml(t.qtyText)}</span>` : ''}
            <span class="text-[11px] text-slate-400 font-medium">${escapeHtml(t.date)}</span>
          </div>
          <div class="text-sm font-bold text-slate-800">${escapeHtml(t.title)}</div>
          ${isPendingAmount ? renderPendingAmountControl(t.id) : ''}
          ${
            isUdhaar
              ? `<button onclick="KisanKhata.actions.markExpensePaid('${t.id}')" class="mt-1 kk-btn kk-btn-sm kk-btn-amber">
                  ⏳ Kiraya Udhaar • Mark Paid ✓
                </button>`
              : ''
          }
        </div>
        <div class="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
          <div>
            <div class="flex items-center sm:justify-end gap-1.5">
              <div class="text-base font-extrabold tabular-nums ${amtTone}">${amtText}</div>
              ${isLocked ? '<span class="kk-locked-badge">🔒 Final</span>' : ''}
            </div>
            <div class="text-[11px] font-semibold ${isPendingAmount ? 'text-amber-700' : 'text-slate-400'}">${typeLabel}</div>
          </div>
        </div>
      </div>
    `;
  }

  KK.ui = {
    formatINR,
    formatRateWithUnit,
    getCropStatusDisplay,
    escapeHtml,
    getTodayFormatted,
    getTodayDisplay,
    getPeriodDisplayLabel,
    renderPendingAmountControl,
    showToast,
    renderTabHeader,
    renderKpiCard,
    renderEmptyState,
    renderTransactionRow
  };
})(window);
