/* ==========================================================================
   Kisan Khata (FarmLedger) — State Store, Selectors & Mutations
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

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
    if (!st || !Array.isArray(st.transactions)) return st;
    st.transactions.forEach((tx) => {
      if (tx && tx.title) tx.title = normalizeTransactionTitle(tx.title);
    });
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
          totalLandBigha: decrypted.totalLandBigha || base.totalLandBigha,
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
      if (farmerName) this.state.farmerName = farmerName;
      if (totalLandBigha > 0) this.state.totalLandBigha = totalLandBigha;
      this.save();
    },

    getActiveSeasonForWrite() {
      return this.state.selectedPeriod === 'FY 2026-27'
        ? 'Rabi 2026-27'
        : this.state.selectedPeriod;
    },

    getCropsForPeriod(period = this.state.selectedPeriod) {
      if (period === 'FY 2026-27') return this.state.crops;
      return this.state.crops.filter((c) => c.season === period);
    },

    getFilteredCrops() {
      const periodCrops = this.getCropsForPeriod(this.state.selectedPeriod);
      if (this.state.selectedCropId === 'ALL') return periodCrops;
      return periodCrops.filter((c) => c.id === this.state.selectedCropId);
    },

    getCropById(cropId) {
      return this.state.crops.find((c) => c.id === cropId) || null;
    },

    isFromStoreExpense(t) {
      if (!t || t.type !== 'expense') return false;
      if (typeof t.fromStore === 'boolean') return t.fromStore;
      return /from godam|store diesel/i.test(t.title || '');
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
          totalExpense += t.amount;
          if (this.isFromStoreExpense(t)) {
            storeUsedExpense += t.amount;
          } else {
            directExpense += t.amount;
          }
          categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + t.amount;
        } else if (t.type === 'sale') {
          totalRevenue += t.netPayable;
          totalReceived += t.receivedAmount;
          pendingUdhaar += t.pendingUdhaar;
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
      if (cropId === 'ALL') {
        this.state.transactions
          .filter(
            (t) =>
              t.type === 'store_purchase' &&
              (period === 'FY 2026-27' || t.season === period)
          )
          .forEach((t) => {
            storePurchaseTotal += t.amount;
          });
        sumKharcha += storePurchaseTotal;
      }

      return {
        period,
        crops,
        sumKharcha,
        sumKamai,
        sumUdhaar,
        storePurchaseTotal,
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
            if (!cropMap.has(t.cropId)) return;
            const amt = Number(t.amount) || 0;
            if (this.isFromStoreExpense(t)) {
              excludedStoreTransferCount += 1;
              excludedStoreTransferTotal += amt;
              return;
            }
            const crop = cropMap.get(t.cropId);
            items.push({
              tx: t,
              date: t.date || '',
              category: t.category || 'Other',
              description: t.title || '',
              targetLabel: crop ? `${crop.icon} ${crop.hindiName}` : 'Crop',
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

      const categoryMeta = {
        Seed: { icon: '🌱', label: 'Seed (Beej)' },
        'Urea/Khad': { icon: '🧪', label: 'Urea / Khad' },
        'Diesel/Machinery': { icon: '🚜', label: 'Tractor / Diesel' },
        Mazdoor: { icon: '👷', label: 'Mazdoor' },
        Bijli: { icon: '⚡', label: 'Bijli / Pani' },
        Dawai: { icon: '🧴', label: 'Dawai / Spray' },
        'Old Lagat': { icon: '🏚️', label: 'Old Stock Lagat' }
      };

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

    getStoreTotals(period = this.state.selectedPeriod) {
      const s = this.state.store || {};
      const coreItems = [s.Urea, s.DAP, s.Diesel].filter(Boolean);
      const seedItems = Object.entries(s)
        .filter(([, it]) => it && it.kind === 'seed')
        .map(([key, it]) => Object.assign({ key }, it));
      const items = [...coreItems, ...seedItems];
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
        (t) => t.type === 'expense' && t.paymentStatus === 'Udhaar'
      );
      const totalReceivable = receivables.reduce((s, t) => s + t.pendingUdhaar, 0);
      const totalPayable = payables.reduce((s, t) => s + t.amount, 0);
      return {
        receivables,
        payables,
        totalReceivable,
        totalPayable,
        count: receivables.length + payables.length
      };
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

    getLandStats(period = this.state.selectedPeriod) {
      const periodCrops = this.getCropsForPeriod(period);
      const totalLand = this.state.totalLandBigha;
      const allocated = periodCrops.reduce((sum, c) => sum + c.bigha, 0);
      const unallocated =
        period === 'FY 2026-27' ? 0 : Math.max(0, +(totalLand - allocated).toFixed(2));
      return {
        periodCrops,
        totalLand,
        allocated: +allocated.toFixed(2),
        unallocated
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

    addCrop({ name, hindiName, season, bigha }) {
      const cleanName = String(name || '').trim();
      const cleanHindi = String(hindiName || cleanName).trim();
      if (!cleanName) {
        return { ok: false, error: 'Please enter the new crop name.' };
      }
      if (!(bigha > 0)) {
        return { ok: false, error: 'Please enter land area in Bigha greater than 0.' };
      }
      const used = this.getCropsForPeriod(season).reduce((sum, c) => sum + c.bigha, 0);
      const avail = +(this.state.totalLandBigha - used).toFixed(2);
      if (bigha > avail) {
        return { ok: false, error: `Only ${avail} Bigha Khali Zameen available in ${season}!` };
      }

      const iconMap = {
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
      const icon =
        iconMap[cleanName.toLowerCase()] || iconMap[cleanHindi.toLowerCase()] || '🌿';
      const palette = ['#059669', '#ea580c', '#4f46e5', '#db2777', '#0891b2'];

      const newCrop = {
        id: 'crop_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: cleanName,
        hindiName: cleanHindi,
        icon,
        season: String(season || '').trim(),
        bigha,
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

    addHarvest(cropId, qty) {
      const crop = this.getCropById(cropId);
      if (!crop || qty <= 0) return { ok: false, error: 'Invalid crop or quantity.' };
      crop.harvestedQuintals = +(crop.harvestedQuintals + qty).toFixed(2);
      this.save();
      return { ok: true, crop, qty };
    },

    recordStorePurchase({ itemKey, itemName, unit, kind, qty, rate, season, date }) {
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
          : resolvedKey === 'Diesel'
          ? 'Diesel/Machinery'
          : 'Urea/Khad';
      const unitLabel =
        item.kind === 'seed'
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
        date,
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

      if (splitAcrossBigha) {
        const crops = this.getCropsForPeriod(season);
        const totalBigha = crops.reduce((acc, c) => acc + c.bigha, 0);
        if (totalBigha <= 0) {
          return { ok: false, error: 'No active crops with Bigha allocated to split!' };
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
              date,
              paymentStatus
            });
          }
        });
        this.save();
        return { ok: true, splitCount: crops.length, amount };
      }

      const crop = this.getCropById(cropId);
      this.state.transactions.push({
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        type: 'expense',
        fromStore: Boolean(storeDeduction),
        storeItemKey: storeDeduction ? storeDeduction.itemKey : undefined,
        storeQty: storeDeduction ? storeDeduction.qty : undefined,
        season: crop ? crop.season : season,
        cropId,
        category,
        title,
        amount: Math.round(amount),
        date,
        paymentStatus
      });
      this.save();
      return { ok: true, crop, amount };
    },

    recordBikri({ cropId, qty, rate, deductions, received, buyer, date }) {
      const m = this.getCropMetrics(cropId);
      if (!m || qty <= 0 || rate <= 0) {
        return { ok: false, error: 'Please enter valid Quintals and Mandi Rate' };
      }
      if (qty > m.remainingStock) {
        return {
          ok: false,
          error: `Only ${m.remainingStock} Quintals available in Godam! Record harvest first if needed.`
        };
      }

      const gross = Math.round(qty * rate);
      const net = Math.max(0, Math.round(gross - deductions));
      const udhaar = Math.max(0, Math.round(net - received));

      m.crop.soldQuintals = +(m.crop.soldQuintals + qty).toFixed(2);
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
        date
      });
      this.save();
      return { ok: true, net, received, udhaar };
    },

    recordOldStock({ choice, newCropEn, newCropHi, newCropSeason, qty, pastCost, date }) {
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
          paymentStatus: 'Paid'
        });
      }
      this.save();
      return { ok: true, crop: targetCrop, qty };
    },

    settleUdhaarTx(txId) {
      const tx = this.state.transactions.find((t) => t.id === txId);
      if (!tx) return null;
      const amt = tx.pendingUdhaar;
      tx.receivedAmount += amt;
      tx.pendingUdhaar = 0;
      this.save();
      return { amt, buyer: tx.buyer };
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

      if (updates.cropId) {
        const crop = this.getCropById(updates.cropId);
        if (crop) {
          tx.cropId = crop.id;
          tx.season = crop.season;
        }
      }
      if (updates.category) tx.category = updates.category;
      if (updates.paymentStatus) tx.paymentStatus = updates.paymentStatus;
      tx.title = (updates.title || '').trim() || tx.title;
      tx.amount = Math.round(newAmount);
      tx.date = (updates.date || '').trim() || tx.date;
      this.save();
      return { ok: true, tx };
    }
  };

  KK.store = store;
})(window);
