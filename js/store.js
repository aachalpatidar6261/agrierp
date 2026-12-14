/* ==========================================================================
   Kisan Khata (FarmLedger) — State Store, Selectors & Mutations
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function cloneDefault() {
    return JSON.parse(JSON.stringify(KK.DEFAULT_STATE));
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(KK.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign(cloneDefault(), parsed);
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
    },

    resetDemo() {
      try {
        global.localStorage.removeItem(KK.STORAGE_KEY);
      } catch (err) {
        console.warn('Could not clear state:', err);
      }
      this.state = cloneDefault();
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

    getCropMetrics(cropId) {
      const crop = this.getCropById(cropId);
      if (!crop) return null;

      const txs = this.state.transactions.filter((t) => t.cropId === cropId);
      let totalExpense = 0;
      let totalRevenue = 0;
      let totalReceived = 0;
      let pendingUdhaar = 0;
      const categoryBreakdown = {};

      txs.forEach((t) => {
        if (t.type === 'expense') {
          totalExpense += t.amount;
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
        totalRevenue,
        totalReceived,
        pendingUdhaar,
        remainingStock,
        netProfit,
        categoryBreakdown,
        txs
      };
    },

    getPeriodSummary() {
      const period = this.state.selectedPeriod;
      const crops = this.getFilteredCrops();

      let sumKharcha = 0;
      let sumKamai = 0;
      let sumUdhaar = 0;

      crops.forEach((c) => {
        const m = this.getCropMetrics(c.id);
        sumKharcha += m.totalExpense;
        sumKamai += m.totalRevenue;
        sumUdhaar += m.pendingUdhaar;
      });

      let storePurchaseTotal = 0;
      if (this.state.selectedCropId === 'ALL') {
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

    getStoreTotals() {
      const s = this.state.store;
      const items = [s.Urea, s.DAP, s.Diesel];
      const inputValue = items.reduce((acc, it) => acc + it.qty * it.avgCost, 0);
      const totalHarvestRemaining = this.state.crops.reduce(
        (acc, c) => acc + Math.max(0, c.harvestedQuintals - c.soldQuintals),
        0
      );
      return {
        items,
        inputValue,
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
      const used = this.getCropsForPeriod(season).reduce((sum, c) => sum + c.bigha, 0);
      const avail = +(this.state.totalLandBigha - used).toFixed(2);
      if (bigha > avail) {
        return { ok: false, error: `Only ${avail} Bigha Khali Zameen available in ${season}!` };
      }

      const iconMap = {
        onion: '🧅',
        pyaz: '🧅',
        chickpea: '🫘',
        chana: '🫘',
        mustard: '🌼',
        sarson: '🌼',
        potato: '🥔',
        aloo: '🥔'
      };
      const icon =
        iconMap[name.toLowerCase()] || iconMap[hindiName.toLowerCase()] || '🌿';
      const palette = ['#059669', '#ea580c', '#4f46e5', '#db2777', '#0891b2'];

      const newCrop = {
        id: 'crop_' + Date.now(),
        name,
        hindiName,
        icon,
        season,
        bigha,
        harvestedQuintals: 0,
        soldQuintals: 0,
        color: palette[this.state.crops.length % palette.length]
      };

      this.state.crops.push(newCrop);
      this.state.selectedPeriod = season;
      this.state.selectedCropId = newCrop.id;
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

    recordStorePurchase({ itemKey, qty, rate, season, date }) {
      const item = this.state.store[itemKey];
      if (!item || qty <= 0 || rate <= 0) {
        return { ok: false, error: 'Enter valid quantity and rate.' };
      }
      const newTotalValue = item.qty * item.avgCost + qty * rate;
      item.qty = +(item.qty + qty).toFixed(2);
      item.avgCost = +(newTotalValue / item.qty).toFixed(2);

      const category = itemKey === 'Diesel' ? 'Diesel/Machinery' : 'Urea/Khad';
      const unitLabel = itemKey === 'Diesel' ? `${qty}L Diesel @ ₹${rate}/L` : `${qty} Bags ${itemKey} @ ₹${rate}`;
      this.state.transactions.push({
        id: 'tx_' + Date.now(),
        type: 'store_purchase',
        season,
        cropId: null,
        category,
        title: `Godam Purchase: ${unitLabel}`,
        amount: Math.round(qty * rate),
        date,
        paymentStatus: 'Paid'
      });
      this.save();
      return { ok: true, itemKey, qty };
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
      storeDeduction
    }) {
      if (amount <= 0) {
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
          const shareAmt = Math.round(amount * (c.bigha / totalBigha));
          if (shareAmt > 0) {
            this.state.transactions.push({
              id: 'tx_' + Date.now() + '_' + idx,
              type: 'expense',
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
        id: 'tx_' + Date.now(),
        type: 'expense',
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
        title: `Mandi Bikri - ${qty} Qtl @ ₹${rate.toLocaleString('en-IN')}/Qtl`,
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
    }
  };

  KK.store = store;
})(window);
