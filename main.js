const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const os = require('os');
const { pathToFileURL } = require('url');

const INDEX_URL = pathToFileURL(path.join(__dirname, 'renderer', 'index.html')).href;

let mainWindow = null;
let pendingFile = null;
let windowReady = false;

let watchedFile = null;
let dirWatcher = null;
let dirWatchTimer = null;
let fileWatchTimer = null;
const WATCH_DEBOUNCE = 200;

app.setName('Markdown Viewer');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Markdown Viewer',
    icon: path.join(__dirname, 'build', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    windowReady = true;
    mainWindow.show();
    if (pendingFile) { sendOpen(pendingFile); pendingFile = null; }
  });
  mainWindow.on('closed', () => { mainWindow = null; windowReady = false; stopWatching(); });

  /* 防止页面内链接/导航把应用窗口带离 index.html（如相对路径链接） */
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (url !== INDEX_URL) e.preventDefault();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

/* macOS：冷启动（双击/命令行）时系统会尽早发出 open-file 事件，
   必须在本模块顶层注册，避免事件在窗口就绪前被丢弃 */
app.on('open-file', (e, filePath) => {
  e.preventDefault();
  if (mainWindow && windowReady) sendOpen(filePath);
  else pendingFile = filePath;
});

/* 命令行传参：打包版也生效（Windows 双击走 argv，macOS 命令行传参） */
const arg = process.argv.find(a => /\.(md|markdown|mdown|mkd)$/i.test(a) && !a.startsWith('-'));
if (arg) pendingFile = path.resolve(arg);

/* 单实例锁：Windows 上应用已运行时再双击 .md 关联文件，
   复用现有窗口定位文件，而不是启动第二个实例 */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const f = argv.find(a => /\.(md|markdown|mdown|mkd)$/i.test(a) && !a.startsWith('-'));
    if (f) {
      if (mainWindow && windowReady) sendOpen(path.resolve(f));
      else pendingFile = path.resolve(f);
    } else if (mainWindow) {
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    setupMenu();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
}

/* ---------- About 菜单 ---------- */
function showAbout() {
  mainWindow?.webContents.send('show-about');
}

ipcMain.handle('open-external', (_e, url) => {
  if (typeof url === 'string' && /^(https?:|file:)\/\//i.test(url)) shell.openExternal(url);
  return { ok: true };
});

/* 版本号唯一来源：package.json（打包后读 app.asar 内版本） */
ipcMain.handle('get-version', () => app.getVersion());

function setupMenu() {
  const isMac = process.platform === 'darwin';
  const aboutItem = {
    label: '关于 Markdown Viewer',
    click: showAbout
  };
  /* 打印 / 导出：菜单快捷键（CmdOrCtrl+P / CmdOrCtrl+Shift+P）会先于渲染进程
     的 keydown 被菜单捕获，所以统一走 IPC 通知渲染进程执行，避免双路径。 */
  const printItem = {
    label: '打印…',
    accelerator: 'CmdOrCtrl+P',
    click: () => mainWindow?.webContents.send('menu-command', 'print')
  };
  const exportPdfItem = {
    label: '导出为 PDF…',
    accelerator: 'CmdOrCtrl+Shift+P',
    click: () => mainWindow?.webContents.send('menu-command', 'export-pdf')
  };
  const fileMenu = {
    label: '文件',
    submenu: [
      ...(isMac ? [{ role: 'close' }] : []),
      { type: 'separator' },
      printItem,
      exportPdfItem,
      ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit' }])
    ]
  };
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        aboutItem,
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    fileMenu,
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    ...(isMac ? [] : [{ role: 'help', submenu: [aboutItem] }])
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

function sendOpen(filePath) {
  mainWindow.webContents.send('open-file', filePath);
  mainWindow.focus();
}

ipcMain.handle('choose-open-file', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd'] }]
  });
  return { ok: !r.canceled && !!r.filePaths[0], path: r.filePaths[0] || null };
});

ipcMain.handle('choose-open-directory', async () => {
  const r = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
  return { ok: !r.canceled && !!r.filePaths[0], path: r.filePaths[0] || null };
});

const MD_EXT = new Set(['.md', '.markdown', '.mdown', '.mkd']);

ipcMain.handle('read-dir', async (_e, dirPath) => {
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true }).catch(() => null);
  if (!entries) return { ok: false };
  const items = [];
  for (const d of entries) {
    if (d.name.startsWith('.')) continue;
    if (!d.isDirectory() && !MD_EXT.has(path.extname(d.name).toLowerCase())) continue;
    const fullPath = path.join(dirPath, d.name);
    let mtime = 0;
    try {
      const st = await fs.promises.stat(fullPath);
      mtime = st.mtimeMs;
    } catch { /* noop */ }
    items.push({ name: d.name, path: fullPath, isDir: d.isDirectory(), ext: path.extname(d.name).toLowerCase(), mtime });
  }
  items.sort((a, b) => (b.isDir - a.isDir) || a.name.localeCompare(b.name, 'zh'));
  return { ok: true, items };
});

ipcMain.handle('read-file', async (_e, filePath) => {
  const stat = await fs.promises.stat(filePath).catch(() => null);
  if (!stat || !stat.isFile()) return { ok: false };
  try {
    return { ok: true, content: await fs.promises.readFile(filePath, 'utf8') };
  } catch {
    return { ok: false, error: '无法读取（可能是二进制文件）' };
  }
});

ipcMain.handle('write-file', async (_e, filePath, content) => {
  const stat = await fs.promises.stat(filePath).catch(() => null);
  if (!stat || !stat.isFile()) return { ok: false, error: '目标不是有效文件' };
  try {
    await fs.promises.writeFile(filePath, String(content), 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: '保存失败：' + (err && err.message ? err.message : String(err)) };
  }
});

/* ---------- 文件管理（右键菜单：删除 / 重命名 / 打开所在文件夹） ---------- */

function validLocalPath(p) {
  return typeof p === 'string' && p.length > 0 && path.isAbsolute(p);
}

ipcMain.handle('reveal-item', (_e, targetPath) => {
  if (!validLocalPath(targetPath)) return { ok: false, error: '无效路径' };
  shell.showItemInFolder(targetPath);
  return { ok: true };
});

ipcMain.handle('open-path', async (_e, targetPath) => {
  if (!validLocalPath(targetPath)) return { ok: false, error: '无效路径' };
  /* shell.openPath 返回 Promise<string>（错误信息，空串表示成功），
     不 await 会拿到 Promise 对象，导致永远报「打开失败：[object Promise]」 */
  try {
    const errMsg = await shell.openPath(targetPath);
    if (errMsg) return { ok: false, error: '打开失败：' + errMsg };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: '打开失败：' + ((err && err.message) || String(err)) };
  }
});

ipcMain.handle('rename-item', async (_e, oldPath, newName) => {
  if (!validLocalPath(oldPath)) return { ok: false, error: '无效路径' };
  const name = String(newName || '').trim();
  if (!name) return { ok: false, error: '名称不能为空' };
  if (/[\\/]/.test(name) || name === '.' || name === '..') return { ok: false, error: '名称不能包含 / \\ 或为 . ..' };
  const stat = await fs.promises.stat(oldPath).catch(() => null);
  if (!stat) return { ok: false, error: '原路径不存在（可能已被移动或删除）' };
  const newPath = path.join(path.dirname(oldPath), name);
  if (path.resolve(newPath) === path.resolve(oldPath)) return { ok: false, error: '名称没有变化' };
  const exists = await fs.promises.stat(newPath).catch(() => null);
  if (exists) return { ok: false, error: '已存在同名文件或文件夹' };
  try {
    await fs.promises.rename(oldPath, newPath);
    return { ok: true, path: newPath };
  } catch (err) {
    return { ok: false, error: '重命名失败：' + (err && err.message ? err.message : String(err)) };
  }
});

/* 删除 = 移到系统废纸篓（可恢复）。renderer 可传 extraWarning 提示未保存修改等 */
ipcMain.handle('trash-item', async (_e, targetPath, extraWarning) => {
  if (!validLocalPath(targetPath)) return { ok: false, error: '无效路径' };
  const stat = await fs.promises.stat(targetPath).catch(() => null);
  if (!stat) return { ok: false, error: '路径不存在（可能已被删除）' };
  const name = path.basename(targetPath);
  const detail = [
    typeof extraWarning === 'string' && extraWarning ? extraWarning : '',
    stat.isDirectory()
      ? '该文件夹及其全部内容将被移到废纸篓，可从废纸篓恢复。'
      : '该文件将被移到废纸篓，可从废纸篓恢复。'
  ].filter(Boolean).join('\n');
  const r = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    buttons: ['移到废纸篓', '取消'],
    defaultId: 0,
    cancelId: 1,
    message: `删除「${name}」？`,
    detail
  });
  if (r.response !== 0) return { ok: false, canceled: true };
  try {
    await shell.trashItem(targetPath);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: '删除失败：' + (err && err.message ? err.message : String(err)) };
  }
});

/* ---------- 监听文件修改 / 目录变化 ---------- */
function stopWatching() {
  if (dirWatchTimer) { clearTimeout(dirWatchTimer); dirWatchTimer = null; }
  if (fileWatchTimer) { clearTimeout(fileWatchTimer); fileWatchTimer = null; }
  if (dirWatcher) {
    try { dirWatcher.close(); } catch { /* noop */ }
    dirWatcher = null;
  }
  watchedFile = null;
}

function notifyFileChanged() {
  if (fileWatchTimer) clearTimeout(fileWatchTimer);
  fileWatchTimer = setTimeout(() => {
    fileWatchTimer = null;
    if (watchedFile) mainWindow?.webContents.send('file-changed', watchedFile);
  }, WATCH_DEBOUNCE);
}

function notifyTreeChanged() {
  if (dirWatchTimer) clearTimeout(dirWatchTimer);
  dirWatchTimer = setTimeout(() => {
    dirWatchTimer = null;
    if (watchedFile) mainWindow?.webContents.send('tree-changed', path.dirname(watchedFile));
  }, WATCH_DEBOUNCE);
}

function startWatching(filePath) {
  if (watchedFile === filePath && dirWatcher) return;
  stopWatching();
  watchedFile = filePath;
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  const setup = () => {
    try {
      dirWatcher = fs.watch(dir, (_event, filename) => {
        if (!filename) {
          notifyTreeChanged();
          return;
        }
        const name = String(filename);
        if (name === base) {
          notifyFileChanged();
          notifyTreeChanged();
        } else if (!name.startsWith('.') && (MD_EXT.has(path.extname(name).toLowerCase()) || !path.extname(name))) {
          notifyTreeChanged();
        }
      });
      dirWatcher.on('error', () => { stopWatching(); });
    } catch {
      dirWatcher = null;
    }
  };
  setup();
}

ipcMain.handle('watch-file', (_e, filePath) => {
  if (!filePath) { stopWatching(); return { ok: true }; }
  if (!watchedFile || path.dirname(filePath) !== path.dirname(watchedFile) || path.basename(filePath) !== path.basename(watchedFile)) {
    startWatching(filePath);
  }
  return { ok: true };
});

/* ---------- 打印 / 导出 PDF ----------
   打印与导出都直接用渲染进程当前的文档（已渲染好的 Mermaid / PlantUML /
   图片都存在于 DOM 中），打印样式由 renderer/styles.css 的 @media print 负责。
   PDF 生成走 printToPDF，与平台无关（Windows / macOS / Linux 同一份代码），
   内置打印预览也直接渲染这份 PDF，所以「预览 = 实际打印结果」。 */

const PDF_FOOTER = '<div style="width:100%;padding:0 12mm;font-size:9px;color:#8b949e;'
  + 'font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',\'PingFang SC\',\'Microsoft YaHei\',sans-serif;'
  + 'display:flex;justify-content:space-between;">'
  + '<span class="title"></span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>';

/* 纸张/方向/边距的合法值（前端传什么都要在这里兜一道） */
const PAPER_SIZES = new Set(['A3', 'A4', 'A5', 'Letter', 'Legal']);
const PAGE_MARGINS = { top: 0.55, bottom: 0.63, left: 0.47, right: 0.47 }; /* 英寸，与页脚模板的 12mm 内边距对齐 */

/* 解析「打印页码」输入：支持 `1-3,5` 这种写法，返回 1-based 的闭区间列表。
   分隔符宽容一些（中文逗号/分号/顿号/空格），区间内的短横线也接受全角。
   顺序很重要：先把横线统一成 `-` 并去掉它两侧的空格（例：`1 - 3` → `1-3`），
   否则空格会被当成项分隔符拆成 `1`、`-`、`3`。 */
function parsePageRanges(input) {
  const raw = String(input == null ? '' : input).trim();
  if (!raw) return { ok: true, list: [], str: '' };
  const norm = raw
    .replace(/[–—~～\u2010-\u2015]+/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/[，、;；\s]+/g, ',')
    .replace(/,+/g, ',')
    .replace(/^,|,$/g, '');
  const list = [];
  for (const part of norm.split(',')) {
    if (!part) continue;
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) return { ok: false, error: '页码格式无法识别：' + part };
    let from = parseInt(m[1], 10);
    let to = m[2] ? parseInt(m[2], 10) : from;
    if (from < 1 || to < 1) return { ok: false, error: '页码必须从 1 开始' };
    if (to < from) return { ok: false, error: '页码范围写反了：' + part };
    list.push({ from, to });
  }
  if (!list.length) return { ok: true, list: [], str: '' };
  list.sort((a, b) => a.from - b.from || a.to - b.to);
  /* 排序后合并相邻/重叠区间，避免 `1-3,2-4` 这类重复输出 */
  const merged = [list[0]];
  for (let i = 1; i < list.length; i++) {
    const cur = merged[merged.length - 1];
    const nxt = list[i];
    if (nxt.from <= cur.to + 1) cur.to = Math.max(cur.to, nxt.to);
    else merged.push({ ...nxt });
  }
  const str = merged.map(r => (r.from === r.to ? String(r.from) : r.from + '-' + r.to)).join(',');
  return { ok: true, list: merged, str };
}

function normalizePrintOpts(opts) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const paperSize = PAPER_SIZES.has(o.paperSize) ? o.paperSize : 'A4';
  const landscape = o.orientation === 'landscape';
  const copies = Math.min(Math.max(parseInt(o.copies, 10) || 1, 1), 99);
  /* 页码区间：格式不对时不能静默当成「没有页码」——那会把用户只想要的
     几页默默打印成整本文档。这里直接报错，让调用方把错推给用户。 */
  const hasRangeOpt = o.pageRanges != null && String(o.pageRanges).trim() !== '';
  const pr = parsePageRanges(o.pageRanges);
  if (hasRangeOpt && !pr.ok) {
    return { paperSize, landscape, copies, ranges: [], rangeStr: '', pageRangeError: pr.error };
  }
  return { paperSize, landscape, copies, ranges: pr.list, rangeStr: pr.str, pageRangeError: '' };
}

/* 生成打印版 PDF：打印预览、导出 PDF 共用同一套参数，保证三者版面一致。
   注意 preferCSSPageSize 必须为 false，且 CSS 里不能写 @page size，
   否则传入的 pageSize / landscape 会被忽略。 */
function buildPrintPdf(wc, opts) {
  const { paperSize, landscape, rangeStr, pageRangeError } = normalizePrintOpts(opts);
  if (pageRangeError) return Promise.reject(new Error(pageRangeError));
  const o = {
    pageSize: paperSize,
    printBackground: true,
    preferCSSPageSize: false,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: PDF_FOOTER,
    margins: PAGE_MARGINS,
    generateDocumentOutline: true,
    landscape
  };
  if (rangeStr) o.pageRanges = rangeStr;
  return wc.printToPDF(o);
}

/* 内置打印预览：把当前文档渲染成与打印完全一致的 PDF，返回给渲染进程用
   pdf.js 自己画（不依赖系统对话框的预览面板，那个在 Windows 上经常是空的） */
ipcMain.handle('print-preview', async (e, opts) => {
  try {
    const data = await buildPrintPdf(e.sender, opts);
    return { ok: true, data: data.toString('base64') };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err) };
  }
});

/* 调一次 wc.print，统一成 { ok, canceled?, timeout?, error? } 的结果。
   timeoutMs 为 0 表示不超时（走系统对话框时不能用超时，用户可能看很久）。 */
function runPrint(wc, printOpts, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const done = (v) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(v);
    };
    if (timeoutMs > 0) {
      /* 某些虚拟打印机（Microsoft Print to PDF / XPS Document Writer 等）在静默打印时
         会弹一个文件名输入框，回调永远不返回；加超时避免界面卡在“打印中” */
      timer = setTimeout(() => done({ ok: false, timeout: true, error: '打印超时' }), timeoutMs);
    }
    try {
      wc.print(printOpts, (success, failureReason) => {
        if (success) { done({ ok: true }); return; }
        const reason = String(failureReason || '');
        if (/cancel/i.test(reason)) { done({ ok: false, canceled: true }); return; }
        done({ ok: false, error: reason || '打印失败' });
      });
    } catch (err) {
      done({ ok: false, error: (err && err.message) || String(err) });
    }
  });
}

/* 查打印机状态（Windows）。返回 { ok, status }；
   status 为 Get-Printer 的 PrinterStatus 字符串（如 "Normal" / "TonerLow"）。
   非 Windows 或查询失败时 ok=false，调用方按「无异常」处理。 */
function queryPrinterStatus(name) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || !name) { resolve({ ok: false }); return; }
    const safe = String(name).replace(/'/g, "''");
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command',
      `(Get-Printer -Name '${safe}' -ErrorAction SilentlyContinue).PrinterStatus`],
      { timeout: 8000 },
      (err, so) => {
        if (err) { resolve({ ok: false }); return; }
        resolve({ ok: true, status: String(so || '').trim() });
      });
  });
}

/* 打印机状态里带这些字样 → 驱动/系统需要人工确认才能出纸。
   典型：碳粉不足（TonerLow）、缺纸（PaperOut）、卡纸、门未关、脱机。 */
const NEED_CONFIRM_RE = /toner|ink|paper|jam|door|cover|tray|offline|error|intervention|output|full/i;

/* 打印：传了 deviceName 就走静默打印（不弹系统对话框）—— Windows / macOS 的
   系统打印对话框都不会给 Electron 页面渲染预览（Windows 会显示「此应用不支持
   打印预览」），所以预览用应用内的，纸张/方向/份数也都在应用内选，确认后直接送印。

   但静默打印有两个坑：
   1) 打印机状态告警（碳粉不足、缺纸、卡纸等）—— 驱动会在队列里等人工确认，
      静默模式没 UI，任务就卡在队列（Retained）不打印；而 wc.print 回调早已
      返回成功，光靠失败回退拦不住。所以打印前先查状态，要人工确认就直接
      走系统对话框（系统会弹提示，用户可点继续）。
   2) 驱动报错/超时 —— 静默手动失败时再回退一次系统对话框。 */
ipcMain.handle('print-page', async (e, opts) => {
  const wc = e.sender;
  const deviceName = opts && typeof opts.deviceName === 'string' ? opts.deviceName : '';
  const { paperSize, landscape, copies, ranges, pageRangeError } = normalizePrintOpts(opts);
  /* 页码写错就当场报错，不能默默地把整本文档全打出来 */
  if (pageRangeError) return { ok: false, error: pageRangeError };
  /* 测试用开关：关掉回退（否则会弹真实系统对话框，测试会卡住） */
  const allowFallback = !(opts && opts.dialogFallback === false);

  const printOpts = { printBackground: true, pageSize: paperSize, landscape, copies };
  /* wc.print 的 pageRanges 是 0-based 的 {from,to} 数组（与 printToPDF 的
     字符串形式不同），这里把 1-based 区间转过去 */
  if (ranges.length) {
    printOpts.pageRanges = ranges.map(r => ({ from: r.from - 1, to: r.to - 1 }));
  }

  /* 1) 指定打印机时先看它是否需要人工确认；不需要才静默打印 */
  let warnStatus = '';
  if (deviceName) {
    if (allowFallback) {
      /* printerStatus 仅测试用：直接给定状态字符串，避开查真实系统 */
      const fake = opts && typeof opts.printerStatus === 'string' ? opts.printerStatus : null;
      const st = fake !== null ? { ok: true, status: fake } : await queryPrinterStatus(deviceName);
      if (st.ok && NEED_CONFIRM_RE.test(st.status || '')) {
        /* 打印机有告警（碳粉不足等）：静默送印会在队列里卡住，直接走系统对话框 */
        warnStatus = st.status;
      }
    }
    if (!warnStatus) {
      const silent = await runPrint(wc, { ...printOpts, silent: true, deviceName }, 30000);
      if (silent.ok) return { ok: true };
      if (silent.canceled) return { ok: false, canceled: true };
      /* 打印失败（非用户取消）且允许回退：转系统对话框；否则报错 */
      if (!allowFallback) return { ok: false, error: silent.error || '打印失败' };
      warnStatus = silent.error || '静默打印失败';
    }
  }

  /* 2) 系统打印对话框（系统会弹提示，用户可直接确认/继续） */
  const viaDialog = await runPrint(wc, { ...printOpts, silent: false }, 0);
  if (viaDialog.ok) return { ok: true, viaDialog: true, warnStatus };
  if (viaDialog.canceled) return { ok: false, canceled: true };
  return { ok: false, error: viaDialog.error || '打印失败' };
});

/* 取系统默认打印机名：
   Electron 43 的 getPrintersAsync() 并不返回 isDefault（实测字段只有
   name/displayName/description/options），各平台得自己取。 */
function defaultPrinterName() {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      /* 注册表 Device 值形如 "HP M283fdw,winspool,Ne01:"，取第一个逗号前的部分 */
      execFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows', '/v', 'Device'],
        (err, so) => {
          if (err) { resolve(''); return; }
          const m = /Device\s+REG_SZ\s+([^,\r\n]+)/.exec(so || '');
          resolve(m ? m[1].trim() : '');
        });
      return;
    }
    if (process.platform === 'darwin') {
      execFile('lpstat', ['-d'], (err, so) => {
        if (err) { resolve(''); return; }
        const m = /system default destination:\s*(.+)/.exec(so || '');
        resolve(m ? m[1].trim() : '');
        });
      return;
    }
    /* Linux：LPDEST / PRINTER 环境变量，或 lpstat -d */
    if (process.env.LPDEST) { resolve(process.env.LPDEST); return; }
    if (process.env.PRINTER) { resolve(process.env.PRINTER); return; }
    execFile('lpstat', ['-d'], (err, so) => {
      if (err) { resolve(''); return; }
      const m = /system default destination:\s*(.+)/.exec(so || '');
      resolve(m ? m[1].trim() : '');
    });
  });
}

/* 返回系统打印机列表（含是否为默认打印机），供应用内选择打印机 */
ipcMain.handle('list-printers', async (e) => {
  try {
    const wc = e.sender;
    if (typeof wc.getPrintersAsync !== 'function') return { ok: true, printers: [], defaultName: '' };
    const [list, defName] = await Promise.all([wc.getPrintersAsync(), defaultPrinterName()]);
    const printers = (list || []).map(p => ({
      name: p.name,
      displayName: p.displayName || p.name,
      /* 默认标记：系统报表里带了就用它，否则按上面查到的默认打印机名匹配 */
      isDefault: !!p.isDefault || (defName && p.name === defName)
    }));
    const defaultName = (printers.find(p => p.isDefault) || {}).name || (printers[0] ? printers[0].name : '');
    return { ok: true, printers, defaultName };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err), printers: [], defaultName: '' };
  }
});

ipcMain.handle('export-pdf', async (e, opts) => {
  const wc = e.sender;
  const win = BrowserWindow.fromWebContents(wc);
  const suggested = (opts && typeof opts.filename === 'string' && opts.filename.trim()) ? opts.filename.trim() : 'document.pdf';
  const r = await dialog.showSaveDialog(win, {
    title: '导出为 PDF',
    defaultPath: suggested,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  try {
    /* 导出用与预览/打印同一套纸张参数（预览里选的） */
    const data = await buildPrintPdf(wc, opts);
    await fs.promises.writeFile(r.filePath, data);
    return { ok: true, path: r.filePath };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err) };
  }
});

/* ---------- 关联 Markdown 文件（设为默认打开方式） ---------- */
const ASSOCIATE_EXTS = ['.md', '.markdown', '.mdown', '.mkd'];

const ASSOCIATE_SWIFT = `
import CoreServices
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else { exit(2) }
let bundleId = args[1]
for ext in args.dropFirst(2) {
  guard let type = UTType(filenameExtension: ext) else { continue }
  let err = LSSetDefaultRoleHandlerForContentType(type.identifier as CFString, .viewer, bundleId as CFString)
  if err != 0 { exit(err) }
}
`;

function runExec(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, (err, _so, se) => (err ? reject(new Error((se || err.message || '').trim())) : resolve()));
  });
}

async function associateWindows() {
  const exe = process.execPath;
  const progId = 'MarkdownViewer.md';
  await runExec('reg', ['add', `HKCU\\Software\\Classes\\${progId}`, '/ve', '/d', 'Markdown 文档', '/f']);
  await runExec('reg', ['add', `HKCU\\Software\\Classes\\${progId}\\DefaultIcon`, '/ve', '/d', `"${exe}",0`, '/f']);
  await runExec('reg', ['add', `HKCU\\Software\\Classes\\${progId}\\shell\\open\\command`, '/ve', '/d', `"${exe}" "%1"`, '/f']);
  for (const ext of ASSOCIATE_EXTS) {
    await runExec('reg', ['add', `HKCU\\Software\\Classes\\${ext}`, '/ve', '/d', progId, '/f']);
  }
  return { ok: true, message: `已将 ${ASSOCIATE_EXTS.join(' / ')} 的默认打开方式设为 Markdown Viewer` };
}

async function associateMacOS() {
  const infoPlist = path.join(process.execPath, '..', '..', 'Info.plist');
  const plist = await fs.promises.readFile(infoPlist, 'utf8');
  const m = plist.match(/<key>CFBundleIdentifier<\/key>\s*<string>([^<]+)<\/string>/);
  if (!m) return { ok: false, message: '无法读取应用标识（CFBundleIdentifier）' };
  const dir = path.join(app.getPath('userData'), 'associate');
  await fs.promises.mkdir(dir, { recursive: true });
  const swiftPath = path.join(dir, 'associate.swift');
  const binPath = path.join(dir, 'associate');
  await fs.promises.writeFile(swiftPath, ASSOCIATE_SWIFT, 'utf8');
  await runExec('swiftc', [swiftPath, '-o', binPath]);
  await runExec(binPath, [m[1], ...ASSOCIATE_EXTS.map(e => e.slice(1))]);
  return { ok: true, message: '已将 .md 等 Markdown 文件的默认打开方式设为 Markdown Viewer' };
}

async function associateLinux() {
  const exe = process.execPath;
  const desktop = 'markdown-viewer.desktop';
  const appsDir = path.join(os.homedir(), '.local', 'share', 'applications');
  await fs.promises.mkdir(appsDir, { recursive: true });
  const desktopPath = path.join(appsDir, desktop);
  await fs.promises.writeFile(desktopPath,
    `[Desktop Entry]\nType=Application\nName=Markdown Viewer\nExec="${exe}" %U\nMimeType=text/markdown;\n`, 'utf8');
  for (const ext of ASSOCIATE_EXTS) {
    const so = await new Promise((resolve, reject) => {
      execFile('xdg-mime', ['query', 'filetype', `dummy${ext}`], (err, out, se) => (err ? reject(new Error((se || err.message || '').trim())) : resolve(out.trim())));
    });
    if (so && so !== 'application/octet-stream') {
      await runExec('xdg-mime', ['default', desktop, so]);
    }
  }
  return { ok: true, message: '已将 .md 等 Markdown 文件的默认打开方式设为 Markdown Viewer' };
}

ipcMain.handle('associate-files', async () => {
  if (!app.isPackaged) {
    return { ok: false, message: '开发模式无法关联，请在打包后的应用中使用此功能' };
  }
  try {
    if (process.platform === 'win32') return await associateWindows();
    if (process.platform === 'darwin') return await associateMacOS();
    if (process.platform === 'linux') return await associateLinux();
    return { ok: false, message: `当前平台（${process.platform}）暂不支持自动关联，请在系统设置中手动设置` };
  } catch (err) {
    return { ok: false, message: '关联失败：' + (err.message || String(err)) + '（也可在系统设置的默认应用中手动设置）' };
  }
});
