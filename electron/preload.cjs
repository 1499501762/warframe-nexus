const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wfNexusDesktop', {
  isDesktop: true,
  fetchWorldstate: (options = {}) => ipcRenderer.invoke('wf-nexus:worldstate', {
    lang: options.lang === 'en' ? 'en' : 'zh',
    region: options.region === 'cn' ? 'cn' : 'global',
    fresh: Boolean(options.fresh),
  }),
  getRivenTradeData: () => ipcRenderer.invoke('wf-nexus:riven-trade'),
  getRivenTradePreset: (options = {}) => ipcRenderer.invoke('wf-nexus:riven-trade-preset', {
    preset: Number(options.preset),
    lang: options.lang === 'en' ? 'en' : 'zh',
    offset: Number(options.offset) || 0,
    limit: Number(options.limit) || 100,
  }),
  fetchWeaponStores: () => ipcRenderer.invoke('wf-nexus:weapon-stores'),
  getDiagnostics: () => ipcRenderer.invoke('wf-nexus:diagnostics'),
});
