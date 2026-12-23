/* ==========================================================================
   Tab 3: More (Crops & Land, Godam & Store, Detailed Entry, Backup & Settings)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function renderMoreTab() {
    const { store } = KK;
    const subTab = store.state.moreSubTab || 'crops';

    const subNavHtml = `
      <div class="kk-segmented grid-cols-2 sm:grid-cols-4">
        <button
          type="button"
          onclick="KisanKhata.actions.setMoreSubTab('crops')"
          class="kk-seg-btn py-2.5 text-sm ${subTab === 'crops' ? 'is-active' : ''}"
        >
          🌾 Crops & Land
        </button>
        <button
          type="button"
          onclick="KisanKhata.actions.setMoreSubTab('godam')"
          class="kk-seg-btn py-2.5 text-sm ${subTab === 'godam' ? 'is-active' : ''}"
        >
          🏚️ Godam & Store
        </button>
        <button
          type="button"
          onclick="KisanKhata.actions.setMoreSubTab('entry')"
          class="kk-seg-btn py-2.5 text-sm ${subTab === 'entry' ? 'is-active' : ''}"
        >
          🌾 Bikri
        </button>
        <button
          type="button"
          onclick="KisanKhata.actions.setMoreSubTab('backup')"
          class="kk-seg-btn py-2.5 text-sm ${subTab === 'backup' ? 'is-active' : ''}"
        >
          ☁️ Backup & Sync
        </button>
      </div>
    `;

    const moduleMap = {
      crops: KK.tabs.crops,
      godam: KK.tabs.godam,
      entry: KK.tabs.entry,
      backup: KK.tabs.backup
    };
    const activeMod = moduleMap[subTab] || KK.tabs.crops;
    const innerHtml = activeMod && typeof activeMod.render === 'function' ? activeMod.render() : '';

    return `
      <div class="space-y-4 animate-kk-panel">
        ${subNavHtml}
        <div>
          ${innerHtml}
        </div>
      </div>
    `;
  }

  function afterRenderMoreTab() {
    const subTab = KK.store.state.moreSubTab || 'crops';
    const moduleMap = {
      crops: KK.tabs.crops,
      godam: KK.tabs.godam,
      entry: KK.tabs.entry,
      backup: KK.tabs.backup
    };
    const activeMod = moduleMap[subTab];
    if (activeMod && typeof activeMod.afterRender === 'function') {
      activeMod.afterRender();
    }
  }

  KK.tabs = KK.tabs || {};
  KK.tabs.more = {
    render: renderMoreTab,
    afterRender: afterRenderMoreTab
  };
})(window);
