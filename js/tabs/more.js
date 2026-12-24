/* ==========================================================================
   Tab 3: More (Godam & Store, Bikri, Backup & Sync)
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  function resolveMoreSubTab(rawSub) {
    const valid = ['godam', 'entry', 'backup'];
    return valid.includes(rawSub) ? rawSub : 'godam';
  }

  function renderMoreTab() {
    const { store } = KK;
    const subTab = resolveMoreSubTab(store.state.moreSubTab);

    const subNavHtml = `
      <div class="kk-segmented grid-cols-3">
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
      godam: KK.tabs.godam,
      entry: KK.tabs.entry,
      backup: KK.tabs.backup
    };
    const activeMod = moduleMap[subTab] || KK.tabs.godam;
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
    const subTab = resolveMoreSubTab(KK.store.state.moreSubTab);
    const moduleMap = {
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
