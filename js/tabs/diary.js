/* ==========================================================================
   Tab 1: Aaj ki Diary (1-Box Diary-First Daily Log)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let draftText = '';

  const CATEGORY_CHIPS = [
    'Mazdoor',
    'Tractor/Machine',
    'Diesel',
    'Beej',
    'Khad',
    'Bijli'
  ];

  function getCropChips() {
    const { store } = KK;
    const season = store.getActiveSeasonForWrite();
    const seasonCrops = store.getCropsForPeriod(season);
    const list = seasonCrops.length > 0 ? seasonCrops : (store.state.crops || []);
    const seen = new Set();
    const chips = [];
    list.forEach((c) => {
      const label = String(c.hindiName || c.name || '').trim();
      if (!label) return;
      const key = label.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      chips.push({ label, icon: c.icon || '🌾' });
    });
    return chips;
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

  function renderDiaryEntryItem(tx) {
    const { store, ui } = KK;
    const crop = tx.cropId ? store.getCropById(tx.cropId) : null;
    const cropLabel = crop
      ? `${crop.icon || '🌾'} ${crop.hindiName || crop.name}`
      : `🌾 ${tx.cropLabel || 'General / Common'}`;
    const isLocked = store.isEntryLocked(tx);
    const isPending =
      !isLocked &&
      tx.type === 'expense' &&
      (tx.amount === null || tx.amount === undefined || tx.status === 'pending_amount');

    const rightSideHtml = isPending
      ? `<span class="text-xs font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full shrink-0">Baaki ₹</span>`
      : tx.type === 'sale'
      ? `<div class="flex flex-col items-end gap-1 shrink-0">
          <span class="text-sm font-extrabold tabular-nums text-emerald-700">+${ui.formatINR(tx.netPayable)}</span>
          ${isLocked ? '<span class="kk-locked-badge">🔒 Final</span>' : ''}
        </div>`
      : `<div class="flex flex-col items-end gap-1 shrink-0">
          <span class="text-sm font-extrabold tabular-nums text-rose-700">${ui.formatINR(tx.amount)}</span>
          ${isLocked ? '<span class="kk-locked-badge">🔒 Final</span>' : ''}
        </div>`;

    const bottomBarHtml = isPending
      ? `<div class="pt-0.5">${ui.renderPendingAmountControl(tx.id)}</div>`
      : '';

    return `
      <div class="bg-slate-50/90 border border-slate-200 rounded-xl p-3 space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[11px] font-extrabold bg-white text-slate-800 border border-slate-200 px-2 py-0.5 rounded-lg">${ui.escapeHtml(cropLabel)}</span>
              <span class="text-[11px] font-bold bg-kisan-50 text-kisan-800 border border-kisan-200 px-2 py-0.5 rounded-lg">${ui.escapeHtml(tx.category || 'Kharcha')}</span>
              ${
                tx.qtyText
                  ? `<span class="text-[11px] font-bold bg-slate-200/70 text-slate-800 px-2 py-0.5 rounded-lg">${ui.escapeHtml(tx.qtyText)}</span>`
                  : ''
              }
            </div>
            <p class="text-sm font-bold text-slate-900 leading-snug">${ui.escapeHtml(tx.title)}</p>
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
    const groups = groupTodayEntries(todayEntries);
    const cropChips = getCropChips();
    const pendingCount = store.getPendingAmountItems('FY 2026-27', 'ALL').length;

    const cropChipsHtml = cropChips
      .map(
        (c) => `
          <button
            type="button"
            onclick="KisanKhata.tabs.diary.appendChip('${ui.escapeHtml(c.label)}')"
            class="kk-chip kk-chip-crop"
          >
            <span>${c.icon}</span>
            <span>${ui.escapeHtml(c.label)}</span>
          </button>
        `
      )
      .join('');

    const catChipsHtml = CATEGORY_CHIPS.map(
      (cat) => `
        <button
          type="button"
          onclick="KisanKhata.tabs.diary.appendChip('${ui.escapeHtml(cat)}')"
          class="kk-chip kk-chip-cat"
        >
          ${ui.escapeHtml(cat)}
        </button>
      `
    ).join('');

    const todayListHtml =
      groups.length === 0
        ? `
          <div class="kk-card p-6 text-center space-y-2">
            <div class="text-2xl">📔</div>
            <p class="text-sm font-extrabold text-slate-800">Aaj ki diary abhi khali hai</p>
            <p class="text-xs text-slate-600">Upar box mein likhein aur <strong>Save in Diary ✓</strong> dabayein. Bina ₹ ke bhi save kar sakte hain.</p>
          </div>
        `
        : groups
            .map((grp) => {
              const isSplitGroup = grp.rawNote && grp.items.length > 1;
              if (isSplitGroup) {
                return `
                  <article class="kk-card p-3.5 sm:p-4 space-y-3 border-l-4 border-l-kisan-600">
                    <div class="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
                      <div class="min-w-0">
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-kisan-700">Original Diary Note • ${grp.items.length} Entries</span>
                        <p class="text-sm font-extrabold text-slate-900 mt-0.5">“${ui.escapeHtml(grp.rawNote)}”</p>
                      </div>
                    </div>
                    <div class="space-y-2">
                      ${grp.items.map(renderDiaryEntryItem).join('')}
                    </div>
                  </article>
                `;
              }
              return `
                <article class="kk-card p-3 sm:p-3.5 space-y-2">
                  ${grp.items.map(renderDiaryEntryItem).join('')}
                </article>
              `;
            })
            .join('');

    return `
      <div class="space-y-4 animate-kk-panel">
        <!-- Date Header -->
        <section class="kk-card p-4 bg-gradient-to-r from-kisan-50 to-white border-kisan-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="text-[11px] font-extrabold uppercase tracking-wider text-kisan-700">Aaj ki Diary</p>
            <h2 class="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">📅 ${ui.escapeHtml(todayDisplay)}</h2>
          </div>
          ${
            pendingCount > 0
              ? `<button
                  type="button"
                  onclick="KisanKhata.actions.goToLedger('pending_amount')"
                  class="kk-pending-pill"
                >
                  ⏳ ${pendingCount} Baaki ₹
                </button>`
              : `<span class="text-xs font-extrabold text-kisan-800 bg-white border border-kisan-200 px-3 py-1.5 rounded-full">✓ Sab ₹ Pure</span>`
          }
        </section>

        <!-- 1-Box Diary Input -->
        <section class="kk-card p-4 sm:p-5 space-y-3.5 border-kisan-200">
          <form onsubmit="KisanKhata.tabs.diary.handleSave(event)" class="space-y-3.5">
            <div>
              <label for="diaryNoteInput" class="kk-label text-xs text-slate-700">
                Aaj ka kaam ya kharcha likhein (Seedha likhein)
              </label>
              <textarea
                id="diaryNoteInput"
                rows="3"
                oninput="KisanKhata.tabs.diary.onInput(this.value)"
                placeholder="Aaj ka kaam ya kharcha likhein... jaise: Alsi mein 10 mazdoor, Lahsun mein 2 ghante tractor"
                class="kk-input text-base leading-relaxed min-h-[5.75rem] resize-y bg-white text-slate-900"
              >${ui.escapeHtml(draftText)}</textarea>
            </div>

            <!-- Optional Quick-Tap Helper Chips -->
            <div class="space-y-2">
              ${
                cropChips.length > 0
                  ? `<div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[11px] font-bold text-slate-500 mr-1">Fasal:</span>
                      ${cropChipsHtml}
                    </div>`
                  : ''
              }
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[11px] font-bold text-slate-500 mr-1">Kaam:</span>
                ${catChipsHtml}
              </div>
            </div>

            <button
              type="submit"
              class="kk-btn kk-btn-lg kk-btn-primary w-full min-h-[3.25rem] text-base font-extrabold shadow-sm"
            >
              Save in Diary ✓
            </button>
          </form>
        </section>

        <!-- Today's Saved Diary Entries -->
        <section class="space-y-2.5">
          <div class="flex items-center justify-between px-1">
            <h3 class="text-sm font-extrabold text-slate-900">📔 Aaj ki Likhi Hui Entries (${todayEntries.length})</h3>
            <button
              type="button"
              onclick="KisanKhata.actions.switchTab('hisaab')"
              class="text-xs font-extrabold text-kisan-700 hover:underline"
            >
              Poora Hisaab Dekhein →
            </button>
          </div>
          <div class="space-y-2.5">
            ${todayListHtml}
          </div>
        </section>
      </div>
    `;
  }

  function onInput(val) {
    draftText = val;
  }

  function appendChip(word) {
    const input = document.getElementById('diaryNoteInput');
    const current = input ? input.value : draftText;
    const trimmedRight = current.replace(/\s+$/, '');
    const next = trimmedRight ? `${trimmedRight} ${word} ` : `${word} `;
    draftText = next;
    if (input) {
      input.value = next;
      input.focus();
      input.setSelectionRange(next.length, next.length);
    }
  }

  function handleSave(e) {
    e.preventDefault();
    const input = document.getElementById('diaryNoteInput');
    const raw = input ? input.value : draftText;
    const res = KK.store.saveDiaryNote(raw);
    if (!res.ok) {
      KK.ui.showToast(res.error, 'error');
      return;
    }

    draftText = '';
    KK.app.renderActiveTab();

    const count = res.entries.length;
    const pendingMsg =
      res.pendingCount > 0 ? ` (${res.pendingCount} mein Baaki ₹ baad mein daalein)` : '';
    KK.ui.showToast(
      `Diary mein ${count} entr${count === 1 ? 'y' : 'ies'} save ho gayi ✓${pendingMsg}`,
      'success'
    );
  }

  function afterRenderDiaryTab() {
    const openModal = document.querySelector('[id$="Modal"]:not(.hidden)');
    if (openModal) return;
    const input = document.getElementById('diaryNoteInput');
    if (!input) return;
    try {
      input.focus({ preventScroll: true });
    } catch (_) {
      input.focus();
    }
    const len = input.value.length;
    if (typeof input.setSelectionRange === 'function') {
      input.setSelectionRange(len, len);
    }
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.diary = {
    render: renderDiaryTab,
    afterRender: afterRenderDiaryTab,
    onInput,
    appendChip,
    handleSave
  };
})(window);
