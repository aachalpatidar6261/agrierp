/* ==========================================================================
   Kisan Khata (FarmLedger) — Domain Seed Data & Configuration
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  KK.STORAGE_KEY = 'kisan_khata_fragmented_v1';

  KK.TABS = [
    { id: 'overview', label: 'Overview', sub: 'Hisaab', icon: '📊' },
    { id: 'crops', label: 'Crops & Land', sub: 'Fasalein', icon: '🌾' },
    { id: 'godam', label: 'Godam & Store', sub: 'Stock', icon: '🏚️' },
    { id: 'ledger', label: 'Khata Bahi', sub: 'Ledger', icon: '📒' },
    { id: 'entry', label: 'Record Entry', sub: 'Add New', icon: '✍️' },
    { id: 'assistant', label: 'Ask Hisaab', sub: 'Sahayak', icon: '💬' }
  ];

  KK.SEASONS = [
    { value: 'Rabi 2026-27', label: '🌱 Rabi 2026-27 (Active)' },
    { value: 'Kharif 2026', label: '🌾 Kharif 2026 (Prev)' },
    { value: 'FY 2026-27', label: '📅 Full Year FY 2026-27' }
  ];

  KK.EXPENSE_CATEGORIES = [
    { id: 'Seed', icon: '🌱', label: 'Seed (Beej)' },
    { id: 'Urea/Khad', icon: '🧪', label: 'Urea / Khad' },
    { id: 'Diesel/Machinery', icon: '🚜', label: 'Tractor/Diesel' },
    { id: 'Mazdoor', icon: '👷', label: 'Mazdoor' },
    { id: 'Bijli', icon: '⚡', label: 'Bijli / Pani' },
    { id: 'Dawai', icon: '🧴', label: 'Dawai / Spray' }
  ];

  KK.CROP_SUGGESTIONS = [
    { en: 'Onion', hi: 'Pyaz', icon: '🧅' },
    { en: 'Chickpea', hi: 'Chana', icon: '🫘' },
    { en: 'Mustard', hi: 'Sarson', icon: '🌼' },
    { en: 'Potato', hi: 'Aloo', icon: '🥔' }
  ];

  KK.DEFAULT_STATE = {
    farmerName: 'Ramesh Patidar',
    village: 'Malwa, MP',
    totalLandBigha: 10,
    selectedPeriod: 'Rabi 2026-27',
    selectedCropId: 'ALL',
    activeTab: 'overview',
    entrySubTab: 'kharcha',   // 'kharcha' | 'bikri' | 'oldstock'
    godamSubTab: 'inputs',    // 'inputs' | 'harvest'
    ledgerFilter: 'ALL',      // 'ALL' | 'expense' | 'sale' | 'store_purchase' | 'udhaar'

    // Farm Store / Godam Bulk Inputs Inventory
    store: {
      Urea: { name: 'Urea', unit: 'Bags', qty: 7, avgCost: 270, icon: '🧪', lowThreshold: 3 },
      DAP: { name: 'DAP', unit: 'Bags', qty: 4, avgCost: 1350, icon: '🟣', lowThreshold: 2 },
      Diesel: { name: 'Diesel', unit: 'Liters', qty: 45, avgCost: 92, icon: '⛽', lowThreshold: 15 }
    },

    // Crops across seasons
    crops: [
      {
        id: 'crop_garlic_rabi',
        name: 'Garlic',
        hindiName: 'Lahsun',
        icon: '🧄',
        season: 'Rabi 2026-27',
        bigha: 4,
        harvestedQuintals: 32,
        soldQuintals: 4,
        color: '#15803d'
      },
      {
        id: 'crop_wheat_rabi',
        name: 'Wheat',
        hindiName: 'Gehun',
        icon: '🌾',
        season: 'Rabi 2026-27',
        bigha: 4,
        harvestedQuintals: 35,
        soldQuintals: 0,
        color: '#d97706'
      },
      {
        id: 'crop_soybean_kharif',
        name: 'Soybean',
        hindiName: 'Soybean',
        icon: '🌱',
        season: 'Kharif 2026',
        bigha: 8,
        harvestedQuintals: 96,
        soldQuintals: 72,
        color: '#0284c7'
      },
      {
        id: 'crop_maize_kharif',
        name: 'Maize',
        hindiName: 'Makka',
        icon: '🌽',
        season: 'Kharif 2026',
        bigha: 2,
        harvestedQuintals: 24,
        soldQuintals: 24,
        color: '#7c3aed'
      }
    ],

    // Ledger Transactions
    transactions: [
      // --- RABI 2026-27 ---
      {
        id: 'tx_101',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_garlic_rabi',
        category: 'Seed',
        title: 'Seed (Beej) - Riyawan Silver Lahsun',
        amount: 24000,
        date: '18 Oct 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_102',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_garlic_rabi',
        category: 'Urea/Khad',
        title: 'DAP (3 Bags from Godam)',
        amount: 4050,
        date: '22 Oct 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_103',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_garlic_rabi',
        category: 'Mazdoor',
        title: 'Mazdoor (8 Workers × 3 Days @ ₹350) - Ropai',
        amount: 8400,
        date: '25 Oct 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_104',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_garlic_rabi',
        category: 'Dawai',
        title: 'Dawai / Spray - Thrips & Root Tonic',
        amount: 3800,
        date: '15 Nov 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_105',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_wheat_rabi',
        category: 'Seed',
        title: 'Seed (Beej) - Lokwan Wheat Certified',
        amount: 6400,
        date: '05 Nov 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_106',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_wheat_rabi',
        category: 'Diesel/Machinery',
        title: 'Apna Tractor (15L Diesel from Store) - Buvai',
        amount: 1380,
        date: '06 Nov 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_107',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_wheat_rabi',
        category: 'Urea/Khad',
        title: 'Urea (4 Bags from Godam)',
        amount: 1080,
        date: '28 Nov 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_108',
        type: 'expense',
        season: 'Rabi 2026-27',
        cropId: 'crop_wheat_rabi',
        category: 'Bijli',
        title: 'Bijli / Sinchai Pump Bill',
        amount: 2200,
        date: '04 Dec 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_109',
        type: 'sale',
        season: 'Rabi 2026-27',
        cropId: 'crop_garlic_rabi',
        title: 'Mandi Bikri - 4 Qtl @ ₹11,500/Qtl',
        qtyQuintals: 4,
        ratePerQuintal: 11500,
        grossAmount: 46000,
        deductions: 600,
        netPayable: 45400,
        receivedAmount: 45400,
        pendingUdhaar: 0,
        buyer: 'Shree Ganesh Traders, Mandsaur Mandi',
        date: '10 Dec 2026'
      },

      // --- KHARIF 2026 ---
      {
        id: 'tx_201',
        type: 'expense',
        season: 'Kharif 2026',
        cropId: 'crop_soybean_kharif',
        category: 'Seed',
        title: 'Seed (Beej) - JS-2034 Soybean',
        amount: 16800,
        date: '24 Jun 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_202',
        type: 'expense',
        season: 'Kharif 2026',
        cropId: 'crop_soybean_kharif',
        category: 'Mazdoor',
        title: 'Mazdoor Theka - Soybean Katai & Threshing',
        amount: 19500,
        date: '12 Oct 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_203',
        type: 'expense',
        season: 'Kharif 2026',
        cropId: 'crop_soybean_kharif',
        category: 'Dawai',
        title: 'Dawai / Herbicide & Caterpillar Spray',
        amount: 9200,
        date: '05 Aug 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_204',
        type: 'sale',
        season: 'Kharif 2026',
        cropId: 'crop_soybean_kharif',
        title: 'Mandi Bikri - 72 Qtl @ ₹4,650/Qtl',
        qtyQuintals: 72,
        ratePerQuintal: 4650,
        grossAmount: 334800,
        deductions: 2300,
        netPayable: 332500,
        receivedAmount: 304000,
        pendingUdhaar: 28500,
        buyer: 'Mahavir Traders, Indore Mandi',
        date: '20 Oct 2026'
      },
      {
        id: 'tx_205',
        type: 'expense',
        season: 'Kharif 2026',
        cropId: 'crop_maize_kharif',
        category: 'Seed',
        title: 'Seed & Khad - Hybrid Makka',
        amount: 7500,
        date: '28 Jun 2026',
        paymentStatus: 'Paid'
      },
      {
        id: 'tx_206',
        type: 'sale',
        season: 'Kharif 2026',
        cropId: 'crop_maize_kharif',
        title: 'Mandi Bikri - 24 Qtl @ ₹2,150/Qtl',
        qtyQuintals: 24,
        ratePerQuintal: 2150,
        grossAmount: 51600,
        deductions: 400,
        netPayable: 51200,
        receivedAmount: 51200,
        pendingUdhaar: 0,
        buyer: 'Kisan Agro Mandi, Dewas',
        date: '15 Oct 2026'
      }
    ]
  };
})(window);
