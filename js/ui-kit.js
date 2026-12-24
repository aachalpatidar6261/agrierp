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
    const crop = metrics && metrics.crop;
    const isDestroyed = crop && crop.status === 'destroyed';
    const bikri = Number(metrics && metrics.totalRevenue) || 0;
    const lagat =
      Number(metrics && metrics.totalExpense) ||
      (isDestroyed ? Number(crop.totalExpenseLoss) || 0 : 0);
    const net = bikri - lagat;

    if (isDestroyed) {
      return {
        valueText: formatINR(net < 0 ? net : 0),
        netProfitColText: formatINR(net < 0 ? net : 0),
        netProfitColorCls: net < 0 ? 'text-rose-700' : 'text-slate-700',
        label: net < 0 ? 'Net Nuksaan' : 'Destroy / Kharabi',
        colorCls: net < 0 ? 'text-rose-700' : 'text-slate-800',
        sublabelColorCls: net < 0 ? 'text-rose-700' : 'text-slate-700'
      };
    }

    if (bikri === 0 && lagat === 0) {
      return {
        valueText: formatINR(0),
        netProfitColText: '—',
        netProfitColorCls: 'text-slate-700',
        label: 'Abhi Koi Entry Nahi',
        colorCls: 'text-slate-800',
        sublabelColorCls: 'text-slate-700'
      };
    }
    if (bikri === 0 && lagat > 0) {
      return {
        valueText: formatINR(lagat),
        netProfitColText: '—',
        netProfitColorCls: 'text-slate-700',
        label: 'Lagat (Stock Baaki)',
        colorCls: 'text-amber-800',
        sublabelColorCls: 'text-amber-900'
      };
    }
    if (bikri > 0 && bikri < lagat) {
      return {
        valueText: formatINR(net),
        netProfitColText: formatINR(net),
        netProfitColorCls: 'text-rose-700',
        label: 'Nuksan',
        colorCls: 'text-rose-700',
        sublabelColorCls: 'text-rose-700'
      };
    }
    return {
      valueText: formatINR(net),
      netProfitColText: `+${formatINR(net)}`,
      netProfitColorCls: 'text-emerald-700',
      label: 'Munafa',
      colorCls: 'text-emerald-700',
      sublabelColorCls: 'text-emerald-800'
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

  const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function parseDateLike(val) {
    if (!val) return null;
    if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
    if (typeof val === 'number') {
      const d = new Date(val);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const str = String(val).trim();
    if (!str) return null;
    if (/^\d+$/.test(str)) {
      const d = new Date(Number(str));
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function getISTParts(val) {
    const d = parseDateLike(val);
    if (!d) return null;
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: 'numeric',
        day: '2-digit',
        weekday: 'long',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }).formatToParts(d);
      const map = {};
      parts.forEach((p) => {
        if (p.type !== 'literal') map[p.type] = p.value;
      });
      const monthIdx = (parseInt(map.month, 10) || 1) - 1;
      return {
        year: map.year,
        monthShort: SHORT_MONTHS[monthIdx] || 'Jan',
        day: String(map.day || '').padStart(2, '0'),
        weekday: map.weekday || FULL_DAYS[d.getDay()],
        timeStr: `${map.hour}:${map.minute} ${String(map.dayPeriod || '').toUpperCase()}`.trim()
      };
    } catch (_) {
      const ist = new Date(d.getTime() + 330 * 60 * 1000);
      const h24 = ist.getUTCHours();
      const period = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 || 12;
      const mins = String(ist.getUTCMinutes()).padStart(2, '0');
      return {
        year: String(ist.getUTCFullYear()),
        monthShort: SHORT_MONTHS[ist.getUTCMonth()],
        day: String(ist.getUTCDate()).padStart(2, '0'),
        weekday: FULL_DAYS[ist.getUTCDay()],
        timeStr: `${h12}:${mins} ${period}`
      };
    }
  }

  function formatISTDate(val) {
    const p = getISTParts(val);
    return p ? `${p.day} ${p.monthShort} ${p.year}` : '';
  }

  function formatISTTime(val) {
    const p = getISTParts(val);
    return p ? p.timeStr : '';
  }

  function formatISTDateTime(val, fallback = '') {
    const dStr = formatISTDate(val);
    const tStr = formatISTTime(val);
    if (dStr && tStr) return `${dStr}, ${tStr}`;
    return fallback || '';
  }

  function getTodayFormatted() {
    return formatISTDate(new Date());
  }

  function getTodayDisplay() {
    const p = getISTParts(new Date());
    return p ? `${p.weekday}, ${p.day} ${p.monthShort} ${p.year}` : '';
  }

  function getPeriodDisplayLabel(period) {
    if (period === 'Rabi 2026-27') return 'Rabi 2026';
    if (period === 'FY 2026-27') return 'Poora Saal (2026-27)';
    return period || 'Rabi 2026';
  }

  function renderPendingAmountControl(txId, opts = {}) {
    const safeId = escapeHtml(txId);
    const btnLabel = escapeHtml((opts && opts.label) || '₹ Daalein');
    return `
      <div class="mt-1.5">
        <button
          type="button"
          onclick="KisanKhata.modals.openPendingAmount('${safeId}')"
          class="kk-pending-pill"
        >
          ${btnLabel}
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
        <div class="kk-kpi-head">
          <div class="kk-text-13 font-extrabold ${t.label} flex items-center gap-1.5 min-w-0">
            <span class="w-2 h-2 rounded-full ${t.dot} shrink-0"></span>
            <span class="truncate">${escapeHtml(label)}</span>
          </div>
          ${badge ? `<span class="kk-text-13 font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-800 shrink-0 leading-tight">${escapeHtml(badge)}</span>` : ''}
        </div>
        <div class="kk-kpi-val text-lg sm:text-xl font-extrabold tabular-nums tracking-tight ${t.val}">${escapeHtml(value)}</div>
        ${
          sublabel || hint
            ? `<div class="kk-kpi-footer">
                ${sublabel ? `<div class="kk-text-13 text-slate-700 font-semibold">${escapeHtml(sublabel)}</div>` : ''}
                ${hint ? `<div class="kk-text-13 font-extrabold ${t.label}">${escapeHtml(hint)}</div>` : ''}
              </div>`
            : ''
        }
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
          <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(title)}</h3>
          ${subtitle ? `<p class="text-sm text-slate-700 mt-1">${escapeHtml(subtitle)}</p>` : ''}
        </div>
        ${actionHtml ? `<div class="pt-1">${actionHtml}</div>` : ''}
      </div>
    `;
  }

  function renderTransactionRow(t, crop, opts = {}) {
    const canTapCrop = Boolean(opts && opts.openCropDetailOnTap && crop && crop.id);
    const cropBadgeInner = crop
      ? `${svgIcon('sprout', 14)}<span>${escapeHtml(crop.hindiName || crop.name)}</span>`
      : t.type === 'store_purchase'
      ? `${svgIcon('warehouse', 14)}<span>Godam Store</span>`
      : `${svgIcon('sprout', 14)}<span>${escapeHtml(t.cropLabel || 'General / Common')}</span>`;
    const rowCropClickAttr = canTapCrop
      ? ` role="button" tabindex="0" onclick="if (event.target.closest('button, input, a')) return; KisanKhata.modals.openCropDetailModal('${escapeHtml(crop.id)}')" onkeydown="if (event.target === this && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); KisanKhata.modals.openCropDetailModal('${escapeHtml(crop.id)}'); }"`
      : '';
    const rowCursorCls = canTapCrop ? 'cursor-pointer' : '';
    const isLocked = Boolean(KK.store && KK.store.isEntryLocked(t));
    const categoryDisplay =
      KK.store && typeof KK.store.getCategoryDisplayLabel === 'function'
        ? KK.store.getCategoryDisplayLabel(t.category)
        : t.category;
    const lockBadgeHtml = isLocked
      ? `<span class="kk-locked-badge">${svgIcon('lock', 13)}<span>Final</span></span>`
      : '';

    if (t.type === 'sale') {
      const historyItems = Array.isArray(t.vasooliHistory) ? t.vasooliHistory : [];
      const isSettledSale =
        Number(t.pendingUdhaar) === 0 &&
        (t.vasooliStatus === 'Paid / Poora Mila' || historyItems.length > 0);
      const historyHtml =
        historyItems.length > 0
          ? `<div class="mt-1.5 space-y-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
              <div class="kk-text-13 font-extrabold text-slate-800">Payment History</div>
              ${historyItems
                .slice()
                .reverse()
                .map((h) => {
                  const when = formatISTDateTime(h.createdAt, h.date || t.date);
                  return `<div class="kk-text-13 text-slate-700 font-semibold">${escapeHtml(when)} — <strong class="text-slate-900">${formatINR(h.amount)}</strong></div>`;
                })
                .join('')}
            </div>`
          : '';
      return `
        <div${rowCropClickAttr} class="py-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/80 transition ${rowCursorCls}">
          <div class="min-w-0 space-y-1.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="kk-text-13 font-extrabold bg-kisan-50 text-kisan-800 border border-kisan-200 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1.5">${cropBadgeInner}</span>
              <span class="kk-text-13 font-bold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-md">Bikri</span>
              <span class="kk-text-13 text-slate-700 font-semibold">${escapeHtml(t.date)}</span>
            </div>
            <div class="text-base font-bold text-slate-900">${escapeHtml(t.title)}</div>
            <div class="kk-text-13 text-slate-700">${escapeHtml(t.buyer)} • Mila: <strong class="text-slate-900">${formatINR(t.receivedAmount)}</strong></div>
            ${
              t.pendingUdhaar > 0
                ? `<button type="button" onclick="KisanKhata.modals.openVasooli('${escapeHtml(t.id)}')" class="mt-1 kk-btn kk-btn-sm kk-btn-amber">
                    ${svgIcon('clock', 15)}
                    <span>Udhaar ${formatINR(t.pendingUdhaar)} • Vasooli →</span>
                  </button>`
                : isSettledSale
                ? `<span class="mt-1 inline-flex items-center gap-1.5 kk-text-13 font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-lg">${svgIcon('check', 14)}<span>Paid / Poora Mila</span></span>`
                : ''
            }
            ${historyHtml}
          </div>
          <div class="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
            <div>
              <div class="flex items-center sm:justify-end gap-1.5">
                <div class="text-base font-extrabold tabular-nums text-kisan-700">+${formatINR(t.netPayable)}</div>
                ${lockBadgeHtml}
              </div>
              <div class="kk-text-13 font-semibold text-slate-700">Kul Mila</div>
            </div>
          </div>
        </div>
      `;
    }

    const isUdhaar = t.paymentStatus === 'Udhaar';
    const isPendingAmount =
      !isLocked && (t.amount === null || t.amount === undefined || t.status === 'pending_amount');
    const isSeedPendingLater = isPendingAmount && t.seedSource === 'later';
    const isFromStore = KK.store && KK.store.isFromStoreExpense(t);
    const isZeroHomeSeed = !isPendingAmount && t.amount === 0 && /ghar ka beej/i.test(t.title || '');
    const typeLabel = isSeedPendingLater
      ? 'Baad Mein'
      : isPendingAmount
      ? 'Baaki ₹'
      : isZeroHomeSeed
      ? 'Ghar Ka Beej'
      : t.type === 'store_purchase'
      ? 'Godam Kharid'
      : isFromStore
      ? 'Godam Se Lagaya'
      : 'Khet Kharcha';
    const amtText = isSeedPendingLater
      ? '₹0 (Baaki)'
      : isPendingAmount
      ? '₹ ?'
      : t.amount === 0
      ? formatINR(0)
      : `-${formatINR(t.amount)}`;
    const amtTone = isPendingAmount
      ? 'text-amber-800'
      : t.amount === 0
      ? 'text-emerald-700'
      : 'text-rose-700';
    return `
      <div${rowCropClickAttr} class="py-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/80 transition ${rowCursorCls}">
        <div class="min-w-0 space-y-1.5">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="kk-text-13 font-extrabold bg-slate-100 text-slate-900 border border-slate-200 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1.5">${cropBadgeInner}</span>
            <span class="kk-text-13 font-bold bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-md">${escapeHtml(categoryDisplay)}</span>
            ${t.qtyText ? `<span class="kk-text-13 font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-md">${escapeHtml(t.qtyText)}</span>` : ''}
            <span class="kk-text-13 text-slate-700 font-semibold">${escapeHtml(t.date)}</span>
          </div>
          <div class="text-base font-bold text-slate-900">${escapeHtml(t.title)}</div>
          ${isPendingAmount ? renderPendingAmountControl(t.id, { label: isSeedPendingLater ? '+ Payment Daalein' : '₹ Daalein' }) : ''}
          ${
            isUdhaar
              ? `<button onclick="KisanKhata.actions.markExpensePaid('${t.id}')" class="mt-1 kk-btn kk-btn-sm kk-btn-amber">
                  ${svgIcon('clock', 15)}
                  <span>Kiraya Udhaar • Chuka Diya</span>
                </button>`
              : ''
          }
        </div>
        <div class="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
          <div>
            <div class="flex items-center sm:justify-end gap-1.5">
              <div class="text-base font-extrabold tabular-nums ${amtTone}">${amtText}</div>
              ${lockBadgeHtml}
            </div>
            <div class="kk-text-13 font-semibold ${isPendingAmount ? 'text-amber-800' : 'text-slate-700'}">${typeLabel}</div>
          </div>
        </div>
      </div>
    `;
  }

  const SVG_PATHS = {
    bookOpen:
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    fileText:
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/>',
    sliders:
      '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    calendar:
      '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    clock:
      '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    sprout:
      '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
    check:
      '<polyline points="20 6 9 17 4 12"/>',
    lock:
      '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    download:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    cloud:
      '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    rotateCcw:
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    warehouse:
      '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    tractor:
      '<path d="m10 11 11 .9a1 1 0 0 1 .8 1.1l-.665 4.158a1 1 0 0 1-.988.842H20"/><path d="M16 18h-5"/><path d="M18 5a1 1 0 0 0-1 1v5.573"/><path d="M3 4h8.129a1 1 0 0 1 .99.863L13 11.246"/><path d="M4 11V4"/><path d="M7 15h.01"/><path d="M8 10.1V4"/><circle cx="18" cy="18" r="2"/><circle cx="7" cy="15" r="5"/>',
    fuel:
      '<line x1="3" x2="15" y1="22" y2="22"/><line x1="4" x2="14" y1="9" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
    layers:
      '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    droplet:
      '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
    zap:
      '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    info:
      '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    plus:
      '<line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>'
  };

  function svgIcon(name, size = 18, strokeWidth = 1.75) {
    const body = SVG_PATHS[name] || '';
    if (!body) return '';
    return `<svg class="shrink-0" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  KK.ui = {
    svgIcon,
    formatINR,
    formatRateWithUnit,
    getCropStatusDisplay,
    escapeHtml,
    formatISTDate,
    formatISTTime,
    formatISTDateTime,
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
