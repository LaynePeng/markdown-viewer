const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('mdv', {
  chooseDir: () => ipcRenderer.invoke('choose-open-directory'),
  chooseFile: () => ipcRenderer.invoke('choose-open-file'),
  readDir: (d) => ipcRenderer.invoke('read-dir', d),
  readFile: (f) => ipcRenderer.invoke('read-file', f),
  writeFile: (f, c) => ipcRenderer.invoke('write-file', f, c),
  watchFile: (f) => ipcRenderer.invoke('watch-file', f),
  openExternal: (u) => ipcRenderer.invoke('open-external', u),
  revealItem: (p) => ipcRenderer.invoke('reveal-item', p),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  renameItem: (oldPath, newName) => ipcRenderer.invoke('rename-item', oldPath, newName),
  trashItem: (p, extraWarning) => ipcRenderer.invoke('trash-item', p, extraWarning),
  getVersion: () => ipcRenderer.invoke('get-version'),
  associateFiles: () => ipcRenderer.invoke('associate-files'),
  printPage: (opts) => ipcRenderer.invoke('print-page', opts),
  printPreview: (opts) => ipcRenderer.invoke('print-preview', opts),
  listPrinters: () => ipcRenderer.invoke('list-printers'),
  exportPdf: (opts) => ipcRenderer.invoke('export-pdf', opts),
  filePathFor: (f) => webUtils.getPathForFile(f),
  onOpenFile: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('open-file', h);
    return () => ipcRenderer.removeListener('open-file', h);
  },
  onShowAbout: (cb) => {
    const h = () => cb();
    ipcRenderer.on('show-about', h);
    return () => ipcRenderer.removeListener('show-about', h);
  },
  onMenuCommand: (cb) => {
    const h = (_e, cmd) => cb(cmd);
    ipcRenderer.on('menu-command', h);
    return () => ipcRenderer.removeListener('menu-command', h);
  },
  onFileChanged: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('file-changed', h);
    return () => ipcRenderer.removeListener('file-changed', h);
  },
  onTreeChanged: (cb) => {
    const h = (_e, d) => cb(d);
    ipcRenderer.on('tree-changed', h);
    return () => ipcRenderer.removeListener('tree-changed', h);
  }
});