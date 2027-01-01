/* 测试桩：模拟 preload 暴露的 window.mdv。
   readDir 读取内存中的假目录树（路径 → {名字: {isDir, mtime}}），
   rename / trash 会真正修改目录树，使 renderTree 刷新后能看到效果。
   调用记录通过 __getCalls 暴露给页面上下文。 */
const { contextBridge } = require('electron');

const calls = [];

/* 打印机列表可被测试切换（无打印机场景） */
let printerMode = 'normal';
/* 预览返回的 PDF 页数（测试页码校验用），默认 1 页 */
let previewPageCount = 1;

/* 生成 N 页的最小合法 PDF */
function miniPdf(n) {
  const count = Math.max(1, n | 0);
  const kids = [];
  const objs = [];
  for (let i = 0; i < count; i++) kids.push((3 + i) + ' 0 R');
  objs.push('1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj');
  objs.push('2 0 obj<</Type/Pages/Kids[' + kids.join(' ') + ']/Count ' + count + '>>endobj');
  for (let i = 0; i < count; i++) {
    objs.push((3 + i) + ' 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj');
  }
  return '%PDF-1.4\n' + objs.join('\n') + '\ntrailer<</Root 1 0 R>>\n%%EOF';
}
function fakePrinters() {
  if (printerMode === 'none') return { ok: true, printers: [], defaultName: '' };
  return {
    ok: true,
    defaultName: 'Fake Printer A',
    printers: [
      { name: 'Fake Printer A', displayName: 'Fake Printer A', isDefault: true },
      { name: 'Fake Printer B', displayName: 'Fake Printer B', isDefault: false }
    ]
  };
}

const dirs = {
  '/fake/root': {
    sub: { isDir: true, mtime: 1 },
    'a.md': { isDir: false, mtime: 2 },
    'b.md': { isDir: false, mtime: 3 }
  },
  '/fake/root/sub': {
    'c.md': { isDir: false, mtime: 4 }
  }
};

function listDir(dir) {
  const node = dirs[dir];
  if (!node) return { ok: false };
  const items = [];
  for (const [name, meta] of Object.entries(node)) {
    items.push({
      name,
      path: dir + '/' + name,
      isDir: meta.isDir,
      ext: meta.isDir ? '' : (name.slice(name.lastIndexOf('.')) || ''),
      mtime: meta.mtime
    });
  }
  return { ok: true, items };
}

function parentOf(p) { return p.slice(0, p.lastIndexOf('/')); }
function baseOf(p) { return p.slice(p.lastIndexOf('/') + 1); }

/* 目录改名后，其子孙目录的键也要跟着换前缀 */
function rekeyDirChildren(oldPath, newPath) {
  const prefix = oldPath + '/';
  for (const key of Object.keys(dirs)) {
    if (key.startsWith(prefix)) {
      dirs[newPath + key.slice(oldPath.length)] = dirs[key];
      delete dirs[key];
    }
  }
}

contextBridge.exposeInMainWorld('mdv', {
  chooseDir: () => Promise.resolve({ ok: false }),
  chooseFile: () => Promise.resolve({ ok: false }),
  readDir: (d) => Promise.resolve(listDir(d)),
  readFile: (f) => Promise.resolve(f && /\.(md|markdown|mdown|mkd)$/i.test(f) ? { ok: true, content: '# ' + baseOf(f) + '\n' } : { ok: false }),
  writeFile: () => Promise.resolve({ ok: false }),
  watchFile: () => Promise.resolve({ ok: true }),
  openExternal: (u) => { calls.push(['openExternal', u]); return Promise.resolve({ ok: true }); },
  revealItem: (p) => { calls.push(['reveal', p]); return Promise.resolve({ ok: true }); },
  openPath: (p) => { calls.push(['open', p]); return Promise.resolve({ ok: true }); },
  renameItem: (oldPath, newName) => {
    calls.push(['rename', oldPath, newName]);
    const parent = dirs[parentOf(oldPath)];
    const oldName = baseOf(oldPath);
    if (!parent || !parent[oldName]) return Promise.resolve({ ok: false, error: '原路径不存在' });
    if (parent[newName]) return Promise.resolve({ ok: false, error: '已存在同名文件或文件夹' });
    parent[newName] = parent[oldName];
    delete parent[oldName];
    const newPath = parentOf(oldPath) + '/' + newName;
    if (parent[newName].isDir) {
      dirs[newPath] = dirs[oldPath] || {};
      delete dirs[oldPath];
      rekeyDirChildren(oldPath, newPath);
    }
    return Promise.resolve({ ok: true, path: newPath });
  },
  trashItem: (p) => {
    calls.push(['trash', p]);
    const parent = dirs[parentOf(p)];
    const name = baseOf(p);
    if (!parent || !parent[name]) return Promise.resolve({ ok: false, error: '路径不存在' });
    const wasDir = parent[name].isDir;
    delete parent[name];
    if (wasDir) {
      delete dirs[p];
      for (const key of Object.keys(dirs)) {
        if (key.startsWith(p + '/')) delete dirs[key];
      }
    }
    return Promise.resolve({ ok: true });
  },
  getVersion: () => Promise.resolve('0.0.0-test'),
  associateFiles: () => Promise.resolve({ ok: false }),
  printPage: (opts) => { calls.push(['printPage', opts]); return Promise.resolve({ ok: true }); },
  printPreview: (opts) => {
    calls.push(['printPreview', opts]);
    /* N 页合法 PDF（N 可调），让预览渲染与页码越界校验都能跑通 */
    return Promise.resolve({ ok: true, data: Buffer.from(miniPdf(previewPageCount), 'latin1').toString('base64') });
  },
  listPrinters: () => {
    calls.push(['listPrinters']);
    return Promise.resolve(fakePrinters());
  },
  exportPdf: (opts) => { calls.push(['exportPdf', opts]); return Promise.resolve({ ok: true, path: '/fake/out.pdf' }); },
  filePathFor: () => null,
  onOpenFile: () => () => {},
  onShowAbout: () => () => {},
  onMenuCommand: () => () => {},
  onFileChanged: () => () => {},
  onTreeChanged: () => () => {},
  __getCalls: () => calls.slice(),
  __setPrinterMode: (m) => { printerMode = m; },
  __setPreviewPages: (n) => { previewPageCount = n; }
});
