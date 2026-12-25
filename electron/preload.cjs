const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wfNexusDesktop', {
  isDesktop: true,
  fetchWorldstate: (options = {}) => ipcRenderer.invoke('wf-nexus:worldstate', {
    lang: options.lang === 'en' ? 'en' : 'zh',
    region: options.region === 'cn' ? 'cn' : 'global',
    fresh: Boolean(options.fresh),
  }),
  getRivenTradeData: () => ipcRenderer.invoke('wf-nexus:riven-trade'),
  fetchWeaponStores: () => ipcRenderer.invoke('wf-nexus:weapon-stores'),
  getDiagnostics: () => ipcRenderer.invoke('wf-nexus:diagnostics'),
});
