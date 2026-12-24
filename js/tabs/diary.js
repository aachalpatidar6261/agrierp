/* ==========================================================================
   Tab 1: Aaj ki Diary (3-Step Guided Chip-First Daily Log)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  let selectedCropId = null;
  let selectedKaamId = null;
  let detailText = '';
  let amountText = '';
  let entriesViewMode = 'today'; // 'today' | 'all'
  let validationWarning = ''; // '' | 'no_crop' | 'select_crop' | 'no_kaam'
  let lastKnownCropCount = null;

  const KAAM_CHIPS = [
    {
      id: 'Labor (Mazdoor)',
      label: 'Mazdoor',
      icon: 'users',
      placeholder: 'Kitne mazdoor? (e.g., 4)'
    },
    {
      id: 'Machinery / Tractor',
      label: 'Tractor',
      icon: 'tractor',
      placeholder: 'Kitne ghante? (e.g., 2)'
    },
    {
      id: 'Diesel',
      label: 'Diesel',
      icon: 'fuel',
      placeholder: 'Kitne liter? (e.g., 5)'
    },
    {
      id: 'Seeds',
      label: 'Beej',
      icon: 'sprout',
      placeholder: 'Kitni bori / kg?'
    },
    {
      id: 'Fertilizer',
      label: 'Khad',
      icon: 'layers',
      placeholder: 'Kitni bori / kg?'
    },
    {
      id: 'Dawai / Spray',
      label: 'Dawai',
      icon: 'droplet',
      placeholder: 'Short note (optional)'
    },
    {
      id: 'Electricity',
      label: 'Bijli',
      icon: 'zap',
      placeholder: 'Short note (optional)'
    }
  ];

  function getActiveCropChips() {
    const { store } = KK;
    const allActive = (store.state.crops || []).filter(
      (c) => store.getCropStatus(c) === 'active' && (Number(c.bigha) || 0) >= 0.5
    );
    const seen = new Set();
    const chips = [];
    allActive.forEach((c) => {
      const label = String(c.hindiName || c.name || '').trim();
      if (!label) return;
      const key = label.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      chips.push({ id: c.id, label });
    });
    return chips;
  }

  function formatPreviewTitle(cropLabel, categoryId, detail, amtRaw) {
    const formatted = KK.store.formatGuidedDiaryEntry({
      cropLabel,
      categoryId,
      detail
    });
    const parsedAmt = parseFloat(String(amtRaw || '').trim());
    const effectiveAmt =
      !Number.isNaN(parsedAmt) && parsedAmt > 0 ? Math.round(parsedAmt) : formatted.amount;
    if (effectiveAmt !== null && effectiveAmt > 0) {
      return `${formatted.title} • ${KK.ui.formatINR(effectiveAmt)}`;
    }
    return formatted.title;
  }

  function buildBannerState(selectedCropObj, selectedKaamObj) {
    if (validationWarning === 'no_crop') {
      return {
        visible: true,
        isWarn: true,
        text: 'Naye Fasal Jodein'
      };
    }
    if (validationWarning === 'select_crop') {
      return {
        visible: true,
        isWarn: true,
        text: 'Fasal chunein'
      };
    }
    if (validationWarning === 'no_kaam') {
      return {
        visible: true,
        isWarn: true,
        text: 'Kaam chunein'
      };
    }

    if (selectedCropObj && selectedKaamObj) {
      return {
        visible: true,
        isWarn: false,
        text: formatPreviewTitle(selectedCropObj.label, selectedKaamObj.id, detailText, amountText)
      };
    }

    return {
      visible: false,
      isWarn: false,
      text: ''
    };
  }

  function groupTodayEntries(entries) {
    const groups = [];
    const byGroupId = new Map();

    entries.forEach((tx) => {
      if (tx.diaryGroupId) {
        let g = byGroupId.get(tx.diaryGroupId);
        if (!g) {
          g = {
            id: tx.diaryGroupId,
            rawNote: tx.diaryRawNote || tx.title,
            items: []
          };
          byGroupId.set(tx.diaryGroupId, g);
          groups.push(g);
        }
        g.items.push(tx);
      } else {
        groups.push({
          id: tx.id,
          rawNote: '',
          items: [tx]
        });
      }
    });

    return groups;
  }

  function parseDisplayDateEpoch(dateStr) {
    const m = String(dateStr || '')
      .trim()
      .match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
    if (!m) return 0;
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mIdx = months.indexOf(m[2].toLowerCase());
    if (mIdx < 0) return 0;
    return Date.UTC(Number(m[3]), mIdx, Number(m[1]));
  }

  function getEntrySortEpoch(tx) {
    if (tx && tx.createdAt) {
      const parsed =
        typeof tx.createdAt === 'number' ? tx.createdAt : Date.parse(String(tx.createdAt));
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
    return parseDisplayDateEpoch(tx && tx.date);
  }

  function groupEntriesByDate(entries, ui) {
    const byDate = new Map();
    const list = [...entries].reverse();
    list.forEach((tx, idx) => {
      const dateLabel =
        (tx.createdAt ? ui.formatISTDate(tx.createdAt) : '') || tx.date || 'Purani Entries';
      const sortEpoch = getEntrySortEpoch(tx);
      let dayGroup = byDate.get(dateLabel);
      if (!dayGroup) {
        dayGroup = {
          dateLabel,
          maxEpoch: sortEpoch,
          dayEpoch: parseDisplayDateEpoch(dateLabel) || sortEpoch,
          items: []
        };
        byDate.set(dateLabel, dayGroup);
      }
      if (sortEpoch > dayGroup.maxEpoch) dayGroup.maxEpoch = sortEpoch;
      dayGroup.items.push({ tx, sortEpoch, idx });
    });

    const sortedDays = Array.from(byDate.values()).sort((a, b) => {
      if (b.dayEpoch !== a.dayEpoch) return b.dayEpoch - a.dayEpoch;
      return b.maxEpoch - a.maxEpoch;
    });

    sortedDays.forEach((day) => {
      day.items.sort((a, b) => {
        if (b.sortEpoch !== a.sortEpoch) return b.sortEpoch - a.sortEpoch;
        return a.idx - b.idx;
      });
      day.items = day.items.map((x) => x.tx);
    });

    return sortedDays;
  }

  function renderEntryGroupCards(entries) {
    const groups = groupTodayEntries(entries);
    return groups
      .map((grp) => {
        const isSplitGroup = grp.rawNote && grp.items.length > 1;
        if (isSplitGroup) {
          return `
            <article class="kk-diary-paper-card p-4 space-y-3 border-l-4 border-l-kisan-600">
              <div class="pb-2.5 border-b border-slate-200">
                <span class="kk-text-13 font-extrabold text-kisan-800">Diary Note</span>
                <p class="text-base font-extrabold text-slate-900 mt-0.5">“${KK.ui.escapeHtml(grp.rawNote)}”</p>
              </div>
              <div class="divide-y divide-slate-200">
                ${grp.items.map(renderDiaryEntryItem).join('')}
              </div>
            </article>
          `;
        }
        return `
          <article class="kk-diary-paper-card p-4">
            ${grp.items.map(renderDiaryEntryItem).join('')}
          </article>
        `;
      })
      .join('');
  }

  function formatISTDateTime(createdAt, fallbackDate) {
    if (createdAt) {
      const d = typeof createdAt === 'number' ? new Date(createdAt) : new Date(createdAt);
      if (!Number.isNaN(d.getTime())) {
        try {
          const parts = new Intl.DateTimeFormat('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
            timeZone: 'Asia/Kolkata'
          }).formatToParts(d);
          const map = {};
          parts.forEach((p) => {
            if (p.type !== 'literal') map[p.type] = p.value;
          });
          if (map.day && map.month && map.year && map.hour && map.minute) {
            const period = String(map.dayPeriod || '').toUpperCase();
            return `${map.day} ${map.month} ${map.year}, ${map.hour}:${map.minute}${period ? ' ' + period : ''}`;
          }
        } catch (_) {}
        const dStr = KK.ui.formatISTDate(d);
        const tStr = KK.ui.formatISTTime(d);
        if (dStr && tStr) return `${dStr}, ${tStr}`;
      }
    }
    return fallbackDate || '';
  }

  function renderDiaryEntryItem(tx) {
    const { store, ui } = KK;
    const crop = tx.cropId ? store.getCropById(tx.cropId) : null;
    const cropLabel = crop
      ? `${crop.hindiName || crop.name}`
      : `${tx.cropLabel || 'General / Common'}`;
    const isLocked = store.isEntryLocked(tx);
    const isPending =
      !isLocked &&
      tx.type === 'expense' &&
      (tx.amount === null || tx.amount === undefined || tx.status === 'pending_amount');
    const isSeedPendingLater = isPending && tx.seedSource === 'later';
    const categoryLabel = store.getCategoryDisplayLabel(tx.category);
    const timeLabel = formatISTDateTime(tx.createdAt, tx.date);
    const lockBadgeHtml = isLocked
      ? `<span class="kk-locked-badge">${ui.svgIcon('lock', 13)}<span>Final</span></span>`
      : '';

    const rightSideHtml = isSeedPendingLater
      ? `<div class="flex flex-col items-end gap-1 shrink-0">
          <span class="text-base font-extrabold tabular-nums text-amber-800">₹0 <span class="text-xs font-bold">(Baaki)</span></span>
          <span class="kk-text-13 font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-full">Baad Mein</span>
        </div>`
      : isPending
      ? `<span class="kk-text-13 font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1 rounded-full shrink-0">Baaki ₹</span>`
      : tx.type === 'sale'
      ? `<div class="flex flex-col items-end gap-1 shrink-0">
          <span class="text-base font-extrabold tabular-nums text-emerald-700">+${ui.formatINR(tx.netPayable)}</span>
          ${lockBadgeHtml}
        </div>`
      : `<div class="flex flex-col items-end gap-1 shrink-0">
          <span class="text-base font-extrabold tabular-nums text-rose-700">${ui.formatINR(tx.amount)}</span>
          ${lockBadgeHtml}
        </div>`;

    const bottomBarHtml = isPending
      ? `<div class="pt-1">${ui.renderPendingAmountControl(tx.id, {
          label: isSeedPendingLater ? '+ Payment Daalein' : '₹ Daalein'
        })}</div>`
      : '';

    return `
      <div class="py-3 first:pt-0 last:pb-0 space-y-2">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 space-y-1.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="kk-text-13 font-extrabold bg-slate-100 text-slate-900 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1.5">
                ${ui.svgIcon('sprout', 14)}
                <span>${ui.escapeHtml(cropLabel)}</span>
              </span>
              <span class="kk-text-13 font-bold bg-kisan-50 text-kisan-800 px-2.5 py-0.5 rounded-lg">${ui.escapeHtml(categoryLabel)}</span>
              ${
                tx.qtyText
                  ? `<span class="kk-text-13 font-bold text-slate-800">${ui.escapeHtml(tx.qtyText)}</span>`
                  : ''
              }
              ${
                timeLabel
                  ? `<span class="kk-text-13 font-semibold text-slate-700 inline-flex items-center gap-1">
                      ${ui.svgIcon('clock', 13)}
                      <span>${ui.escapeHtml(timeLabel)}</span>
                    </span>`
                  : ''
              }
            </div>
            <p class="text-base font-bold text-slate-900 leading-snug">${ui.escapeHtml(tx.title)}</p>
          </div>
          ${rightSideHtml}
        </div>
        ${bottomBarHtml}
      </div>
    `;
  }

  function renderDiaryTab() {
    const { store, ui } = KK;
    const todayDisplay = ui.getTodayDisplay();
    const todayEntries = store.getTodayDiaryEntries();
    const allEntries = Array.isArray(store.state.transactions) ? store.state.transactions : [];
    const cropChips = getActiveCropChips();
    const pendingCount = store.getPendingAmountItems('FY 2026-27', 'ALL').length;

    if (selectedCropId && !cropChips.some((c) => c.id === selectedCropId)) {
      selectedCropId = null;
    }
    if (selectedKaamId && !KAAM_CHIPS.some((k) => k.id === selectedKaamId)) {
      selectedKaamId = null;
    }

    const selectedCropObj = cropChips.find((c) => c.id === selectedCropId) || null;
    const selectedKaamObj = KAAM_CHIPS.find((k) => k.id === selectedKaamId) || null;

    if (
      lastKnownCropCount !== null &&
      cropChips.length > lastKnownCropCount &&
      (validationWarning === 'no_crop' || validationWarning === 'select_crop')
    ) {
      validationWarning = '';
    }
    lastKnownCropCount = cropChips.length;
    if (selectedCropObj && (validationWarning === 'no_crop' || validationWarning === 'select_crop')) {
      validationWarning = '';
    }
    if (selectedKaamObj && validationWarning === 'no_kaam') {
      validationWarning = '';
    }

    const bannerState = buildBannerState(selectedCropObj, selectedKaamObj);
    const step3Placeholder = selectedKaamObj
      ? selectedKaamObj.placeholder
      : 'Kitni matra / note? (optional)';

    const cropChipsHtml = cropChips
      .map((c) => {
        const isSel = c.id === selectedCropId;
        return `
          <button
            type="button"
            onclick="KisanKhata.tabs.diary.toggleCropChip('${ui.escapeHtml(c.id)}')"
            aria-pressed="${isSel}"
            class="kk-chip kk-chip-crop ${isSel ? 'is-selected' : ''}"
          >
            ${ui.svgIcon('sprout', 14)}
            <span>${ui.escapeHtml(c.label)}</span>
            ${isSel ? ui.svgIcon('check', 13) : ''}
          </button>
        `;
      })
      .join('');

    const catChipsHtml = KAAM_CHIPS.map((k) => {
      const isSel = k.id === selectedKaamId;
      return `
        <button
          type="button"
          onclick="KisanKhata.tabs.diary.toggleKaamChip('${ui.escapeHtml(k.id)}')"
          aria-pressed="${isSel}"
          class="kk-chip kk-chip-cat kk-chip-kaam ${isSel ? 'is-selected' : ''}"
        >
          ${ui.svgIcon(k.icon, 13)}
          <span>${ui.escapeHtml(k.label)}</span>
          ${isSel ? ui.svgIcon('check', 12) : ''}
        </button>
      `;
    }).join('');

    const entriesListHtml =
      entriesViewMode === 'all'
        ? allEntries.length === 0
          ? `<p class="text-sm font-medium text-slate-700 py-1">Abhi koi entry nahi hai</p>`
          : groupEntriesByDate(allEntries, ui)
              .map(
                (day) => `
                  <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2 pt-1">
                      <span class="kk-text-13 font-extrabold text-slate-800 inline-flex items-center gap-1.5">
                        ${ui.svgIcon('calendar', 14)}
                        <span>${ui.escapeHtml(day.dateLabel)}</span>
                      </span>
                      <span class="kk-text-13 font-semibold text-slate-700">${day.items.length}</span>
                    </div>
                    <div class="space-y-2.5">
                      ${renderEntryGroupCards(day.items)}
                    </div>
                  </div>
                `
              )
              .join('')
        : todayEntries.length === 0
        ? `<p class="text-sm font-medium text-slate-700 py-1">Abhi koi entry nahi hai</p>`
        : renderEntryGroupCards(todayEntries);

    const activeHeadingText =
      entriesViewMode === 'all'
        ? `All Entries (${allEntries.length})`
        : `Aaj ki Entries (${todayEntries.length})`;

    return `
      <div class="kk-diary-column space-y-5 animate-kk-panel">
        <!-- Single Clean Paper Card (Date + 3-Step Chip-First Builder) -->
        <section class="kk-diary-paper-card p-4 sm:p-5 space-y-4">
          <header class="kk-diary-date-header flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <span class="text-kisan-700 shrink-0">${ui.svgIcon('calendar', 20)}</span>
              <h2 class="text-xl font-extrabold text-slate-900 tracking-tight leading-snug">${ui.escapeHtml(todayDisplay)}</h2>
            </div>
            ${
              pendingCount > 0
                ? `<button
                    type="button"
                    onclick="KisanKhata.actions.goToLedger('pending_amount')"
                    class="kk-pending-pill"
                  >
                    ${ui.svgIcon('clock', 16)}
                    <span>${pendingCount} Baaki ₹</span>
                  </button>`
                : ''
            }
          </header>

          <form onsubmit="KisanKhata.tabs.diary.handleSave(event)" class="space-y-4">
            <!-- Step 1: Fasal chunein -->
            <div class="space-y-2">
              <span class="kk-text-13 font-extrabold text-slate-800 block">1. Fasal chunein</span>
              <div class="flex items-center gap-2 flex-wrap">
                ${cropChipsHtml}
                <button
                  type="button"
                  onclick="KisanKhata.modals.openAddCrop()"
                  class="kk-chip kk-chip-dashed ${validationWarning === 'no_crop' ? 'is-highlighted' : ''}"
                >
                  ${ui.svgIcon('plus', 15, 2.5)}
                  <span>Nayi Fasal</span>
                </button>
              </div>
            </div>

            <!-- Step 2: Kaam chunein (Single-Select Horizontal Row) -->
            <div class="space-y-2">
              <span class="kk-text-13 font-extrabold text-slate-800 block">2. Kaam chunein</span>
              <div class="kk-kaam-row">
                ${catChipsHtml}
              </div>
            </div>

            <!-- Step 3: Details / Note + Optional Amount ₹ -->
            <div class="kk-diary-step3-row">
              <div class="space-y-2 min-w-0">
                <label for="diaryDetailInput" class="kk-text-13 font-extrabold text-slate-800 block">3. Details / Note</label>
                <input
                  type="text"
                  id="diaryDetailInput"
                  value="${ui.escapeHtml(detailText)}"
                  oninput="KisanKhata.tabs.diary.onDetailInput(this.value)"
                  placeholder="${ui.escapeHtml(step3Placeholder)}"
                  class="kk-input bg-white"
                />
              </div>
              <div class="space-y-2 min-w-0">
                <label for="diaryAmountInput" class="kk-text-13 font-extrabold text-slate-800 block truncate">Amount ₹ (optional)</label>
                <input
                  type="number"
                  id="diaryAmountInput"
                  inputmode="numeric"
                  min="0"
                  step="1"
                  value="${ui.escapeHtml(amountText)}"
                  oninput="KisanKhata.tabs.diary.onAmountInput(this.value)"
                  placeholder="₹"
                  class="kk-input bg-white font-extrabold"
                />
              </div>
            </div>

            <!-- Live Preview OR Inline Validation Banner -->
            ${
              bannerState.visible
                ? `<div id="diaryLiveTipBanner" class="kk-diary-tip ${bannerState.isWarn ? 'is-warn' : ''} flex items-center gap-2 font-extrabold">
                    <span class="shrink-0">${ui.svgIcon(bannerState.isWarn ? 'info' : 'check', 16)}</span>
                    <span id="diaryPreviewText">${ui.escapeHtml(bannerState.text)}</span>
                  </div>`
                : ''
            }

            <button
              type="submit"
              class="kk-btn kk-btn-md kk-btn-primary w-full text-base font-extrabold"
            >
              ${ui.svgIcon('check', 19)}
              <span>Save in Diary</span>
            </button>
          </form>
        </section>

        <!-- Saved Diary Entries (Today vs All Entries) -->
        <section class="space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2 text-slate-900">
              ${ui.svgIcon('bookOpen', 18)}
              <h3 class="text-base font-extrabold text-slate-900">${activeHeadingText}</h3>
            </div>
            <button
              type="button"
              onclick="KisanKhata.tabs.diary.toggleEntriesView()"
              aria-pressed="${entriesViewMode === 'all'}"
              class="kk-btn kk-btn-sm ${
                entriesViewMode === 'all'
                  ? 'kk-btn-primary'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }"
            >
              All Entries
            </button>
          </div>
          <div class="space-y-3">
            ${entriesListHtml}
          </div>
        </section>
      </div>
    `;
  }

  function syncLivePreview() {
    const previewEl = document.getElementById('diaryPreviewText');
    if (!previewEl || validationWarning) return;
    const cropChips = getActiveCropChips();
    const cropObj = cropChips.find((c) => c.id === selectedCropId) || null;
    const kaamObj = KAAM_CHIPS.find((k) => k.id === selectedKaamId) || null;
    if (cropObj && kaamObj) {
      previewEl.textContent = formatPreviewTitle(cropObj.label, kaamObj.id, detailText, amountText);
    }
  }

  function onDetailInput(val) {
    detailText = val;
    syncLivePreview();
  }

  function onAmountInput(val) {
    amountText = val;
    syncLivePreview();
  }

  function refreshDiarySection() {
    const activeCropChips = getActiveCropChips();
    if (selectedCropId && !activeCropChips.some((c) => c.id === selectedCropId)) {
      selectedCropId = null;
    }
    KK.app.renderActiveTab();
  }

  function toggleCropChip(cropId) {
    selectedCropId = selectedCropId === cropId ? null : cropId;
    if (selectedCropId && (validationWarning === 'no_crop' || validationWarning === 'select_crop')) {
      validationWarning = '';
    }
    refreshDiarySection();
  }

  function toggleKaamChip(kaamId) {
    selectedKaamId = selectedKaamId === kaamId ? null : kaamId;
    if (selectedKaamId && validationWarning === 'no_kaam') {
      validationWarning = '';
    }
    refreshDiarySection();
  }

  function handleSave(e) {
    e.preventDefault();
    const detailEl = document.getElementById('diaryDetailInput');
    const amountEl = document.getElementById('diaryAmountInput');
    const detail = detailEl ? detailEl.value : detailText;
    const amount = amountEl ? amountEl.value : amountText;
    const res = KK.store.saveDiaryNote(detail, {
      selectedCropId,
      selectedCategory: selectedKaamId,
      detail,
      amount
    });
    if (!res.ok) {
      validationWarning = res.code || '';
      KK.app.renderActiveTab();
      if (!['no_crop', 'select_crop', 'no_kaam'].includes(res.code)) {
        KK.ui.showToast(res.error, 'error');
      }
      return;
    }

    // Keep selectedCropId for quick follow-up entries on the same crop; reset Step 2 & Step 3
    selectedKaamId = null;
    detailText = '';
    amountText = '';
    validationWarning = '';
    KK.app.renderActiveTab();

    const saved = res.entries[0];
    const savedTitle = saved ? saved.title : 'Entry';
    const amtNote = saved && saved.amount > 0 ? ` • ${KK.ui.formatINR(saved.amount)}` : '';
    KK.ui.showToast(`${savedTitle}${amtNote} save ho gaya ✓`, 'success');
  }

  function toggleEntriesView() {
    entriesViewMode = entriesViewMode === 'all' ? 'today' : 'all';
    KK.app.renderActiveTab();
  }

  function afterRenderDiaryTab() {}

  KK.tabs = KK.tabs || {};
  KK.tabs.diary = {
    render: renderDiaryTab,
    afterRender: afterRenderDiaryTab,
    onDetailInput,
    onAmountInput,
    toggleCropChip,
    toggleKaamChip,
    toggleEntriesView,
    handleSave
  };
})(window);
