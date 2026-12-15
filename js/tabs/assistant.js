/* ==========================================================================
   Tab 6: Ask Hisaab (Khata Sahayak Conversational Query Tab)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let chatMessages = [];

  function ensureWelcome() {
    if (chatMessages.length === 0) {
      const name = KK.store.state.farmerName || 'Kisan';
      chatMessages.push({
        role: 'bot',
        html: `
          <div class="bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-3.5 shadow-xs text-xs text-slate-700 space-y-1.5">
            <div class="font-extrabold text-kisan-800 text-sm">Namaste (${KK.ui.escapeHtml(name)})! 🙏</div>
            <p>Main aapke <strong>Kisan Khata</strong> ka live hisaab bata sakta hoon. Upar diye gaye buttons dabayein ya neeche apna sawaal likhein (jaise: <em>"Total munafa"</em>, <em>"Urea aur Diesel stock"</em>, ya kisi bhi fasal ka naam).</p>
          </div>
        `
      });
    }
  }

  function buildHisaabResponseCard(rawQuery) {
    const { store, ui } = KK;
    const q = rawQuery.toLowerCase();

    if (q.includes('urea') || q.includes('dap') || q.includes('diesel') || q.includes('store') || q.includes('godam stock')) {
      const s = store.state.store;
      const totalStoreVal = s.Urea.qty * s.Urea.avgCost + s.DAP.qty * s.DAP.avgCost + s.Diesel.qty * s.Diesel.avgCost;
      const khadExpenses = store.state.transactions
        .filter((t) => t.type === 'expense' && (t.category === 'Urea/Khad' || t.category === 'Diesel/Machinery'))
        .reduce((sum, t) => sum + t.amount, 0);

      return `
        <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <span class="font-extrabold text-slate-900 text-sm">🏚️ Godam Store & Fuel Hisaab</span>
            <span class="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-md">Live Stock</span>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div class="bg-slate-50 p-2 rounded-xl border border-slate-200">
              <div class="text-slate-500 font-bold">🧪 Urea</div>
              <div class="font-extrabold text-slate-900 text-sm">${s.Urea.qty} Bags</div>
              <div class="text-[10px] text-slate-500">₹${Math.round(s.Urea.avgCost)}/bag</div>
            </div>
            <div class="bg-slate-50 p-2 rounded-xl border border-slate-200">
              <div class="text-slate-500 font-bold">🟣 DAP</div>
              <div class="font-extrabold text-slate-900 text-sm">${s.DAP.qty} Bags</div>
              <div class="text-[10px] text-slate-500">₹${Math.round(s.DAP.avgCost)}/bag</div>
            </div>
            <div class="bg-slate-50 p-2 rounded-xl border border-slate-200">
              <div class="text-slate-500 font-bold">⛽ Diesel</div>
              <div class="font-extrabold text-slate-900 text-sm">${s.Diesel.qty} L</div>
              <div class="text-[10px] text-slate-500">₹${Math.round(s.Diesel.avgCost)}/L</div>
            </div>
          </div>
          <div class="bg-slate-900 text-white rounded-xl p-2.5 space-y-1">
            <div class="flex justify-between"><span class="text-slate-300">Godam Stock Value:</span><strong class="text-amber-300">${ui.formatINR(totalStoreVal)}</strong></div>
            <div class="flex justify-between"><span class="text-slate-300">Khet Mein Khad + Tractor Kharcha:</span><strong class="text-rose-300">${ui.formatINR(khadExpenses)}</strong></div>
          </div>
        </div>
      `;
    }

    if (q.includes('udhaar') || q.includes('udhar') || q.includes('baaki') || q.includes('vyapari') || q.includes('mandi')) {
      const pendingSales = store.state.transactions.filter((t) => t.type === 'sale' && t.pendingUdhaar > 0);
      const totalUdhaar = pendingSales.reduce((sum, t) => sum + t.pendingUdhaar, 0);

      return `
        <div class="bg-white border border-amber-300 rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
          <div class="flex items-center justify-between border-b border-amber-100 pb-2">
            <span class="font-extrabold text-amber-950 text-sm">⏳ Mandi Udhaar Summary</span>
            <span class="font-extrabold text-amber-800 text-sm">${ui.formatINR(totalUdhaar)}</span>
          </div>
          ${
            pendingSales.length === 0
              ? `<p class="text-emerald-700 font-bold">Sabhi Mandiyon se poora paisa aa chuka hai! Koi Udhaar baaki nahi hai.</p>`
              : pendingSales
                  .map((t) => {
                    const crop = store.getCropById(t.cropId);
                    return `
                      <div class="bg-amber-50 p-2.5 rounded-xl border border-amber-200 flex justify-between items-center gap-2">
                        <div>
                          <div class="font-extrabold text-slate-900">${ui.escapeHtml(t.buyer)}</div>
                          <div class="text-[11px] text-slate-600">${crop ? ui.escapeHtml(crop.hindiName) : ''} • ${ui.escapeHtml(t.date)}</div>
                        </div>
                        <div class="text-right">
                          <div class="font-extrabold text-amber-900">${ui.formatINR(t.pendingUdhaar)}</div>
                          <button onclick="KisanKhata.actions.settleUdhaar('${t.id}'); KisanKhata.tabs.assistant.ask('Kitna Mandi Udhaar baaki hai?')" class="text-[10px] font-extrabold text-kisan-700 underline">Receive Now</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      `;
    }

    const matchedCrop = store.state.crops.find(
      (c) => q.includes(c.name.toLowerCase()) || q.includes(c.hindiName.toLowerCase())
    );

    if (matchedCrop) {
      const m = store.getCropMetrics(matchedCrop.id);
      const catEntries = Object.entries(m.categoryBreakdown);

      return `
        <div class="bg-white border border-kisan-200 rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h4 class="font-extrabold text-slate-900 text-sm">${matchedCrop.icon} ${ui.escapeHtml(matchedCrop.name)} (${ui.escapeHtml(matchedCrop.hindiName)}) Hisaab</h4>
              <span class="text-[11px] text-slate-500">${ui.escapeHtml(matchedCrop.season)} • ${matchedCrop.bigha} Bigha</span>
            </div>
            <span class="px-2 py-1 rounded-lg font-extrabold ${m.netProfit >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
              ${m.netProfit >= 0 ? 'Munafa' : 'Lagat'}: ${ui.formatINR(m.netProfit)}
            </span>
          </div>
          <div class="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <div class="font-extrabold text-slate-700 mb-1">Lagat (Expense) Breakdown:</div>
            ${
              catEntries.length === 0
                ? '<div class="text-slate-400">Abhi koi kharcha nahi likha hai.</div>'
                : catEntries
                    .map(([cat, amt]) => `<div class="flex justify-between text-slate-700"><span>• ${ui.escapeHtml(cat)}:</span><strong>${ui.formatINR(amt)}</strong></div>`)
                    .join('')
            }
            <div class="border-t border-slate-200 pt-1 mt-1 flex justify-between font-extrabold text-rose-700">
              <span>Kul Lagat (Total Expense):</span>
              <span>${ui.formatINR(m.totalExpense)}</span>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="bg-amber-50 p-2 rounded-xl border border-amber-200">
              <span class="text-[10px] font-bold text-amber-900 block">Upaj & Godam Stock</span>
              <span class="font-extrabold text-slate-900">Sold: ${matchedCrop.soldQuintals} Qtl</span>
              <span class="block text-[11px] font-bold text-amber-800">Baaki: ${m.remainingStock} Qtl</span>
            </div>
            <div class="bg-kisan-50 p-2 rounded-xl border border-kisan-200">
              <span class="text-[10px] font-bold text-kisan-900 block">Mandi Kamai</span>
              <span class="font-extrabold text-kisan-800 text-sm">${ui.formatINR(m.totalRevenue)}</span>
              ${
                m.pendingUdhaar > 0
                  ? `<span class="block text-[10px] font-bold text-amber-800">Udhaar: ${ui.formatINR(m.pendingUdhaar)}</span>`
                  : `<span class="block text-[10px] text-kisan-700">Full Received</span>`
              }
            </div>
          </div>
        </div>
      `;
    }

    const allMetrics = store.state.crops.map((c) => store.getCropMetrics(c.id));
    const fySummary = store.getPeriodSummary('FY 2026-27', 'ALL');
    const totalExp = fySummary.sumKharcha;
    const totalRev = fySummary.sumKamai;
    const totalUdhaar = fySummary.sumUdhaar;
    const net = fySummary.netMunafa;

    return `
      <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div class="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-1.5">
          📊 Sampoorna Kheti Hisaab (${ui.escapeHtml(store.state.selectedPeriod)})
        </div>
        ${
          allMetrics.length === 0
            ? `<p class="text-slate-500">Abhi koi fasal ya khata entry nahi hai. Crops tab ya Record Entry se shuru karein.</p>`
            : `<div class="space-y-1.5">
                ${allMetrics
                  .map(
                    (m) => `
                    <div class="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span class="font-bold">${m.crop.icon} ${ui.escapeHtml(m.crop.hindiName)} (${m.remainingStock} Qtl stock)</span>
                      <span class="font-extrabold ${m.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}">${ui.formatINR(m.netProfit)}</span>
                    </div>
                  `
                  )
                  .join('')}
              </div>`
        }
        <div class="bg-slate-900 text-white p-2.5 rounded-xl space-y-1">
          <div class="flex justify-between"><span>Kul Kharcha:</span><strong class="text-rose-300">${ui.formatINR(totalExp)}</strong></div>
          <div class="flex justify-between"><span>Kul Bikri:</span><strong class="text-emerald-300">${ui.formatINR(totalRev)}</strong></div>
          <div class="flex justify-between"><span>Mandi Udhaar Baaki:</span><strong class="text-amber-300">${ui.formatINR(totalUdhaar)}</strong></div>
          <div class="flex justify-between border-t border-slate-700 pt-1"><span>Shuddh Munafa:</span><strong class="text-white text-sm">${ui.formatINR(net)}</strong></div>
        </div>
      </div>
    `;
  }

  function renderAssistantTab() {
    const { store, ui } = KK;
    ensureWelcome();
    const summary = store.getPeriodSummary();

    const headerHtml = ui.renderTabHeader({
      icon: '💬',
      title: 'Ask Hisaab (Khata Sahayak)',
      subtitle: 'Hindi ya Hinglish mein live farm hisaab poochein',
      actionsHtml: `
        <button onclick="KisanKhata.tabs.assistant.clear()" class="kk-btn kk-btn-sm kk-btn-ghost">Clear Chat</button>
      `
    });

    const kpisHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${ui.renderKpiCard({
          label: 'Scope Kharcha',
          sublabel: summary.period,
          value: ui.formatINR(summary.sumKharcha),
          tone: 'rose'
        })}
        ${ui.renderKpiCard({
          label: 'Scope Kamai',
          sublabel: summary.period,
          value: ui.formatINR(summary.sumKamai),
          tone: 'green'
        })}
        ${ui.renderKpiCard({
          label: 'Pending Udhaar',
          sublabel: summary.period,
          value: ui.formatINR(summary.sumUdhaar),
          tone: summary.sumUdhaar > 0 ? 'amber' : 'neutral'
        })}
      </div>
    `;

    const cropPrompts = store.state.crops
      .slice(0, 2)
      .map((c) => `${c.icon} ${c.hindiName} ka poora hisaab batao`);

    const prompts = [
      ...cropPrompts,
      '📊 Sampoorna kheti hisaab batao',
      '🧪 Urea aur Diesel ka stock aur kharcha',
      '⏳ Kitna Mandi Udhaar baaki hai?'
    ];

    return `
      <div class="space-y-4 animate-kk-panel">
        ${headerHtml}
        ${kpisHtml}

        <section class="kk-card overflow-hidden flex flex-col">
          <!-- Quick Prompt Chips -->
          <div class="p-3 bg-slate-50 border-b border-slate-200 flex gap-2 overflow-x-auto no-scrollbar">
            ${prompts
              .map(
                (p) => `
                <button onclick="KisanKhata.tabs.assistant.ask('${ui.escapeHtml(p.slice(2).trim())}')" class="kk-btn kk-btn-sm kk-btn-ghost whitespace-nowrap shrink-0 bg-white">
                  ${p}
                </button>
              `
              )
              .join('')}
          </div>

          <!-- Messages Feed -->
          <div id="assistantFeed" class="p-4 space-y-3.5 max-h-[52vh] min-h-[300px] overflow-y-auto bg-slate-50/40">
            ${chatMessages
              .map((msg) =>
                msg.role === 'user'
                  ? `<div class="flex justify-end animate-kk-fade"><div class="bg-kisan-700 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs font-bold max-w-[82%] shadow-xs">${ui.escapeHtml(msg.text)}</div></div>`
                  : `<div class="animate-kk-fade">${msg.html}</div>`
              )
              .join('')}
          </div>

          <!-- Input Bar -->
          <form onsubmit="KisanKhata.tabs.assistant.onSubmit(event)" class="p-3 bg-white border-t border-slate-200 flex gap-2">
            <input type="text" id="assistantInput" placeholder="Apna sawaal likhein... (e.g., Lahsun hisaab)" class="kk-input flex-1" />
            <button type="submit" class="kk-btn kk-btn-md kk-btn-primary">Poochein</button>
          </form>
        </section>
      </div>
    `;
  }

  function ask(queryText) {
    ensureWelcome();
    chatMessages.push({ role: 'user', text: queryText });
    chatMessages.push({ role: 'bot', html: buildHisaabResponseCard(queryText) });
    if (KK.store.state.activeTab === 'assistant') {
      KK.app.renderActiveTab();
      const feed = document.getElementById('assistantFeed');
      if (feed) feed.scrollTop = feed.scrollHeight;
    }
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.assistant = {
    render: renderAssistantTab,
    ask,
    clear() {
      chatMessages = [];
      ensureWelcome();
      KK.app.renderActiveTab();
    },
    onSubmit(e) {
      e.preventDefault();
      const input = document.getElementById('assistantInput');
      const q = input ? input.value.trim() : '';
      if (!q) return;
      input.value = '';
      ask(q);
    }
  };
})(window);
