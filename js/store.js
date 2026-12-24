/* ==========================================================================
   Kisan Khata (FarmLedger) — State Store, Selectors & Mutations
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const CROP_ICON_MAP = {
    garlic: '🧄',
    lahsun: '🧄',
    wheat: '🌾',
    gehun: '🌾',
    soybean: '🌱',
    moong: '🌱',
    urad: '🌱',
    paddy: '🌾',
    dhan: '🌾',
    maize: '🌽',
    makka: '🌽',
    onion: '🧅',
    pyaz: '🧅',
    chickpea: '🫘',
    chana: '🫘',
    mustard: '🌼',
    sarson: '🌼',
    potato: '🥔',
    aloo: '🥔',
    cotton: '🌿',
    kapas: '🌿',
    groundnut: '🥜',
    mungfali: '🥜',
    sugarcane: '🎋',
    ganna: '🎋'
  };

  const CROP_ALIAS_MAP = {
    garlic: ['lahsun'],
    lahsun: ['garlic'],
    wheat: ['gehun', 'gehu'],
    gehun: ['wheat', 'gehu'],
    onion: ['pyaz', 'pyaj'],
    pyaz: ['onion', 'pyaj'],
    chickpea: ['chana'],
    chana: ['chickpea'],
    mustard: ['sarson', 'sarso'],
    sarson: ['mustard', 'sarso'],
    potato: ['aloo', 'alu'],
    aloo: ['potato', 'alu'],
    maize: ['makka'],
    makka: ['maize'],
    paddy: ['dhan', 'rice'],
    dhan: ['paddy', 'rice'],
    alsi: ['linseed', 'flax'],
    linseed: ['alsi', 'flax']
  };

  const CATEGORY_META = {
    Seed: { icon: '🌱', label: 'Beej' },
    Seeds: { icon: '🌱', label: 'Beej' },
    'Urea/Khad': { icon: '🧪', label: 'Khad' },
    Fertilizer: { icon: '🧪', label: 'Khad' },
    'Diesel/Machinery': { icon: '🚜', label: 'Tractor' },
    'Machinery / Tractor': { icon: '🚜', label: 'Tractor' },
    Diesel: { icon: '⛽', label: 'Diesel' },
    Mazdoor: { icon: '👷', label: 'Mazdoor' },
    'Labor (Mazdoor)': { icon: '👷', label: 'Mazdoor' },
    Bijli: { icon: '⚡', label: 'Bijli' },
    Electricity: { icon: '⚡', label: 'Bijli' },
    Dawai: { icon: '🧴', label: 'Dawai / Spray' },
    'Dawai / Spray': { icon: '🧴', label: 'Dawai / Spray' },
    'Old Lagat': { icon: '🏚️', label: 'Purana Kharcha' },
    'Other (Anya)': { icon: '📝', label: 'Anya' }
  };

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function getCropMatchTerms(crop) {
    const terms = new Set();
    if (!crop) return [];
    [crop.name, crop.hindiName].forEach((val) => {
      const clean = String(val || '').trim().toLowerCase();
      if (!clean) return;
      terms.add(clean);
      (CROP_ALIAS_MAP[clean] || []).forEach((alt) => terms.add(alt));
    });
    return Array.from(terms).sort((a, b) => b.length - a.length);
  }

  function textMatchesTerm(text, term) {
    const lower = String(text || '').toLowerCase();
    if (!lower || !term) return false;
    if (/^[a-z0-9\s]+$/.test(term)) {
      const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(term)}(?:$|[^a-z0-9])`, 'i');
      return re.test(lower);
    }
    return lower.includes(term);
  }

  function resolveCropIcon(name, hindiName, fallback = '🌿') {
    const cleanName = String(name || '').trim().toLowerCase();
    const cleanHindi = String(hindiName || '').trim().toLowerCase();
    return CROP_ICON_MAP[cleanName] || CROP_ICON_MAP[cleanHindi] || fallback;
  }

  function getCropStatus(crop) {
    if (!crop) return 'active';
    if (crop.status === 'harvested' || crop.status === 'destroyed' || crop.status === 'active') {
      return crop.status;
    }
    if ((Number(crop.bigha) || 0) === 0 && (Number(crop.harvestedQuintals) || 0) > 0) {
      return 'harvested';
    }
    return 'active';
  }

  function cloneDefault() {
    return JSON.parse(JSON.stringify(KK.DEFAULT_STATE));
  }

  function normalizeTransactionTitle(title) {
    if (!title || !title.includes('@')) return title;
    let out = String(title);
    out = out.replace(/Godam Purchase:\s*([\d.]+\s*Bags?\s+\w+)\s*@\s*₹([\d,]+(?:\.\d+)?)(?!\/)/gi, 'Godam Purchase: $1 (₹$2/Bag)');
    out = out.replace(/\s*@\s*₹([\d,]+(?:\.\d+)?)\/(\S+)/g, ' (₹$1/$2)');
    out = out.replace(/\s*@\s*₹([\d,]+(?:\.\d+)?)/g, ' × ₹$1');
    return out;
  }

  function normalizeStateTransactions(st) {
    if (!st) return st;
    if (Array.isArray(st.crops)) {
      st.crops.forEach((crop) => {
        if (crop) crop.status = getCropStatus(crop);
      });
    }
    if (Array.isArray(st.transactions)) {
      st.transactions.forEach((tx) => {
        if (tx && tx.title) tx.title = normalizeTransactionTitle(tx.title);
      });
    }
    const tabMap = {
      overview: 'diary',
      ledger: 'hisaab',
      crops: 'more',
      godam: 'more',
      entry: 'more',
      backup: 'more',
      assistant: 'more'
    };
    if (st.activeTab && tabMap[st.activeTab]) {
      if (['godam', 'entry', 'backup'].includes(st.activeTab)) {
        st.moreSubTab = st.activeTab;
      } else if (st.activeTab === 'crops') {
        st.moreSubTab = 'godam';
      }
      st.activeTab = tabMap[st.activeTab];
    } else if (!['diary', 'hisaab', 'more'].includes(st.activeTab)) {
      st.activeTab = 'diary';
    }
    if (!['godam', 'entry', 'backup'].includes(st.moreSubTab)) st.moreSubTab = 'godam';
    return st;
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(KK.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return normalizeStateTransactions(Object.assign(cloneDefault(), parsed));
      }
    } catch (err) {
      console.warn('Could not load saved state:', err);
    }
    return cloneDefault();
  }

  const store = {
    state: loadState(),

    save() {
      try {
        global.localStorage.setItem(KK.STORAGE_KEY, JSON.stringify(this.state));
      } catch (err) {
        console.warn('Could not persist state:', err);
      }
      if (KK.localDb && typeof KK.localDb.persistSnapshot === 'function') {
        KK.localDb.persistSnapshot(this.state);
      }
    },

    async hydrateFromIndexedDb() {
      if (!KK.localDb || typeof KK.localDb.loadSnapshot !== 'function') return false;
      const hasLocalStorage = Boolean(global.localStorage.getItem(KK.STORAGE_KEY));
      if (hasLocalStorage) {
        await KK.localDb.persistSnapshot(this.state);
        return false;
      }
      const idbSnap = await KK.localDb.loadSnapshot();
      if (!idbSnap) {
        await KK.localDb.persistSnapshot(this.state);
        return false;
      }
      this.state = normalizeStateTransactions(Object.assign(cloneDefault(), idbSnap));
      try {
        global.localStorage.setItem(KK.STORAGE_KEY, JSON.stringify(this.state));
      } catch (_) {}
      return true;
    },

    async restoreDecryptedSnapshot(decrypted) {
      const base = cloneDefault();
      this.state = normalizeStateTransactions(
        Object.assign(base, {
          farmerName: decrypted.farmerName || base.farmerName,
          totalLandBigha:
            decrypted.totalLandBigha !== undefined && decrypted.totalLandBigha !== null
              ? decrypted.totalLandBigha
              : base.totalLandBigha,
          store: decrypted.store || base.store,
          crops: Array.isArray(decrypted.crops) ? decrypted.crops : [],
          transactions: Array.isArray(decrypted.transactions) ? decrypted.transactions : []
        })
      );
      try {
        global.localStorage.setItem(KK.STORAGE_KEY, JSON.stringify(this.state));
      } catch (_) {}
      if (KK.localDb && typeof KK.localDb.persistSnapshot === 'function') {
        await KK.localDb.persistSnapshot(this.state);
      }
    },

    resetDemo() {
      try {
        global.localStorage.removeItem(KK.STORAGE_KEY);
      } catch (err) {
        console.warn('Could not clear state:', err);
      }
      this.state = cloneDefault();
      if (KK.localDb && typeof KK.localDb.clearAll === 'function') {
        KK.localDb.clearAll();
      }
      if (KK.sync && typeof KK.sync.clearSyncHistory === 'function') {
        KK.sync.clearSyncHistory();
      }
    },

    updateFarmProfile({ farmerName, totalLandBigha }) {
      if (typeof totalLandBigha === 'number' && Number.isFinite(totalLandBigha)) {
        const roundedLand = +totalLandBigha.toFixed(2);
        if (roundedLand < 0) {
          return { ok: false, error: 'Total Bigha 0 se kam nahi ho sakta.' };
        }
        const { lockedBigha } = this.getLandStats(this.state);
        if (roundedLand < lockedBigha) {
          return {
            ok: false,
            error: `Abhi ${lockedBigha} Bigha mein fasal lagi hai — total zameen ${lockedBigha} Bigha se kam nahi ho sakti.`
          };
        }
        this.state.totalLandBigha = roundedLand;
      }
      if (farmerName) this.state.farmerName = farmerName;
      this.save();
      return {
        ok: true,
        farmerName: this.state.farmerName,
        totalLandBigha: this.state.totalLandBigha
      };
    },

    getCropStatus(crop) {
      return getCropStatus(crop);
    },

    getActiveSeasonForWrite() {
      return !this.state.selectedPeriod || this.state.selectedPeriod === 'FY 2026-27'
        ? 'Rabi 2026-27'
        : this.state.selectedPeriod;
    },

    getCropsForPeriod(period = this.state.selectedPeriod) {
      if (period === 'FY 2026-27') return this.state.crops;
      return this.state.crops.filter((c) => c.season === period);
    },

    getActiveCropsForPeriod(period = this.state.selectedPeriod) {
      return this.getCropsForPeriod(period).filter((c) => getCropStatus(c) === 'active');
    },

    getFilteredCrops() {
      const periodCrops = this.getCropsForPeriod(this.state.selectedPeriod);
      if (this.state.selectedCropId === 'ALL') return periodCrops;
      return periodCrops.filter((c) => c.id === this.state.selectedCropId);
    },

    getCropById(cropId) {
      return this.state.crops.find((c) => c.id === cropId) || null;
    },

    getCategoryDisplayLabel(category) {
      const meta = CATEGORY_META[category];
      return (meta && meta.label) || category || 'Anya';
    },

    isFromStoreExpense(t) {
      if (!t || t.type !== 'expense') return false;
      if (typeof t.fromStore === 'boolean') return t.fromStore;
      return /from godam|store diesel/i.test(t.title || '');
    },

    isEntryLocked(tx) {
      if (!tx) return false;
      if (tx.isLocked === true) return true;
      if (tx.type === 'sale') return (Number(tx.netPayable) || 0) > 0;
      return (
        tx.amount !== null &&
        tx.amount !== undefined &&
        Number(tx.amount) > 0 &&
        tx.status !== 'pending_amount'
      );
    },

    getCropMetrics(cropId) {
      const crop = this.getCropById(cropId);
      if (!crop) return null;

      const txs = this.state.transactions.filter((t) => t.cropId === cropId);
      let totalExpense = 0;
      let directExpense = 0;
      let storeUsedExpense = 0;
      let totalRevenue = 0;
      let totalReceived = 0;
      let pendingUdhaar = 0;
      const categoryBreakdown = {};

      txs.forEach((t) => {
        if (t.type === 'expense') {
          const amt = Number(t.amount) || 0;
          totalExpense += amt;
          if (this.isFromStoreExpense(t)) {
            storeUsedExpense += amt;
          } else {
            directExpense += amt;
          }
          categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + amt;
        } else if (t.type === 'sale') {
          totalRevenue += Number(t.netPayable) || 0;
          totalReceived += Number(t.receivedAmount) || 0;
          pendingUdhaar += Number(t.pendingUdhaar) || 0;
        }
      });

      const remainingStock = Math.max(0, +(crop.harvestedQuintals - crop.soldQuintals).toFixed(2));
      const netProfit = totalRevenue - totalExpense;

      return {
        crop,
        totalExpense,
        directExpense,
        storeUsedExpense,
        totalRevenue,
        totalReceived,
        pendingUdhaar,
        remainingStock,
        netProfit,
        categoryBreakdown,
        txs
      };
    },

    getPeriodSummary(period = this.state.selectedPeriod, cropId = this.state.selectedCropId) {
      const periodCrops = this.getCropsForPeriod(period);
      const crops =
        cropId === 'ALL'
          ? periodCrops
          : periodCrops.filter((c) => c.id === cropId);

      let sumKharcha = 0;
      let sumKamai = 0;
      let sumUdhaar = 0;

      crops.forEach((c) => {
        const m = this.getCropMetrics(c.id);
        // Farm-wide Kul Kharcha counts direct field expenses + bulk store purchases (never double-counting Godam store usage).
        // Individual crop scope counts that crop's full Lagat (including inputs used from Godam).
        sumKharcha += cropId === 'ALL' ? m.directExpense : m.totalExpense;
        sumKamai += m.totalRevenue;
        sumUdhaar += m.pendingUdhaar;
      });

      let storePurchaseTotal = 0;
      let generalExpenseTotal = 0;
      if (cropId === 'ALL') {
        this.state.transactions
          .filter(
            (t) =>
              t.type === 'store_purchase' &&
              (period === 'FY 2026-27' || t.season === period)
          )
          .forEach((t) => {
            storePurchaseTotal += Number(t.amount) || 0;
          });

        this.state.transactions
          .filter(
            (t) =>
              t.type === 'expense' &&
              !t.cropId &&
              (period === 'FY 2026-27' || t.season === period)
          )
          .forEach((t) => {
            generalExpenseTotal += Number(t.amount) || 0;
          });

        sumKharcha += storePurchaseTotal + generalExpenseTotal;
      }

      return {
        period,
        crops,
        sumKharcha,
        sumKamai,
        sumUdhaar,
        storePurchaseTotal,
        generalExpenseTotal,
        netMunafa: sumKamai - sumKharcha
      };
    },

    getKulKharchaBreakdown(period = this.state.selectedPeriod, cropId = this.state.selectedCropId) {
      const periodCrops = this.getCropsForPeriod(period);
      const cropMap = new Map(periodCrops.map((c) => [c.id, c]));
      const allCrops = cropId === 'ALL';

      const items = [];
      let excludedStoreTransferCount = 0;
      let excludedStoreTransferTotal = 0;

      this.state.transactions.forEach((t) => {
        if (allCrops) {
          if (t.type === 'expense') {
            const isGeneral = !t.cropId;
            if (!isGeneral && !cropMap.has(t.cropId)) return;
            if (isGeneral && period !== 'FY 2026-27' && t.season !== period) return;
            if (t.amount === null || t.status === 'pending_amount') return;
            const amt = Number(t.amount) || 0;
            if (this.isFromStoreExpense(t)) {
              excludedStoreTransferCount += 1;
              excludedStoreTransferTotal += amt;
              return;
            }
            const crop = t.cropId ? cropMap.get(t.cropId) : null;
            items.push({
              tx: t,
              date: t.date || '',
              category: t.category || 'Other',
              description: t.title || '',
              targetLabel: crop
                ? `${crop.icon} ${crop.hindiName}`
                : `🌾 ${t.cropLabel || 'General / Common'}`,
              isGodamPurchase: false,
              amount: amt
            });
          } else if (t.type === 'store_purchase') {
            if (period !== 'FY 2026-27' && t.season !== period) return;
            items.push({
              tx: t,
              date: t.date || '',
              category: t.category || 'Urea/Khad',
              description: t.title || '',
              targetLabel: '🏚️ Godam Stock',
              isGodamPurchase: true,
              amount: Number(t.amount) || 0
            });
          }
        } else if (t.type === 'expense' && t.cropId === cropId && cropMap.has(t.cropId)) {
          if (t.amount === null || t.status === 'pending_amount') return;
          const crop = cropMap.get(t.cropId);
          items.push({
            tx: t,
            date: t.date || '',
            category: t.category || 'Other',
            description: t.title || '',
            targetLabel: crop ? `${crop.icon} ${crop.hindiName}` : 'Crop',
            isGodamPurchase: false,
            amount: Number(t.amount) || 0
          });
        }
      });

      const totalAmount = items.reduce((sum, it) => sum + it.amount, 0);
      const categoryMeta = CATEGORY_META;

      const catTotals = new Map();
      items.forEach((it) => {
        const key = it.category || 'Other';
        const meta = categoryMeta[key] || { icon: '💸', label: key };
        const cur = catTotals.get(key) || {
          key,
          icon: meta.icon,
          label: meta.label,
          total: 0,
          count: 0
        };
        cur.total += it.amount;
        cur.count += 1;
        catTotals.set(key, cur);
      });

      const categories = Array.from(catTotals.values()).sort(
        (a, b) => b.total - a.total || b.count - a.count || a.label.localeCompare(b.label)
      );

      const selectedCrop = !allCrops ? this.getCropById(cropId) : null;
      return {
        period,
        cropId,
        scopeLabel: `${period} • ${selectedCrop ? selectedCrop.hindiName : 'All Crops'}`,
        allCrops,
        categoryMeta,
        categories,
        items: [...items].reverse(),
        totalAmount,
        excludedStoreTransferCount,
        excludedStoreTransferTotal
      };
    },

    getCropKharchaBreakdown(cropId, period = this.state.selectedPeriod) {
      const crop = this.getCropById(cropId);
      if (!crop) return null;

      const terms = getCropMatchTerms(crop);
      const items = [];

      this.state.transactions.forEach((t) => {
        if (!t || t.type !== 'expense') return;
        if (period !== 'FY 2026-27' && t.season && t.season !== period) return;

        let matches = t.cropId === crop.id;
        if (!matches && !t.cropId) {
          const labelLower = String(t.cropLabel || '').trim().toLowerCase();
          matches =
            terms.includes(labelLower) ||
            terms.some((term) => textMatchesTerm(t.title, term));
        }
        if (!matches) return;

        const isPending =
          t.amount === null || t.amount === undefined || t.status === 'pending_amount';
        const amt = isPending ? 0 : Number(t.amount) || 0;

        items.push({
          tx: t,
          date: t.date || '',
          category: t.category || 'Other (Anya)',
          description: t.title || '',
          targetLabel: `${crop.icon || '🌾'} ${crop.hindiName || crop.name}`,
          isPending,
          amount: amt
        });
      });

      const totalAmount = items.reduce((sum, it) => sum + it.amount, 0);
      const pendingCount = items.filter((it) => it.isPending).length;

      const catTotals = new Map();
      items.forEach((it) => {
        const key = it.category || 'Other (Anya)';
        const meta = CATEGORY_META[key] || { icon: '💸', label: key };
        const cur = catTotals.get(key) || {
          key,
          icon: meta.icon,
          label: meta.label,
          total: 0,
          count: 0
        };
        cur.total += it.amount;
        cur.count += 1;
        catTotals.set(key, cur);
      });

      const categories = Array.from(catTotals.values()).sort(
        (a, b) => b.total - a.total || b.count - a.count || a.label.localeCompare(b.label)
      );

      const cropDisplayName =
        crop.hindiName && crop.hindiName.toLowerCase() !== crop.name.toLowerCase()
          ? `${crop.name} (${crop.hindiName})`
          : crop.name;

      return {
        crop,
        cropDisplayName,
        period,
        categoryMeta: CATEGORY_META,
        categories,
        items: [...items].reverse(),
        totalAmount,
        pendingCount
      };
    },

    getStoreTotals(period = this.state.selectedPeriod) {
      const s = this.state.store || {};
      const coreItems = [s.Urea, s.DAP, s.Diesel].filter(Boolean);
      const seedItems = Object.entries(s)
        .filter(([, it]) => it && it.kind === 'seed')
        .map(([key, it]) => Object.assign({ key }, it));
      const customItems = Object.entries(s)
        .filter(([, it]) => it && it.kind === 'custom')
        .map(([key, it]) => Object.assign({ key }, it));
      const items = [...coreItems, ...seedItems, ...customItems];
      const inputValue = items.reduce((acc, it) => acc + it.qty * it.avgCost, 0);

      const periodCrops = this.getCropsForPeriod(period);
      const totalHarvestRemaining = periodCrops.reduce(
        (acc, c) => acc + Math.max(0, c.harvestedQuintals - c.soldQuintals),
        0
      );

      const totalInputSpend = this.state.transactions
        .filter(
          (t) =>
            t.type === 'store_purchase' &&
            (period === 'FY 2026-27' || t.season === period)
        )
        .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);

      return {
        items,
        coreItems,
        seedItems,
        inputValue,
        totalInputSpend,
        periodCropsCount: periodCrops.length,
        totalHarvestRemaining: +totalHarvestRemaining.toFixed(2)
      };
    },

    getAllUdhaarItems() {
      const receivables = this.state.transactions.filter(
        (t) => t.type === 'sale' && t.pendingUdhaar > 0
      );
      const payables = this.state.transactions.filter(
        (t) => t.type === 'expense' && t.paymentStatus === 'Udhaar' && (Number(t.amount) || 0) > 0
      );
      const totalReceivable = receivables.reduce((s, t) => s + (Number(t.pendingUdhaar) || 0), 0);
      const totalPayable = payables.reduce((s, t) => s + (Number(t.amount) || 0), 0);
      return {
        receivables,
        payables,
        totalReceivable,
        totalPayable,
        count: receivables.length + payables.length
      };
    },

    getPendingAmountItems(period = this.state.selectedPeriod, cropId = this.state.selectedCropId) {
      return this.getTransactionsForScope(period, cropId).filter(
        (t) => t.type === 'expense' && (t.amount === null || t.amount === undefined || t.status === 'pending_amount')
      );
    },

    getTransactionsForScope(period = this.state.selectedPeriod, cropId = this.state.selectedCropId) {
      let txs = this.state.transactions.filter(
        (t) => period === 'FY 2026-27' || t.season === period
      );
      if (cropId !== 'ALL') {
        txs = txs.filter((t) => t.cropId === cropId);
      }
      return [...txs].reverse();
    },

    getLandStats(stateOrPeriod = this.state.selectedPeriod, excludeCropId = null) {
      const st =
        typeof stateOrPeriod === 'object' && stateOrPeriod !== null ? stateOrPeriod : this.state;
      const period =
        typeof stateOrPeriod === 'string'
          ? stateOrPeriod
          : st.selectedPeriod || 'Rabi 2026-27';
      const allCrops = Array.isArray(st.crops) ? st.crops : [];
      const activeCrops = allCrops.filter(
        (c) => getCropStatus(c) === 'active' && (!excludeCropId || c.id !== excludeCropId)
      );
      const periodActiveCrops =
        period === 'FY 2026-27' ? activeCrops : activeCrops.filter((c) => c.season === period);

      const totalBigha = Math.max(0, +(Number(st.totalLandBigha) || 0).toFixed(2));
      const lockedBigha = +activeCrops
        .reduce((sum, c) => sum + (Number(c.bigha) || 0), 0)
        .toFixed(2);
      const periodAllocated = +periodActiveCrops
        .reduce((sum, c) => sum + (Number(c.bigha) || 0), 0)
        .toFixed(2);
      const otherSeasonLockedBigha = Math.max(0, +(lockedBigha - periodAllocated).toFixed(2));
      const availableBigha = Math.max(0, +(totalBigha - lockedBigha).toFixed(2));

      return {
        period,
        activeCrops,
        periodCrops: periodActiveCrops,
        totalBigha,
        totalLand: totalBigha,
        lockedBigha,
        allocated: lockedBigha,
        periodAllocated,
        otherSeasonLockedBigha,
        availableBigha,
        unallocated: availableBigha
      };
    },

    // --- Mutations ---
    setPeriod(period) {
      this.state.selectedPeriod = period;
      this.state.selectedCropId = 'ALL';
      this.save();
    },

    setCropFilter(cropId) {
      this.state.selectedCropId = cropId;
      this.save();
    },

    getAvailableBigha(season, excludeCropId = null) {
      const stats = this.getLandStats(season, excludeCropId);
      return {
        totalLand: stats.totalBigha,
        totalBigha: stats.totalBigha,
        usedByOthers: stats.lockedBigha,
        lockedBigha: stats.lockedBigha,
        available: stats.availableBigha,
        availableBigha: stats.availableBigha
      };
    },

    validateCropInput({ name, hindiName, season, bigha }, excludeCropId = null) {
      const cleanName = String(name || '').trim();
      const cleanHindi = String(hindiName || cleanName).trim();
      const cleanSeason = String(season || '').trim();
      const parsedBigha = +Number(bigha).toFixed(2);

      if (!cleanName) {
        return { ok: false, error: 'Please enter the crop name.' };
      }
      if (!cleanSeason) {
        return { ok: false, error: 'Please select a valid season.' };
      }
      if (!Number.isFinite(parsedBigha) || parsedBigha < 0.5) {
        return { ok: false, error: 'Fasal ke liye kam se kam 0.5 Bigha zameen chunein.' };
      }

      const land = this.getLandStats(cleanSeason, excludeCropId);
      if (land.totalBigha <= 0) {
        return {
          ok: false,
          error: 'Pehle Total Farm Bigha set karein (abhi Total: 0 Bigha hai).'
        };
      }
      if (parsedBigha > land.availableBigha) {
        return {
          ok: false,
          error:
            land.availableBigha < 0.5
              ? 'Khali zameen nahi bachi hai. Pehle Total Bigha badhayein.'
              : `Sirf ${land.availableBigha} Bigha khali zameen bachi hai (Total: ${land.totalBigha} Bigha).`
        };
      }

      return {
        ok: true,
        cleanName,
        cleanHindi,
        cleanSeason,
        parsedBigha
      };
    },

    addCrop({ name, hindiName, season, bigha }) {
      const check = this.validateCropInput({ name, hindiName, season, bigha });
      if (!check.ok) return check;

      const palette = ['#059669', '#ea580c', '#4f46e5', '#db2777', '#0891b2'];
      const newCrop = {
        id: 'crop_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: check.cleanName,
        hindiName: check.cleanHindi,
        icon: resolveCropIcon(check.cleanName, check.cleanHindi, '🌿'),
        season: check.cleanSeason,
        bigha: check.parsedBigha,
        status: 'active',
        harvestedQuintals: 0,
        soldQuintals: 0,
        color: palette[this.state.crops.length % palette.length]
      };

      this.state.crops.push(newCrop);
      this.state.selectedPeriod = newCrop.season;
      this.state.selectedCropId = 'ALL';
      this.save();
      return { ok: true, crop: newCrop };
    },

    updateCrop(cropId, { name, hindiName, season, bigha }) {
      const crop = this.getCropById(cropId);
      if (!crop) return { ok: false, error: 'Crop not found.' };

      const check = this.validateCropInput({ name, hindiName, season, bigha }, crop.id);
      if (!check.ok) return check;

      const prevSeason = crop.season;
      crop.name = check.cleanName;
      crop.hindiName = check.cleanHindi;
      crop.icon = resolveCropIcon(check.cleanName, check.cleanHindi, crop.icon || '🌿');
      crop.season = check.cleanSeason;
      crop.bigha = check.parsedBigha;

      if (prevSeason !== crop.season) {
        this.state.transactions.forEach((tx) => {
          if (tx.cropId === crop.id) tx.season = crop.season;
        });
        if (this.state.selectedPeriod !== 'FY 2026-27') {
          this.state.selectedPeriod = crop.season;
        }
      }

      this.save();
      return { ok: true, crop };
    },

    processCropHarvest(cropId, { qty = 0, unit = 'qtl', destination = 'godam', complete = false } = {}) {
      const crop = this.getCropById(cropId);
      if (!crop) return { ok: false, error: 'Fasal nahi mili.' };

      const normalizedUnit = unit === 'kg' ? 'kg' : 'qtl';
      const normalizedDest = destination === 'mandi_direct' ? 'mandi_direct' : 'godam';

      if (normalizedDest === 'mandi_direct') {
        crop.status = 'harvested';
        crop.harvestDestination = 'mandi_direct';
        crop.weightPending = true;
        crop.harvestedAt =
          KK.ui && typeof KK.ui.getTodayFormatted === 'function' ? KK.ui.getTodayFormatted() : '';
        this.save();
        return { ok: true, crop, qty: 0, addedQtl: 0, unit: normalizedUnit, destination: normalizedDest };
      }

      const parsedQty = parseFloat(qty) || 0;
      if (parsedQty <= 0) {
        return { ok: false, error: 'Kitna nikla sahi matra darj karein.' };
      }

      const addedQtl =
        normalizedUnit === 'kg' ? +(parsedQty / 100).toFixed(4) : +parsedQty.toFixed(4);
      crop.harvestedQuintals = +((Number(crop.harvestedQuintals) || 0) + addedQtl).toFixed(4);
      crop.harvestUnit = normalizedUnit;
      crop.harvestQtyRaw = parsedQty;
      crop.harvestDestination = 'godam';
      crop.weightPending = false;
      if (complete) {
        crop.status = 'harvested';
        crop.harvestedAt =
          KK.ui && typeof KK.ui.getTodayFormatted === 'function' ? KK.ui.getTodayFormatted() : '';
      }
      this.save();
      return {
        ok: true,
        crop,
        qty: parsedQty,
        addedQtl,
        unit: normalizedUnit,
        destination: normalizedDest
      };
    },

    addHarvest(cropId, qtyOrOpts, unit = 'qtl') {
      const opts =
        qtyOrOpts && typeof qtyOrOpts === 'object'
          ? qtyOrOpts
          : { qty: qtyOrOpts, unit, destination: 'godam', complete: false };
      return this.processCropHarvest(cropId, opts);
    },

    markCropHarvested(cropId, qtyOrOpts = 0, unit = 'qtl') {
      const opts =
        qtyOrOpts && typeof qtyOrOpts === 'object'
          ? Object.assign({ complete: true }, qtyOrOpts)
          : { qty: qtyOrOpts, unit, destination: 'godam', complete: true };
      return this.processCropHarvest(cropId, opts);
    },

    markCropDestroyed(cropId, reason = '') {
      const crop = this.getCropById(cropId);
      if (!crop) return { ok: false, error: 'Fasal nahi mili.' };
      const m = this.getCropMetrics(crop.id);
      const totalLoss = m ? Math.max(0, Math.round(Number(m.totalExpense) || 0)) : 0;
      crop.status = 'destroyed';
      crop.destroyReason = String(reason || '').trim();
      crop.destroyedAt = new Date().toISOString();
      crop.totalExpenseLoss = totalLoss;
      this.save();
      return { ok: true, crop };
    },

    deleteCrop(cropId) {
      const crop = this.getCropById(cropId);
      if (!crop) return { ok: false, error: 'Fasal nahi mili.' };
      if (getCropStatus(crop) === 'active') {
        return {
          ok: false,
          error: "Fasal ko hatane se pehle 'Upaj Ho Gayi' ya 'Destroy' mark karein."
        };
      }
      const fallbackLabel = crop.hindiName || crop.name || 'Purani Fasal';
      this.state.transactions.forEach((tx) => {
        if (tx.cropId === crop.id) {
          tx.cropLabel = tx.cropLabel || fallbackLabel;
          tx.cropId = null;
        }
      });
      this.state.crops = this.state.crops.filter((c) => c.id !== crop.id);
      if (this.state.selectedCropId === crop.id) {
        this.state.selectedCropId = 'ALL';
      }
      this.save();
      return { ok: true, crop };
    },

    getCustomGodamCategories() {
      if (!Array.isArray(this.state.customGodamCategories)) {
        this.state.customGodamCategories = [];
      }
      return this.state.customGodamCategories;
    },

    addCustomGodamCategory(label) {
      const clean = String(label || '').replace(/\s+/g, ' ').trim();
      if (!clean) {
        return { ok: false, error: 'Kripya category ka naam likhein.' };
      }
      const list = this.getCustomGodamCategories();
      const lower = clean.toLowerCase();
      const reserved = ['seed', 'seed (beej)', 'beej', 'urea / khad', 'tractor/diesel', 'dawai / spray'];
      if (reserved.includes(lower) || list.some((c) => String(c.label || '').toLowerCase() === lower)) {
        return { ok: false, error: 'Yeh category pehle se maujood hai.' };
      }
      const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'cat';
      const newCat = {
        id: `custom_cat_${slug}_${Date.now().toString(36).slice(-4)}`,
        label: clean
      };
      list.push(newCat);
      this.save();
      return { ok: true, category: newCat };
    },

    recordStorePurchase({ itemKey, itemName, unit, kind, customCategory, qty, rate, season, date, createdAt }) {
      if (qty <= 0 || rate <= 0) {
        return { ok: false, error: 'Enter valid quantity and rate.' };
      }

      let resolvedKey = itemKey;
      let item = resolvedKey ? this.state.store[resolvedKey] : null;

      if (!item && kind === 'seed') {
        const cleanName = String(itemName || '').trim();
        if (!cleanName) {
          return { ok: false, error: 'Please enter a Seed name.' };
        }
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        resolvedKey = `seed_${slug || Date.now()}`;
        item = this.state.store[resolvedKey];
        if (!item) {
          item = {
            key: resolvedKey,
            name: cleanName,
            kind: 'seed',
            unit: unit || 'kg',
            qty: 0,
            avgCost: 0,
            icon: '🌱',
            lowThreshold: 5
          };
          this.state.store[resolvedKey] = item;
        } else if (unit && item.unit !== unit) {
          item.unit = unit;
        }
      } else if (!item && kind === 'custom') {
        const cleanName = String(itemName || customCategory || '').trim();
        if (!cleanName) {
          return { ok: false, error: 'Please enter an Item name.' };
        }
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        resolvedKey = `custom_${slug || Date.now()}`;
        item = this.state.store[resolvedKey];
        if (!item) {
          item = {
            key: resolvedKey,
            name: cleanName,
            kind: 'custom',
            customCategory: String(customCategory || cleanName).trim(),
            unit: unit || 'Piece',
            qty: 0,
            avgCost: 0,
            icon: '📦',
            lowThreshold: 1
          };
          this.state.store[resolvedKey] = item;
        } else if (unit && item.unit !== unit) {
          item.unit = unit;
        }
      }

      if (!item) {
        return { ok: false, error: 'Unknown store item.' };
      }

      const newTotalValue = item.qty * item.avgCost + qty * rate;
      item.qty = +(item.qty + qty).toFixed(2);
      item.avgCost = +(newTotalValue / item.qty).toFixed(2);

      const category =
        item.kind === 'seed'
          ? 'Seed'
          : item.kind === 'custom'
          ? item.customCategory || customCategory || 'Other (Anya)'
          : resolvedKey === 'Diesel'
          ? 'Diesel/Machinery'
          : 'Urea/Khad';
      const unitLabel =
        item.kind === 'seed' || item.kind === 'custom'
          ? `${qty} ${item.unit} ${item.name} (₹${rate}/${item.unit})`
          : resolvedKey === 'Diesel'
          ? `${qty}L Diesel (₹${rate}/L)`
          : `${qty} Bags ${resolvedKey} (₹${rate}/Bag)`;

      this.state.transactions.push({
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        type: 'store_purchase',
        season,
        cropId: null,
        category,
        storeItemKey: resolvedKey,
        storeQty: qty,
        storeRate: rate,
        title: `Godam Purchase: ${unitLabel}`,
        amount: Math.round(qty * rate),
        isLocked: Math.round(qty * rate) > 0,
        date,
        createdAt: createdAt || new Date().toISOString(),
        paymentStatus: 'Paid'
      });
      this.save();
      return { ok: true, itemKey: resolvedKey, item, qty };
    },

    recordFieldExpense({
      category,
      title,
      amount,
      paymentStatus,
      cropId,
      splitAcrossBigha,
      season,
      date,
      createdAt,
      storeDeduction,
      allowZero = false
    }) {
      if (Number.isNaN(Number(amount)) || amount < 0 || (!allowZero && amount <= 0)) {
        return { ok: false, error: 'Please enter a valid amount greater than ₹0' };
      }

      if (storeDeduction) {
        const { itemKey, qty } = storeDeduction;
        const item = this.state.store[itemKey];
        if (!item || qty > item.qty) {
          return {
            ok: false,
            error: `Not enough ${itemKey} in Godam! Only ${item ? item.qty : 0} ${item ? item.unit : ''} left.`
          };
        }
        item.qty = +(item.qty - qty).toFixed(2);
      }

      const txCreatedAt = createdAt || new Date().toISOString();

      if (splitAcrossBigha) {
        const crops = this.getActiveCropsForPeriod(season);
        const totalBigha = crops.reduce((acc, c) => acc + c.bigha, 0);
        if (totalBigha <= 0) {
          return { ok: false, error: 'Abhi koi chalu fasal nahi hai jismein kharcha baanta jaye.' };
        }
        crops.forEach((c, idx) => {
          const ratio = c.bigha / totalBigha;
          const shareAmt = Math.round(amount * ratio);
          if (shareAmt > 0) {
            this.state.transactions.push({
              id: 'tx_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 5),
              type: 'expense',
              fromStore: Boolean(storeDeduction),
              storeItemKey: storeDeduction ? storeDeduction.itemKey : undefined,
              storeQty: storeDeduction ? +(storeDeduction.qty * ratio).toFixed(2) : undefined,
              season: c.season,
              cropId: c.id,
              category,
              title: `${title} (${c.bigha}/${totalBigha} Bigha Split)`,
              amount: shareAmt,
              isLocked: shareAmt > 0,
              date,
              createdAt: txCreatedAt,
              paymentStatus
            });
          }
        });
        this.save();
        return { ok: true, splitCount: crops.length, amount };
      }

      const resolvedCropId = cropId && cropId !== '__GENERAL__' ? cropId : null;
      const crop = resolvedCropId ? this.getCropById(resolvedCropId) : null;
      if (crop && getCropStatus(crop) !== 'active') {
        return {
          ok: false,
          error: 'Yeh fasal khatam ho chuki hai. Chalu fasal ya General / Aam Kharcha chunein.'
        };
      }
      const roundedAmt = Math.round(amount);
      this.state.transactions.push({
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        type: 'expense',
        fromStore: Boolean(storeDeduction),
        storeItemKey: storeDeduction ? storeDeduction.itemKey : undefined,
        storeQty: storeDeduction ? storeDeduction.qty : undefined,
        season: crop ? crop.season : season,
        cropId: crop ? crop.id : null,
        cropLabel: crop ? crop.hindiName || crop.name : 'General / Aam Kharcha',
        category,
        title,
        amount: roundedAmt,
        isLocked: roundedAmt > 0,
        date,
        createdAt: txCreatedAt,
        paymentStatus
      });
      this.save();
      return { ok: true, crop, amount };
    },

    recordPendingSeedExpense({ cropId, season, cropLabel, date, createdAt }) {
      const crop = cropId ? this.getCropById(cropId) : null;
      const resolvedLabel = crop ? crop.hindiName || crop.name : cropLabel || 'Fasal';
      const resolvedSeason = crop ? crop.season : season || this.getActiveSeasonForWrite();
      const todayStr =
        date ||
        (KK.ui && typeof KK.ui.getTodayFormatted === 'function' ? KK.ui.getTodayFormatted() : '');
      const tx = {
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        type: 'expense',
        seedSource: 'later',
        season: resolvedSeason,
        cropId: crop ? crop.id : null,
        cropLabel: resolvedLabel,
        category: 'Seed',
        title: 'Market Purchase / Beej (Payment Pending)',
        amount: null,
        status: 'pending_amount',
        isLocked: false,
        date: todayStr,
        paymentStatus: 'Paid',
        createdAt: createdAt || new Date().toISOString()
      };
      this.state.transactions.push(tx);
      this.save();
      return { ok: true, tx };
    },

    recordBikri({ cropId, qty, rate, deductions, received, buyer, date, createdAt }) {
      const m = this.getCropMetrics(cropId);
      if (!m || qty <= 0 || rate <= 0) {
        return { ok: false, error: 'Please enter valid Quintals and Mandi Rate' };
      }
      if (m.crop.weightPending) {
        m.crop.harvestedQuintals = +((Number(m.crop.harvestedQuintals) || 0) + qty).toFixed(4);
        m.crop.weightPending = false;
      } else if (qty > m.remainingStock) {
        return {
          ok: false,
          error: `Only ${m.remainingStock} Quintals available in Godam! Record harvest first if needed.`
        };
      }

      const gross = Math.round(qty * rate);
      const net = Math.max(0, Math.round(gross - deductions));
      const udhaar = Math.max(0, Math.round(net - received));

      m.crop.soldQuintals = +((Number(m.crop.soldQuintals) || 0) + qty).toFixed(4);
      this.state.transactions.push({
        id: 'tx_' + Date.now(),
        type: 'sale',
        season: m.crop.season,
        cropId: m.crop.id,
        title: `Mandi Bikri - ${qty} Qtl (₹${rate.toLocaleString('en-IN')}/Qtl)`,
        qtyQuintals: qty,
        ratePerQuintal: rate,
        grossAmount: gross,
        deductions,
        netPayable: net,
        receivedAmount: received,
        pendingUdhaar: udhaar,
        buyer: buyer || 'Local Mandi Vyapari',
        date,
        createdAt: createdAt || new Date().toISOString()
      });
      this.save();
      return { ok: true, net, received, udhaar };
    },

    recordOldStock({ choice, newCropEn, newCropHi, newCropSeason, qty, pastCost, date, createdAt }) {
      if (qty <= 0) {
        return { ok: false, error: 'Please enter Opening Stock in Quintals' };
      }
      let targetCrop = null;
      if (choice === '__NEW__') {
        if (!newCropEn || !newCropHi) {
          return { ok: false, error: 'Please enter both English and Hindi crop names' };
        }
        targetCrop = {
          id: 'crop_' + Date.now(),
          name: newCropEn,
          hindiName: newCropHi,
          icon: '🌾',
          season: newCropSeason,
          bigha: 0,
          status: 'harvested',
          harvestedQuintals: qty,
          soldQuintals: 0,
          color: '#0d9488'
        };
        this.state.crops.push(targetCrop);
      } else {
        targetCrop = this.getCropById(choice);
        if (targetCrop) {
          targetCrop.harvestedQuintals = +(targetCrop.harvestedQuintals + qty).toFixed(2);
        }
      }

      if (targetCrop && pastCost > 0) {
        this.state.transactions.push({
          id: 'tx_' + Date.now(),
          type: 'expense',
          season: targetCrop.season,
          cropId: targetCrop.id,
          category: 'Old Lagat',
          title: 'Opening Past Lagat (Mid-Season Onboarding)',
          amount: Math.round(pastCost),
          date,
          createdAt: createdAt || new Date().toISOString(),
          paymentStatus: 'Paid'
        });
      }
      this.save();
      return { ok: true, crop: targetCrop, qty };
    },

    settleUdhaarTx(txId, mode = 'Cash') {
      const tx = this.state.transactions.find((t) => t.id === txId);
      if (!tx) return null;
      const amt = Math.max(0, Number(tx.pendingUdhaar) || 0);
      if (amt <= 0) return { amt: 0, buyer: tx.buyer };
      const res = this.recordSaleVasooli({ txId, amount: amt, mode });
      if (!res.ok) return null;
      return { amt, buyer: tx.buyer };
    },

    recordSaleVasooli({ txId, amount, mode = '', date, createdAt }) {
      const tx = this.state.transactions.find((t) => t.id === txId && t.type === 'sale');
      if (!tx) return { ok: false, error: 'Sale entry not found.' };
      const remaining = Math.max(0, Number(tx.pendingUdhaar) || 0);
      if (remaining <= 0) {
        return { ok: false, error: 'Yeh bikri pehle hi poori mil chuki hai.' };
      }
      const parsed = Math.round(Number(amount) || 0);
      if (parsed <= 0) {
        return { ok: false, error: 'Kam se kam ₹1 daalein.' };
      }
      if (parsed > remaining) {
        return {
          ok: false,
          error: `Remaining Baaki sirf ₹${remaining.toLocaleString('en-IN')} hai.`
        };
      }
      const nowIso = createdAt || new Date().toISOString();
      const todayStr =
        date ||
        (KK.ui && typeof KK.ui.getTodayFormatted === 'function'
          ? KK.ui.getTodayFormatted()
          : '');
      tx.receivedAmount = Math.round((Number(tx.receivedAmount) || 0) + parsed);
      tx.pendingUdhaar = Math.max(0, Math.round(remaining - parsed));
      if (!Array.isArray(tx.vasooliHistory)) {
        tx.vasooliHistory = [];
      }
      const entry = {
        amount: parsed,
        date: todayStr,
        createdAt: nowIso
      };
      if (mode) entry.mode = mode;
      tx.vasooliHistory.push(entry);
      if (tx.pendingUdhaar === 0) {
        tx.vasooliStatus = 'Paid / Poora Mila';
      }
      this.save();
      return {
        ok: true,
        tx,
        paid: parsed,
        remaining: tx.pendingUdhaar,
        isFullySettled: tx.pendingUdhaar === 0
      };
    },

    markExpensePaid(txId) {
      const tx = this.state.transactions.find((t) => t.id === txId);
      if (!tx) return null;
      tx.paymentStatus = 'Paid';
      this.save();
      return { amt: tx.amount, title: tx.title };
    },

    getTransactionById(txId) {
      return this.state.transactions.find((t) => t.id === txId) || null;
    },

    resolveStoreMeta(tx) {
      if (!tx) return null;
      if (tx.storeItemKey && tx.storeQty > 0 && this.state.store[tx.storeItemKey]) {
        return { itemKey: tx.storeItemKey, qty: tx.storeQty };
      }

      const title = tx.title || '';
      if (tx.type === 'store_purchase') {
        const dieselMatch = title.match(/Godam Purchase:\s*([\d.]+)L\s*Diesel/i);
        if (dieselMatch && this.state.store.Diesel) {
          return { itemKey: 'Diesel', qty: parseFloat(dieselMatch[1]) || 0 };
        }
        const bagMatch = title.match(/Godam Purchase:\s*([\d.]+)\s*Bags?\s+(\w+)/i);
        if (bagMatch && this.state.store[bagMatch[2]]) {
          return { itemKey: bagMatch[2], qty: parseFloat(bagMatch[1]) || 0 };
        }
        const seedMatch = title.match(/Godam Purchase:\s*([\d.]+)\s*\S+\s+(.+?)\s*(?:\(₹|@)/i);
        if (seedMatch) {
          const qty = parseFloat(seedMatch[1]) || 0;
          const nameLower = seedMatch[2].trim().toLowerCase();
          const foundEntry = Object.entries(this.state.store).find(
            ([, it]) => it && it.name && it.name.toLowerCase() === nameLower
          );
          if (foundEntry) return { itemKey: foundEntry[0], qty };
        }
      }

      if (tx.type === 'expense' && this.isFromStoreExpense(tx)) {
        const dieselMatch = title.match(/Apna Tractor\s*\(([\d.]+)L\s*Store Diesel\)/i);
        if (dieselMatch && this.state.store.Diesel) {
          return { itemKey: 'Diesel', qty: parseFloat(dieselMatch[1]) || 0 };
        }
        const godamMatch = title.match(/^(.+?)\s*\(([\d.]+)\s*\S+\s+from Godam\)/i);
        if (godamMatch) {
          const itemName = godamMatch[1].trim();
          const qty = parseFloat(godamMatch[2]) || 0;
          if (this.state.store[itemName]) {
            return { itemKey: itemName, qty };
          }
          const foundEntry = Object.entries(this.state.store).find(
            ([, it]) => it && it.name && it.name.toLowerCase() === itemName.toLowerCase()
          );
          if (foundEntry) return { itemKey: foundEntry[0], qty };
        }
      }

      return null;
    },

    getDeleteImpactText(txId) {
      const tx = this.getTransactionById(txId);
      if (!tx) return '';
      const meta = this.resolveStoreMeta(tx);
      if (tx.type === 'expense' && this.isFromStoreExpense(tx) && meta) {
        const item = this.state.store[meta.itemKey];
        const unitLabel = item ? (item.name === 'Diesel' ? 'L' : item.unit) : '';
        const newQty = item ? +(item.qty + meta.qty).toFixed(2) : meta.qty;
        return `Will refund ${meta.qty} ${unitLabel} ${item ? item.name : meta.itemKey} back to Godam (${item ? item.qty : 0} → ${newQty} ${unitLabel}).`;
      }
      if (tx.type === 'store_purchase' && meta) {
        const item = this.state.store[meta.itemKey];
        const unitLabel = item ? (item.name === 'Diesel' ? 'L' : item.unit) : '';
        const newQty = item ? Math.max(0, +(item.qty - meta.qty).toFixed(2)) : 0;
        return `Will deduct ${meta.qty} ${unitLabel} ${item ? item.name : meta.itemKey} from Godam (${item ? item.qty : 0} → ${newQty} ${unitLabel}).`;
      }
      if (tx.type === 'sale' && tx.qtyQuintals > 0) {
        const crop = this.getCropById(tx.cropId);
        return `Will restore ${tx.qtyQuintals} Qtl back to ${crop ? crop.hindiName : 'crop'} warehouse stock.`;
      }
      return '';
    },

    deleteTransaction(txId) {
      const idx = this.state.transactions.findIndex((t) => t.id === txId);
      if (idx === -1) return { ok: false, error: 'Transaction not found.' };

      const tx = this.state.transactions[idx];
      if (this.isEntryLocked(tx)) {
        return { ok: false, error: 'Yeh entry 🔒 Final (lock) ho chuki hai. Delete nahi ki ja sakti.' };
      }
      const meta = this.resolveStoreMeta(tx);
      let impactNote = '';

      if (tx.type === 'expense' && this.isFromStoreExpense(tx) && meta) {
        const item = this.state.store[meta.itemKey];
        if (item && meta.qty > 0) {
          const prevQty = item.qty;
          item.qty = +(item.qty + meta.qty).toFixed(2);
          if (item.avgCost === 0 && tx.amount > 0) {
            item.avgCost = +(tx.amount / meta.qty).toFixed(2);
          }
          const unitLabel = item.name === 'Diesel' ? 'L' : item.unit;
          impactNote = `Refunded ${meta.qty} ${unitLabel} ${item.name} to Godam (${prevQty} → ${item.qty}).`;
        }
      } else if (tx.type === 'store_purchase' && meta) {
        const item = this.state.store[meta.itemKey];
        if (item && meta.qty > 0) {
          const prevQty = item.qty;
          const prevVal = item.qty * item.avgCost;
          const newQty = Math.max(0, +(item.qty - meta.qty).toFixed(2));
          const newVal = Math.max(0, prevVal - (Number(tx.amount) || 0));
          item.qty = newQty;
          item.avgCost = newQty > 0 ? +(newVal / newQty).toFixed(2) : 0;
          const unitLabel = item.name === 'Diesel' ? 'L' : item.unit;
          impactNote = `Deducted ${meta.qty} ${unitLabel} ${item.name} from Godam (${prevQty} → ${item.qty}).`;
        }
      } else if (tx.type === 'sale') {
        const crop = this.getCropById(tx.cropId);
        if (crop && tx.qtyQuintals > 0) {
          crop.soldQuintals = Math.max(0, +(crop.soldQuintals - tx.qtyQuintals).toFixed(2));
          impactNote = `Restored ${tx.qtyQuintals} Qtl to ${crop.hindiName} Godam stock.`;
        }
      }

      this.state.transactions.splice(idx, 1);
      this.save();
      return { ok: true, deletedTx: tx, impactNote };
    },

    updateTransaction(txId, updates) {
      const tx = this.getTransactionById(txId);
      if (!tx) return { ok: false, error: 'Transaction not found.' };
      if (this.isEntryLocked(tx)) {
        return { ok: false, error: 'Yeh entry 🔒 Final (lock) ho chuki hai. Edit nahi ki ja sakti.' };
      }

      if (tx.type === 'sale') {
        const crop = this.getCropById(tx.cropId);
        const oldQty = Number(tx.qtyQuintals) || 0;
        const newQty = parseFloat(updates.qtyQuintals);
        const newRate = parseFloat(updates.ratePerQuintal);
        const newDed = parseFloat(updates.deductions) || 0;
        const newRec = parseFloat(updates.receivedAmount) || 0;

        if (!(newQty > 0) || !(newRate > 0)) {
          return { ok: false, error: 'Enter valid Quintals and Mandi Rate.' };
        }
        if (crop) {
          const maxAllowed = +(crop.harvestedQuintals - (crop.soldQuintals - oldQty)).toFixed(2);
          if (newQty > maxAllowed) {
            return { ok: false, error: `Only ${maxAllowed} Qtl available for ${crop.hindiName}.` };
          }
          crop.soldQuintals = Math.max(0, +(crop.soldQuintals - oldQty + newQty).toFixed(2));
        }

        const gross = Math.round(newQty * newRate);
        const net = Math.max(0, Math.round(gross - newDed));
        const udhaar = Math.max(0, Math.round(net - newRec));

        tx.qtyQuintals = newQty;
        tx.ratePerQuintal = newRate;
        tx.grossAmount = gross;
        tx.deductions = Math.round(newDed);
        tx.netPayable = net;
        tx.receivedAmount = Math.round(newRec);
        tx.pendingUdhaar = udhaar;
        tx.buyer = (updates.buyer || '').trim() || tx.buyer;
        tx.date = (updates.date || '').trim() || tx.date;
        tx.title = `Mandi Bikri - ${newQty} Qtl (₹${newRate.toLocaleString('en-IN')}/Qtl)`;
        this.save();
        return { ok: true, tx };
      }

      if (tx.type === 'store_purchase') {
        const meta = this.resolveStoreMeta(tx);
        const newAmount = parseFloat(updates.amount);
        if (!(newAmount > 0)) {
          return { ok: false, error: 'Enter a valid amount greater than ₹0.' };
        }
        if (meta && updates.storeQty != null) {
          const item = this.state.store[meta.itemKey];
          const newQty = parseFloat(updates.storeQty);
          if (!(newQty > 0)) {
            return { ok: false, error: 'Enter a valid quantity greater than 0.' };
          }
          if (item) {
            const qtyDelta = newQty - meta.qty;
            const valDelta = Math.round(newAmount) - (Number(tx.amount) || 0);
            const updatedQty = Math.max(0, +(item.qty + qtyDelta).toFixed(2));
            const updatedVal = Math.max(0, item.qty * item.avgCost + valDelta);
            item.qty = updatedQty;
            item.avgCost = updatedQty > 0 ? +(updatedVal / updatedQty).toFixed(2) : 0;
            tx.storeItemKey = meta.itemKey;
            tx.storeQty = newQty;
          }
        }
        tx.title = (updates.title || '').trim() || tx.title;
        tx.amount = Math.round(newAmount);
        tx.date = (updates.date || '').trim() || tx.date;
        this.save();
        return { ok: true, tx };
      }

      // Field expense ('expense')
      const meta = this.resolveStoreMeta(tx);
      const isFromStore = this.isFromStoreExpense(tx);
      let newAmount = parseFloat(updates.amount);

      if (isFromStore && meta && updates.storeQty != null) {
        const item = this.state.store[meta.itemKey];
        const newQty = parseFloat(updates.storeQty);
        if (!(newQty > 0)) {
          return { ok: false, error: 'Enter a valid Godam quantity greater than 0.' };
        }
        if (item) {
          const delta = newQty - meta.qty; // positive = consume more from Godam
          if (delta > item.qty) {
            return {
              ok: false,
              error: `Not enough ${item.name} in Godam! Only ${item.qty} ${item.unit} available.`
            };
          }
          item.qty = +(item.qty - delta).toFixed(2);
          tx.storeItemKey = meta.itemKey;
          tx.storeQty = newQty;
          if (!(newAmount > 0)) {
            newAmount = Math.round(newQty * item.avgCost);
          }
        }
      }

      if (!(newAmount > 0)) {
        return { ok: false, error: 'Enter a valid amount greater than ₹0.' };
      }

      if (updates.cropId === '__GENERAL__') {
        tx.cropId = null;
        tx.cropLabel = 'General / Common';
      } else if (updates.cropId) {
        const crop = this.getCropById(updates.cropId);
        if (crop) {
          tx.cropId = crop.id;
          tx.cropLabel = crop.hindiName || crop.name;
          tx.season = crop.season;
        }
      }
      if (updates.category) tx.category = updates.category;
      if (updates.paymentStatus) tx.paymentStatus = updates.paymentStatus;
      tx.title = (updates.title || '').trim() || tx.title;
      tx.amount = Math.round(newAmount);
      tx.status = 'completed';
      tx.date = (updates.date || '').trim() || tx.date;
      this.save();
      return { ok: true, tx };
    },

    parseDiaryEntry(text) {
      const raw = String(text || '').trim();
      if (!raw) return [];

      const segments = raw
        .split(/[\r\n,;]+|\s+(?:aur|and)\s+/i)
        .map((s) => s.replace(/^(?:aur|and)\s+/i, '').trim())
        .filter(Boolean);

      const savedCrops = Array.isArray(this.state.crops)
        ? this.state.crops.filter((c) => getCropStatus(c) === 'active')
        : [];
      const cropCandidates = [];
      savedCrops.forEach((crop) => {
        getCropMatchTerms(crop).forEach((term) => cropCandidates.push({ crop, term }));
      });
      cropCandidates.sort((a, b) => b.term.length - a.term.length);

      const matchCrop = (segment) => {
        for (const { crop, term } of cropCandidates) {
          if (textMatchesTerm(segment, term)) return crop;
        }
        return null;
      };

      const matchCategory = (segment) => {
        const lower = segment.toLowerCase();
        if (/\b(?:mazdoor|majdoor|labor|labour|log)\b/i.test(lower)) return 'Labor (Mazdoor)';
        if (/\b(?:tractor|machine|thresher|jcb|rotavator|trolley)\b/i.test(lower)) {
          return 'Machinery / Tractor';
        }
        if (/\b(?:diesel|tel|fuel)\b/i.test(lower)) return 'Diesel';
        if (/\b(?:dawai|dava|spray|pesticide|keeda)\b/i.test(lower)) return 'Dawai / Spray';
        if (/\b(?:khad|urea|dap|fertilizer)\b/i.test(lower)) return 'Fertilizer';
        if (/\b(?:beej|seed|seeds)\b/i.test(lower)) return 'Seeds';
        if (/\b(?:bijli|light|electricity|motor)\b/i.test(lower)) return 'Electricity';
        return 'Other (Anya)';
      };

      const extractAmount = (segment) => {
        const prefixMatch = segment.match(/(?:₹|rs\.?)\s*([\d,]+(?:\.\d+)?)/i);
        if (prefixMatch) {
          const val = parseFloat(prefixMatch[1].replace(/,/g, ''));
          if (!Number.isNaN(val) && val > 0) {
            return { amount: Math.round(val), matchedText: prefixMatch[0] };
          }
        }
        const suffixMatch = segment.match(
          /([\d,]+(?:\.\d+)?)\s*(?:rs\.?|rupay|rupaye|rupees|rupaiye|\/-)/i
        );
        if (suffixMatch) {
          const val = parseFloat(suffixMatch[1].replace(/,/g, ''));
          if (!Number.isNaN(val) && val > 0) {
            return { amount: Math.round(val), matchedText: suffixMatch[0] };
          }
        }
        return { amount: null, matchedText: '' };
      };

      const extractQuantity = (segment, amountMatchedText) => {
        const cleaned = amountMatchedText
          ? segment.replace(amountMatchedText, ' ')
          : segment;
        const qtyMatch = cleaned.match(
          /(\d+(?:\.\d+)?)\s*(mazdoor|majdoor|labor|labour|log|ghante|ghanta|hr|hrs|hour|hours|bori|bag|bags|kg|kilo|quintal|qtl|liter|litre|ltr|l|bigha|acre|unit|units|tanki|bottle|packet|pkt|din|day|days)\b/i
        );
        return qtyMatch ? `${qtyMatch[1]} ${qtyMatch[2]}` : '';
      };

      const fallbackSeason = this.getActiveSeasonForWrite();

      return segments.map((segment) => {
        const matchedCrop = matchCrop(segment);
        const category = matchCategory(segment);
        const { amount, matchedText } = extractAmount(segment);
        const qtyText = extractQuantity(segment, matchedText);

        return {
          title: segment,
          cropId: matchedCrop ? matchedCrop.id : null,
          cropLabel: matchedCrop ? (matchedCrop.hindiName || matchedCrop.name) : 'General / Aam Kharcha',
          season: matchedCrop ? matchedCrop.season : fallbackSeason,
          category,
          qtyText,
          amount,
          status: amount !== null && amount > 0 ? 'completed' : 'pending_amount',
          isLocked: Boolean(amount !== null && amount > 0)
        };
      });
    },

    formatGuidedDiaryEntry({ cropLabel, categoryId, detail }) {
      const META = {
        'Labor (Mazdoor)': { shortLabel: 'Mazdoor', defaultUnit: 'mazdoor', unitAfterCount: true, unitIncludesLabel: true },
        'Machinery / Tractor': { shortLabel: 'Tractor', defaultUnit: 'ghante', unitAfterCount: true },
        Diesel: { shortLabel: 'Diesel', defaultUnit: 'liter', unitAfterCount: true },
        Seeds: { shortLabel: 'Beej', defaultUnit: '' },
        Fertilizer: { shortLabel: 'Khad', defaultUnit: '' },
        'Dawai / Spray': { shortLabel: 'Dawai', defaultUnit: '', isNoteOnly: true },
        Electricity: { shortLabel: 'Bijli', defaultUnit: '', isNoteOnly: true }
      };
      const cfg = META[categoryId] || {
        shortLabel: this.getCategoryDisplayLabel(categoryId),
        defaultUnit: ''
      };
      let cleanDetail = String(detail || '').trim();
      let explicitAmount = null;
      const prefixAmt = cleanDetail.match(/(?:₹|rs\.?)\s*([\d,]+(?:\.\d+)?)/i);
      const suffixAmt = !prefixAmt
        ? cleanDetail.match(/([\d,]+(?:\.\d+)?)\s*(?:rs\.?|rupay|rupaye|rupees|rupaiye|\/-)/i)
        : null;
      const amtMatch = prefixAmt || suffixAmt;
      if (amtMatch) {
        const parsedAmt = parseFloat(amtMatch[1].replace(/,/g, ''));
        if (!Number.isNaN(parsedAmt) && parsedAmt > 0) {
          explicitAmount = Math.round(parsedAmt);
        }
        cleanDetail = cleanDetail.replace(amtMatch[0], ' ').replace(/\s+/g, ' ').trim();
      }

      let qtyText = '';
      let workSummary = cfg.shortLabel;

      if (cleanDetail) {
        const isPureNumber = /^\d+(?:\.\d+)?$/.test(cleanDetail);
        if (cfg.isNoteOnly) {
          workSummary = `${cfg.shortLabel} (${cleanDetail})`;
        } else if (isPureNumber && cfg.defaultUnit) {
          if (cfg.unitIncludesLabel) {
            qtyText = `${cleanDetail} ${cfg.shortLabel}`;
            workSummary = qtyText;
          } else {
            qtyText = `${cleanDetail} ${cfg.defaultUnit}`;
            workSummary = `${qtyText} ${cfg.shortLabel}`;
          }
        } else {
          qtyText = cleanDetail;
          workSummary = cleanDetail.toLowerCase().includes(cfg.shortLabel.toLowerCase())
            ? cleanDetail
            : `${cleanDetail} ${cfg.shortLabel}`;
        }
      }

      const prefixCrop = cropLabel ? `${cropLabel} • ` : '';
      return {
        title: `${prefixCrop}${workSummary}`,
        qtyText,
        amount: explicitAmount
      };
    },

    saveDiaryNote(text, opts = {}) {
      const raw = String(text || '').trim();
      const activeCrops = (this.state.crops || []).filter(
        (c) => getCropStatus(c) === 'active' && (Number(c.bigha) || 0) >= 0.5
      );
      if (activeCrops.length === 0) {
        return {
          ok: false,
          code: 'no_crop',
          error: 'Naye Fasal Jodein'
        };
      }

      const selectedCropId = opts && opts.selectedCropId ? opts.selectedCropId : null;
      const chipCrop = selectedCropId ? this.getCropById(selectedCropId) : null;
      const activeChipCrop = chipCrop && getCropStatus(chipCrop) === 'active' ? chipCrop : null;
      const selectedCategory =
        (opts && opts.selectedCategory) ||
        (Array.isArray(opts && opts.selectedCategories) && opts.selectedCategories[0]) ||
        null;

      if (!activeChipCrop) {
        return {
          ok: false,
          code: 'select_crop',
          error: 'Fasal chunein'
        };
      }
      if (!selectedCategory) {
        return {
          ok: false,
          code: 'no_kaam',
          error: 'Kaam chunein'
        };
      }

      const cropLabel = activeChipCrop.hindiName || activeChipCrop.name;
      const season = activeChipCrop.season || this.getActiveSeasonForWrite();
      const formatted = this.formatGuidedDiaryEntry({
        cropLabel,
        categoryId: selectedCategory,
        detail: opts && opts.detail !== undefined ? opts.detail : raw
      });

      const rawOptAmt =
        opts && opts.amount !== undefined && opts.amount !== null
          ? String(opts.amount).trim()
          : '';
      let explicitInputAmt = null;
      if (rawOptAmt !== '') {
        const parsedOpt = parseFloat(rawOptAmt);
        if (Number.isNaN(parsedOpt) || parsedOpt < 0) {
          return {
            ok: false,
            error: 'Sahi ₹ amount daalein.'
          };
        }
        if (parsedOpt > 0) {
          explicitInputAmt = Math.round(parsedOpt);
        }
      }

      const finalAmount =
        explicitInputAmt !== null && explicitInputAmt > 0
          ? explicitInputAmt
          : formatted.amount;

      const todayStr =
        KK.ui && typeof KK.ui.getTodayFormatted === 'function'
          ? KK.ui.getTodayFormatted()
          : '19 Dec 2026';
      const hasValidAmt = finalAmount !== null && finalAmount > 0;
      const tx = {
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        type: 'expense',
        season,
        cropId: activeChipCrop.id,
        cropLabel,
        category: selectedCategory,
        title: formatted.title,
        qtyText: formatted.qtyText || '',
        amount: hasValidAmt ? finalAmount : null,
        status: hasValidAmt ? 'completed' : 'pending_amount',
        isLocked: hasValidAmt,
        date: todayStr,
        paymentStatus: 'Paid',
        createdAt: new Date().toISOString()
      };
      this.state.transactions.push(tx);
      this.save();

      return {
        ok: true,
        entries: [tx],
        pendingCount: tx.isLocked ? 0 : 1
      };
    },

    setPendingAmount(txId, amount) {
      const tx = this.getTransactionById(txId);
      if (!tx) return { ok: false, error: 'Entry not found.' };
      if (this.isEntryLocked(tx)) {
        return { ok: false, error: 'Yeh entry pehle se 🔒 Final (lock) hai.' };
      }
      const parsed = parseFloat(amount);
      if (Number.isNaN(parsed) || parsed <= 0) {
        return { ok: false, error: 'Sahi ₹ amount daalein (0 se zyada).' };
      }
      tx.amount = Math.round(parsed);
      tx.status = 'completed';
      tx.isLocked = true;
      if (tx.seedSource === 'later') {
        tx.title = `Market Purchase: ${tx.cropLabel || 'Fasal'} Beej`;
      }
      this.save();
      return { ok: true, tx };
    },

    getTodayDiaryEntries() {
      const hasUi = KK.ui && typeof KK.ui.getTodayFormatted === 'function';
      const todayStr = hasUi ? KK.ui.getTodayFormatted() : '19 Dec 2026';
      return [...this.state.transactions]
        .filter((t) => {
          const istDate =
            t.createdAt && hasUi && typeof KK.ui.formatISTDate === 'function'
              ? KK.ui.formatISTDate(t.createdAt)
              : '';
          return t.date === todayStr || istDate === todayStr;
        })
        .reverse();
    }
  };

  KK.store = store;
  KK.parseDiaryEntry = (text) => store.parseDiaryEntry(text);
  global.parseDiaryEntry = (text) => store.parseDiaryEntry(text);
})(window);
