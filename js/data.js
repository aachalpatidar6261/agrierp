/* ==========================================================================
   Kisan Khata (FarmLedger) — Clean Domain Configuration & Initial State
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  KK.STORAGE_KEY = 'kisan_khata_clean_v2';

  KK.TABS = [
    { id: 'overview', label: 'Overview', sub: 'Hisaab', icon: '📊' },
    { id: 'crops', label: 'Crops & Land', sub: 'Fasalein', icon: '🌾' },
    { id: 'godam', label: 'Godam & Store', sub: 'Stock', icon: '🏚️' },
    { id: 'ledger', label: 'Khata Bahi', sub: 'Ledger', icon: '📒' },
    { id: 'entry', label: 'Record Entry', sub: 'Add New', icon: '✍️' },
    { id: 'assistant', label: 'Ask Hisaab', sub: 'Sahayak', icon: '💬' },
    { id: 'backup', label: 'Backup & Sync', sub: 'E2EE Cloud', icon: '☁️' }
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
    farmerName: 'My Farm',
    totalLandBigha: 10,
    selectedPeriod: 'Rabi 2026-27',
    selectedCropId: 'ALL',
    activeTab: 'overview',
    entrySubTab: 'kharcha',   // 'kharcha' | 'bikri' | 'oldstock'
    godamSubTab: 'inputs',    // 'inputs' | 'harvest'
    ledgerFilter: 'ALL',      // 'ALL' | 'expense' | 'sale' | 'store_purchase' | 'udhaar'
    backupSubTab: 'pump',     // 'pump' | 'localdb'

    // Empty Farm Store / Godam Bulk Inputs Inventory
    store: {
      Urea: { name: 'Urea', unit: 'Bags', qty: 0, avgCost: 0, icon: '🧪', lowThreshold: 3 },
      DAP: { name: 'DAP', unit: 'Bags', qty: 0, avgCost: 0, icon: '🟣', lowThreshold: 2 },
      Diesel: { name: 'Diesel', unit: 'Liters', qty: 0, avgCost: 0, icon: '⛽', lowThreshold: 15 }
    },

    // Clean empty arrays
    crops: [],
    transactions: []
  };
})(window);
