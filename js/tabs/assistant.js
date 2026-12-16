/* ==========================================================================
   Tab 6: Ask Hisaab (Khata Sahayak Conversational Query Tab)
   Detects direct single-fact queries for concise 1-2 line replies with a
   "Poora Hisaab Dekhein →" expander, respects active season for farm summaries,
   prioritizes Godam input queries, and handles unadded crops gracefully.
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});
  let chatMessages = [];
  let pendingConfirmations = {};

  const KNOWN_CROPS = [
    { display: 'Soybean', en: 'Soybean', hi: 'Soybean', tokens: ['soybean', 'soyabean', 'soyabeen'] },
    { display: 'Lahsun', en: 'Garlic', hi: 'Lahsun', tokens: ['garlic', 'lahsun', 'lasun', 'lehsun', 'lahsan'] },
    { display: 'Gehun', en: 'Wheat', hi: 'Gehun', tokens: ['wheat', 'gehun', 'gehu', 'gahu', 'gehoo'] },
    { display: 'Makka', en: 'Maize', hi: 'Makka', tokens: ['maize', 'makka', 'makai', 'maka', 'corn', 'bhutta'] },
    { display: 'Pyaz', en: 'Onion', hi: 'Pyaz', tokens: ['onion', 'pyaz', 'pyaaz', 'kanda'] },
    { display: 'Chana', en: 'Chickpea', hi: 'Chana', tokens: ['chickpea', 'chana', 'channa'] },
    { display: 'Sarson', en: 'Mustard', hi: 'Sarson', tokens: ['mustard', 'sarson', 'sarso'] },
    { display: 'Aloo', en: 'Potato', hi: 'Aloo', tokens: ['potato', 'aloo', 'alu', 'batata'] },
    { display: 'Kapas', en: 'Cotton', hi: 'Kapas', tokens: ['cotton', 'kapas'] },
    { display: 'Moong', en: 'Moong', hi: 'Moong', tokens: ['moong'] },
    { display: 'Urad', en: 'Urad', hi: 'Urad', tokens: ['urad'] },
    { display: 'Dhan', en: 'Paddy', hi: 'Dhan', tokens: ['paddy', 'dhan', 'rice'] },
    { display: 'Mungfali', en: 'Groundnut', hi: 'Mungfali', tokens: ['groundnut', 'mungfali'] },
    { display: 'Masoor', en: 'Masoor', hi: 'Masoor', tokens: ['masoor'] },
    { display: 'Arhar', en: 'Arhar', hi: 'Arhar', tokens: ['arhar', 'toor'] },
    { display: 'Ganna', en: 'Sugarcane', hi: 'Ganna', tokens: ['sugarcane', 'ganna'] }
  ];

  const RELATED_CROP_ALIASES = [
    { phrase: 'soya badi', targets: ['soybean'] },
    { phrase: 'soyabadi', targets: ['soybean'] },
    { phrase: 'soyabeen', targets: ['soybean'] },
    { phrase: 'soyabean', targets: ['soybean'] },
    { phrase: 'soya', targets: ['soybean'] },
    { phrase: 'lasun', targets: ['lahsun', 'garlic'] },
    { phrase: 'lehsun', targets: ['lahsun', 'garlic'] },
    { phrase: 'lahsan', targets: ['lahsun', 'garlic'] },
    { phrase: 'garlik', targets: ['lahsun', 'garlic'] },
    { phrase: 'gehu', targets: ['gehun', 'wheat'] },
    { phrase: 'gahu', targets: ['gehun', 'wheat'] },
    { phrase: 'gehoo', targets: ['gehun', 'wheat'] },
    { phrase: 'makai', targets: ['makka', 'maize'] },
    { phrase: 'maka', targets: ['makka', 'maize'] },
    { phrase: 'bhutta', targets: ['makka', 'maize'] },
    { phrase: 'pyaaz', targets: ['pyaz', 'onion'] },
    { phrase: 'kanda', targets: ['pyaz', 'onion'] },
    { phrase: 'channa', targets: ['chana', 'chickpea'] },
    { phrase: 'sarso', targets: ['sarson', 'mustard'] },
    { phrase: 'batata', targets: ['aloo', 'potato'] }
  ];

  const QUERY_STOPWORDS = new Set([
    'ka', 'ki', 'ke', 'ko', 'me', 'mein', 'se', 'hai', 'hain', 'ho', 'hua', 'hui', 'di', 'de',
    'batao', 'dikhao', 'kitna', 'kitni', 'kya', 'baare', 'bare', 'poora', 'pura', 'hisaab',
    'hisab', 'baki', 'baaki', 'udhaar', 'udhar', 'kharcha', 'lagat', 'munafa', 'profit',
    'loss', 'nuksan', 'bikri', 'bech', 'becha', 'bechi', 'sold', 'bacha', 'bachi', 'stock',
    'godam', 'store', 'kheti', 'sampoorna', 'sampoorn', 'full', 'details', 'summary', 'total',
    'farm', 'crop', 'fasal', 'aur', 'urea', 'dap', 'diesel', 'khad', 'mazdoor', 'mazdoori',
    'bijli', 'dawai', 'seed', 'beej', 'input', 'value', 'spend', 'remaining', 'paisa',
    'mandi', 'vyapari', 'lena', 'dena', 'chuk', 'chuka', 'chuki', 'income', 'kamai', 'breakdown'
  ]);

  function tokenizeQuery(q) {
    return q
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const curr = [i];
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      prev = curr;
    }
    return prev[n];
  }

  function ensureWelcome() {
    if (chatMessages.length === 0) {
      const name = KK.store.state.farmerName || 'Kisan';
      chatMessages.push({
        role: 'bot',
        html: `
          <div class="bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-3.5 shadow-xs text-xs text-slate-700 space-y-1.5">
            <div class="font-extrabold text-kisan-800 text-sm">Namaste (${KK.ui.escapeHtml(name)})! 🙏</div>
            <p>Main aapke <strong>Kisan Khata</strong> ka live hisaab bata sakta hoon. Seedha sawaal poochein (jaise: <em>"Kitni soybean bech di hai"</em>, <em>"Urea aur Diesel ka stock aur kharcha"</em>) ya <strong>poora hisaab</strong> dekhein.</p>
          </div>
        `
      });
    }
  }

  function findExactCropMatch(q) {
    const crops = KK.store.state.crops || [];
    const tokens = tokenizeQuery(q);
    return (
      crops.find((c) => {
        const en = c.name.toLowerCase();
        const hi = c.hindiName.toLowerCase();
        return (
          tokens.includes(en) ||
          tokens.includes(hi) ||
          (en.includes(' ') && q.includes(en)) ||
          (hi.includes(' ') && q.includes(hi))
        );
      }) || null
    );
  }

  function findFuzzyCropMatch(q) {
    const crops = KK.store.state.crops || [];
    if (crops.length === 0) return null;

    const cleanQ = tokenizeQuery(q).join(' ');

    // 1. Check related / slang phrase mappings first (e.g., "soya badi" -> Soybean)
    for (const alias of RELATED_CROP_ALIASES) {
      const re = new RegExp(`(?:^|\\s)${alias.phrase}(?:\\s|$)`, 'i');
      if (re.test(cleanQ)) {
        const hit = crops.find(
          (c) =>
            alias.targets.includes(c.name.toLowerCase()) ||
            alias.targets.includes(c.hindiName.toLowerCase())
        );
        if (hit) return { crop: hit, matchedText: alias.phrase };
      }
    }

    // 2. Check fuzzy Levenshtein <= 2 or shared 4-letter prefix against active crops
    const candidateTokens = tokenizeQuery(q).filter((t) => !QUERY_STOPWORDS.has(t) && t.length >= 4);
    let bestMatch = null;
    let bestScore = Infinity;

    for (const tok of candidateTokens) {
      for (const c of crops) {
        const targets = [c.name.toLowerCase(), c.hindiName.toLowerCase()];
        for (const target of targets) {
          if (target.length < 4) continue;
          const dist = levenshtein(tok, target);
          const prefix4 = tok.slice(0, 4) === target.slice(0, 4) && Math.abs(tok.length - target.length) <= 4;
          if (dist <= 2 || prefix4) {
            const score = dist <= 2 ? dist : 2.5;
            if (score < bestScore) {
              bestScore = score;
              bestMatch = { crop: c, matchedText: tok };
            }
          }
        }
      }
    }

    return bestMatch;
  }

  function findUnknownMentionedCrop(q) {
    const tokens = tokenizeQuery(q);
    for (const known of KNOWN_CROPS) {
      if (known.tokens.some((tok) => tokens.includes(tok))) {
        return known;
      }
    }
    return null;
  }

  function renderFuzzyConfirmCard(rawQuery, fuzzyMatch) {
    const { ui } = KK;
    const { crop } = fuzzyMatch;
    const confirmId = 'cf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    pendingConfirmations[confirmId] = {
      rawQuery,
      cropId: crop.id
    };
    const label = crop.hindiName || crop.name;

    return `
      <div class="bg-white border border-kisan-200 rounded-2xl rounded-tl-sm p-3.5 shadow-sm space-y-3 text-xs">
        <div class="font-bold text-slate-900 leading-relaxed">
          🤔 Kya aap <strong>${crop.icon} ${ui.escapeHtml(label)}</strong> <span class="text-slate-500 font-semibold">(${ui.escapeHtml(crop.season)})</span> ke baare mein pooch rahe hain?
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            onclick="KisanKhata.tabs.assistant.confirmFuzzy('${confirmId}')"
            class="kk-btn kk-btn-sm kk-btn-primary">
            Haan, ${ui.escapeHtml(label)} ka dikhao ✓
          </button>
          <button
            type="button"
            onclick="KisanKhata.modals.openAddCrop()"
            class="kk-btn kk-btn-sm kk-btn-ghost">
            Nahi / Nayi Fasal Add Karein
          </button>
        </div>
      </div>
    `;
  }

  function renderUnknownCropCard(knownCrop) {
    const { ui } = KK;
    return `
      <div class="bg-white border border-amber-200 rounded-2xl rounded-tl-sm p-3.5 shadow-sm space-y-2.5 text-xs">
        <div class="font-bold text-slate-900">
          🌱 '<strong>${ui.escapeHtml(knownCrop.display)}</strong>' abhi aapke farm mein add nahi hai.
        </div>
        <div>
          <button
            type="button"
            onclick="KisanKhata.modals.openAddCrop({ en: '${ui.escapeHtml(knownCrop.en)}', hi: '${ui.escapeHtml(knownCrop.hi)}' })"
            class="kk-btn kk-btn-sm kk-btn-primary">
            + Nayi Fasal Add Karein
          </button>
        </div>
      </div>
    `;
  }

  function renderConciseReply(textHtml, detailQuery) {
    const { ui } = KK;
    return `
      <div class="bg-white border border-kisan-200 rounded-2xl rounded-tl-sm p-3.5 shadow-sm space-y-2 text-xs">
        <div class="text-slate-900 font-bold leading-relaxed">${textHtml}</div>
        <div class="pt-1.5 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onclick="KisanKhata.tabs.assistant.ask('${ui.escapeHtml(detailQuery)}')"
            class="text-[11px] font-extrabold text-kisan-700 hover:text-kisan-800 hover:underline">
            Poora Hisaab Dekhein →
          </button>
        </div>
      </div>
    `;
  }

  function renderDetailedStoreCard() {
    const { store, ui } = KK;
    const s = store.state.store;
    const period = store.state.selectedPeriod || 'Rabi 2026-27';
    const totals = store.getStoreTotals(period);
    const khadExpenses = store.state.transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          (t.category === 'Urea/Khad' || t.category === 'Diesel/Machinery') &&
          (period === 'FY 2026-27' || t.season === period)
      )
      .reduce((sum, t) => sum + t.amount, 0);

    return `
      <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div class="flex items-center justify-between border-b border-slate-100 pb-2">
          <span class="font-extrabold text-slate-900 text-sm">🏚️ Farm Input Store & Fuel Hisaab</span>
          <span class="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-md">${ui.escapeHtml(period)}</span>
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
        ${
          totals.seedItems.length > 0
            ? `<div class="flex flex-wrap gap-1.5">
                ${totals.seedItems
                  .map(
                    (it) =>
                      `<span class="bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold px-2 py-1 rounded-lg">${it.icon} ${ui.escapeHtml(it.name)}: ${it.qty} ${ui.escapeHtml(it.unit)}</span>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div class="bg-slate-900 text-white rounded-xl p-2.5 space-y-1">
          <div class="flex justify-between"><span class="text-slate-300">Total Bulk Spend (${ui.escapeHtml(period)}):</span><strong class="text-rose-300">${ui.formatINR(totals.totalInputSpend)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-300">Remaining Stock Value:</span><strong class="text-amber-300">${ui.formatINR(totals.inputValue)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-300">Khet Mein Khad + Tractor Lagat:</span><strong class="text-slate-200">${ui.formatINR(khadExpenses)}</strong></div>
        </div>
      </div>
    `;
  }

  function renderDetailedUdhaarCard(matchedCrop) {
    const { store, ui } = KK;
    let pendingSales = store.state.transactions.filter((t) => t.type === 'sale' && t.pendingUdhaar > 0);
    if (matchedCrop) {
      pendingSales = pendingSales.filter((t) => t.cropId === matchedCrop.id);
    }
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

  function renderDetailedCropCard(matchedCrop) {
    const { store, ui } = KK;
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

  function renderDetailedFarmCard() {
    const { store, ui } = KK;
    const activePeriod = store.state.selectedPeriod || 'Rabi 2026-27';
    const periodCrops = store.getCropsForPeriod(activePeriod);
    const periodMetrics = periodCrops.map((c) => store.getCropMetrics(c.id));
    const periodSummary = store.getPeriodSummary(activePeriod, 'ALL');
    const scopeTitle = activePeriod === 'FY 2026-27' ? 'Full Year FY 2026-27' : activePeriod;

    return `
      <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5 text-xs">
        <div class="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-1.5">
          📊 Sampoorna Kheti Hisaab (${ui.escapeHtml(scopeTitle)})
        </div>
        ${
          periodMetrics.length === 0
            ? `<p class="text-slate-500">Is season (${ui.escapeHtml(scopeTitle)}) mein abhi koi fasal add nahi hai.</p>`
            : `<div class="space-y-1.5">
                ${periodMetrics
                  .map((m) => {
                    const isProfit = m.netProfit >= 0;
                    const rightLabel = isProfit
                      ? `Munafa: +${ui.formatINR(m.netProfit)}`
                      : `Abhi Lagat: ${ui.formatINR(m.netProfit)}`;
                    return `
                      <div class="flex justify-between items-center gap-2 bg-slate-50 px-2.5 py-2 rounded-lg">
                        <div class="min-w-0">
                          <div class="font-bold text-slate-900">${m.crop.icon} ${ui.escapeHtml(m.crop.hindiName)} <span class="font-semibold text-slate-500">(${m.remainingStock} Qtl stock)</span></div>
                          <div class="text-[11px] text-slate-500 font-medium mt-0.5">Lagat: ${ui.formatINR(m.totalExpense)} • Bikri: ${ui.formatINR(m.totalRevenue)}</div>
                        </div>
                        <span class="font-extrabold tabular-nums shrink-0 ${isProfit ? 'text-emerald-700' : 'text-rose-700'}">${rightLabel}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
        <div class="bg-slate-900 text-white p-2.5 rounded-xl space-y-1">
          <div class="flex justify-between"><span>Kul Kharcha:</span><strong class="text-rose-300">${ui.formatINR(periodSummary.sumKharcha)}</strong></div>
          <div class="flex justify-between"><span>Kul Bikri:</span><strong class="text-emerald-300">${ui.formatINR(periodSummary.sumKamai)}</strong></div>
          <div class="flex justify-between"><span>Bikri Baaki (Lena Hai):</span><strong class="text-amber-300">${ui.formatINR(periodSummary.sumUdhaar)}</strong></div>
          <div class="flex justify-between border-t border-slate-700 pt-1"><span>Shuddh Munafa:</span><strong class="text-white text-sm">${ui.formatINR(periodSummary.netMunafa)}</strong></div>
        </div>
      </div>
    `;
  }

  function buildHisaabResponseCard(rawQuery, opts = {}) {
    const { store, ui } = KK;
    const q = rawQuery.toLowerCase();

    const matchedCrop = opts.forcedCrop || findExactCropMatch(q);
    const fuzzyMatch = !matchedCrop ? findFuzzyCropMatch(q) : null;
    const unknownCrop = !matchedCrop && !fuzzyMatch ? findUnknownMentionedCrop(q) : null;

    const wantsFullSummary =
      q.includes('poora hisaab') ||
      q.includes('pura hisaab') ||
      q.includes('poora hisab') ||
      q.includes('pura hisab') ||
      q.includes('full details') ||
      q.includes('full hisaab') ||
      q.includes('summary') ||
      q.includes('sampoorna') ||
      q.includes('sampoorn') ||
      q.includes('kheti hisaab') ||
      q.includes('breakdown') ||
      q.includes('poora store');

    // Check input store keywords BEFORE generic harvest 'stock' keywords
    const isStoreQuery =
      q.includes('urea') ||
      q.includes('dap') ||
      q.includes('diesel') ||
      q.includes('khad') ||
      q.includes('input') ||
      ((q.includes('godam') || q.includes('store')) && !matchedCrop && !fuzzyMatch && !unknownCrop);

    const isUdhaarQuery =
      q.includes('udhaar') ||
      q.includes('udhar') ||
      q.includes('baaki paisa') ||
      q.includes('lena baaki') ||
      q.includes('vyapari') ||
      (q.includes('mandi') && q.includes('baaki'));

    const isSoldQuery =
      q.includes('bech') ||
      q.includes('sold') ||
      q.includes('bik chuk') ||
      (q.includes('kitni') && q.includes('bikri')) ||
      (q.includes('kitna') && q.includes('bikri'));

    const isRemainingQuery =
      q.includes('bacha') ||
      q.includes('bachi') ||
      q.includes('remaining') ||
      q.includes('kitna stock') ||
      q.includes('baaki stock') ||
      q.includes('godam stock') ||
      (q.includes('stock') && !isSoldQuery);

    const isExpenseQuery =
      q.includes('kharcha') ||
      q.includes('lagat') ||
      q.includes('mazdoor') ||
      q.includes('expense') ||
      q.includes('spend');

    const isProfitQuery =
      q.includes('munafa') ||
      q.includes('profit') ||
      q.includes('nuksan') ||
      q.includes('loss') ||
      q.includes('kamai') ||
      q.includes('income');

    // 0. Fuzzy / Related crop match -> ask for confirmation before answering
    if (fuzzyMatch && !isStoreQuery) {
      return renderFuzzyConfirmCard(rawQuery, fuzzyMatch);
    }

    // 0b. Unknown / Unadded crop mentioned -> prompt user to add it instead of farm fallback
    if (unknownCrop && !isStoreQuery) {
      return renderUnknownCropCard(unknownCrop);
    }

    // 1. Input Store query ALWAYS takes priority over generic harvest stock / kharcha
    if (isStoreQuery) {
      if (wantsFullSummary) return renderDetailedStoreCard();
      const totals = store.getStoreTotals(store.state.selectedPeriod);
      const activeParts = totals.items
        .filter((it) => it.qty > 0)
        .map(
          (it) =>
            `${it.icon} <strong>${ui.escapeHtml(it.name)}:</strong> ${it.qty} ${ui.escapeHtml(it.name === 'Diesel' ? 'L' : it.unit)} remaining`
        );
      const stockText =
        activeParts.length > 0 ? activeParts.join(' • ') : '🏚️ Godam Input Store abhi khali hai (0 stock)';
      return renderConciseReply(
        `${stockText} <span class="font-semibold text-slate-600">• Value: ${ui.formatINR(totals.inputValue)} • Total Bulk Spend: ${ui.formatINR(totals.totalInputSpend)}</span>`,
        'Urea aur Diesel ka poora store hisaab'
      );
    }

    // 2. Full Summary Mode (Detailed Cards)
    if (wantsFullSummary) {
      if (isUdhaarQuery) return renderDetailedUdhaarCard(matchedCrop);
      if (matchedCrop) return renderDetailedCropCard(matchedCrop);
      return renderDetailedFarmCard();
    }

    // 3. Concise Direct-Fact Mode
    // 3a. Sold quantity query (searches across ALL seasons for named crop)
    if (isSoldQuery) {
      if (matchedCrop) {
        const m = store.getCropMetrics(matchedCrop.id);
        return renderConciseReply(
          `${matchedCrop.icon} <strong>${ui.escapeHtml(matchedCrop.name)}:</strong> ${matchedCrop.soldQuintals} Qtl bik chuka hai <span class="font-semibold text-slate-600">(Baaki Godam Stock: ${m.remainingStock} Qtl • Kul Kamai: ${ui.formatINR(m.totalRevenue)})</span>`,
          `${matchedCrop.hindiName} ka poora hisaab batao`
        );
      }
      const periodSummary = store.getPeriodSummary();
      const totalSold = periodSummary.crops.reduce((s, c) => s + (Number(c.soldQuintals) || 0), 0);
      const totalRem = periodSummary.crops.reduce(
        (s, c) => s + Math.max(0, c.harvestedQuintals - c.soldQuintals),
        0
      );
      return renderConciseReply(
        `🌾 Kul <strong>${+totalSold.toFixed(2)} Qtl</strong> bik chuka hai <span class="font-semibold text-slate-600">(Baaki Godam Stock: ${+totalRem.toFixed(2)} Qtl • Kul Kamai: ${ui.formatINR(periodSummary.sumKamai)})</span>`,
        'Sampoorna kheti hisaab batao'
      );
    }

    // 3b. Pending Udhaar / Baaki Paisa query
    if (isUdhaarQuery) {
      let pendingSales = store.state.transactions.filter((t) => t.type === 'sale' && t.pendingUdhaar > 0);
      if (matchedCrop) pendingSales = pendingSales.filter((t) => t.cropId === matchedCrop.id);
      const totalUdhaar = pendingSales.reduce((sum, t) => sum + t.pendingUdhaar, 0);
      const buyers = [...new Set(pendingSales.map((t) => t.buyer).filter(Boolean))].join(', ');

      if (totalUdhaar === 0) {
        return renderConciseReply(
          `✅ ${matchedCrop ? `${ui.escapeHtml(matchedCrop.hindiName)} mein ` : ''}Koi Udhaar baaki nahi hai — poora paisa mil chuka hai.`,
          matchedCrop ? `${matchedCrop.hindiName} ka poora hisaab batao` : 'Kitna Mandi Udhaar poora hisaab batao'
        );
      }
      return renderConciseReply(
        `⏳ <span class="text-amber-800">${ui.formatINR(totalUdhaar)} Udhaar baaki hai</span>${buyers ? ` — ${ui.escapeHtml(buyers)}` : ''}`,
        'Kitna Mandi Udhaar poora hisaab batao'
      );
    }

    // 3c. Remaining Harvest Stock query
    if (isRemainingQuery) {
      if (matchedCrop) {
        const m = store.getCropMetrics(matchedCrop.id);
        return renderConciseReply(
          `${matchedCrop.icon} <strong>${m.remainingStock} Qtl ${ui.escapeHtml(matchedCrop.name)}</strong> bacha hai <span class="font-semibold text-slate-600">(Sold: ${matchedCrop.soldQuintals} Qtl)</span>`,
          `${matchedCrop.hindiName} ka poora hisaab batao`
        );
      }
      const periodSummary = store.getPeriodSummary();
      const stockParts = periodSummary.crops.map((c) => {
        const rem = Math.max(0, +(c.harvestedQuintals - c.soldQuintals).toFixed(2));
        return `${c.icon} ${rem} Qtl ${ui.escapeHtml(c.hindiName)}`;
      });
      return renderConciseReply(
        stockParts.length > 0 ? `🏚️ Baaki Upaj Stock: ${stockParts.join(' • ')}` : '🏚️ Is season mein abhi koi harvest stock nahi hai.',
        'Sampoorna kheti hisaab batao'
      );
    }

    // 3d. Expense / Lagat query
    if (isExpenseQuery) {
      if (matchedCrop) {
        const m = store.getCropMetrics(matchedCrop.id);
        if (q.includes('mazdoor')) {
          const mazAmt = m.categoryBreakdown['Mazdoor'] || 0;
          return renderConciseReply(
            `${matchedCrop.icon} ${ui.escapeHtml(matchedCrop.hindiName)} Mazdoori: <span class="text-rose-700">${ui.formatINR(mazAmt)}</span> <span class="font-semibold text-slate-600">(Kul Lagat: ${ui.formatINR(m.totalExpense)})</span>`,
            `${matchedCrop.hindiName} ka poora hisaab batao`
          );
        }
        return renderConciseReply(
          `${matchedCrop.icon} ${ui.escapeHtml(matchedCrop.name)}: <span class="text-rose-700">${ui.formatINR(m.totalExpense)} Lagat</span>`,
          `${matchedCrop.hindiName} ka poora hisaab batao`
        );
      }
      const periodSummary = store.getPeriodSummary();
      return renderConciseReply(
        `💸 ${ui.escapeHtml(periodSummary.period)} Kul Kharcha: <span class="text-rose-700">${ui.formatINR(periodSummary.sumKharcha)}</span>`,
        'Sampoorna kheti hisaab batao'
      );
    }

    // 3e. Profit / Munafa query
    if (isProfitQuery) {
      if (matchedCrop) {
        const m = store.getCropMetrics(matchedCrop.id);
        const isPos = m.netProfit >= 0;
        return renderConciseReply(
          `${matchedCrop.icon} ${ui.escapeHtml(matchedCrop.name)}: <span class="${isPos ? 'text-emerald-700' : 'text-rose-700'}">${isPos ? 'Munafa' : 'Nuksan'} ${ui.formatINR(m.netProfit)}</span> <span class="font-semibold text-slate-600">(Kamai: ${ui.formatINR(m.totalRevenue)} • Lagat: ${ui.formatINR(m.totalExpense)})</span>`,
          `${matchedCrop.hindiName} ka poora hisaab batao`
        );
      }
      const periodSummary = store.getPeriodSummary();
      const isPos = periodSummary.netMunafa >= 0;
      return renderConciseReply(
        `📈 ${ui.escapeHtml(periodSummary.period)} ${isPos ? 'Shuddh Munafa' : 'Net Lagat'}: <span class="${isPos ? 'text-emerald-700' : 'text-rose-700'}">${ui.formatINR(periodSummary.netMunafa)}</span>`,
        'Sampoorna kheti hisaab batao'
      );
    }

    // 4. Default fallbacks
    if (matchedCrop) return renderDetailedCropCard(matchedCrop);
    return renderDetailedFarmCard();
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
            <input type="text" id="assistantInput" placeholder="Apna sawaal likhein... (e.g., Kitni soybean bech di hai)" class="kk-input flex-1" />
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
    confirmFuzzy(confirmId) {
      const pending = pendingConfirmations[confirmId];
      if (!pending) return;
      const crop = KK.store.getCropById(pending.cropId);
      if (!crop) return;
      const label = crop.hindiName || crop.name;
      chatMessages.push({ role: 'user', text: `Haan, ${label} ka dikhao ✓` });
      chatMessages.push({
        role: 'bot',
        html: buildHisaabResponseCard(pending.rawQuery, { forcedCrop: crop })
      });
      delete pendingConfirmations[confirmId];
      if (KK.store.state.activeTab === 'assistant') {
        KK.app.renderActiveTab();
        const feed = document.getElementById('assistantFeed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      }
    },
    clear() {
      chatMessages = [];
      pendingConfirmations = {};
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
