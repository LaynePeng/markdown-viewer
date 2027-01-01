const { marked } = window.marked;
const api = window.mdv;

const $ = (s, r = document) => r.querySelector(s);

const treeEl = $('#tree');
const dirNameEl = $('#dir-name');
const filePathEl = $('#file-path');
const titleEl = $('#file-title');
const docEl = $('#doc');
const docContainerEl = $('#doc-container');
const contentEl = $('#content');
const emptyEl = $('#empty');
const dropOverlay = $('#drop-overlay');
const settingsPanel = $('#settings-panel');
const cssFileName = $('#cssfile-name');
const modalEl = $('#diagram-modal');
const zoomBody = $('#diagram-zoom');
const modalTitleEl = $('#modal-title');
const btnEdit = $('#btn-edit');
const btnSave = $('#btn-save');
const btnPrint = $('#btn-print');
const btnPdf = $('#btn-pdf');
const previewModal = $('#print-preview-modal');
const ppStageEl = $('#pp-stage');
const ppLoadingEl = $('#pp-loading');
const ppPagesEl = $('#pp-pages');
const ppZoomValEl = $('#pp-zoom-val');
const ppPrinterSel = $('#pp-printer-select');
const ppHintEl = $('#pp-hint');
const ppPrintBtn = $('#pp-print');
const ppPaperSel = $('#pp-paper-size');
const ppOrientationSel = $('#pp-orientation');
const ppCopiesInput = $('#pp-copies');
const ppRangesInput = $('#pp-page-ranges');
const editorEl = $('#editor');
const editorPane = $('#editor-pane');
const wysiwygEl = $('#wysiwyg');
const tbModeToggle = $('#tb-mode-toggle');
const insertModal = $('#insert-modal');
const insertModalTitle = $('#insert-modal-title');
const insertModalInput = $('#insert-modal-input');
const insertModalFile = $('#insert-modal-file');
const insertModalCancel = $('#insert-modal-cancel');
const insertModalOk = $('#insert-modal-ok');
const insertModalClose = $('#insert-modal-close');
const findBar = $('#find-bar');
const findInput = $('#find-input');
const findCount = $('#find-count');
const findPrevBtn = $('#find-prev');
const findNextBtn = $('#find-next');
const findCloseBtn = $('#find-close');
const tabsEl = $('#tabs');
const sortSelect = $('#sort-select');
const sortDirBtn = $('#sort-dir');
const activityBar = $('#activity-bar');
const sidebarEl = $('#sidebar');
const sidebarResizer = $('#sidebar-resizer');
const panelIcon = $('#panel-icon');
const panelCount = $('#panel-count');
const btnDir = $('#btn-dir');
const btnFavCurrent = $('#btn-fav-current');
const btnCollapseAll = $('#btn-collapse');
const btnClearRecent = $('#btn-clear-recent');
const btnSidebarCollapse = $('#btn-sidebar-collapse');
const btnSidebarExpand = $('#btn-sidebar-expand');
const favoritesView = $('#favorites-view');
const outlineView = $('#outline-view');
const recentView = $('#recent-view');
const sortRowEl = $('.sort-row');

const state = { root: null, expanded: new Set(), active: null, mermaidItems: [], plantumlItems: [], dir: '', sortBy: 'name', sortDir: 'asc', view: 'tree' };
/* 待完成的图表渲染（打印/导出前需要等它们画完） */
let pendingDiagrams = Promise.resolve();
const tabs = [];
let activeTabId = null;
let tabSeq = 0;

const ICONS = {
  dir: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M1.75 1A1.75 1.75 0 0 0 0 2.75v10.5C0 14.216.784 15 1.75 15h12.5A1.75 1.75 0 0 0 16 13.25v-8.5A1.75 1.75 0 0 0 14.25 3H7.5a.25.25 0 0 1-.2-.1l-.9-1.2C6.07 1.26 5.55 1 5 1H1.75Z"/></svg>',
  dirOpen: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.6 1h4.1c.3 0 .6.1.8.3l.9 1.2c.2.3.5.5.8.5h4.2c.9 0 1.6.7 1.6 1.6V13c0 .9-.7 1.6-1.6 1.6H2.6c-.9 0-1.6-.7-1.6-1.6V2.6C1 1.7 1.7 1 2.6 1Z"/><path d="M.5 5.5h15"/></svg>',
  file: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>',
  star: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="m8 1.9 1.9 3.86 4.26.62-3.08 3 .73 4.24L8 11.62l-3.81 2 .73-4.24-3.08-3 4.26-.62L8 1.9Z"/></svg>',
  starFilled: '<svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="m8 1.9 1.9 3.86 4.26.62-3.08 3 .73 4.24L8 11.62l-3.81 2 .73-4.24-3.08-3 4.26-.62L8 1.9Z"/></svg>',
  outline: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 3.5h11M2.5 8h7.5M2.5 12.5h10"/></svg>',
  clock: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="8" cy="8" r="6.25"/><path d="M8 4.3V8l2.7 1.7" stroke-linecap="round"/></svg>'
};

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function isMarkdown(p) {
  return /\.(md|markdown|mdown|mkd)$/i.test(p);
}

function sortItems(items) {
  return items.slice().sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    let cmp;
    if (state.sortBy === 'mtime') cmp = (a.mtime || 0) - (b.mtime || 0);
    else cmp = a.name.localeCompare(b.name, 'zh');
    return state.sortDir === 'desc' ? -cmp : cmp;
  });
}

function naturalSortDir() {
  return state.sortBy === 'mtime' ? 'desc' : 'asc';
}

function updateSortUI() {
  sortSelect.value = state.sortBy;
  sortDirBtn.textContent = state.sortDir === 'desc' ? '↓' : '↑';
  sortDirBtn.title = state.sortDir === 'desc' ? '当前：倒序，点击切换正序' : '当前：正序，点击切换倒序';
}

function renderTree(root) {
  state.root = root;
  treeEl.innerHTML = '';
  dirNameEl.textContent = basename(root);
  dirNameEl.title = root;
  const ul = document.createElement('ul');
  treeEl.appendChild(ul);
  loadLevel(root, ul);
  if (state.active) highlightTree(state.active);
  updateSidebarChrome();
}

async function loadLevel(dir, ul) {
  ul.dataset.loading = '1';
  const r = await api.readDir(dir);
  if (!r.ok) { delete ul.dataset.loading; return; }
  ul.innerHTML = '';
  for (const it of sortItems(r.items)) {
    ul.appendChild(nodeOf(it));
  }
  ul.dataset.loaded = '1';
  delete ul.dataset.loading;
}

function nodeOf(it) {
  const li = document.createElement('li');
  li.dataset.isDir = it.isDir ? '1' : '';
  li.dataset.path = it.path;
  if (it.isDir) {
    const span = document.createElement('span');
    span.className = 'dir';
    span.innerHTML = ICONS.dir + '<span class="nm">' + esc(it.name) + '</span>';
    li.appendChild(span);
    const sub = document.createElement('ul');
    li.appendChild(sub);
    li.addEventListener('click', async (e) => {
      e.stopPropagation();
      const opened = li.classList.toggle('open');
      if (opened) {
        state.expanded.add(it.path);
        span.innerHTML = ICONS.dirOpen + '<span class="nm">' + esc(it.name) + '</span>';
        if (sub.dataset.loaded !== '1') await loadLevel(it.path, sub);
      } else {
        state.expanded.delete(it.path);
        span.innerHTML = ICONS.dir + '<span class="nm">' + esc(it.name) + '</span>';
      }
    });
    /* 双击文件夹：先确保展开，再在系统文件管理器中打开 */
    li.addEventListener('dblclick', async (e) => {
      e.stopPropagation();
      if (!li.classList.contains('open')) {
        li.classList.add('open');
        state.expanded.add(it.path);
        span.innerHTML = ICONS.dirOpen + '<span class="nm">' + esc(it.name) + '</span>';
        if (sub.dataset.loaded !== '1') await loadLevel(it.path, sub);
      }
      const r = await api.openPath(it.path);
      if (r && !r.ok) toast(r.error || '打开失败');
    });
  } else {
    const span = document.createElement('span');
    span.className = 'file';
    span.innerHTML = ICONS.file + '<span class="nm">' + esc(it.name) + '</span>';
    li.appendChild(span);
    let clickTimer = null;
    li.addEventListener('click', (e) => {
      e.stopPropagation();
      if (clickTimer) {
        clearTimeout(clickTimer);
        clickTimer = null;
        openLocal(it.path, true);
        return;
      }
      clickTimer = setTimeout(() => {
        clickTimer = null;
        openLocal(it.path, false);
      }, 220);
    });
  }
  li.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    showTreeContextMenu(e, it);
  });
  if (it.isDir && state.expanded.has(it.path)) {
    li.classList.add('open');
    const span = li.querySelector('span.dir');
    if (span) span.innerHTML = ICONS.dirOpen + '<span class="nm">' + esc(it.name) + '</span>';
    loadLevel(it.path, li.querySelector('ul'));
  }
  return li;
}

async function openLocal(p, newTab) {
  if (!isMarkdown(p)) return;
  const r = await api.readFile(p);
  if (!r.ok) { toast('无法打开：' + basename(p)); return; }
  if (newTab) {
    addTab(p, r.content);
  } else {
    const existing = tabs.find(t => t.filePath === p);
    if (existing) {
      switchTab(existing.id);
    } else if (tabs.length > 0) {
      const tab = getActiveTab();
      /* 当前标签有未保存修改时不能覆盖（会丢修改），新开一个标签页 */
      if (tab && (tab.dirty || tab.editing)) {
        addTab(p, r.content);
      } else if (tab) {
        tab.filePath = p;
        tab.raw = r.content;
        tab.editorContent = r.content;
        tab.dirty = false;
        tab.editing = false;
        tab.error = null;
        tab.scrollTop = 0;
        tab.editorScrollTop = 0;
        switchTab(tab.id);
      }
    } else {
      addTab(p, r.content);
    }
  }
  rememberRecent(p, false);
}

/* ---------- 右键菜单：删除 / 重命名 / 打开所在文件夹 ---------- */
let ctxMenuEl = null;

function closeContextMenu() {
  if (ctxMenuEl) { ctxMenuEl.remove(); ctxMenuEl = null; }
}

function openContextMenu(x, y, items) {
  closeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'ctx-menu';
  for (const it of items) {
    if (it === '-') {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      menu.appendChild(sep);
    } else {
      const btn = document.createElement('button');
      btn.className = 'ctx-item' + (it.danger ? ' danger' : '');
      btn.textContent = it.label;
      btn.title = it.title || '';
      btn.addEventListener('click', () => {
        closeContextMenu();
        it.action();
      });
      menu.appendChild(btn);
    }
  }
  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  const px = Math.min(x, window.innerWidth - rect.width - 8);
  const py = Math.min(y, window.innerHeight - rect.height - 8);
  menu.style.left = Math.max(8, px) + 'px';
  menu.style.top = Math.max(8, py) + 'px';
  ctxMenuEl = menu;
}

document.addEventListener('mousedown', (e) => {
  if (ctxMenuEl && !ctxMenuEl.contains(e.target)) closeContextMenu();
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ctxMenuEl) closeContextMenu();
}, true);
window.addEventListener('blur', closeContextMenu);

function showTreeContextMenu(e, it) {
  const items = [];
  if (it.isDir) {
    items.push({ label: '在系统中打开', title: '在 Finder / 资源管理器中打开此文件夹', action: async () => {
      const r = await api.openPath(it.path);
      if (r && !r.ok) toast(r.error || '打开失败');
    } });
    items.push({ label: '以此为根目录', title: '把左侧文件树的根切换到该文件夹', action: () => setDir(it.path) });
    items.push({
      label: favIndexOf(it.path) >= 0 ? '取消收藏此文件夹' : '收藏此文件夹',
      title: '收藏后可在「收藏夹」里一键打开',
      action: () => toggleFavorite(it.path)
    });
  }
  items.push({ label: '打开所在文件夹', title: '在系统文件管理器中定位并选中它', action: async () => {
    const r = await api.revealItem(it.path);
    if (r && !r.ok) toast(r.error || '定位失败');
  } });
  if (!it.isDir && isMarkdown(it.path)) {
    items.push({ label: '在新标签页打开', action: () => openLocal(it.path, true) });
  }
  items.push('-');
  items.push({ label: '重命名…', action: () => showRenameDialog(it) });
  items.push({ label: '删除（移到废纸篓）', danger: true, action: () => trashTreeItem(it) });
  openContextMenu(e.clientX, e.clientY, items);
}

async function trashTreeItem(it) {
  const open = tabs.find(t => !t.error && (t.filePath === it.path || t.filePath.startsWith(it.path + pathSep(it.path))));
  const extra = open && open.dirty ? '该文件正在编辑且有未保存的修改，删除后修改将丢失。' : '';
  const r = await api.trashItem(it.path, extra);
  if (!r || !r.ok) {
    if (r && r.canceled) return;
    toast((r && r.error) || '删除失败');
    return;
  }
  prunePathRefs(it.path);
  /* 关闭被删路径下已打开的标签页 */
  for (let i = tabs.length - 1; i >= 0; i--) {
    const t = tabs[i];
    if (t.filePath === it.path || t.filePath.startsWith(it.path + pathSep(it.path))) {
      if (t.id === activeTabId) { closeTab(t.id); }
      else { tabs.splice(i, 1); renderTabBar(); }
    }
  }
  if (it.path === state.root || state.root.startsWith(it.path + pathSep(it.path))) {
    /* 树根目录被删：清空文件树；若还有其他标签页则切过去，否则回到空状态 */
    state.root = null;
    state.expanded.clear();
    treeEl.innerHTML = '';
    dirNameEl.textContent = '文件树';
    dirNameEl.title = '';
    updateSidebarChrome();
    const remain = getActiveTab();
    if (remain) switchTab(remain.id);
    else showEmpty();
  } else if (state.root) {
    renderTree(state.root);
  } else {
    renderTabBar();
  }
}

/* ---------- 重命名对话框 ---------- */
function showRenameDialog(it) {
  const oldName = basename(it.path);
  const overlay = document.createElement('div');
  overlay.className = 'rename-overlay';
  const box = document.createElement('div');
  box.className = 'rename-box';
  const title = document.createElement('div');
  title.className = 'rename-title';
  title.textContent = (it.isDir ? '重命名文件夹：' : '重命名文件：') + oldName;
  const input = document.createElement('input');
  input.type = 'text';
  input.spellcheck = false;
  input.value = oldName;
  const err = document.createElement('div');
  err.className = 'rename-err';
  err.hidden = true;
  const actions = document.createElement('div');
  actions.className = 'rename-actions';
  const btnCancel = document.createElement('button');
  btnCancel.className = 'btn';
  btnCancel.textContent = '取消';
  const btnOk = document.createElement('button');
  btnOk.className = 'btn primary';
  btnOk.textContent = '重命名';
  actions.appendChild(btnCancel);
  actions.appendChild(btnOk);
  box.appendChild(title);
  box.appendChild(input);
  box.appendChild(err);
  box.appendChild(actions);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  const submit = async () => {
    const newName = input.value.trim();
    if (!newName || newName === oldName) { close(); return; }
    btnOk.disabled = true;
    const r = await api.renameItem(it.path, newName);
    btnOk.disabled = false;
    if (!r || !r.ok) {
      err.textContent = (r && r.error) || '重命名失败';
      err.hidden = false;
      input.focus();
      input.select();
      return;
    }
    close();
    retargetAfterRename(it.path, r.path);
  };
  btnOk.addEventListener('click', submit);
  btnCancel.addEventListener('click', close);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  /* 默认选中不含扩展名的主名，方便直接输入新名 */
  const dot = it.isDir ? -1 : oldName.lastIndexOf('.');
  input.focus();
  if (dot > 0) input.setSelectionRange(0, dot);
  else input.select();
}

function pathSep(p) {
  return p.includes('/') && !p.includes('\\') ? '/' : '\\';
}

function retargetPath(p, oldPath, newPath) {
  if (!p) return p;
  if (p === oldPath) return newPath;
  const sep = pathSep(oldPath);
  if (p.startsWith(oldPath + sep)) return newPath + p.slice(oldPath.length);
  return p;
}

/* 重命名后把所有引用旧路径的地方（标签页 / 展开状态 / 根目录）改指向新路径 */
function retargetAfterRename(oldPath, newPath) {
  for (const t of tabs) t.filePath = retargetPath(t.filePath, oldPath, newPath);
  state.active = retargetPath(state.active, oldPath, newPath);
  state.dir = retargetPath(state.dir, oldPath, newPath);
  state.root = retargetPath(state.root, oldPath, newPath);
  state.expanded = new Set(Array.from(state.expanded).map(p => retargetPath(p, oldPath, newPath)));
  retargetStoredPaths(oldPath, newPath);
  const tab = getActiveTab();
  if (tab && tab.filePath === state.active) {
    const nm = basename(state.active);
    titleEl.textContent = nm;
    titleEl.title = state.active;
    document.title = nm;
    filePathEl.textContent = state.active;
    filePathEl.title = state.active;
    api.watchFile(state.active);
  }
  if (state.root) renderTree(state.root);
  renderTabBar(); /* 重命名后标签页名称也要跟着更新（之前只在无根目录时才调） */
}

/* ---------- 轻量提示（toast） ---------- */
let toastTimer = null;

function toast(msg) {
  let el = $('#mdv-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'mdv-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

/* ---------- 相对路径图片 ---------- */
function toFileUrl(p) {
  let s = encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F');
  if (/^[A-Za-z]:\//.test(s)) s = '/' + s;
  return 'file://' + s;
}

function resolveAssetUrl(href) {
  if (!href) return href;
  if (/^(https?:|data:|file:|blob:|mailto:|#)/i.test(href)) return href;
  let clean = href.replace(/\\/g, '/').replace(/^\.\//, '');
  if (clean.startsWith('/') || /^[A-Za-z]:\//.test(clean)) return toFileUrl(clean);
  // 以文档目录为基准，合并相对路径后再归一化
  const base = (state.dir || '').replace(/\\/g, '/').split('/');
  for (const s of clean.split('/')) {
    if (!s || s === '.') continue;
    if (s === '..') { if (base.length) base.pop(); }
    else base.push(s);
  }
  return toFileUrl(base.join('/'));
}

function fileUrlToPath(u) {
  let p = decodeURIComponent(u);
  p = p.replace(/^file:\/\//i, '');
  if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
  return p;
}

const mdRenderer = new window.marked.Renderer();
mdRenderer.image = ({ href, title, text }) => {
  const src = resolveAssetUrl(href);
  const alt = text ? esc(text) : '';
  const t = title ? ' title="' + esc(title) + '"' : '';
  return '<img src="' + src + '" alt="' + alt + '"' + t + ' loading="lazy">';
};

/* ---------- 数学公式（KaTeX） ---------- */
function renderMath(tex, displayMode) {
  if (window.katex && window.katex.renderToString) {
    try {
      return window.katex.renderToString(tex, { displayMode, throwOnError: false, strict: false });
    } catch (e) { /* 回退到原文 */ }
  }
  return '<span class="math-error">' + esc(tex) + '</span>';
}

const blockMathExt = {
  name: 'blockMath',
  level: 'block',
  start(src) {
    const m = src.match(/\$\$/);
    return m ? m.index : undefined;
  },
  tokenizer(src) {
    /* 闭合的 $$ 之后不要求换行/文件尾：否则 "$$公式$$ 说明文字" 这类写法会被当成普通段落原样输出 */
    const m = /^\$\$[ \t]*\n?([\s\S]+?)\n?[ \t]*\$\$/.exec(src);
    if (m) return { type: 'blockMath', raw: m[0], text: m[1].trim() };
  },
  renderer(token) {
    return tagWithLine(renderMath(token.text, true), token && token.srcLine);
  }
};

const inlineMathExt = {
  name: 'inlineMath',
  level: 'inline',
  start(src) {
    const m = src.match(/\$(?!\s)/);
    return m ? m.index : undefined;
  },
  tokenizer(src) {
    const m = /^\$(?!\s)((?:\\.|[^\\$])+?)(?<!\s)\$/.exec(src);
    if (m) return { type: 'inlineMath', raw: m[0], text: m[1] };
  },
  renderer(token) {
    return renderMath(token.text, false);
  }
};

marked.use({ extensions: [blockMathExt, inlineMathExt] });

/* ---------- 源码行号锚点：渲染时在块级元素上标注 data-line，供分屏滚动联动定位 ---------- */
let lineSrcText = '';
let lineSrcCursor = 0;
let lineSrcOffsets = [0];

function srcLineOfPos(pos) {
  let lo = 0, hi = lineSrcOffsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineSrcOffsets[mid] <= pos) lo = mid; else hi = mid - 1;
  }
  return lo + 1; /* 1-based 行号 */
}

/* 每次解析前重置全文与行偏移表；walkTokens 给每个 token 记录起始行号（srcLine） */
marked.use({
  hooks: {
    preprocess(src) {
      lineSrcText = src;
      lineSrcCursor = 0;
      lineSrcOffsets = [0];
      for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) lineSrcOffsets.push(i + 1);
      return src;
    }
  },
  walkTokens(token) {
    if (typeof token.raw !== 'string' || !token.raw) return;
    let idx = lineSrcText.indexOf(token.raw, lineSrcCursor);
    if (idx < 0) idx = lineSrcText.indexOf(token.raw);
    if (idx < 0) {
      /* 引用/列表等嵌套 token 的 raw 会剥掉前缀而与原文对不上：退回当前游标（父块起点）近似 */
      token.srcLine = srcLineOfPos(lineSrcCursor);
      return;
    }
    lineSrcCursor = idx;
    token.srcLine = srcLineOfPos(idx);
  }
});

/* 在块级渲染输出的首个标签上注入 data-line 属性 */
function tagWithLine(html, line) {
  if (line == null || html == null) return html;
  const m = /^<([a-zA-Z][a-zA-Z0-9]*)([^>]*?)(\/?)>/.exec(html);
  if (!m || /\sdata-line=/.test(m[2])) return html;
  return '<' + m[1] + m[2] + ' data-line="' + line + '"' + m[3] + '>' + html.slice(m[0].length);
}

/* 包装块级 renderer，让输出携带源码行号 */
for (const rn of ['paragraph', 'heading', 'code', 'blockquote', 'list', 'table', 'hr', 'html']) {
  const orig = mdRenderer[rn].bind(mdRenderer);
  mdRenderer[rn] = function () {
    return tagWithLine(orig.apply(null, arguments), arguments[0] && arguments[0].srcLine);
  };
}

/* 当前模式的滚动容器：阅读态是 #doc-container，编辑态是 #doc */
function scrollEl() {
  return state.editing ? docEl : docContainerEl;
}

/* marked 解析选项：按 GitHub 标准渲染。
   breaks: false = 段落内的单个换行不转 <br>（GitHub 网页就是这个行为）；
   要强制换行用行尾两个空格 / 反斜杠，或用空行分段。
   另外 breaks: true 会让 marked 内部降速约 85%（实测 200 章：955ms → 1766ms）。 */
const MARKED_OPTS = { gfm: true, breaks: false, renderer: mdRenderer };

function renderMarkdown(content) {
  const sc = scrollEl();
  const keepScroll = sc.scrollTop; /* innerHTML 重建会把滚动位置清零，先记下来 */
  docEl.innerHTML = marked.parse(content, MARKED_OPTS);
  docEl.querySelectorAll('img').forEach(img => {
    const src = img.getAttribute('src');
    if (!src) return;
    const abs = resolveAssetUrl(src);
    if (abs !== src) img.setAttribute('src', abs);
    img.classList.add('mdv-zoomable');
  });
  collectMermaid();
  state.plantumlItems = window.mdvPlantUml ? window.mdvPlantUml.collectPlantUml(docEl) : [];
  docEl.querySelectorAll('pre code').forEach(b => {
    if (window.hljs && !b.classList.contains('hljs')) window.hljs.highlightElement(b);
  });
  pendingDiagrams = Promise.all([
    renderMermaid(),
    window.mdvPlantUml ? window.mdvPlantUml.renderPlantUml(state.plantumlItems) : Promise.resolve()
  ]).catch(() => {});
  docEl.hidden = false;
  emptyEl.hidden = true;
  sc.scrollTop = keepScroll;
  if (!findBar.hidden && findInput.value) doFind(false);
  renderOutline();
  scheduleRebuildSync(true); /* 重建滚动联动锚点；源码模式下让预览对齐编辑器位置 */
}

/* ---------- Tab 管理 ---------- */
function getActiveTab() {
  return tabs.find(t => t.id === activeTabId) || null;
}

function renderTabBar() {
  tabsEl.innerHTML = '';
  for (const tab of tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (tab.id === activeTabId ? ' active' : '') + (tab.error ? ' error' : '');
    if (tab.error) el.title = '无法打开：' + tab.error;
    el.innerHTML = '<span class="tab-name">' + esc(basename(tab.filePath)) + '</span>'
      + (tab.dirty ? '<span class="dot"></span>' : '')
      + '<button class="tab-close" title="关闭">✕</button>';
    el.querySelector('.tab-close').addEventListener('click', (e) => {
      e.stopPropagation();
      closeTab(tab.id);
    });
    el.addEventListener('click', () => switchTab(tab.id));
    el.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      closeTab(tab.id);
    });
    tabsEl.appendChild(el);
  }
}

function addTab(filePath, content, error) {
  const id = 'tab_' + (++tabSeq);
  const tab = { id, filePath, raw: content, editorContent: content, editing: false, dirty: false, scrollTop: 0, editorScrollTop: 0, error: error || null, editMode: 'wysiwyg' };
  tabs.push(tab);
  state.active = filePath;
  switchTab(id);
  return id;
}

function closeTab(tabId, skipDirtyCheck) {
  const idx = tabs.findIndex(t => t.id === tabId);
  if (idx === -1) return;
  const target = tabs[idx];
  /* 未保存修改：先确认，避免误点 ✕ 就丢内容 */
  if (!skipDirtyCheck && target && target.dirty) {
    const label = basename(target.filePath) || '未命名文档';
    askConfirm('关闭「' + label + '」？', '该文档有未保存的修改，关闭后会丢失。')
      .then((yes) => { if (yes) closeTab(tabId, true); });
    return;
  }
  if (tabs.length === 1) {
    tabs.length = 0;
    activeTabId = null;
    state.active = null;
    showEmpty();
    renderTabBar();
    return;
  }
  tabs.splice(idx, 1);
  if (tabId === activeTabId) {
    const next = tabs[Math.min(idx, tabs.length - 1)];
    switchTab(next.id);
  }
  renderTabBar();
}

/* 内置确认弹窗：Electron 渲染进程的 window.confirm 在窗口隐藏/失焦时可能被
   抑制或阻塞，统一用 DOM 弹窗代替。返回 Promise<boolean> */
function askConfirm(title, detail) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'rename-overlay';
    const box = document.createElement('div');
    box.className = 'ask-box';
    const h = document.createElement('div');
    h.className = 'rename-title';
    h.textContent = title;
    box.appendChild(h);
    if (detail) {
      const d = document.createElement('div');
      d.className = 'ask-detail';
      d.textContent = detail;
      box.appendChild(d);
    }
    const actions = document.createElement('div');
    actions.className = 'rename-actions';
    const cancel = document.createElement('button');
    cancel.className = 'btn';
    cancel.textContent = '取消';
    const ok = document.createElement('button');
    ok.className = 'btn btn-danger';
    ok.textContent = '仍然继续';
    actions.appendChild(cancel);
    actions.appendChild(ok);
    box.appendChild(actions);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const done = (v) => { overlay.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); }
    };
    document.addEventListener('keydown', onKey, true);
    ok.addEventListener('click', () => done(true));
    cancel.addEventListener('click', () => done(false));
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) done(false); });
    ok.focus();
  });
}

function switchTab(tabId) {
  const prev = getActiveTab();
  if (prev) {
    /* 滚动容器随模式切换：阅读态是 #doc-container，编辑态是 #doc。
       只存 docEl.scrollTop 会让阅读态切回 tab 时滚动位置全丢 */
    prev.scrollTop = (prev.editing ? docEl : docContainerEl).scrollTop;
    prev.editorScrollTop = editorEl.scrollTop;
    if (prev.id !== tabId) {
      prev.editorContent = currentEditorMd();
    }
  }
  activeTabId = tabId;
  const tab = getActiveTab();
  if (!tab) return;
  state.active = tab.filePath;
  state.dir = tab.filePath.replace(/[\\/][^\\/]*$/, '');
  const nm = basename(tab.filePath);
  titleEl.hidden = false;
  titleEl.textContent = nm;
  titleEl.title = tab.filePath;
  document.title = nm;
  filePathEl.textContent = tab.filePath;
  filePathEl.title = tab.filePath;
  highlightTree(tab.filePath);
  const previewContent = tab.editing && tab.editorContent != null ? tab.editorContent : tab.raw;
  if (tab.error) {
    tab.editing = false;
    docEl.hidden = false;
    emptyEl.hidden = true;
    docEl.innerHTML = '<div class="tab-error"><p class="tab-error-title">无法打开文件</p><p class="tab-error-path">' + esc(tab.filePath) + '</p><p class="tab-error-msg">' + esc(tab.error) + '</p></div>';
  } else {
    renderMarkdown(previewContent);
  }
  /* 编辑器内容只在编辑态才需要：阅读态下编辑器面板是隐藏的，
     在这里生成 WYSIWYG HTML（markdownToEditorHtml 很贵，大文档能到秒级）
     是白开销。进编辑态时 enterEdit() / switchEditorMode() 会自己生成。 */
  if (tab.editing) {
    const content = tab.editorContent != null ? tab.editorContent : tab.raw;
    editorEl.value = content;
    wysiwygEl.innerHTML = markdownToEditorHtml(content);
    state.editing = true;
    document.body.classList.add('editing');
    contentEl.classList.add('editing');
    editorPane.hidden = false;
    if (tab.editMode === 'source') {
      wysiwygEl.hidden = true;
      editorEl.hidden = false;
    } else {
      tab.editMode = 'wysiwyg';
      wysiwygEl.hidden = false;
      editorEl.hidden = true;
    }
  } else {
    state.editing = false;
    document.body.classList.remove('editing');
    contentEl.classList.remove('editing');
    editorPane.hidden = true;
    wysiwygEl.hidden = true;
    editorEl.hidden = false;
  }
  state.dirty = tab.dirty;
  state.editing = tab.editing;
  updateEditButtons();
  updateModeToggleUI();
  docEl.hidden = false;
  emptyEl.hidden = true;
  /* 恢复该 tab 的滚动位置：阅读态滚 #doc-container，编辑态滚 #doc */
  scrollEl().scrollTop = tab.scrollTop || 0;
  if (state.editing) docContainerEl.scrollTop = 0;
  editorEl.scrollTop = tab.editorScrollTop || 0;
  api.watchFile(tab.filePath);
  renderTabBar();
}

function openDocument(filePath, content) {
  const existing = tabs.find(t => t.filePath === filePath);
  if (existing) {
    switchTab(existing.id);
    rememberRecent(filePath, false);
    return;
  }
  addTab(filePath, content);
  rememberRecent(filePath, false);
}

/* ---------- 文档内链接 ---------- */
async function openLinkTab(filePath) {
  const clean = filePath.split(/[?#]/)[0];
  const r = await api.readFile(clean);
  if (r.ok) {
    openDocument(clean, r.content);
    return;
  }
  const existing = tabs.find(t => t.filePath === clean);
  if (existing) { switchTab(existing.id); return; }
  addTab(clean, '', r.error || '文件不存在或无法读取');
}

docEl.addEventListener('click', (e) => {
  const img = e.target.closest('img.mdv-zoomable');
  if (img) {
    e.preventDefault();
    openImage(img);
    return;
  }
  const a = e.target.closest('a');
  if (!a) return;
  const href = a.getAttribute('href');
  if (!href) { e.preventDefault(); return; }
  if (href.startsWith('#')) return;
  e.preventDefault();
  if (/^(https?:|mailto:|tel:)/i.test(href)) {
    api.openExternal(href);
    return;
  }
  if (/^(data:|blob:)/i.test(href)) return;
  const abs = resolveAssetUrl(href);
  const clean = fileUrlToPath(abs).split(/[?#]/)[0];
  if (isMarkdown(clean)) openLinkTab(clean);
  else api.openExternal(abs);
});

docEl.addEventListener('auxclick', (e) => {
  if (e.button !== 1) return;
  const a = e.target.closest('a');
  if (!a) return;
  const href = a.getAttribute('href');
  if (!href || href.startsWith('#')) return;
  e.preventDefault();
  a.click();
});

/* ---------- 文档内查找 ---------- */
let findMatches = [];
let findIdx = -1;
let findTimer = null;

function clearFindMarks() {
  docEl.querySelectorAll('mark.mdv-find, mark.mdv-find-current').forEach(m => {
    m.replaceWith(document.createTextNode(m.textContent));
  });
  findMatches = [];
  findIdx = -1;
}

function updateFindCount() {
  const total = findMatches.length;
  findCount.textContent = total > 0 ? (findIdx + 1) + '/' + total : '0/0';
}

function gotoFind(delta) {
  if (findMatches.length === 0) return;
  if (findIdx >= 0 && findMatches[findIdx]) findMatches[findIdx].classList.remove('mdv-find-current');
  findIdx = (findIdx + delta + findMatches.length) % findMatches.length;
  const m = findMatches[findIdx];
  m.classList.add('mdv-find-current');
  m.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  updateFindCount();
}

function doFind(scroll) {
  const q = findInput.value;
  clearFindMarks();
  if (!q || !state.active) return;
  const ql = q.toLowerCase();

  const nodes = [];
  const walker = document.createTreeWalker(docEl, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (node.parentElement && node.parentElement.closest && node.parentElement.closest('svg')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  }, false);
  let n;
  while ((n = walker.nextNode())) nodes.push(n);

  for (const tn of nodes) {
    const text = tn.textContent;
    const lower = text.toLowerCase();
    const frag = [];
    let any = false;
    let last = 0;
    let i;
    while ((i = lower.indexOf(ql, last)) !== -1) {
      any = true;
      if (i > last) frag.push(document.createTextNode(text.slice(last, i)));
      const mark = document.createElement('mark');
      mark.className = 'mdv-find';
      mark.textContent = text.slice(i, i + q.length);
      frag.push(mark);
      findMatches.push(mark);
      last = i + q.length;
    }
    if (!any) continue;
    if (last < text.length) frag.push(document.createTextNode(text.slice(last)));
    const parent = tn.parentNode;
    const ref = tn.nextSibling;
    for (const f of frag) parent.insertBefore(f, ref);
    tn.remove();
  }

  findIdx = findMatches.length > 0 ? 0 : -1;
  if (scroll !== false && findMatches.length > 0) {
    findMatches[0].classList.add('mdv-find-current');
    findMatches[0].scrollIntoView({ block: 'nearest' });
  }
  updateFindCount();
}

function openFind() {
  if (!state.active) return;
  findBar.hidden = false;
  findInput.focus();
  findInput.select();
}

function closeFind() {
  findBar.hidden = true;
  findInput.value = '';
  clearFindMarks();
}

findInput.addEventListener('input', () => {
  if (findTimer) clearTimeout(findTimer);
  findTimer = setTimeout(() => doFind(true), 80);
});
findInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); gotoFind(e.shiftKey ? -1 : 1); }
  else if (e.key === 'Escape') { e.preventDefault(); closeFind(); }
});
findPrevBtn.addEventListener('click', () => gotoFind(-1));
findNextBtn.addEventListener('click', () => gotoFind(1));
findCloseBtn.addEventListener('click', closeFind);

/* ---------- Mermaid ---------- */
let mermaidSeq = 0;
/* 渲染代次：新一轮渲染开始后，上一轮尚未完成的异步渲染结果全部作废，
   防止快速切换文件 / 边编辑边预览时旧结果写入新内容 */
let mermaidGen = 0;

function mermaidTheme() {
  /* body[data-print-light]：打印/导出期间强制浅色，避免深色主题打出满页黑底 */
  if (document.body.dataset.printLight === '1') return 'default';
  if (cfg.theme === 'epaper') return 'neutral';
  return cfg.theme === 'dark' ? 'dark' : 'default';
}

function collectMermaid() {
  state.mermaidItems = [];
  docEl.querySelectorAll('pre code.language-mermaid').forEach(code => {
    const pre = code.closest('pre');
    const wrap = document.createElement('div');
    wrap.className = 'mermaid-wrap';
    wrap.title = '点击放大';
    /* pre 被替换后其 data-line 锚点随之丢失，转移到 wrap 上以维持滚动联动 */
    const dl = pre.getAttribute('data-line');
    if (dl) wrap.setAttribute('data-line', dl);
    pre.replaceWith(wrap);
    /* marked 产出的 textContent 会带围栏内容的尾部换行，去掉以免行号多算一行 */
    state.mermaidItems.push({ src: code.textContent.replace(/\r?\n$/, ''), wrap });
  });
}

/* Mermaid 懒加载：mermaid.min.js 有 3.4MB，启动时没必要解析。
   只在文档真的含 mermaid 代码块时才加载。 */
let mermaidLibPromise = null;
function loadMermaid() {
  if (window.mermaid) return Promise.resolve(window.mermaid);
  if (!mermaidLibPromise) {
    mermaidLibPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/mermaid.min.js';
      s.onload = () => resolve(window.mermaid);
      s.onerror = () => reject(new Error('加载 mermaid 失败'));
      document.head.appendChild(s);
    }).catch((err) => { mermaidLibPromise = null; throw err; });
  }
  return mermaidLibPromise;
}

async function renderMermaid() {
  if (state.mermaidItems.length === 0) return;
  let lib;
  try { lib = await loadMermaid(); } catch { return; }
  if (!lib) return;
  try {
    lib.initialize({ startOnLoad: false, theme: mermaidTheme(), securityLevel: 'strict' });
  } catch { return; }
  const gen = ++mermaidGen;
  for (const it of state.mermaidItems) {
    if (gen !== mermaidGen) return; /* 已被新一轮渲染取代，放弃本轮 */
    await renderMermaidItem(it, gen);
  }
}
async function renderMermaidItem(it, gen) {
  const id = 'mmd-' + (++mermaidSeq);
  /* 每次渲染前复位状态：上一轮失败留下的错误样式 / 点击行为都会被清掉 */
  it.wrap.className = 'mermaid-wrap';
  it.wrap.title = '点击放大';
  it.wrap.innerHTML = '';
  it.wrap.onclick = () => openDiagram(it.wrap);
  try {
    const { svg } = await window.mermaid.render(id, it.src);
    if (gen !== mermaidGen) return; /* 过期结果，丢弃 */
    it.wrap.innerHTML = svg;
  } catch (err) {
    /* mermaid 渲染失败会在 body 里遗留临时 div（#d + id），无论是否过期都要清掉防止累积 */
    const orphan = document.getElementById('d' + id);
    if (orphan) orphan.remove();
    if (gen !== mermaidGen) return;
    showMermaidError(it, err);
  }
}

/* 单个图渲染失败只影响它自己：错误卡片 + 带行号的源码 + 一键定位到编辑器 */
function showMermaidError(it, err) {
  const msg = err && err.message ? err.message : String(err);
  const lines = it.src.split('\n');
  const lm = /line\s+(\d+)/i.exec(msg);
  const errLine = lm ? Math.min(Math.max(parseInt(lm[1], 10), 1), lines.length) : null;

  it.wrap.className = 'mermaid-wrap mermaid-error';
  it.wrap.title = '';
  it.wrap.onclick = null;
  it.wrap.innerHTML = '';

  const box = document.createElement('div');
  box.className = 'mermaid-error-box';

  const head = document.createElement('div');
  head.className = 'mermaid-error-head';
  const title = document.createElement('span');
  title.className = 'mermaid-error-title';
  title.textContent = 'Mermaid 渲染失败' + (lm ? '（第 ' + lm[1] + ' 行附近）' : '');
  const btn = document.createElement('button');
  btn.className = 'btn mermaid-locate-btn';
  btn.textContent = '定位到源码';
  btn.title = '在编辑器中选中并定位这段 Mermaid 代码';
  btn.addEventListener('click', () => jumpToMermaidSource(it));
  head.appendChild(title);
  head.appendChild(btn);

  const msgEl = document.createElement('pre');
  msgEl.className = 'mermaid-error-msg';
  msgEl.textContent = msg;

  const code = document.createElement('div');
  code.className = 'mermaid-error-code';
  lines.forEach((ln, i) => {
    const n = i + 1;
    const row = document.createElement('div');
    row.className = 'mermaid-error-line' + (errLine === n ? ' err' : '');
    const lnEl = document.createElement('span');
    lnEl.className = 'ln';
    lnEl.textContent = n;
    const lc = document.createElement('span');
    lc.className = 'lc';
    lc.textContent = ln.length ? ln : ' ';
    row.appendChild(lnEl);
    row.appendChild(lc);
    code.appendChild(row);
  });

  box.appendChild(head);
  box.appendChild(msgEl);
  box.appendChild(code);
  it.wrap.appendChild(box);
}

/* ---------- 在源码中扫描 mermaid 围栏代码块（处理嵌套围栏、CRLF、未闭合块） ---------- */
function scanMermaidBlocks(md) {
  const blocks = [];
  if (!md) return blocks;
  const text = String(md);
  /* 行内保留 \r（与 code.textContent 一致），但围栏识别时忽略行尾 \r */
  const lines = text.split('\n').map(l => l.replace(/\r$/, ''));
  const lineOffsets = [0];
  for (let k = 0; k < text.length; k++) {
    if (text[k] === '\n') lineOffsets.push(k + 1);
  }
  let i = 0;
  while (i < lines.length) {
    const m = /^[ \t]*(`{3,}|~{3,})[ \t]*(.*)$/.exec(lines[i]);
    if (m) {
      const fence = m[1];
      const fChar = fence[0];
      const fLen = fence.length;
      let j = i + 1;
      while (j < lines.length) {
        const close = /^[ \t]*(`{3,}|~{3,})[ \t]*$/.exec(lines[j]);
        if (close && close[1][0] === fChar && close[1].length >= fLen) break;
        j++;
      }
      const lang = m[2].trim().toLowerCase().split(/\s+/)[0];
      if (lang === 'mermaid') {
        const content = lines.slice(i + 1, j).join('\n');
        const contentEnd = j < lines.length ? lineOffsets[j] : text.length;
        blocks.push({ start: lineOffsets[i], contentStart: lineOffsets[i + 1] || text.length, contentEnd, end: j < lines.length ? lineOffsets[j] + lines[j].length + 1 : text.length, content });
      }
      i = j + 1;
      continue;
    }
    i++;
  }
  return blocks;
}

const cr = s => String(s || '').replace(/\r/g, '');
const normMdSrc = s => cr(s).replace(/\n+$/, '');

function findMermaidBlock(md, src) {
  if (!md) return null;
  const blocks = scanMermaidBlocks(md);
  /* 精确匹配优先；WYSIWYG 往返转换可能增删尾部空行，再按归一化匹配 */
  return blocks.find(b => b.content === src)
    || blocks.find(b => normMdSrc(b.content) === normMdSrc(src))
    || null;
}

/* 从错误卡片跳到编辑器里的对应 Mermaid 块 */
function jumpToMermaidSource(it) {
  const tab = getActiveTab();
  if (!tab || !it.src) return;
  if (tab.editing !== true) enterEdit();
  if (tab.editMode !== 'source') switchEditorMode('source');
  const blk = findMermaidBlock(editorEl.value, it.src);
  if (!blk) { toast('没有在当前文档中找到这段 Mermaid 源码（可能已被修改）'); return; }
  editorEl.focus();
  editorEl.setSelectionRange(blk.start, blk.contentEnd);
  scrollEditorToOffset(editorEl, blk.start);
}

/* 用镜像 div 估算光标偏移在 textarea 中的像素位置并滚动过去 */
function scrollEditorToOffset(ta, offset) {
  const mirror = document.createElement('div');
  const style = window.getComputedStyle(ta);
  const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing', 'width'];
  for (const p of props) mirror.style[p] = style[p];
  mirror.style.position = 'absolute';
  mirror.style.left = '-9999px';
  mirror.style.top = '0';
  mirror.style.height = 'auto';
  mirror.style.visibility = 'hidden';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.overflowWrap = 'break-word';
  mirror.textContent = ta.value.slice(0, offset);
  document.body.appendChild(mirror);
  const target = mirror.offsetHeight - ta.clientHeight * 0.25;
  mirror.remove();
  ta.scrollTop = Math.max(0, Math.min(target, ta.scrollHeight - ta.clientHeight));
}

/* ---------- 放大查看 ---------- */
let zoomScale = 1;
let zoomFit = 1;
let zoomPanX = 0;
let zoomPanY = 0;
let zoomNatW = 800;
let zoomNatH = 600;
let zoomStage = null;
let imageOpenSeq = 0;

function openZoomView(node, natW, natH, title) {
  zoomNatW = natW || 800;
  zoomNatH = natH || 600;
  zoomBody.innerHTML = '';
  zoomStage = document.createElement('div');
  zoomStage.className = 'zoom-stage';
  zoomStage.appendChild(node);
  zoomBody.appendChild(zoomStage);
  modalTitleEl.textContent = title;
  modalEl.hidden = false;
  zoomFit = 1;
  zoomScale = 1;
  zoomPanX = 0;
  zoomPanY = 0;
  /* 立即适应一次：rAF 在窗口隐藏/最小化（或被完全遮挡）时不会触发，
     只依赖它会导致弹窗内容停在未缩放状态、舞台尺寸也没设上。
     rAF 里再校正一次，应对刚显示时布局尚未稳定的情况。 */
  fitDiagram();
  requestAnimationFrame(() => {
    if (zoomStage && !modalEl.hidden && zoomScale === zoomFit) fitDiagram();
  });
}

function openDiagram(wrap) {
  const svg = wrap.querySelector('svg');
  if (!svg) return;
  const vb = svg.viewBox.baseVal;
  const natW = (vb && vb.width) || Number(svg.getAttribute('width')) || 800;
  const natH = (vb && vb.height) || Number(svg.getAttribute('height')) || 600;
  openZoomView(svg.cloneNode(true), natW, natH, 'Mermaid 图 · 滚轮缩放 · 拖动平移');
}

function openImage(img) {
  if (!img || !img.getAttribute('src')) return;
  const seq = ++imageOpenSeq;
  const show = () => {
    if (seq !== imageOpenSeq) return;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const clone = document.createElement('img');
    clone.src = img.currentSrc || img.src;
    clone.alt = img.alt || '';
    clone.draggable = false;
    openZoomView(clone, img.naturalWidth, img.naturalHeight, '图片 · 滚轮缩放 · 拖动平移');
  };
  if (img.complete && img.naturalWidth) {
    show();
    return;
  }
  img.addEventListener('load', show, { once: true });
}

function fitDiagram() {
  if (!zoomStage || modalEl.hidden) return;
  const bw = zoomBody.clientWidth;
  const bh = zoomBody.clientHeight;
  /* 容器尚未完成布局（宽/高为 0）时不要按 0 算，否则会把图缩到 0.05 倍 */
  if (bw <= 0 || bh <= 0) return;
  zoomFit = Math.max(Math.min(bw / zoomNatW, bh / zoomNatH), 0.05);
  zoomScale = zoomFit;
  zoomPanX = 0;
  zoomPanY = 0;
  applyZoomTransform();
}

function applyZoomTransform() {
  if (!zoomStage) return;
  const w = zoomNatW * zoomScale;
  const h = zoomNatH * zoomScale;
  const bw = zoomBody.clientWidth;
  const bh = zoomBody.clientHeight;
  zoomStage.style.width = w + 'px';
  zoomStage.style.height = h + 'px';
  let tx = zoomPanX;
  let ty = zoomPanY;
  if (w <= bw) tx = (bw - w) / 2;
  if (h <= bh) ty = (bh - h) / 2;
  zoomStage.style.transform = 'translate(' + tx + 'px,' + ty + 'px)';
}

function zoomDiagram(factor) {
  const prev = zoomScale;
  zoomScale = Math.min(Math.max(zoomScale * factor, zoomFit * 0.3), zoomFit * 8);
  const k = zoomScale / prev;
  const bw = zoomBody.clientWidth / 2;
  const bh = zoomBody.clientHeight / 2;
  zoomPanX = bw - (bw - zoomPanX) * k;
  zoomPanY = bh - (bh - zoomPanY) * k;
  applyZoomTransform();
}

zoomBody.addEventListener('wheel', (e) => {
  if (modalEl.hidden) return;
  e.preventDefault();
  zoomDiagram(e.deltaY < 0 ? 1.2 : 1 / 1.2);
}, { passive: false });

let zoomDrag = null;
zoomBody.addEventListener('pointerdown', (e) => {
  if (modalEl.hidden || e.button !== 0) return;
  zoomDrag = { x: e.clientX - zoomPanX, y: e.clientY - zoomPanY };
  zoomStage.classList.add('dragging');
  try { zoomBody.setPointerCapture(e.pointerId); } catch { /* noop */ }
});
zoomBody.addEventListener('pointermove', (e) => {
  if (!zoomDrag) return;
  zoomPanX = e.clientX - zoomDrag.x;
  zoomPanY = e.clientY - zoomDrag.y;
  applyZoomTransform();
});
zoomBody.addEventListener('pointerup', () => {
  zoomDrag = null;
  if (zoomStage) zoomStage.classList.remove('dragging');
});

$('#zoom-in').addEventListener('click', () => zoomDiagram(1.25));
$('#zoom-out').addEventListener('click', () => zoomDiagram(1 / 1.25));
$('#zoom-fit').addEventListener('click', fitDiagram);
window.addEventListener('resize', () => { if (!modalEl.hidden) fitDiagram(); });

function closeDiagram() {
  imageOpenSeq++;
  modalEl.hidden = true;
  zoomBody.innerHTML = '';
  zoomStage = null;
  zoomDrag = null;
}

$('#btn-close-modal').addEventListener('click', closeDiagram);
modalEl.addEventListener('click', (e) => {
  if (e.target === modalEl || e.target.classList.contains('modal-backdrop')) closeDiagram();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modalEl.hidden) closeDiagram();
  if (e.key === 'Escape' && !aboutModal.hidden) closeAbout();
  if (e.key === 'Escape' && !findBar.hidden) closeFind();
  if (e.key === 'Escape' && !previewModal.hidden) closePrintPreview();
});
/* ---------- About 弹窗 ---------- */
const GITHUB_URL = 'https://github.com/LaynePeng/markdown-viewer';
const aboutModal = $('#about-modal');

function closeAbout() { aboutModal.hidden = true; }

api.onShowAbout(async () => {
  try { $('#about-version').textContent = await api.getVersion(); } catch { /* ignore */ }
  aboutModal.hidden = false;
});
$('#btn-close-about').addEventListener('click', closeAbout);
$('#btn-about-github').addEventListener('click', () => api.openExternal(GITHUB_URL));
$('#about-github').addEventListener('click', (e) => { e.preventDefault(); api.openExternal(GITHUB_URL); });
const btnAssociate = $('#btn-associate-files');
const associateStatus = $('#associate-status');
btnAssociate.addEventListener('click', async () => {
  if (btnAssociate.disabled) return;
  btnAssociate.disabled = true;
  const idleText = btnAssociate.textContent;
  btnAssociate.textContent = '正在关联…';
  associateStatus.hidden = true;
  const r = await api.associateFiles();
  btnAssociate.textContent = idleText;
  btnAssociate.disabled = false;
  associateStatus.textContent = r.message;
  associateStatus.classList.toggle('ok', !!r.ok);
  associateStatus.hidden = false;
});
aboutModal.addEventListener('click', (e) => {
  if (e.target === aboutModal || e.target.classList.contains('modal-backdrop')) closeAbout();
});

document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  if (!mod) return;
  if (e.key === 's' || e.key === 'S') {
    e.preventDefault();
    saveDoc();
  } else if (e.key === 'p' || e.key === 'P') {
    /* ⌘P 打印；⌘⇧P 导出 PDF。
       正常情况下这两组合已被原生菜单截获（走 menu-command），这里为兜底，
       用时间戳避免两条路径重复触发。 */
    e.preventDefault();
    if (Date.now() - lastMenuPrintAt < 400) return;
    if (e.shiftKey) exportPdf(); else printDocument();
  } else if (e.key === 'e' || e.key === 'E') {
    e.preventDefault();
    toggleEdit();
  } else if (e.key === 'f' || e.key === 'F') {
    e.preventDefault();
    openFind();
  } else if (e.key === 'z' || e.key === 'Z') {
    // 源码模式：优先走工具栏自定义历史栈；无历史时回退浏览器原生撤销
    // WYSIWYG 模式：交给浏览器原生撤销（execCommand 会进原生栈）
    const tab = getActiveTab();
    if (state.editing && tab && tab.editMode !== 'wysiwyg' && (undoStack.length || redoStack.length)) {
      e.preventDefault();
      if (e.shiftKey) tbRedo(); else tbUndo();
    }
  } else if ((e.key === 'b' || e.key === 'B') && state.editing && (document.activeElement === editorEl || document.activeElement === wysiwygEl)) {
    e.preventDefault();
    execToolbarCmd('bold');
  } else if (e.key === 'b' || e.key === 'B') {
    /* 非编辑态（或焦点不在编辑区）时 ⌘B 收起 / 展开侧边栏 */
    e.preventDefault();
    toggleSidebar();
  } else if ((e.key === 'i' || e.key === 'I') && state.editing && (document.activeElement === editorEl || document.activeElement === wysiwygEl)) {
    e.preventDefault();
    execToolbarCmd('italic');
  }
});

function basename(p) { return p.split(/[\\/]/).pop(); }

function highlightTree(filePath) {
  treeEl.querySelectorAll('li.active').forEach(l => l.classList.remove('active'));
  if (!filePath) return;
  treeEl.querySelectorAll('li[data-path]').forEach(li => {
    if (li.dataset.path === filePath) li.classList.add('active');
  });
}

function showEmpty(title) {
  docEl.hidden = true;
  emptyEl.hidden = false;
  emptyEl.querySelector('h2').textContent = title || 'Markdown Viewer';
  document.title = 'Markdown Viewer';
  state.active = null;
  titleEl.hidden = true;
  filePathEl.textContent = '';
  api.watchFile(null);
  exitEdit();
  treeEl.querySelectorAll('li.active').forEach(l => l.classList.remove('active'));
  renderTabBar();
  renderOutline();
  updateSidebarChrome();
}

/* ---------- 编辑模式 ---------- */
let previewTimer = null;

function updateEditButtons() {
  btnEdit.disabled = !state.active;
  const tab = getActiveTab();
  const printable = !!state.active && !(tab && tab.error);
  btnPrint.disabled = !printable;
  btnPdf.disabled = !printable;
  const editing = state.editing;
  btnEdit.innerHTML = (editing
    ? '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M8 1.5a6.5 6.5 0 1 1-6.48 7.2.75.75 0 0 1 1.47-.3A5 5 0 1 0 8 3a.75.75 0 0 1 0 1.5H4.75a.75.75 0 0 1 0-1.5h1.9A6.48 6.48 0 0 1 8 1.5Z"/></svg>预览'
    : '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474L7.293 12.27a.75.75 0 0 1-.35.204l-3.38.845a.75.75 0 0 1-.927-.927l.845-3.38a.75.75 0 0 1 .204-.35L11.013 1.427Z"/></svg>编辑');
  btnEdit.title = editing ? '退出编辑模式' : '编辑模式（左右分屏）';
  btnSave.disabled = !(state.active && state.editing && state.dirty);
  btnSave.querySelector('.lbl').textContent = state.editing && state.dirty ? '保存*' : '保存';
}

function enterEdit() {
  if (!state.active) return;
  const tab = getActiveTab();
  if (tab && tab.error) return;
  state.editing = true;
  if (tab) tab.editing = true;
  document.body.classList.add('editing');
  contentEl.classList.add('editing');
  editorPane.hidden = false;
  if (tab) {
    const content = tab.editorContent != null ? tab.editorContent : tab.raw;
    editorEl.value = content;
    wysiwygEl.innerHTML = markdownToEditorHtml(content);
    if (tab.editMode === 'source') {
      wysiwygEl.hidden = true;
      editorEl.hidden = false;
      /* 赋值后光标在末尾，直接 focus 会把长文档滚到底部：先复位到开头 */
      editorEl.setSelectionRange(0, 0);
      editorEl.scrollTop = 0;
      editorEl.focus();
    } else {
      tab.editMode = 'wysiwyg';
      wysiwygEl.hidden = false;
      editorEl.hidden = true;
      wysiwygEl.focus();
    }
  }
  updateEditButtons();
  updateModeToggleUI();
  scheduleRebuildSync(false); /* 滚动容器从 #doc-container 切到 #doc，重建联动锚点坐标 */
}

function exitEdit() {
  state.editing = false;
  const tab = getActiveTab();
  if (tab) tab.editing = false;
  document.body.classList.remove('editing');
  document.body.classList.remove('wysiwyg-mode');
  contentEl.classList.remove('editing');
  editorPane.hidden = true;
  wysiwygEl.hidden = true;
  editorEl.hidden = false;
  if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
  if (wysiwygTimer) { clearTimeout(wysiwygTimer); wysiwygTimer = null; }
  updateEditButtons();
  renderTabBar();
}

function toggleEdit() {
  if (state.editing) exitEdit();
  else enterEdit();
}

/* ---------- 分屏分割线拖动 ---------- */
const dividerEl = $('#divider');
let dividerDragging = false;

function applyEditorWidth(pct) {
  contentEl.style.setProperty('--editor-w', pct + '%');
}

function setEditorWidth(pct) {
  const v = Math.min(80, Math.max(15, pct));
  applyEditorWidth(v);
  cfg.editorW = Math.round(v);
  saveCfg();
}

dividerEl.addEventListener('pointerdown', (e) => {
  dividerDragging = true;
  dividerEl.classList.add('dragging');
  document.body.classList.add('resizing');
  try { dividerEl.setPointerCapture(e.pointerId); } catch { /* noop */ }
  e.preventDefault();
});
dividerEl.addEventListener('pointermove', (e) => {
  if (!dividerDragging) return;
  const dc = $('#doc-container').getBoundingClientRect();
  if (dc.width <= 0) return;
  setEditorWidth(((e.clientX - dc.left) / dc.width) * 100);
});
['pointerup', 'pointercancel'].forEach(ev => dividerEl.addEventListener(ev, () => {
  dividerDragging = false;
  dividerEl.classList.remove('dragging');
  document.body.classList.remove('resizing');
}));

/* ---------- 源码 ↔ 预览 滚动联动 ---------- */
let syncLineTops = null;       /* 每行顶部像素（镜像 div 实测，软换行也对得准），下标 i = 第 i+1 行 */
let syncLineLen = -1;          /* 构建时的文本长度，用于惰性失效检测 */
let syncLineW = -1;            /* 构建时的编辑器内容宽度 */
let syncEditorPadTop = 0;
let syncPreviewPadTop = 0;
let syncAnchors = [];          /* 预览锚点 {line, top}，按文档顺序（top 与 line 均单调不减） */
let syncRebuildScheduled = false;
let syncResyncQueued = false;
let syncRaf = 0;
let syncPendingSide = '';
let syncEcho = { editor: 0, doc: 0 }; /* 每侧最近一次被程序滚动的时间，用于识别回声 */
let syncMutationTimer = 0;

const MIRROR_STYLE_PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing', 'width'];

function canSyncScroll() {
  const tab = getActiveTab();
  return !!(tab && tab.editing && tab.editMode === 'source' && !editorEl.hidden && !docEl.hidden && editorEl.clientWidth > 0 && docEl.clientHeight > 0);
}

/* 用与 textarea 同款样式的镜像 div + Range 逐行测量：源码行 → 内容像素 */
function buildSyncLineTops() {
  if (syncLineLen === editorEl.value.length && syncLineW === editorEl.clientWidth && syncLineTops) return;
  const text = editorEl.value;
  syncLineLen = text.length;
  syncLineW = editorEl.clientWidth;
  const cs = window.getComputedStyle(editorEl);
  syncEditorPadTop = parseFloat(cs.paddingTop) || 0;
  let lineH = parseFloat(cs.lineHeight);
  if (!lineH || lineH < 3) lineH = (parseFloat(cs.fontSize) || 14) * 1.65;
  const offsets = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) offsets.push(i + 1);
  const mirror = document.createElement('div');
  for (const p of MIRROR_STYLE_PROPS) mirror.style[p] = cs[p];
  mirror.style.position = 'absolute';
  mirror.style.left = '-9999px';
  mirror.style.top = '0';
  mirror.style.height = 'auto';
  mirror.style.visibility = 'hidden';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.overflowWrap = 'break-word';
  mirror.textContent = text;
  document.body.appendChild(mirror);
  const base = mirror.getBoundingClientRect().top;
  const tops = new Float64Array(offsets.length);
  const node = mirror.firstChild;
  let prev = 0;
  if (node && node.nodeType === 3) {
    const range = document.createRange();
    for (let i = 0; i < offsets.length; i++) {
      const end = i + 1 < offsets.length ? offsets[i + 1] : text.length;
      try {
        range.setStart(node, offsets[i]);
        range.setEnd(node, end);
        const rects = range.getClientRects();
        tops[i] = rects.length ? rects[0].top - base : (i === 0 ? 0 : prev + lineH);
      } catch { tops[i] = i === 0 ? 0 : prev + lineH; }
      prev = tops[i];
    }
  }
  mirror.remove();
  syncLineTops = tops;
}

/* 收集预览里的 data-line 锚点：line 与像素 top 都换算到滚动坐标系 */
function buildSyncAnchors() {
  syncAnchors = [];
  syncPreviewPadTop = parseFloat(window.getComputedStyle(docEl).paddingTop) || 0;
  const els = docEl.querySelectorAll('[data-line]');
  if (!els.length) return;
  const base = docEl.getBoundingClientRect().top - docEl.scrollTop;
  for (const el of els) {
    const line = parseInt(el.getAttribute('data-line'), 10);
    if (!Number.isFinite(line) || line < 1) continue;
    syncAnchors.push({ line, top: el.getBoundingClientRect().top - base });
  }
}

/* 编辑器内容像素 → 连续行号（如 12.4） */
function editorPixelToLine(px) {
  const t = syncLineTops;
  if (!t || !t.length) return 1;
  let lo = 0, hi = t.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (t[mid] <= px) lo = mid; else hi = mid - 1;
  }
  const cur = t[lo];
  const next = lo + 1 < t.length ? t[lo + 1] : cur + 20;
  const frac = next > cur ? Math.max(0, Math.min(1, (px - cur) / (next - cur))) : 0;
  return lo + 1 + frac;
}

/* 连续行号 → 编辑器内容像素 */
function lineToEditorPixel(line) {
  const t = syncLineTops;
  if (!t || !t.length) return 0;
  const i = Math.max(0, Math.min(t.length - 1, Math.floor(line) - 1));
  const cur = t[i];
  const next = i + 1 < t.length ? t[i + 1] : cur + 20;
  const frac = Math.max(0, Math.min(1, line - Math.floor(line)));
  return cur + (next > cur ? (next - cur) * frac : 0);
}

/* 连续行号 → 预览滚动像素（锚点间插值；无锚点返回 null 走百分比兜底） */
function lineToPreviewPixel(line) {
  const a = syncAnchors;
  if (!a.length) return null;
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (a[mid].line <= line) lo = mid; else hi = mid - 1;
  }
  const cur = a[lo];
  if (lo === 0 && line < cur.line) {
    /* 行号在首个锚点之前：按比例折算到文档顶部 */
    return cur.line > 1 ? cur.top * (line - 1) / (cur.line - 1) : cur.top;
  }
  const nxt = a[lo + 1];
  if (!nxt) return cur.top;
  const span = nxt.line - cur.line;
  const frac = span > 0 ? Math.max(0, Math.min(1, (line - cur.line) / span)) : 0;
  return cur.top + (nxt.top - cur.top) * frac;
}

/* 预览滚动像素 → 连续行号（无锚点返回 null） */
function previewPixelToLine(px) {
  const a = syncAnchors;
  if (!a.length) return null;
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (a[mid].top <= px) lo = mid; else hi = mid - 1;
  }
  const cur = a[lo];
  const nxt = a[lo + 1];
  if (!nxt) return cur.line;
  const span = nxt.top - cur.top;
  const frac = span > 0 ? Math.max(0, Math.min(1, (px - cur.top) / span)) : 0;
  return cur.line + (nxt.line - cur.line) * frac;
}

/* 程序设置滚动位置，并给该侧打上回声标记（避免同步回环） */
function programSetScroll(el, top, side) {
  const max = el.scrollHeight - el.clientHeight;
  const v = Math.max(0, Math.min(top, max));
  if (Math.abs(el.scrollTop - v) < 1) return;
  syncEcho[side] = Date.now();
  el.scrollTop = v;
}

function percentFallback(target, source, side) {
  const sMax = source.scrollHeight - source.clientHeight;
  if (sMax <= 0) return;
  const tMax = target.scrollHeight - target.clientHeight;
  programSetScroll(target, tMax * source.scrollTop / sMax, side);
}

function syncFrom(side) {
  if (!canSyncScroll()) return;
  if (syncLineLen !== editorEl.value.length || syncLineW !== editorEl.clientWidth) buildSyncLineTops();
  if (side === 'editor') {
    const line = editorPixelToLine(editorEl.scrollTop + syncEditorPadTop);
    const target = lineToPreviewPixel(line);
    if (target != null) programSetScroll(docEl, target - syncPreviewPadTop, 'doc');
    else percentFallback(docEl, editorEl, 'doc');
  } else {
    const line = previewPixelToLine(docEl.scrollTop + syncPreviewPadTop);
    if (line != null) programSetScroll(editorEl, lineToEditorPixel(line) - syncEditorPadTop, 'editor');
    else percentFallback(editorEl, docEl, 'editor');
  }
}

/* rAF 在窗口最小化 / 被完全遮挡时会被节流（实测降到 ~1 秒一次，甚至不触发），
   对滚轮/滚动这类需要「下一帧就响应」的场景会明显卡顿或干脆不响应。
   所以配一个 setTimeout 兑底：谁先到谁执行，后到的取消。 */
function nextFrame(fn, fallbackMs = 120) {
  let done = false;
  let rafId = 0;
  let timer = 0;
  const run = () => {
    if (done) return;
    done = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (timer) clearTimeout(timer);
    fn();
  };
  rafId = requestAnimationFrame(run);
  timer = setTimeout(run, fallbackMs);
  return run;
}

/* 合并高频滚动事件 */
function scheduleSync(side) {
  syncPendingSide = side;
  if (syncRaf) return;
  syncRaf = nextFrame(() => {
    syncRaf = 0;
    const s = syncPendingSide;
    syncPendingSide = '';
    if (s) syncFrom(s);
  });
}

/* 重建映射表；resync=true 时源码模式下让预览对齐编辑器当前阅读位置 */
function scheduleRebuildSync(resync) {
  if (resync) syncResyncQueued = true;
  if (syncRebuildScheduled) return;
  syncRebuildScheduled = true;
  nextFrame(() => {
    syncRebuildScheduled = false;
    const doResync = syncResyncQueued;
    syncResyncQueued = false;
    buildSyncAnchors();
    if (!editorEl.hidden && editorEl.clientWidth > 0) buildSyncLineTops();
    else { syncLineTops = null; syncLineLen = -1; syncLineW = -1; }
    if (doResync && canSyncScroll()) syncFrom('editor');
  });
}

editorEl.addEventListener('scroll', () => {
  if (Date.now() - syncEcho.editor < 150) return; /* 本侧刚被程序滚动过：回声，忽略 */
  scheduleSync('editor');
});
docEl.addEventListener('scroll', () => {
  if (Date.now() - syncEcho.doc < 150) return;
  scheduleSync('doc');
});

/* 图片/图表异步渲染后高度变化 → 重建锚点（不打断当前阅读位置） */
docEl.addEventListener('load', () => scheduleRebuildSync(false), true);
window.addEventListener('resize', () => scheduleRebuildSync(true));
settingsPanel.addEventListener('change', () => scheduleRebuildSync(true));
['pointerup', 'pointercancel'].forEach(ev => dividerEl.addEventListener(ev, () => scheduleRebuildSync(true)));
const syncObserver = new MutationObserver(() => {
  if (syncMutationTimer) return;
  syncMutationTimer = setTimeout(() => {
    syncMutationTimer = 0;
    scheduleRebuildSync(false);
  }, 150);
});
syncObserver.observe(docEl, { childList: true, subtree: true });

let suppressUntil = 0;

async function saveDoc() {
  if (!state.active || !state.editing || !state.dirty) return;
  const tab = getActiveTab();
  const content = currentEditorMd();
  const r = await api.writeFile(state.active, content);
  if (!r.ok) {
    alert(r.error || '保存失败');
    return;
  }
  suppressUntil = Date.now() + 500;
  if (tab) {
    tab.raw = content;
    tab.editorContent = content;
    tab.dirty = false;
  }
  state.dirty = false;
  updateEditButtons();
  renderTabBar();
  renderMarkdown(content);
}

function onEditorInput() {
  state.dirty = true;
  const tab = getActiveTab();
  if (tab) { tab.dirty = true; tab.editorContent = editorEl.value; }
  updateEditButtons();
  renderTabBar();
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(() => renderMarkdown(editorEl.value), 200);
}

let wysiwygTimer = null;

function onWysiwygInput() {
  state.dirty = true;
  const tab = getActiveTab();
  if (tab) tab.dirty = true;
  updateEditButtons();
  renderTabBar();
  if (previewTimer) clearTimeout(previewTimer);
  if (wysiwygTimer) clearTimeout(wysiwygTimer);
  wysiwygTimer = setTimeout(() => {
    wysiwygTimer = null;
    const md = htmlToMarkdown(wysiwygEl.innerHTML);
    if (tab) tab.editorContent = md;
    renderMarkdown(md);
    updateToolbarState();
  }, 300);
}

/* ---------- 编辑工具栏 ---------- */
const toolbarEl = $('#editor-toolbar');
const undoStack = [];
const redoStack = [];
const MAX_HISTORY = 50;

function pushHistory() {
  undoStack.push(editorEl.value);
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack.length = 0;
}

function tbUndo() {
  if (undoStack.length === 0) return false;
  redoStack.push(editorEl.value);
  editorEl.value = undoStack.pop();
  afterTbEdit();
  return true;
}

function tbRedo() {
  if (redoStack.length === 0) return false;
  undoStack.push(editorEl.value);
  editorEl.value = redoStack.pop();
  afterTbEdit();
  return true;
}

function afterTbEdit() {
  editorEl.dispatchEvent(new Event('input', { bubbles: true }));
  editorEl.focus();
}

/* ---------- 源码模式辅助函数 ---------- */
function wrapSelection(before, after, placeholder) {
  const ta = editorEl;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const sel = ta.value.substring(start, end);
  const text = sel || placeholder;
  ta.setRangeText(before + text + after, start, end, 'end');
  if (!sel) {
    const p = start + before.length;
    ta.setSelectionRange(p, p + placeholder.length);
  }
}

function linePrefix(prefix) {
  const ta = editorEl;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const val = ta.value;
  const lineStart = val.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = val.indexOf('\n', end);
  const endPos = lineEnd === -1 ? val.length : lineEnd;
  const block = val.substring(lineStart, endPos);
  const newBlock = block.split('\n').map(l => prefix + l).join('\n');
  ta.setRangeText(newBlock, lineStart, endPos, 'end');
  const p = start + prefix.length;
  ta.setSelectionRange(p, p);
}

function lineIndent(delta) {
  const ta = editorEl;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const val = ta.value;
  const lineStart = val.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = val.indexOf('\n', end);
  const endPos = lineEnd === -1 ? val.length : lineEnd;
  const block = val.substring(lineStart, endPos);
  const newBlock = block.split('\n').map(l => {
    if (delta > 0) return '  ' + l;
    if (l.startsWith('  ')) return l.slice(2);
    if (l.startsWith('\t')) return l.slice(1);
    return l;
  }).join('\n');
  ta.setRangeText(newBlock, lineStart, endPos, 'end');
  const shift = delta > 0 ? delta : 0;
  ta.setSelectionRange(start + shift, start + shift);
}

function insertAtCursor(text) {
  const ta = editorEl;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  ta.setRangeText(text, start, end, 'end');
}

const TABLE_TEMPLATE = '\n| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n';
const COMMENT_TEMPLATE = '<!-- 注释 -->';

function execSourceCmd(cmd, lang, extra) {
  if (!state.active || !state.editing) return;
  if (cmd === 'undo') { tbUndo(); return; }
  if (cmd === 'redo') { tbRedo(); return; }
  pushHistory();
  switch (cmd) {
    case 'bold': wrapSelection('**', '**', '粗体文本'); break;
    case 'italic': wrapSelection('*', '*', '斜体文本'); break;
    case 'strike': wrapSelection('~~', '~~', '删除线文本'); break;
    case 'h1': linePrefix('# '); break;
    case 'h2': linePrefix('## '); break;
    case 'h3': linePrefix('### '); break;
    case 'h4': linePrefix('#### '); break;
    case 'h5': linePrefix('##### '); break;
    case 'h6': linePrefix('###### '); break;
    case 'link': {
      const range = { start: editorEl.selectionStart, end: editorEl.selectionEnd };
      showInsertModal('link', value => {
        if (!value) return;
        editorEl.focus();
        editorEl.setSelectionRange(range.start, range.end);
        pushHistory();
        wrapSelection('[', '](' + relativeAssetPath(value) + ')', '链接文字');
        afterTbEdit();
      });
      return;
    }
    case 'image': {
      const range = { start: editorEl.selectionStart, end: editorEl.selectionEnd };
      showInsertModal('image', value => {
        if (!value) return;
        editorEl.focus();
        editorEl.setSelectionRange(range.start, range.end);
        pushHistory();
        wrapSelection('![', '](' + relativeAssetPath(value) + ')', '图片描述');
        afterTbEdit();
      });
      return;
    }
    case 'table-insert': {
      const dims = (extra && extra.rows && extra.cols)
        ? extra
        : promptTableDims();
      if (dims) insertAtCursor(buildMarkdownTable(dims.cols, dims.rows));
      break;
    }
    case 'table-row-above': case 'table-row-below':
    case 'table-col-left': case 'table-col-right':
      break;
    case 'hr': insertAtCursor('\n---\n'); break;
    case 'quote': linePrefix('> '); break;
    case 'comment': insertAtCursor(COMMENT_TEMPLATE); break;
    case 'ul': linePrefix('- '); break;
    case 'ul-star': linePrefix('* '); break;
    case 'ol': linePrefix('1. '); break;
    case 'task': linePrefix('- [ ] '); break;
    case 'indent': lineIndent(2); break;
    case 'outdent': lineIndent(-2); break;
    case 'code': wrapSelection('`', '`', '代码'); break;
    case 'codeblock': wrapSelection('```' + (lang || '') + '\n', '\n```', '代码'); break;
  }
  afterTbEdit();
}

/* ---------- 所见即所得模式命令 ---------- */
function getSelText() {
  const s = window.getSelection();
  return s ? s.toString() : '';
}

function execWysiwygCmd(cmd, lang, extra) {
  if (!state.active || !state.editing) return;
  const savedRange = saveSelection();
  wysiwygEl.focus();
  switch (cmd) {
    case 'undo': document.execCommand('undo'); break;
    case 'redo': document.execCommand('redo'); break;
    case 'bold': document.execCommand('bold'); break;
    case 'italic': document.execCommand('italic'); break;
    case 'strike': document.execCommand('strikeThrough'); break;
    case 'h1': document.execCommand('formatBlock', false, 'h1'); break;
    case 'h2': document.execCommand('formatBlock', false, 'h2'); break;
    case 'h3': document.execCommand('formatBlock', false, 'h3'); break;
    case 'h4': document.execCommand('formatBlock', false, 'h4'); break;
    case 'h5': document.execCommand('formatBlock', false, 'h5'); break;
    case 'h6': document.execCommand('formatBlock', false, 'h6'); break;
    case 'ul':
    case 'ul-star': document.execCommand('insertUnorderedList'); break;
    case 'ol': document.execCommand('insertOrderedList'); break;
    case 'indent': document.execCommand('indent'); break;
    case 'outdent': document.execCommand('outdent'); break;
    case 'quote': document.execCommand('formatBlock', false, 'blockquote'); break;
    case 'hr': document.execCommand('insertHorizontalRule'); break;
    case 'code': {
      const t = getSelText() || '代码';
      document.execCommand('insertHTML', false, '<code>' + esc(t) + '</code>');
      break;
    }
    case 'codeblock': {
      const t = getSelText() || '代码';
      const lc = lang ? ' class="language-' + lang + '"' : '';
      document.execCommand('insertHTML', false, '<pre><code' + lc + '>' + esc(t) + '</code></pre>');
      break;
    }
    case 'link': {
      const sel = getSelText() || '链接文字';
      const range = savedRange;
      showInsertModal('link', value => {
        if (!value) return;
        restoreSelection(range);
        document.execCommand('insertHTML', false, '<a href="' + esc(relativeAssetPath(value)) + '">' + esc(sel) + '</a>');
        onWysiwygInput();
      });
      return;
    }
    case 'image': {
      const range = savedRange;
      showInsertModal('image', value => {
        if (!value) return;
        wysiwygEl.focus();
        if (range) restoreSelection(range);
        const src = /^(https?:|file:)/i.test(value) ? value : resolveAssetUrl(value);
        document.execCommand('insertHTML', false, '<img src="' + esc(src) + '" alt="图片">');
        onWysiwygInput();
      });
      return;
    }
    case 'table-insert': {
      const rows = (extra && extra.rows) || 3;
      const cols = (extra && extra.cols) || 3;
      document.execCommand('insertHTML', false, buildTableHtml(cols, rows));
      break;
    }
    case 'table-row-above': addTableRow('above'); break;
    case 'table-row-below': addTableRow('below'); break;
    case 'table-col-left': addTableCol('left'); break;
    case 'table-col-right': addTableCol('right'); break;
    case 'task': {
      const text = getSelText() || '任务';
      document.execCommand('insertHTML', false, '<ul><li><input type="checkbox" disabled> ' + esc(text) + '</li></ul>');
      break;
    }
    case 'comment':
      // 注释不会在所见即所得编辑区显示，保留在源码模式使用
      return;
    default:
      return;
  }
  // execCommand 会触发 input 事件，onWysiwygInput 会处理
  wysiwygEl.focus();
  updateToolbarState();
}

/* ---------- 工具栏状态同步（WYSIWYG 选区格式高亮） ---------- */
function updateToolbarState() {
  const tab = getActiveTab();
  if (!tab || tab.editMode !== 'wysiwyg' || !state.editing) return;
  toolbarEl.querySelectorAll('.tb-btn.active, .tb-menu-item.active').forEach(el => el.classList.remove('active'));

  const states = {
    bold: document.queryCommandState('bold'),
    italic: document.queryCommandState('italic'),
    strike: document.queryCommandState('strikeThrough'),
    ul: document.queryCommandState('insertUnorderedList'),
    ol: document.queryCommandState('insertOrderedList')
  };
  for (const [cmd, active] of Object.entries(states)) {
    if (active) highlightCmd(cmd);
  }

  const block = document.queryCommandValue('formatBlock').toLowerCase();
  if (/^h[1-6]$/.test(block)) highlightCmd(block);

  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === 3) node = node.parentElement;
    if (node.closest('a')) highlightCmd('link');
    if (node.closest('code')) highlightCmd('code');
    if (node.closest('pre')) highlightCmd('codeblock');
  }
}

function highlightCmd(cmd) {
  const btn = toolbarEl.querySelector(`.tb-btn[data-cmd="${cmd}"]`);
  if (btn) btn.classList.add('active');
  const item = toolbarEl.querySelector(`.tb-menu-item[data-cmd="${cmd}"]`);
  if (item) item.classList.add('active');
}

/* ---------- 双模式分派 ---------- */
function execToolbarCmd(cmd, lang, extra) {
  const tab = getActiveTab();
  if (tab && tab.editMode === 'wysiwyg') {
    execWysiwygCmd(cmd, lang, extra);
  } else {
    execSourceCmd(cmd, lang, extra);
  }
}

toolbarEl.addEventListener('mousedown', (e) => {
  if (e.target.closest('.tb-btn, .tb-menu-item')) e.preventDefault();
});

toolbarEl.addEventListener('click', (e) => {
  const item = e.target.closest('.tb-menu-item');
  if (item) {
    e.preventDefault();
    execToolbarCmd(item.dataset.cmd, item.dataset.lang);
    return;
  }
  const btn = e.target.closest('.tb-btn');
  if (btn && btn.dataset.cmd) {
    e.preventDefault();
    execToolbarCmd(btn.dataset.cmd);
  }
});

/* ---------- 表格网格选择器 ---------- */
(function initTableGrid() {
  const gridEl = document.getElementById('table-grid-cells');
  if (!gridEl) return;
  const sizeLabel = gridEl.closest('.table-grid').querySelector('.grid-size');
  const MAX = 9;
  gridEl.innerHTML = '';
  for (let r = 0; r < MAX; r++) {
    for (let c = 0; c < MAX; c++) {
      const cell = document.createElement('div');
      cell.className = 'grid-cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.addEventListener('mouseenter', () => {
        gridEl.querySelectorAll('.grid-cell').forEach(el => {
          el.classList.toggle('hover', parseInt(el.dataset.r) <= r && parseInt(el.dataset.c) <= c);
        });
        sizeLabel.textContent = (r + 1) + ' × ' + (c + 1);
      });
      cell.addEventListener('mousedown', e => e.preventDefault());
      cell.addEventListener('click', () => {
        execToolbarCmd('table-insert', null, { rows: r + 1, cols: c + 1 });
      });
      gridEl.appendChild(cell);
    }
  }
  gridEl.addEventListener('mouseleave', () => {
    gridEl.querySelectorAll('.grid-cell').forEach(el => el.classList.remove('hover'));
    sizeLabel.textContent = '0 × 0';
  });
})();

/* ---------- WYSIWYG 表格行/列操作 ---------- */
function addTableRow(dir) {
  const sel = window.getSelection();
  if (!sel.rangeCount) return;
  const cell = tableCellFromSelection();
  if (!cell) return;
  const row = cell.closest('tr');
  const newRow = row.cloneNode(true);
  newRow.querySelectorAll('td, th').forEach(c => { c.innerHTML = '&nbsp;'; });
  if (dir === 'above') row.parentNode.insertBefore(newRow, row);
  else row.parentNode.insertBefore(newRow, row.nextSibling);
  onWysiwygInput();
}
function addTableCol(dir) {
  const sel = window.getSelection();
  if (!sel.rangeCount) return;
  const cell = tableCellFromSelection();
  if (!cell) return;
  const idx = cell.cellIndex;
  cell.closest('table').querySelectorAll('tr').forEach(row => {
    const tag = row.children[0] ? row.children[0].tagName : 'td';
    const newCell = document.createElement(tag);
    newCell.innerHTML = '&nbsp;';
    row.insertBefore(newCell, dir === 'left' ? row.children[idx] : (row.children[idx + 1] || null));
  });
  onWysiwygInput();
}

/* ---------- 插入辅助 ---------- */
function promptTableDims() {
  const colsInput = window.prompt('表格列数（1-12）：', '3');
  if (colsInput == null) return null;
  const rowsInput = window.prompt('表格行数（1-30）：', '3');
  if (rowsInput == null) return null;
  return {
    cols: Math.min(Math.max(parseInt(colsInput, 10) || 3, 1), 12),
    rows: Math.min(Math.max(parseInt(rowsInput, 10) || 3, 1), 30)
  };
}

function buildMarkdownTable(cols, rows) {
  let md = '\n|' + Array.from({ length: cols }, (_, i) => ' 列' + (i + 1) + ' ').join('|') + '|\n';
  md += '|' + Array(cols).fill(' --- ').join('|') + '|\n';
  for (let r = 1; r <= rows; r++) md += '|' + Array(cols).fill(' 内容 ').join('|') + '|\n';
  return md;
}

function buildTableHtml(cols, rows) {
  let html = '<table><thead><tr>';
  for (let c = 1; c <= cols; c++) html += '<th>列' + c + '</th>';
  html += '</tr></thead><tbody>';
  for (let r = 1; r <= rows; r++) {
    html += '<tr>';
    for (let c = 1; c <= cols; c++) html += '<td>内容</td>';
    html += '</tr>';
  }
  return html + '</tbody></table>';
}

function pickLocalFile(accept, cb) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.style.display = 'none';
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const f = input.files[0];
    input.remove();
    cb(f ? api.filePathFor(f) : null);
  });
  input.click();
}

function saveSelection() {
  const sel = window.getSelection();
  return sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
}

function restoreSelection(range) {
  if (!range) return;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function relativeAssetPath(value) {
  const v = String(value || '').trim();
  if (!v || /^(https?:|data:|blob:|mailto:|tel:|#)/i.test(v)) return v;
  if (/^file:\/\//i.test(v)) {
    const rel = relPathFromDir(state.dir, fileUrlToPath(v));
    return rel || v;
  }
  if (/^(?:[A-Za-z]:[\\/]|[\\/]{2}|\/)/.test(v)) {
    const rel = relPathFromDir(state.dir, v);
    return rel || v;
  }
  return v;
}

function tableCellFromSelection() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  let node = sel.getRangeAt(0).startContainer;
  if (node.nodeType !== Node.ELEMENT_NODE) node = node.parentElement;
  return node && node.closest ? node.closest('#wysiwyg td, #wysiwyg th') : null;
}

/* ---------- 插入链接/图片对话框 ---------- */
let insertModalCallback = null;

function showInsertModal(kind, callback) {
  insertModalCallback = callback;
  insertModal.dataset.kind = kind;
  insertModalTitle.textContent = kind === 'image' ? '插入图片' : '插入链接';
  insertModalInput.value = '';
  insertModalInput.placeholder = kind === 'image'
    ? '输入图片 URL 或相对路径，也可选择本地图片'
    : '输入链接 URL 或相对路径，也可选择本地文件';
  insertModalFile.textContent = kind === 'image' ? '选择本地图片' : '选择本地文件';
  insertModal.hidden = false;
  insertModalInput.focus();
}

function closeInsertModal(value) {
  const callback = insertModalCallback;
  insertModalCallback = null;
  insertModal.hidden = true;
  if (callback) callback(value || null);
}

insertModalOk.addEventListener('click', () => closeInsertModal(insertModalInput.value.trim()));
insertModalCancel.addEventListener('click', () => closeInsertModal(null));
insertModalClose.addEventListener('click', () => closeInsertModal(null));
insertModalInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === 'Escape') {
    e.preventDefault();
    closeInsertModal(e.key === 'Enter' ? insertModalInput.value.trim() : null);
  }
});
insertModalFile.addEventListener('click', () => {
  const kind = insertModal.dataset.kind;
  const callback = insertModalCallback;
  insertModalCallback = null;
  insertModal.hidden = true;
  pickLocalFile(kind === 'image' ? 'image/*' : '*', p => { if (callback) callback(p); });
});
insertModal.addEventListener('click', e => {
  if (e.target === insertModal || e.target.classList.contains('modal-backdrop')) closeInsertModal(null);
});

/* ---------- Turndown HTML→Markdown 转换 ---------- */
let turndownSvc = null;

function initTurndown() {
  if (turndownSvc || !window.TurndownService) return;
  turndownSvc = new window.TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    strongDelimiter: '**'
  });
  if (window.turndownPluginGfm) {
    turndownSvc.use(window.turndownPluginGfm.gfm);
  }
  // 数学公式还原：KaTeX 渲染结果 → LaTeX 原文
  const katexTex = node => {
    const ann = node.querySelector('annotation[encoding="application/x-tex"]');
    return ann ? ann.textContent : null;
  };
  turndownSvc.addRule('blockMath', {
    filter: node => node.classList && node.classList.contains('katex-display'),
    replacement: (content, node) => {
      const tex = katexTex(node);
      return tex ? '\n\n$$\n' + tex + '\n$$\n\n' : content;
    }
  });
  turndownSvc.addRule('inlineMath', {
    filter: node => node.classList && node.classList.contains('katex'),
    replacement: (content, node) => {
      const tex = katexTex(node);
      return tex ? '$' + tex + '$' : content;
    }
  });
  // 图片路径还原：file:// 绝对路径 → 相对路径
  turndownSvc.addRule('image', {
    filter: 'img',
    replacement: (content, node) => {
      let src = node.getAttribute('src') || '';
      const alt = node.getAttribute('alt') || '';
      if (/^file:\/\//i.test(src)) {
        try {
          const abs = fileUrlToPath(src);
          const rel = relPathFromDir(state.dir, abs);
          if (rel) src = rel;
        } catch { /* 保持原路径 */ }
      }
      return '![' + alt + '](' + src + ')';
    }
  });
  // 链接路径还原：file:// 绝对路径 → 相对路径
  turndownSvc.addRule('link', {
    filter: 'a',
    replacement: (content, node) => {
      let href = node.getAttribute('href') || '';
      if (/^file:\/\//i.test(href)) {
        try {
          const abs = fileUrlToPath(href);
          const rel = relPathFromDir(state.dir, abs);
          if (rel) href = rel;
        } catch { /* 保持原样 */ }
      }
      if (!href) return content;
      return '[' + content + '](' + href + ')';
    }
  });
}

function htmlToMarkdown(html) {
  if (!turndownSvc) initTurndown();
  if (!turndownSvc) return wysiwygEl.innerText || '';
  return turndownSvc.turndown(html);
}

function markdownToEditorHtml(content) {
  return marked.parse(content, MARKED_OPTS);
}

function relPathFromDir(fromDir, toPath) {
  if (!fromDir) return null;
  const f = String(fromDir).replace(/\\/g, '/').replace(/\/+$/, '').split('/');
  const t = String(toPath).replace(/\\/g, '/').split('/');
  if (!t.length) return null;
  while (f.length && t.length && f[0] === t[0]) { f.shift(); t.shift(); }
  const ups = f.map(() => '..');
  const parts = ups.concat(t).filter(Boolean);
  return parts.length ? parts.join('/') : null;
}

function currentEditorMd() {
  const tab = getActiveTab();
  if (!tab) return '';
  return tab.editMode === 'wysiwyg' ? htmlToMarkdown(wysiwygEl.innerHTML) : editorEl.value;
}

/* ---------- 编辑器模式切换 ---------- */
function switchEditorMode(mode) {
  const tab = getActiveTab();
  if (!tab) return;
  const target = mode || (tab.editMode === 'wysiwyg' ? 'source' : 'wysiwyg');
  if (target === tab.editMode) return;
  if (target === 'source') {
    tab.editorContent = htmlToMarkdown(wysiwygEl.innerHTML);
    editorEl.value = tab.editorContent;
    wysiwygEl.hidden = true;
    editorEl.hidden = false;
    /* 刚给 textarea 赋完值，光标在末尾；直接 focus() 会把滚动位置
       带到文档底部（长文档体验很坑）。先回到顶部再聚焦。 */
    editorEl.setSelectionRange(0, 0);
    editorEl.scrollTop = 0;
  } else {
    tab.editorContent = editorEl.value;
    wysiwygEl.innerHTML = markdownToEditorHtml(tab.editorContent);
    editorEl.hidden = true;
    wysiwygEl.hidden = false;
    wysiwygEl.scrollTop = 0;
  }
  tab.editMode = target;
  updateModeToggleUI();
  const targetEl = target === 'wysiwyg' ? wysiwygEl : editorEl;
  targetEl.focus();
  renderMarkdown(tab.editorContent);
}

function updateModeToggleUI() {
  const tab = getActiveTab();
  const wys = !tab || tab.editMode === 'wysiwyg';
  // WYSIWYG 编辑时单栏显示（隐藏右侧预览）
  document.body.classList.toggle('wysiwyg-mode', !!(tab && tab.editing && wys));
  tbModeToggle.textContent = wys ? '源码' : '渲染';
  tbModeToggle.title = wys ? '切换到源码模式' : '切换到所见即所得模式';
}

tbModeToggle.addEventListener('click', () => switchEditorMode());

wysiwygEl.addEventListener('input', onWysiwygInput);

/* 粘贴时清理富文本格式（保留纯文本） */
wysiwygEl.addEventListener('paste', (e) => {
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData('text/plain');
  document.execCommand('insertText', false, text);
});

/* 光标移动时同步工具栏高亮状态 */
wysiwygEl.addEventListener('mouseup', () => setTimeout(updateToolbarState, 50));
wysiwygEl.addEventListener('keyup', () => setTimeout(updateToolbarState, 50));

/* ---------- 自动刷新 ---------- */
let fileRefreshTimer = null;
let treeRefreshTimer = null;

api.onFileChanged(p => {
  if (!state.active || p !== state.active) return;
  if (fileRefreshTimer) clearTimeout(fileRefreshTimer);
  fileRefreshTimer = setTimeout(async () => {
    if (Date.now() < suppressUntil) return;
    const tab = getActiveTab();
    if (tab && tab.editing && tab.dirty) {
      renderMarkdown(currentEditorMd());
      return;
    }
    const st = docEl.scrollTop;
    const r = await api.readFile(state.active);
    if (!r.ok) return showEmpty(state.active);
    if (tab) {
      tab.raw = r.content;
      tab.editorContent = r.content;
      tab.dirty = false;
      tab.error = null;
    }
    editorEl.value = r.content;
    if (tab && tab.editing && tab.editMode === 'wysiwyg') {
      wysiwygEl.innerHTML = markdownToEditorHtml(r.content);
    }
    state.dirty = false;
    updateEditButtons();
    renderTabBar();
    renderMarkdown(r.content);
    docEl.scrollTop = st;
  }, 150);
});

api.onTreeChanged(dir => {
  if (!state.root) return;
  if (dir !== state.root && !dir.startsWith(state.root + '/')) return;
  if (treeRefreshTimer) clearTimeout(treeRefreshTimer);
  treeRefreshTimer = setTimeout(() => renderTree(state.root), 200);
});

async function chooseDir() {
  const r = await api.chooseDir();
  if (r.ok) setDir(r.path);
}

async function chooseDoc() {
  const r = await api.chooseFile();
  if (r.ok) setupTreeAround(r.path);
}

/* ---------- 打印 / 导出 PDF ---------- */

/* 等待 Mermaid / PlantUML 异步渲染完成（否则打印出空白占位） */
async function waitDiagrams() {
  try { await pendingDiagrams; } catch { /* 单个图失败不影响打印 */ }
}

/* 图片默认 loading="lazy"（渲染时固定写入），离屏图在打印前可能还没加载。
   先强制 eager 并等待解码，避免导出的 PDF / 打印稿里缺图。 */
function ensureImagesLoaded(timeout = 5000) {
  const waits = [];
  docEl.querySelectorAll('img').forEach(img => {
    img.setAttribute('loading', 'eager');
    if (img.complete && img.naturalWidth > 0) return;
    waits.push(new Promise(resolve => {
      let done = false;
      const fin = () => {
        if (done) return;
        done = true;
        img.removeEventListener('load', fin);
        img.removeEventListener('error', fin);
        resolve();
      };
      img.addEventListener('load', fin);
      img.addEventListener('error', fin);
      setTimeout(fin, timeout);
      /* 重新赋值 src 激活加载（懒加载在不可见容器里不会自行开始） */
      const src = img.getAttribute('src');
      if (src) img.setAttribute('src', src);
    }));
  });
  return Promise.all(waits);
}

/* 把编辑中尚未同步到预览的内容先渲染出来，避免打出旧稿 */
function flushPendingEdits() {
  if (!state.editing) return;
  const tab = getActiveTab();
  if (!tab || !tab.dirty) return;
  if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
  if (wysiwygTimer) { clearTimeout(wysiwygTimer); wysiwygTimer = null; }
  const md = currentEditorMd();
  tab.editorContent = md;
  renderMarkdown(md);
}

/* 打印/导出前的统一准备：
   1. 同步待打印的当前内容；
   2. 深色主题下临时切浅色并重渲图表（深色图直接打印满页黑底）；
   3. 等图表渲染完 + 所有图片加载完。 */
async function prepareForPrint() {
  flushPendingEdits();
  const dark = cfg.theme === 'dark';
  if (dark) {
    document.body.dataset.printLight = '1';
    pendingDiagrams = Promise.all([
      renderMermaid(),
      window.mdvPlantUml ? window.mdvPlantUml.renderPlantUml(state.plantumlItems) : Promise.resolve()
    ]).catch(() => {});
  }
  await waitDiagrams();
  await ensureImagesLoaded();
}

/* 打印结束后把深色主题的图表恢复回去 */
async function cleanupAfterPrint() {
  if (document.body.dataset.printLight !== '1') return;
  delete document.body.dataset.printLight;
  pendingDiagrams = Promise.all([
    renderMermaid(),
    window.mdvPlantUml ? window.mdvPlantUml.renderPlantUml(state.plantumlItems) : Promise.resolve()
  ]).catch(() => {});
  await waitDiagrams();
}

let printBusy = false;
/* 菜单快捷键触发的时间戳：避免与渲染进程 keydown 兜底路径重复触发 */
let lastMenuPrintAt = 0;

api.onMenuCommand((cmd) => {
  lastMenuPrintAt = Date.now();
  if (cmd === 'print') printDocument();
  else if (cmd === 'export-pdf') exportPdf();
});

/* 「打印」入口：先弹内置预览，确认后直接往选定的打印机静默打印 */
async function printDocument() {
  if (!state.active || printBusy) return;
  openPrintPreview();
}

/* 往指定打印机静默打印（不弹系统对话框）。
   系统打印对话框对 Electron 页面不提供预览（Windows 会显示「此应用不支持打印预览」），
   所以预览用应用内的，确认后直接送印。 */
async function printNow(printOpts) {
  if (!state.active) return;
  printBusy = true;
  try {
    await prepareForPrint();
    const r = await api.printPage(printOpts && printOpts.deviceName ? printOpts : undefined);
    if (r && r.ok) {
      /* viaDialog: 因打印机状态告警（碳粉不足等）或静默失败，已改走系统对话框 */
      if (r.viaDialog) toast(r.warnStatus ? '打印机状态：' + r.warnStatus + '，已用系统对话框打印' : '已通过系统打印对话框发送');
      else toast('已发送到打印机');
    } else if (r && !r.canceled) {
      toast(r.error || '打印失败');
    }
  } catch (err) {
    toast('打印失败：' + (err && err.message ? err.message : String(err)));
  } finally {
    await cleanupAfterPrint();
    printBusy = false;
  }
}

function pdfFileName() {
  const src = state.active || document.title || 'document';
  const base = basename(src).replace(/\.(md|markdown|mdown|mkd)$/i, '') || 'document';
  return base + '.pdf';
}

async function exportPdf() {
  if (!state.active || printBusy) return;
  printBusy = true;
  try {
    await prepareForPrint();
    const r = await api.exportPdf({ filename: pdfFileName(), ...ppParams() });
    if (r && r.ok) toast('已导出 PDF：' + r.path);
    else if (r && !r.canceled) toast(r.error || '导出失败');
  } catch (err) {
    toast('导出失败：' + (err && err.message ? err.message : String(err)));
  } finally {
    await cleanupAfterPrint();
    printBusy = false;
  }
}

/* ---------- 内置打印预览 ----------
   系统打印对话框（wc.print）在 Windows / macOS 上都不一定有可用的预览面板，
   所以预览自己做：用 printToPDF 生成与打印完全一致的版面，再用 pdf.js 画成 canvas。
   只依赖 printToPDF（跨平台）与 pdf.js（与平台无关），三端行为一致。 */

let ppLib = null;          /* pdf.js 模块（懒加载） */
let ppDoc = null;          /* 当前预览的 pdf.js 文档 */
let ppZoom = 1;
let ppSeq = 0;             /* 预览代次：关闭/重开后旧的异步结果作废 */
let ppRenderSeq = 0;
let ppPageSize = { w: 595, h: 842 };
let ppPrinters = [];       /* 本机打印机列表 */
let ppPrinterName = '';    /* 当前选中的打印机 */
/* 页面设置：纸张 / 方向 / 份数 / 页码。预览、导出、打印共用这一套，
   预览用的就是同一份设置生成的 PDF，所以「预览 = 实际打印」。 */
const ppSettings = { paperSize: 'A4', orientation: 'portrait', copies: 1, pageRanges: '' };

/* 把当前页面设置读成传给主进程的参数。
   withRanges=false 用于预览（预览始终展示全文，用户才能对照着选页码）。 */
function ppParams(withRanges = true) {
  const p = {
    paperSize: ppSettings.paperSize,
    orientation: ppSettings.orientation,
    copies: ppSettings.copies
  };
  if (withRanges) p.pageRanges = ppSettings.pageRanges || '';
  return p;
}

/* 解析页码输入（与主进程 parsePageRanges 同语义），返回
   { ok, str, count }：str 为规范化后的范围串，count 为总页数。 */
function parsePageRangeInput(input) {
  const raw = String(input == null ? '' : input).trim();
  if (!raw) return { ok: true, str: '', count: 0 };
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
    const from = parseInt(m[1], 10);
    const to = m[2] ? parseInt(m[2], 10) : from;
    if (from < 1 || to < 1) return { ok: false, error: '页码必须从 1 开始' };
    if (to < from) return { ok: false, error: '页码范围写反了：' + part };
    list.push({ from, to });
  }
  if (!list.length) return { ok: true, str: '', count: 0 };
  list.sort((a, b) => a.from - b.from || a.to - b.to);
  const merged = [list[0]];
  for (let i = 1; i < list.length; i++) {
    const cur = merged[merged.length - 1];
    const nxt = list[i];
    if (nxt.from <= cur.to + 1) cur.to = Math.max(cur.to, nxt.to);
    else merged.push({ ...nxt });
  }
  let count = 0;
  for (const r of merged) count += r.to - r.from + 1;
  const str = merged.map(r => (r.from === r.to ? String(r.from) : r.from + '-' + r.to)).join(',');
  return { ok: true, str, count, max: merged[merged.length - 1].to };
}

/* 加载系统打印机列表，填到预览弹窗的 <select> 里 */
async function loadPrintersForPreview() {
  ppPrinterSel.innerHTML = '';
  let r;
  try { r = await api.listPrinters(); } catch { r = null; }
  ppPrinters = (r && r.printers) || [];
  if (!ppPrinters.length) {
    ppPrinterSel.disabled = true;
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '未检测到打印机';
    ppPrinterSel.appendChild(opt);
    ppPrintBtn.disabled = true;
    ppHintEl.textContent = '未检测到打印机，可先「导出 PDF」后再用系统 PDF 阅读器打印';
    return;
  }
  ppPrinterSel.disabled = false;
  ppPrintBtn.disabled = false;
  for (const p of ppPrinters) {
    const opt = document.createElement('option');
    opt.value = p.name;
    opt.textContent = p.isDefault ? p.displayName + '（默认）' : p.displayName;
    ppPrinterSel.appendChild(opt);
  }
  ppPrinterName = (r && r.defaultName) || ppPrinters[0].name;
  ppPrinterSel.value = ppPrinterName;
  ppHintEl.textContent = '预览版面与实际打印一致';
  updatePrinterHint();
}

/* 「打印到 PDF / XPS」这类虚拟打印机：它们静默打印会弹文件名框，推荐改用导出 */
function isVirtualPrinter(name) {
  return /print to pdf|xps document writer|pdf reader printer|fax/.test((name || '').toLowerCase());
}

/* 选中虚拟打印机时提醒；否则根据页码设置给出对应提示 */
function updatePrinterHint() {
  if (!ppPrinters.length) return; /* 无打印机时的提示已在 loadPrintersForPreview 设过 */
  if (isVirtualPrinter(ppPrinterName)) {
    ppHintEl.textContent = '这是虚拟打印机，建议用「导出 PDF」代替';
    return;
  }
  updatePageRangeHint(parsePageRangeInput(ppSettings.pageRanges), ppDoc ? ppDoc.numPages : 0);
}

async function loadPdfJs() {
  if (ppLib) return ppLib;
  const base = new URL('./vendor/pdfjs/', location.href).href;
  const mod = await import(base + 'pdf.min.mjs');
  const lib = mod.default || mod;
  lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
  ppLib = lib;
  return lib;
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function closePrintPreview() {
  ppSeq++;
  ppRenderSeq++;
  if (ppDoc) {
    try { ppDoc.destroy(); } catch { /* noop */ }
    ppDoc = null;
  }
  /* 关预览时把按钮状态复位（上次可能因无打印机而被禁用） */
  ppPrintBtn.disabled = false;
  ppStageEl.innerHTML = '';
  previewModal.hidden = true;
}

function fitPreviewWidth() {
  if (!ppDoc) return;
  const body = ppStageEl.parentElement;
  const w = body ? body.clientWidth : 900;
  const avail = Math.max(240, w - 64); /* 减去左右内边距 */
  ppZoom = Math.max(0.2, Math.min(3, avail / ppPageSize.w));
  renderPreviewPages();
}

function setPreviewZoom(z) {
  ppZoom = Math.max(0.2, Math.min(4, z));
  renderPreviewPages();
}

async function renderPreviewPages() {
  if (!ppDoc) return;
  const seq = ++ppRenderSeq;
  const doc = ppDoc;
  ppZoomValEl.textContent = Math.round(ppZoom * 100) + '%';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ppStageEl.innerHTML = '';
  for (let n = 1; n <= doc.numPages; n++) {
    if (seq !== ppRenderSeq) return;
    const page = await doc.getPage(n);
    if (seq !== ppRenderSeq) return;
    const baseVp = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: ppZoom * dpr });
    const wrap = document.createElement('div');
    wrap.className = 'pp-page';
    wrap.dataset.page = String(n);
    wrap.style.width = Math.floor(baseVp.width * ppZoom) + 'px';
    wrap.style.height = Math.floor(baseVp.height * ppZoom) + 'px';
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    wrap.appendChild(canvas);
    const num = document.createElement('span');
    num.className = 'pp-page-num';
    num.textContent = n + ' / ' + doc.numPages;
    wrap.appendChild(num);
    /* 逐页上屏（而不是全部渲染完再一次性插入）：pdf.js 渲染内部依赖 rAF，
       窗口隐藏时会被节流，一次性插入会让弹窗长时间空白 */
    ppStageEl.appendChild(wrap);
    try {
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    } catch { /* 单页渲染失败不影响其余页 */ }
  }
}

/* 把预览 PDF（base64）渲染到弹窗：解析文档、算页尺寸、更新页数/页码 UI、适应宽度。
   返回 true 表示成功。初次打开预览与改纸张/方向后重生共用。 */
async function applyPreviewPdf(data, seq) {
  try {
    const lib = await loadPdfJs();
    if (seq !== ppSeq) return false;
    const doc = await lib.getDocument({ data: b64ToBytes(data) }).promise;
    if (seq !== ppSeq) { try { doc.destroy(); } catch { /* noop */ } return false; }
    ppDoc = doc;
    const first = await doc.getPage(1);
    const vp = first.getViewport({ scale: 1 });
    ppPageSize = { w: vp.width, h: vp.height };
    ppPagesEl.textContent = doc.numPages + ' 页';
    ppLoadingEl.hidden = true;
    /* 总页数出来了：页码输入框的 placeholder 换成实际页码范围，
       同时校验已记住的页码是否越界（例如换了纸张后页数变少） */
    syncPageRangeUIAfterPreview();
    fitPreviewWidth();
    return true;
  } catch (err) {
    if (seq === ppSeq) ppLoadingEl.textContent = '预览渲染失败：' + (err && err.message ? err.message : String(err));
    return false;
  }
}

/* 重新生成预览（纸张/方向改了之后调用）：用新参数重新生成 PDF 并重画 */
async function regeneratePreview() {
  if (previewModal.hidden) return;
  const seq = ++ppSeq;
  ppLoadingEl.hidden = false;
  ppLoadingEl.textContent = '正在重新生成预览…';
  ppStageEl.innerHTML = '';
  ppPagesEl.textContent = '';
  if (ppDoc) { try { ppDoc.destroy(); } catch { /* noop */ } ppDoc = null; }
  let data = null;
  try {
    const r = await api.printPreview(ppParams(false));
    if (r && r.ok) data = r.data;
    else throw new Error((r && r.error) || '生成预览失败');
  } catch (err) {
    if (seq === ppSeq) ppLoadingEl.textContent = '预览生成失败：' + (err && err.message ? err.message : String(err));
    return;
  }
  if (seq !== ppSeq) return;
  await applyPreviewPdf(data, seq);
}

/* 预览渲染完成后：更新页码输入框的 placeholder，并校验已记住的页码是否越界 */
function syncPageRangeUIAfterPreview() {
  const el = ppRangesInput;
  const total = ppDoc ? ppDoc.numPages : 0;
  el.placeholder = total > 0 ? '全部（共 ' + total + ' 页，如 1-3,5）' : '全部（如 1-3,5）';
  const parsed = parsePageRangeInput(ppSettings.pageRanges);
  if (parsed.ok && parsed.max && total && parsed.max > total) {
    /* 换纸张/方向后页数变少，旧的页码区间就不再有效：清空并提示 */
    ppSettings.pageRanges = '';
    el.value = '';
    persistPrintSettings();
    toast('文档只有 ' + total + ' 页，原页码设置已清空');
  }
  updatePrinterHint();
}

/* 页面设置控件回填（从 ppSettings 同步到 UI） */
function applyPpSettingsToUI() {
  ppPaperSel.value = ppSettings.paperSize;
  ppOrientationSel.value = ppSettings.orientation;
  ppCopiesInput.value = String(ppSettings.copies);
  ppRangesInput.value = ppSettings.pageRanges || '';
}

async function openPrintPreview() {
  if (!state.active || printBusy) return;
  const seq = ++ppSeq;
  printBusy = true;
  previewModal.hidden = false;
  ppStageEl.innerHTML = '';
  ppPagesEl.textContent = '';
  ppLoadingEl.hidden = false;
  ppLoadingEl.textContent = '正在生成预览…';
  applyPpSettingsToUI();
  let data = null;
  try {
    await prepareForPrint();
    await loadPrintersForPreview();
    const r = await api.printPreview(ppParams(false));
    if (r && r.ok) data = r.data;
    else throw new Error((r && r.error) || '生成预览失败');
  } catch (err) {
    if (seq === ppSeq) ppLoadingEl.textContent = '预览生成失败：' + (err && err.message ? err.message : String(err));
    await cleanupAfterPrint();
    printBusy = false;
    return;
  }
  await cleanupAfterPrint();
  printBusy = false;
  if (seq !== ppSeq) return;
  await applyPreviewPdf(data, seq);
}

async function printFromPreview() {
  if (!state.active) return;
  const deviceName = (!ppPrinterSel.disabled && ppPrinterSel.value) || ppPrinterName || '';
  if (!deviceName) {
    toast('请先选择打印机（或使用「导出 PDF」）');
    return;
  }
  closePrintPreview();
  await printNow({ deviceName, ...ppParams() });
}

async function exportFromPreview() {
  closePrintPreview();
  await exportPdf();
}

$('#btn-pp-close').addEventListener('click', closePrintPreview);
$('#pp-cancel').addEventListener('click', closePrintPreview);
ppPrintBtn.addEventListener('click', printFromPreview);
$('#pp-export').addEventListener('click', exportFromPreview);
$('#pp-zoom-out').addEventListener('click', () => setPreviewZoom(ppZoom / 1.25));
$('#pp-zoom-in').addEventListener('click', () => setPreviewZoom(ppZoom * 1.25));
$('#pp-zoom-fit').addEventListener('click', fitPreviewWidth);
  ppPrinterSel.addEventListener('change', (e) => { ppPrinterName = e.target.value || ''; updatePrinterHint(); });

/* 页面设置变更：记住选择并重新生成预览（纸张/方向会改变分页） */
ppPaperSel.addEventListener('change', (e) => {
  ppSettings.paperSize = e.target.value;
  persistPrintSettings();
  regeneratePreview();
});
ppOrientationSel.addEventListener('change', (e) => {
  ppSettings.orientation = e.target.value;
  persistPrintSettings();
  regeneratePreview();
});
ppCopiesInput.addEventListener('change', (e) => {
  const v = Math.min(Math.max(parseInt(e.target.value, 10) || 1, 1), 99);
  ppSettings.copies = v;
  e.target.value = String(v);
  persistPrintSettings();
});

/* 页码输入：只影响打印/导出，不重新生成预览（预览始终展示全文，
   方便用户对照着选页码）。格式错或超出总页数当场提示。 */
function onPageRangesInput(commit) {
  const parsed = parsePageRangeInput(ppRangesInput.value);
  if (!parsed.ok) {
    if (commit) toast(parsed.error || '页码格式不对');
    return;
  }
  const total = ppDoc ? ppDoc.numPages : 0;
  if (parsed.max && total && parsed.max > total) {
    if (commit) toast('页码超出范围：本文档共 ' + total + ' 页');
    return;
  }
  ppSettings.pageRanges = parsed.str;
  persistPrintSettings();
  updatePageRangeHint(parsed, total);
}

/* 页码提示：显示“将只打印第 x 页 / 共 y 页” */
function updatePageRangeHint(parsed, total) {
  if (!ppPrinters.length) return; /* 无打印机提示优先，已被 loadPrintersForPreview 设过 */
  if (isVirtualPrinter(ppPrinterName)) {
    ppHintEl.textContent = '这是虚拟打印机，建议用「导出 PDF」代替';
    return;
  }
  if (parsed && parsed.ok && parsed.count > 0) {
    ppHintEl.textContent = '只打印第 ' + parsed.str + ' 页' + (total ? '（共 ' + total + ' 页）' : '');
    return;
  }
  ppHintEl.textContent = '预览版面与实际打印一致';
}

ppRangesInput.addEventListener('input', () => onPageRangesInput(false));
ppRangesInput.addEventListener('change', () => onPageRangesInput(true));
previewModal.addEventListener('click', (e) => {
  if (e.target === previewModal || e.target.classList.contains('modal-backdrop')) closePrintPreview();
});
window.addEventListener('resize', () => {
  if (!previewModal.hidden && ppDoc) fitPreviewWidth();
});

async function setupTreeAround(filePath) {
  if (!isMarkdown(filePath)) return;
  const parts = filePath.split(/[\\/]/);
  const dir = parts.slice(0, -1).join('/');
  if (!dir) return;
  if (!state.root) {
    const r = await api.readDir(dir);
    if (r.ok) {
      renderTree(dir);
      state.expanded.add(dir);
    }
  }
  const fr = await api.readFile(filePath);
  if (fr.ok) openDocument(filePath, fr.content);
  else showEmpty(filePath);
}

function setDir(dir) {
  renderTree(dir);
  rememberRecent(dir, true);
  if (state.view === 'favorites') renderFavorites();
  if (tabs.length === 0) {
    state.active = null;
    showEmpty();
  }
}

async function handleDrop(e) {
  e.preventDefault();
  hideOverlay();
  const f = e.dataTransfer.files[0];
  if (!f) return;
  const p = api.filePathFor(f);
  if (!p) return;
  if (isMarkdown(p)) {
    const st = await api.readFile(p);
    if (st.ok) { setupTreeAround(p); return; }
  }
  const rd = await api.readDir(p);
  if (rd.ok) setDir(p);
}

function showOverlay() { dropOverlay.hidden = false; }
function hideOverlay() { dropOverlay.hidden = true; }

/* ================= 侧边栏：视图切换 / 收藏夹 / 大纲 / 最近打开 ================= */

const SIDEBAR_VIEWS = {
  tree: { label: '文件树', icon: ICONS.dir },
  favorites: { label: '收藏夹', icon: ICONS.star },
  outline: { label: '文档大纲', icon: ICONS.outline },
  recent: { label: '最近打开', icon: ICONS.clock }
};

function readStore(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v == null ? fallback : v;
  } catch { return fallback; }
}

function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 配额满 / 隐私模式：静默忽略 */ }
}

let favorites = readStore('mdv-favorites', []).filter(f => f && typeof f.path === 'string');
let recents = readStore('mdv-recents', []).filter(r => r && typeof r.path === 'string');

function saveFavorites() { writeStore('mdv-favorites', favorites); }
function saveRecents() { writeStore('mdv-recents', recents); }

function favIndexOf(p) { return favorites.findIndex(f => f.path === p); }

function dirnameOf(p) {
  const s = String(p || '');
  const i = Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\'));
  return i > 0 ? s.slice(0, i) : '';
}

function updateSidebarChrome() {
  const view = SIDEBAR_VIEWS[state.view] ? state.view : 'tree';
  sortRowEl.hidden = view !== 'tree';
  btnCollapseAll.hidden = view !== 'tree';
  btnFavCurrent.hidden = view !== 'tree';
  btnDir.hidden = !(view === 'tree' || view === 'favorites');
  btnClearRecent.hidden = view !== 'recent';

  if (view === 'tree') {
    dirNameEl.textContent = state.root ? basename(state.root) : '文件树';
    dirNameEl.title = state.root || '';
  } else {
    dirNameEl.textContent = SIDEBAR_VIEWS[view].label;
    dirNameEl.title = '';
  }

  const count = view === 'favorites' ? favorites.length : (view === 'recent' ? recents.length : 0);
  panelCount.textContent = count ? String(count) : '';
  panelCount.hidden = !count;
  refreshFavCurrentBtn();
}

function refreshFavCurrentBtn() {
  const p = state.root;
  const on = !!p && favIndexOf(p) >= 0;
  btnFavCurrent.disabled = !p;
  btnFavCurrent.classList.toggle('on', on);
  btnFavCurrent.innerHTML = on ? ICONS.starFilled : ICONS.star;
  btnFavCurrent.title = !p ? '先打开一个文件夹' : (on ? '取消收藏当前文件夹' : '收藏当前文件夹');
}

function showSidebarView(view) {
  if (!SIDEBAR_VIEWS[view]) view = 'tree';
  state.view = view;
  cfg.view = view;
  saveCfg();

  treeEl.hidden = view !== 'tree';
  favoritesView.hidden = view !== 'favorites';
  outlineView.hidden = view !== 'outline';
  recentView.hidden = view !== 'recent';
  activityBar.querySelectorAll('.act-btn[data-view]').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  panelIcon.innerHTML = SIDEBAR_VIEWS[view].icon;
  updateSidebarChrome();

  if (view === 'favorites') renderFavorites();
  else if (view === 'outline') renderOutline();
  else if (view === 'recent') renderRecent();
}

function refreshActiveView() {
  if (state.view === 'favorites') renderFavorites();
  else if (state.view === 'outline') renderOutline();
  else if (state.view === 'recent') renderRecent();
  else updateSidebarChrome();
}

/* ---------- 收起 / 展开侧边栏 ---------- */
function toggleSidebar(force) {
  cfg.sidebarHidden = force === undefined ? !cfg.sidebarHidden : !!force;
  saveCfg();
  document.body.classList.toggle('tree-hidden', !!cfg.sidebarHidden);
  sidebarEl.inert = !!cfg.sidebarHidden;
  btnSidebarExpand.hidden = !cfg.sidebarHidden;
  if (!cfg.sidebarHidden) refreshActiveView();
}

/* ---------- 收藏夹 ---------- */
function toggleFavorite(p) {
  if (!p) return;
  const i = favIndexOf(p);
  if (i >= 0) {
    favorites.splice(i, 1);
    toast('已取消收藏：' + basename(p));
  } else {
    favorites.unshift({ path: p, name: basename(p), addedAt: Date.now() });
    toast('已收藏：' + basename(p));
  }
  saveFavorites();
  updateSidebarChrome();
  if (state.view === 'favorites') renderFavorites();
}

function removeFavorite(p) {
  const before = favorites.length;
  favorites = favorites.filter(f => f.path !== p);
  if (favorites.length === before) return;
  saveFavorites();
  toast('已从收藏夹移除');
  updateSidebarChrome();
  if (state.view === 'favorites') renderFavorites();
}

async function openFolder(dirPath) {
  const r = await api.readDir(dirPath);
  if (!r || !r.ok) {
    toast('无法打开文件夹：' + dirPath);
    return false;
  }
  setDir(dirPath);
  showSidebarView('tree');
  return true;
}

/* ---------- 最近打开 ---------- */
function rememberRecent(p, isDir) {
  if (!p) return;
  recents = recents.filter(r => r.path !== p);
  recents.unshift({ path: p, name: basename(p), isDir: !!isDir, at: Date.now() });
  if (recents.length > 30) recents.length = 30;
  saveRecents();
  updateSidebarChrome();
  if (state.view === 'recent') renderRecent();
}

/* ---------- 列表行 / 空状态 ---------- */
function panelEmpty(container, title, hint, actionLabel, action) {
  container.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'panel-empty';
  const t = document.createElement('div');
  t.className = 'panel-empty-title';
  t.textContent = title;
  box.appendChild(t);
  if (hint) {
    const h = document.createElement('div');
    h.className = 'panel-empty-hint';
    h.textContent = hint;
    box.appendChild(h);
  }
  if (actionLabel && action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = actionLabel;
    b.addEventListener('click', action);
    box.appendChild(b);
  }
  container.appendChild(box);
}

function listRow(opts) {
  const row = document.createElement('div');
  row.className = 'list-row' + (opts.className ? ' ' + opts.className : '');
  row.tabIndex = 0;
  row.title = opts.title || '';

  const ico = document.createElement('span');
  ico.className = 'row-ico';
  ico.innerHTML = opts.icon || '';
  row.appendChild(ico);

  const main = document.createElement('span');
  main.className = 'row-main';
  const name = document.createElement('span');
  name.className = 'row-name';
  name.textContent = opts.name;
  main.appendChild(name);
  if (opts.sub) {
    const sub = document.createElement('span');
    sub.className = 'row-sub';
    sub.textContent = opts.sub;
    sub.title = opts.sub;
    main.appendChild(sub);
  }
  row.appendChild(main);

  if (opts.badge) {
    const badge = document.createElement('span');
    badge.className = 'row-badge';
    badge.textContent = opts.badge;
    row.appendChild(badge);
  }

  if (opts.onRemove) {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'row-x';
    x.title = opts.removeTitle || '移除';
    x.textContent = '✕';
    x.addEventListener('click', (e) => {
      e.stopPropagation();
      x.blur();
      opts.onRemove();
    });
    row.appendChild(x);
  }

  row.addEventListener('click', (e) => {
    if (e.target.closest('.row-x')) return;
    opts.onClick();
  });
  row.addEventListener('keydown', (e) => {
    if (e.target !== row) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.onClick(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (opts.onRemove) { e.preventDefault(); opts.onRemove(); }
    }
  });
  return row;
}

function renderFavorites() {
  favoritesView.innerHTML = '';
  if (!favorites.length) {
    panelEmpty(favoritesView, '还没有收藏的文件夹',
      '在文件树里打开一个文件夹后，点击标题栏的 ☆ 就能收藏。收藏的文件夹会显示在这里，点一下即可打开。',
      '打开文件夹…', chooseDir);
    updateSidebarChrome();
    return;
  }
  for (const f of favorites) {
    let row;
    row = listRow({
      className: 'is-fav' + (f.path === state.root ? ' is-current' : ''),
      icon: ICONS.starFilled,
      name: f.name || basename(f.path),
      sub: f.path,
      title: f.path,
      badge: f.path === state.root ? '当前' : '',
      removeTitle: '从收藏夹移除',
      onClick: async () => {
        const okOpen = await openFolder(f.path);
        if (!okOpen) row.classList.add('missing');
      },
      onRemove: () => removeFavorite(f.path)
    });
    favoritesView.appendChild(row);
  }
  updateSidebarChrome();
}

function renderRecent() {
  recentView.innerHTML = '';
  if (!recents.length) {
    panelEmpty(recentView, '还没有打开记录',
      '打开过的文件与文件夹会记录在这里（最多 30 条），方便快速回到之前阅读的内容。');
    updateSidebarChrome();
    return;
  }
  for (const r of recents) {
    let row;
    row = listRow({
      icon: r.isDir ? ICONS.dir : ICONS.file,
      name: r.name || basename(r.path),
      sub: r.isDir ? r.path : dirnameOf(r.path),
      title: r.path,
      removeTitle: '从最近打开中移除',
      onClick: async () => {
        if (r.isDir) {
          const okOpen = await openFolder(r.path);
          if (!okOpen) row.classList.add('missing');
          return;
        }
        const res = await api.readFile(r.path);
        if (!res || !res.ok) {
          toast('文件不存在或无法读取：' + basename(r.path));
          row.classList.add('missing');
          return;
        }
        openDocument(r.path, res.content);
      },
      onRemove: () => {
        recents = recents.filter(x => x.path !== r.path);
        saveRecents();
        renderRecent();
      }
    });
    recentView.appendChild(row);
  }
  updateSidebarChrome();
}

/* ---------- 文档大纲 ---------- */
let outlineEntries = [];
let outlineRaf = 0;

function renderOutline() {
  const keepScroll = outlineView.scrollTop;
  outlineView.innerHTML = '';
  outlineEntries = [];
  if (!state.active) {
    panelEmpty(outlineView, '没有打开的文档',
      '打开一篇 Markdown 文档后，这里会按层级列出全部标题，点击即可跳转。');
    return;
  }
  const heads = Array.from(docEl.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  if (!heads.length) {
    panelEmpty(outlineView, '当前文档没有标题',
      '在文档里用 # / ## 写标题后，大纲会自动生成。');
    return;
  }
  const frag = document.createDocumentFragment();
  for (const h of heads) {
    const depth = Number(h.tagName.slice(1));
    const text = (h.textContent || '').trim() || '(空标题)';
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'outline-row depth-' + depth;
    row.style.paddingLeft = (8 + (depth - 1) * 13) + 'px';
    row.title = text;
    const span = document.createElement('span');
    span.className = 'outline-text';
    span.textContent = text;
    row.appendChild(span);
    row.addEventListener('click', () => jumpToHeading(h));
    frag.appendChild(row);
    outlineEntries.push({ h, row });
  }
  outlineView.appendChild(frag);
  outlineView.scrollTop = keepScroll;
  updateOutlineActive();
}

function jumpToHeading(h) {
  const sc = scrollEl();
  const top = h.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 16;
  sc.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });

  /* 源码分屏模式下同步滚动编辑器到对应行 */
  const tab = getActiveTab();
  if (state.editing && tab && tab.editMode === 'source' && !editorEl.hidden) {
    const line = parseInt(h.getAttribute('data-line'), 10);
    if (Number.isFinite(line)) {
      buildSyncLineTops();
      editorEl.scrollTop = Math.max(0, lineToEditorPixel(line) - 24);
    }
  }
  outlineEntries.forEach(e => e.row.classList.toggle('active', e.h === h));
}

function updateOutlineActive() {
  if (state.view !== 'outline' || !outlineEntries.length) return;
  const sc = scrollEl();
  const threshold = sc.getBoundingClientRect().top + 64;
  let idx = 0;
  for (let i = 0; i < outlineEntries.length; i++) {
    if (outlineEntries[i].h.getBoundingClientRect().top <= threshold) idx = i;
    else break;
  }
  outlineEntries.forEach((e, i) => e.row.classList.toggle('active', i === idx));
}

function scheduleOutlineActive() {
  if (outlineRaf) return;
  outlineRaf = nextFrame(() => {
    outlineRaf = 0;
    updateOutlineActive();
  });
}

/* 捕获阶段监听：阅读容器 / 预览区滚动的都能收到 */
document.addEventListener('scroll', scheduleOutlineActive, true);

/* ---------- 侧边栏宽度拖拽 ---------- */
function applySidebarWidth(w) {
  const width = Math.min(560, Math.max(220, Math.round(Number(w) || 280)));
  document.documentElement.style.setProperty('--sidebar-w', width + 'px');
  return width;
}

let sidebarDragging = false;

sidebarResizer.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  sidebarDragging = true;
  sidebarResizer.classList.add('dragging');
  document.body.classList.add('resizing');
  try { sidebarResizer.setPointerCapture(e.pointerId); } catch { /* noop */ }
  e.preventDefault();
});

sidebarResizer.addEventListener('pointermove', (e) => {
  if (!sidebarDragging) return;
  cfg.sidebarW = applySidebarWidth(e.clientX);
});

['pointerup', 'pointercancel'].forEach(ev => sidebarResizer.addEventListener(ev, () => {
  if (!sidebarDragging) return;
  sidebarDragging = false;
  sidebarResizer.classList.remove('dragging');
  document.body.classList.remove('resizing');
  saveCfg();
}));

/* ---------- 活动栏 / 标题栏按钮事件 ---------- */
activityBar.addEventListener('click', (e) => {
  const btn = e.target.closest('.act-btn[data-view]');
  if (!btn) return;
  const view = btn.dataset.view;
  if (cfg.sidebarHidden) {
    toggleSidebar(false);
    if (state.view !== view) showSidebarView(view);
    return;
  }
  /* 再次点击当前图标 = 收起侧边栏，把阅读区最大化 */
  if (state.view === view) toggleSidebar(true);
  else showSidebarView(view);
});

btnSidebarCollapse.addEventListener('click', () => toggleSidebar(true));
btnSidebarExpand.addEventListener('click', () => toggleSidebar(false));

btnFavCurrent.addEventListener('click', () => {
  if (!state.root) { toast('先打开一个文件夹'); return; }
  toggleFavorite(state.root);
});

btnClearRecent.addEventListener('click', () => {
  if (!recents.length) return;
  recents = [];
  saveRecents();
  renderRecent();
  toast('已清空最近打开');
});

/* 重命名 / 删除后同步收藏与最近记录里的路径 */
function retargetStoredPaths(oldPath, newPath) {
  let changed = false;
  favorites = favorites.map(f => {
    const np = retargetPath(f.path, oldPath, newPath);
    if (np === f.path) return f;
    changed = true;
    return { ...f, path: np, name: basename(np) };
  });
  recents = recents.map(r => {
    const np = retargetPath(r.path, oldPath, newPath);
    if (np === r.path) return r;
    changed = true;
    return { ...r, path: np, name: basename(np) };
  });
  if (!changed) return;
  saveFavorites();
  saveRecents();
  refreshFavCurrentBtn();
  if (state.view === 'favorites') renderFavorites();
  else if (state.view === 'recent') renderRecent();
}

function prunePathRefs(p) {
  const sep = pathSep(p);
  const under = (x) => x === p || x.startsWith(p + sep);
  const f2 = favorites.filter(f => !under(f.path));
  const r2 = recents.filter(r => !under(r.path));
  const changed = f2.length !== favorites.length || r2.length !== recents.length;
  if (!changed) return;
  favorites = f2;
  recents = r2;
  saveFavorites();
  saveRecents();
  refreshFavCurrentBtn();
  if (state.view === 'favorites') renderFavorites();
  else if (state.view === 'recent') renderRecent();
  else updateSidebarChrome();
}


/* ---------- 外观定制 ---------- */
const defaultCfg = {
  theme: 'light',
  fontsize: 16,
  width: 800,
  editorW: 45,
  sortBy: 'name',
  sortDir: 'asc',
  view: 'tree',
  sidebarHidden: false,
  sidebarW: 280,
  printPaper: 'A4',
  printLandscape: false,
  printCopies: 1,
  printPageRanges: ''
};

function loadCfg() {
  try { return { ...defaultCfg, ...JSON.parse(localStorage.getItem('mdv-cfg') || '{}') }; }
  catch { return { ...defaultCfg }; }
}

let cfg = loadCfg();

/* 把持久化的页面设置读到 ppSettings（开机时用） */
function initPrintSettingsFromCfg() {
  const papers = ['A3', 'A4', 'A5', 'Letter', 'Legal'];
  ppSettings.paperSize = papers.includes(cfg.printPaper) ? cfg.printPaper : 'A4';
  ppSettings.orientation = cfg.printLandscape ? 'landscape' : 'portrait';
  const c = parseInt(cfg.printCopies, 10);
  ppSettings.copies = (c >= 1 && c <= 99) ? c : 1;
  /* 页码区间：存的串再规范化一次，脏数据直接丢弃 */
  const pr = parsePageRangeInput(cfg.printPageRanges);
  ppSettings.pageRanges = (pr.ok && pr.str) ? pr.str : '';
}

/* 把 ppSettings 写回 cfg 并落盘 */
function persistPrintSettings() {
  cfg.printPaper = ppSettings.paperSize;
  cfg.printLandscape = ppSettings.orientation === 'landscape';
  cfg.printCopies = ppSettings.copies;
  cfg.printPageRanges = ppSettings.pageRanges || '';
  saveCfg();
}

function saveCfg() { localStorage.setItem('mdv-cfg', JSON.stringify(cfg)); }

function applyCfg() {
  document.body.dataset.theme = cfg.theme;
  document.documentElement.style.setProperty('--fontsize', cfg.fontsize + 'px');
  docEl.style.maxWidth = cfg.width + 'px';
  applyEditorWidth(cfg.editorW || 45);
  cfg.sidebarW = applySidebarWidth(cfg.sidebarW || 280);
  $('#set-theme').value = cfg.theme;
  $('#set-fontsize').value = cfg.fontsize;
  $('#set-width').value = cfg.width;
  state.sortBy = cfg.sortBy || 'name';
  state.sortDir = cfg.sortDir != null ? cfg.sortDir : naturalSortDir();
  updateSortUI();
  document.querySelectorAll('link[data-code-theme]').forEach(l => {
    l.disabled = l.dataset.codeTheme !== cfg.theme;
  });
}

function applyCustomCss(content) {
  let el = $('#custom-css');
  if (!el) { el = document.createElement('style'); el.id = 'custom-css'; document.head.appendChild(el); }
  el.textContent = content || '';
}

const cssFileInput = $('#set-cssfile');
const cssFileNameEl = $('#cssfile-name');

/* ---------- 事件绑定 ---------- */
$('#btn-open').addEventListener('click', chooseDoc);
$('#btn-dir').addEventListener('click', chooseDir);
btnEdit.addEventListener('click', toggleEdit);
btnSave.addEventListener('click', saveDoc);
btnPrint.addEventListener('click', printDocument);
btnPdf.addEventListener('click', exportPdf);
editorEl.addEventListener('input', onEditorInput);
$('#btn-collapse').addEventListener('click', () => {
  treeEl.querySelectorAll('li.open').forEach(li => li.classList.remove('open'));
  state.expanded.clear();
});
$('#btn-toggle-tree').addEventListener('click', () => toggleSidebar());
$('#btn-settings').addEventListener('click', () => { settingsPanel.hidden = !settingsPanel.hidden; });
$('#btn-close-settings').addEventListener('click', () => { settingsPanel.hidden = true; });
$('#btn-reset').addEventListener('click', () => {
  cfg = { ...defaultCfg };
  saveCfg(); applyCfg(); applyCustomCss('');
  cssFileNameEl.hidden = true;
  if (state.root) renderTree(state.root);
  renderMermaid();
  if (window.mdvPlantUml) window.mdvPlantUml.renderPlantUml(state.plantumlItems);
});
settingsPanel.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'set-theme') cfg.theme = el.value;
  else if (el.id === 'set-fontsize') cfg.fontsize = Number(el.value);
  else if (el.id === 'set-width') cfg.width = Number(el.value);
  saveCfg(); applyCfg();
  renderMermaid();
  if (window.mdvPlantUml) window.mdvPlantUml.renderPlantUml(state.plantumlItems);
});
cssFileInput.addEventListener('change', async () => {
  const f = cssFileInput.files[0];
  if (!f) return;
  const p = api.filePathFor(f);
  const r = await api.readFile(p);
  if (r.ok) {
    cfg.customCss = p; saveCfg();
    applyCustomCss(r.content);
    cssFileNameEl.textContent = f.name;
  }
});
sortSelect.addEventListener('change', () => {
  state.sortBy = sortSelect.value;
  cfg.sortBy = state.sortBy;
  state.sortDir = naturalSortDir();
  cfg.sortDir = state.sortDir;
  saveCfg();
  updateSortUI();
  if (state.root) renderTree(state.root);
});
sortDirBtn.addEventListener('click', () => {
  state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
  cfg.sortDir = state.sortDir;
  saveCfg();
  updateSortUI();
  if (state.root) renderTree(state.root);
});

/* ---------- 打开事件（主进程/双击/命令行/已运行） ---------- */
api.onOpenFile(path => setupTreeAround(path));


/* ---------- 拖放 ---------- */
window.addEventListener('dragenter', e => { e.preventDefault(); showOverlay(); });
window.addEventListener('dragover', e => { e.preventDefault(); });
window.addEventListener('dragleave', e => { if (e.relatedTarget === null) hideOverlay(); });
window.addEventListener('drop', handleDrop);
document.addEventListener('click', (e) => {
  if (!settingsPanel.hidden && !settingsPanel.contains(e.target) && !e.target.closest('#btn-settings')) settingsPanel.hidden = true;
});

/* ---------- 初始化 ---------- */
applyCfg();
initPrintSettingsFromCfg();
state.view = SIDEBAR_VIEWS[cfg.view] ? cfg.view : 'tree';
document.body.classList.toggle('tree-hidden', !!cfg.sidebarHidden);
sidebarEl.inert = !!cfg.sidebarHidden;
btnSidebarExpand.hidden = !cfg.sidebarHidden;
showSidebarView(state.view);
api.getVersion().then(v => { if (v) $('#about-version').textContent = v; });
if (cfg.customCss) {
  api.readFile(cfg.customCss).then(r => { if (r.ok) applyCustomCss(r.content); cssFileNameEl.textContent = cfg.customCss; });
}
showEmpty();
