const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('quantumDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  bridgeUrl: `ws://127.0.0.1:${process.env.QC_BRIDGE_PORT || 52021}`,
  version: '1.0.0',
});
