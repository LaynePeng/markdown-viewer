/* 集成测试：加载真实 renderer（index.html + app.js），驱动
   1) mermaid 错误隔离与错误卡片 / 孤儿节点清理
   2) scanMermaidBlocks（嵌套围栏 / CRLF / 未闭合 / 四反引号）
   3) 文件树：右键菜单、双击文件夹、展开状态恢复、重命名重定向
   断言失败时打印 FAIL 并退出码 1。 */
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

/* 每个测试进程用独立 userData：避免读到真实应用的 localStorage
   （收藏夹 / 最近打开 / 主题等配置），也让测试可以从干净状态开始 */
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'mdv-test-')));

app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');
app.disableHardwareAcceleration();

let failures = 0;

function ok(cond, label, extra) {
  if (cond) { console.log('PASS ' + label); }
  else { failures++; console.log('FAIL ' + label + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); }
}

/* 隐藏窗口下 rAF 被节流（pdf.js 渲染也依赖它），固定 sleep 不可靠。
   改成轮询等条件成立，带超时。 */
async function waitFor(run, cond, timeoutMs = 8000) {
  const start = Date.now();
  for (;;) {
    if (await run(`(() => { try { return !!(${cond}); } catch { return false; } })()`)) return true;
    if (Date.now() - start > timeoutMs) return false;
    await new Promise(r => setTimeout(r, 80));
  }
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'stub-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  win.webContents.on('console-message', (_e, _l, msg) => {
    if (/uncaught|error/i.test(msg)) console.log('[page console] ' + msg);
  });
  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  const run = (code) => win.webContents.executeJavaScript(code, true);

  /* ---------- 0. 按 GitHub 标准渲染（breaks: false） ---------- */
  await run(`renderMarkdown('甲\\n乙\\n丙')`);
  let r0 = await run(`(() => {
    const p = docEl.querySelector('p');
    return { br: docEl.querySelectorAll('br').length, html: p ? p.innerHTML : '', text: p ? p.textContent : '' };
  })()`);
  ok(r0.br === 0, '渲染: 段落内单个换行不转 <br>（GitHub 标准）', r0);
  ok(r0.html.includes('\n'), '渲染: 换行保留为文本里的 \\n', r0);

  // 空行分段照常（不受 breaks 影响）
  await run(`renderMarkdown('段一\\n\\n段二')`);
  let r0b = await run(`Array.from(docEl.querySelectorAll('p')).map(p => p.textContent)`);
  ok(r0b.length === 2 && r0b[0] === '段一' && r0b[1] === '段二', '渲染: 空行分段正常', r0b);

  // 行尾两个空格仍然强制换行（Markdown 标准语法）
  await run(`renderMarkdown('甲  \\n乙')`);
  let r0c = await run(`({ br: docEl.querySelectorAll('br').length, text: docEl.querySelector('p') ? docEl.querySelector('p').textContent : '' })`);
  ok(r0c.br === 1, '渲染: 行尾两个空格仍强制换行', r0c);

  /* ---------- 1. Mermaid 错误隔离 ---------- */
  const md = [
    '# Title', '',
    '```mermaid', 'graph TD', 'A-->B', '```', '',
    '```mermaid', 'graph TD', 'A-->', '```', '',
    '```mermaid', 'flowchart LR', 'X-->Y', '```', ''
  ].join('\n');

  await run('renderMarkdown(' + JSON.stringify(md) + ')');
  /* 等 mermaid 懒加载完 + 3 个图渲染完（含 1 个失败） */
  await waitFor(run, `(() => {
    const it = state.mermaidItems;
    return it.length === 3 && !!it[0].wrap.querySelector('svg') && !!it[2].wrap.querySelector('svg') && !!it[1].wrap.querySelector('.mermaid-error-box');
  })()`);

  let r1 = await run(`(() => {
    const items = state.mermaidItems;
    return {
      count: items.length,
      goodSvg: [!!items[0].wrap.querySelector('svg'), !!items[2].wrap.querySelector('svg')],
      errBox: !!items[1].wrap.querySelector('.mermaid-error-box'),
      errWrapClass: items[1].wrap.className,
      goodClass: items[0].wrap.className,
      errLines: Array.from(items[1].wrap.querySelectorAll('.mermaid-error-line')).map(l => l.textContent),
      errLineErr: Array.from(items[1].wrap.querySelectorAll('.mermaid-error-line.err')).map(l => l.textContent),
      title: items[1].wrap.querySelector('.mermaid-error-title') && items[1].wrap.querySelector('.mermaid-error-title').textContent,
      hasLocateBtn: !!items[1].wrap.querySelector('.mermaid-locate-btn'),
      orphans: document.querySelectorAll('body > div[id^="dmmd-"]').length,
      locateWorks: typeof jumpToMermaidSource === 'function'
    };
  })()`);
  ok(r1.count === 3, 'mermaid: 收集到 3 个图', r1);
  ok(r1.goodSvg[0] === true && r1.goodSvg[1] === true, 'mermaid: 错误图不影响前后两张正常图', r1);
  ok(r1.errBox === true, 'mermaid: 错误卡片已渲染', r1);
  ok(r1.orphans === 0, 'mermaid: 失败渲染未遗留孤儿节点', r1);
  ok(r1.errWrapClass.includes('mermaid-error'), 'mermaid: 错误容器带标记类', r1);
  ok(r1.goodClass === 'mermaid-wrap', 'mermaid: 正常图容器类未被污染', r1);
  ok(r1.errLines.length === 2 && r1.errLines[0].trim() === '1graph TD' && r1.errLines[1].trim() === '2A-->', 'mermaid: 源码带行号展示', r1);
  ok(r1.errLineErr.length === 1 && r1.errLineErr[0].includes('A-->'), 'mermaid: 出错行高亮（报告行超界时收敛到末行）', r1);
  ok(/第 3 行/.test(r1.title || ''), 'mermaid: 标题含报告行号', r1);

  /* ---------- 1b. 错误图修复后重新渲染成功（编辑场景） ---------- */
  const fixedMd = md.replace('graph TD\nA-->\n```', 'graph TD\nA-->B\n```');
  await run(`renderMarkdown(${JSON.stringify(fixedMd)})`);
  await new Promise(r => setTimeout(r, 600));
  let r1b = await run(`(() => ({
    svg: !!state.mermaidItems[1].wrap.querySelector('svg'),
    cls: state.mermaidItems[1].wrap.className,
    errBox: !!state.mermaidItems[1].wrap.querySelector('.mermaid-error-box')
  }))()`);
  ok(r1b.svg === true && !r1b.errBox && r1b.cls === 'mermaid-wrap', 'mermaid: 修正后重渲染恢复正常（错误样式被复位）', r1b);
  let r1c = await run(`document.querySelectorAll('body > div[id^="dmmd-"]').length`);
  ok(r1c === 0, 'mermaid: 多轮失败后孤儿节点仍为 0', r1c);

  /* ---------- 1c. 定位到源码（需要有活动标签页，模拟真实打开文件场景） ---------- */
  await run(`addTab('/fake/root/a.md', ${JSON.stringify(md)})`);
  await new Promise(r => setTimeout(r, 600));
  let r1e = await run(`(() => {
    const btn = state.mermaidItems[1].wrap.querySelector('.mermaid-locate-btn');
    btn.click();
    return { editing: state.editing, mode: (getActiveTab() || {}).editMode, selStart: editorEl.selectionStart, selEnd: editorEl.selectionEnd, focused: document.activeElement === editorEl };
  })()`);
  const jumpMd = await run('editorEl.value');
  const blockText = jumpMd.slice(r1e.selStart, r1e.selEnd);
  ok(r1e.editing === true && r1e.mode === 'source', 'mermaid: 定位自动进入编辑-源码模式', r1e);
  ok(blockText.startsWith('```mermaid') && blockText.includes('A-->'), 'mermaid: 选区覆盖整段 mermaid 块', blockText);

  /* ---------- 2. scanMermaidBlocks ---------- */
  let r2 = await run(`(() => {
    const out = {};
    // 基本围栏
    let b = scanMermaidBlocks('x\\n\`\`\`mermaid\\ngraph TD\\nA-->\\n\`\`\`\\ny');
    out.basic = b.length === 1 && b[0].content === 'graph TD\\nA-->' && b[0].start === 2;
    // 嵌套：js 块里提到 mermaid，不应被当作图
    b = scanMermaidBlocks('\`\`\`js\\n\`\`\`mermaid\\nfoo\\n\`\`\`\\n\`\`\`');
    out.nested = b.length === 0;
    // CRLF（围栏识别忽略行尾 \\r；content 为去掉 \\r 后的行拼接）
    const crlf = '\`\`\`mermaid\\r\\ngraph TD\\r\\nA-->\\r\\n\`\`\`';
    b = scanMermaidBlocks(crlf);
    out.crlf = b.length === 1 && b[0].content === 'graph TD\\nA-->' && crlf.slice(b[0].contentEnd).startsWith('\`\`\`') && crlf.slice(b[0].start, b[0].contentEnd).includes('A-->');
    // 未闭合
    b = scanMermaidBlocks('\`\`\`mermaid\\ngraph TD\\nA-->');
    out.unclosed = b.length === 1 && b[0].content === 'graph TD\\nA-->' && b[0].contentEnd === '\`\`\`mermaid\\ngraph TD\\nA-->'.length;
    // 四反引号围栏
    b = scanMermaidBlocks('\`\`\`\`mermaid\\nA\\n\`\`\`\`');
    out.four = b.length === 1 && b[0].content === 'A';
    // 波浪线围栏
    b = scanMermaidBlocks('~~~mermaid\\nB\\n~~~');
    out.tilde = b.length === 1 && b[0].content === 'B';
    // 多块 + 顺序
    b = scanMermaidBlocks('\`\`\`mermaid\\n1\\n\`\`\`\\ntext\\n\`\`\`mermaid\\n2\\n\`\`\`');
    out.multi = b.length === 2 && b[0].content === '1' && b[1].content === '2';
    return out;
  })()`);
  for (const [k, v] of Object.entries(r2)) ok(v === true, 'scan: ' + k, r2);

  /* ---------- 3. retargetPath ---------- */
  let r3 = await run(`(() => ({
    same: retargetPath('/a/b/c.md', '/a/b', '/a/x') === '/a/x/c.md',
    exact: retargetPath('/a/b', '/a/b', '/a/x') === '/a/x',
    unrelated: retargetPath('/z/c.md', '/a/b', '/a/x') === '/z/c.md',
    prefixSafe: retargetPath('/a/bb/c.md', '/a/b', '/a/x') === '/a/bb/c.md',
    win: retargetPath('C:\\\\docs\\\\a.md', 'C:\\\\docs', 'C:\\\\notes') === 'C:\\\\notes\\\\a.md'
  }))()`);
  for (const [k, v] of Object.entries(r3)) ok(v === true, 'retarget: ' + k, r3);

  /* ---------- 4. 文件树：渲染 + 展开恢复 + 双击 + 右键 ---------- */
  await run(`state.expanded.add('/fake/root/sub'); renderTree('/fake/root')`);
  await new Promise(r => setTimeout(r, 300));
  let r4 = await run(`(() => {
    const subLi = document.querySelector('#tree li[data-path="/fake/root/sub"]');
    return {
      subOpen: subLi && subLi.classList.contains('open'),
      subLoaded: subLi && subLi.querySelectorAll('li').length === 1,
      fileCount: document.querySelectorAll('#tree li[data-is-dir=""]').length
    };
  })()`);
  ok(r4.subOpen === true && r4.subLoaded === true, 'tree: 重建后展开状态与子节点恢复', r4);
  ok(r4.fileCount === 3, 'tree: 文件节点数量正确', r4);

  // 双击文件夹 → openPath
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/sub"]');
    li.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  let r4b = await run('window.mdv.__getCalls().filter(c => c[0] === "open")');
  ok(r4b.length === 1 && r4b[0][1] === '/fake/root/sub', 'tree: 双击文件夹调用 openPath', r4b);

  // 展开状态在双击后保持
  let r4c = await run(`document.querySelector('#tree li[data-path="/fake/root/sub"]').classList.contains('open')`);
  ok(r4c === true, 'tree: 双击后文件夹保持展开', r4c);

  // 收起：已加载的子节点必须真正隐藏（CSS 折叠规则）
  await run(`document.querySelector('#tree li[data-path="/fake/root/sub"]').click()`);
  await new Promise(r => setTimeout(r, 120));
  let r4c2 = await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/sub"]');
    return { open: li.classList.contains('open'), childH: Math.round(li.querySelector('ul').getBoundingClientRect().height) };
  })()`);
  ok(r4c2.open === false && r4c2.childH === 0, 'tree: 再次点击文件夹收起子节点', r4c2);

  // 收起全部：所有文件夹收起、展开集合清空、子节点隐藏
  await run(`document.querySelector('#tree li[data-path="/fake/root/sub"]').click()`);
  await new Promise(r => setTimeout(r, 120));
  await run(`document.querySelector('#btn-collapse').click()`);
  await new Promise(r => setTimeout(r, 120));
  let r4c3 = await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/sub"]');
    return {
      openLis: document.querySelectorAll('#tree li.open').length,
      expanded: state.expanded.size,
      childH: Math.round(li.querySelector('ul').getBoundingClientRect().height)
    };
  })()`);
  ok(r4c3.openLis === 0 && r4c3.expanded === 0 && r4c3.childH === 0, 'tree: 收起全部隐藏所有子节点', r4c3);

  // 右键文件 → 菜单出现
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/a.md"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    return 1;
  })()`);
  let r4d = await run(`(() => {
    const m = document.querySelector('.ctx-menu');
    return { exists: !!m, labels: m ? Array.from(m.querySelectorAll('.ctx-item')).map(b => b.textContent) : [] };
  })()`);
  ok(r4d.exists, 'tree: 右键弹出菜单', r4d);
  ok(r4d.labels.includes('打开所在文件夹') && r4d.labels.includes('重命名…') && r4d.labels.includes('删除（移到废纸篓）') && r4d.labels.includes('在新标签页打开'), 'tree: 文件菜单项齐全', r4d);

  // 点击「打开所在文件夹」→ reveal + 菜单关闭
  await run(`(() => {
    const m = document.querySelector('.ctx-menu');
    Array.from(m.querySelectorAll('.ctx-item')).find(b => b.textContent === '打开所在文件夹').click();
    return 1;
  })()`);
  let r4e = await run(`window.mdv.__getCalls().filter(c => c[0] === "reveal")`);
  ok(r4e.length === 1 && r4e[0][1] === '/fake/root/a.md', 'tree: 菜单点击后调用 revealItem', r4e);
  let r4f = await run('!document.querySelector(".ctx-menu")');
  ok(r4f === true, 'tree: 菜单点击后自动关闭', r4f);

  // 点击别处关闭菜单
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/b.md"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    return 1;
  })()`);
  await run(`document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`);
  let r4g = await run('!document.querySelector(".ctx-menu")');
  ok(r4g === true, 'tree: 点击其他区域关闭菜单', r4g);

  // 右键文件夹 → 菜单项
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/sub"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    return 1;
  })()`);
  let r4h = await run(`(() => {
    const m = document.querySelector('.ctx-menu');
    return { labels: m ? Array.from(m.querySelectorAll('.ctx-item')).map(b => b.textContent) : [] };
  })()`);
  ok(r4h.labels.includes('在系统中打开') && r4h.labels.includes('打开所在文件夹') && r4h.labels.includes('以此为根目录') && r4h.labels.includes('收藏此文件夹'), 'tree: 文件夹菜单项正确', r4h);

  /* ---------- 5. 重命名对话框 + 重定向 ---------- */
  await run(`(() => {
    addTab('/fake/root/a.md', '# A');
    return 1;
  })()`);
  // 打开重命名对话框（针对 a.md）
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/a.md"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    const m = document.querySelector('.ctx-menu');
    Array.from(m.querySelectorAll('.ctx-item')).find(b => b.textContent === '重命名…').click();
    return 1;
  })()`);
  let r5 = await run(`(() => {
    const ov = document.querySelector('.rename-overlay');
    const input = ov && ov.querySelector('input');
    return { exists: !!ov, value: input && input.value, sel: input ? [input.selectionStart, input.selectionEnd] : null };
  })()`);
  ok(r5.exists && r5.value === 'a.md', 'rename: 对话框弹出且预填原名', r5);
  ok(r5.sel && r5.sel[0] === 0 && r5.sel[1] === 1, 'rename: 默认选中主名（不含扩展名）', r5);

  // 输入新名并确定
  await run(`(() => {
    const ov = document.querySelector('.rename-overlay');
    const input = ov.querySelector('input');
    input.value = 'renamed.md';
    Array.from(ov.querySelectorAll('button')).find(b => b.textContent === '重命名').click();
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  let r5b = await run(`(() => ({
    dialogGone: !document.querySelector('.rename-overlay'),
    active: state.active,
    title: document.title,
    pathEl: document.querySelector('#file-path').textContent,
    tabs: tabs.map(t => t.filePath),
    treeHasNew: !!document.querySelector('#tree li[data-path="/fake/root/renamed.md"]')
  }))()`);
  ok(r5b.dialogGone, 'rename: 确定后对话框关闭', r5b);
  ok(r5b.active === '/fake/root/renamed.md' && r5b.pathEl === '/fake/root/renamed.md', 'rename: 活动标签与路径栏指向新路径', r5b);
  ok(r5b.tabs.every(t => t === '/fake/root/renamed.md' || t !== '/fake/root/a.md'), 'rename: 所有标签路径重定向', r5b);
  ok(r5b.treeHasNew, 'rename: 树刷新后出现新文件名', r5b);

  // Esc 关闭对话框
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/b.md"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    const m = document.querySelector('.ctx-menu');
    Array.from(m.querySelectorAll('.ctx-item')).find(b => b.textContent === '重命名…').click();
    return 1;
  })()`);
  await run(`(() => {
    const ov = document.querySelector('.rename-overlay');
    ov.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return 1;
  })()`);
  let r5c = await run('!document.querySelector(".rename-overlay")');
  ok(r5c === true, 'rename: Esc 关闭对话框', r5c);

  /* ---------- 6. 删除 ---------- */
  // 删除非活动文件 sub（目录）
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/sub"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    const m = document.querySelector('.ctx-menu');
    Array.from(m.querySelectorAll('.ctx-item')).find(b => b.textContent === '删除（移到废纸篓）').click();
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  let r6 = await run(`(() => ({
    called: window.mdv.__getCalls().filter(c => c[0] === 'trash').length,
    subGone: !document.querySelector('#tree li[data-path="/fake/root/sub"]'),
    activeAlive: state.active === '/fake/root/renamed.md'
  }))()`);
  ok(r6.called === 1, 'delete: 调用 trashItem', r6);
  ok(r6.subGone, 'delete: 树中移除被删目录', r6);
  ok(r6.activeAlive, 'delete: 活动标签不受影响', r6);

  // 删除当前打开的文件 → 关闭标签
  await run(`(() => {
    const li = document.querySelector('#tree li[data-path="/fake/root/renamed.md"]');
    li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    const m = document.querySelector('.ctx-menu');
    Array.from(m.querySelectorAll('.ctx-item')).find(b => b.textContent === '删除（移到废纸篓）').click();
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 150));
  let r6b = await run(`(() => ({ active: state.active, emptyShown: document.querySelector('#empty').hidden === false }))()`);
  ok(r6b.active === null && r6b.emptyShown, 'delete: 删除活动文件后回到空状态', r6b);

  /* ---------- 7. 侧边栏：视图切换 / 收藏夹 / 大纲 / 最近打开 ---------- */
  await run(`renderTree('/fake/root')`);
  await new Promise(r => setTimeout(r, 200));

  let r7a = await run(`(() => ({
    view: state.view,
    treeVisible: !document.querySelector('#tree').hidden,
    favHidden: document.querySelector('#favorites-view').hidden,
    outlineHidden: document.querySelector('#outline-view').hidden,
    active: Array.from(document.querySelectorAll('.act-btn[data-view].active')).map(b => b.dataset.view)
  }))()`);
  ok(r7a.view === 'tree' && r7a.treeVisible && r7a.favHidden && r7a.outlineHidden && r7a.active.join() === 'tree', 'sidebar: 初始为文件树视图', r7a);

  // 收藏当前根目录
  await run(`toggleFavorite(state.root)`);
  let r7b = await run(`(() => ({
    count: favorites.length,
    path: favorites[0] && favorites[0].path,
    starOn: document.querySelector('#btn-fav-current').classList.contains('on'),
    stored: (JSON.parse(localStorage.getItem('mdv-favorites')) || [])[0]
  }))()`);
  ok(r7b.count === 1 && r7b.path === '/fake/root', 'favorites: 收藏当前文件夹', r7b);
  ok(r7b.starOn === true, 'favorites: 标题栏星标变为已收藏', r7b);
  ok(r7b.stored && r7b.stored.path === '/fake/root', 'favorites: 已写入 localStorage', r7b);

  // 切到收藏夹视图
  await run(`document.querySelector('.act-btn[data-view="favorites"]').click()`);
  let r7c = await run(`(() => {
    const row = document.querySelector('#favorites-view .list-row');
    return {
      view: state.view,
      rows: document.querySelectorAll('#favorites-view .list-row').length,
      name: row && row.querySelector('.row-name').textContent,
      hasRemove: !!(row && row.querySelector('.row-x')),
      fav: row && row.classList.contains('is-fav'),
      title: document.querySelector('#dir-name').textContent,
      count: document.querySelector('#panel-count').textContent
    };
  })()`);
  ok(r7c.view === 'favorites' && r7c.rows === 1 && r7c.name === 'root' && r7c.hasRemove && r7c.fav, 'favorites: 收藏项渲染（名称 / 移除按钮）', r7c);
  ok(r7c.title === '收藏夹' && r7c.count === '1', 'favorites: 标题与计数切换', r7c);

  // 点击收藏项 → 打开文件夹并回到文件树
  await run(`document.querySelector('#favorites-view .list-row').click()`);
  await new Promise(r => setTimeout(r, 250));
  let r7d = await run(`(() => ({
    view: state.view,
    root: state.root,
    treeVisible: !document.querySelector('#tree').hidden,
    recents: recents.map(r => r.path)
  }))()`);
  ok(r7d.view === 'tree' && r7d.root === '/fake/root' && r7d.treeVisible, 'favorites: 点击收藏项打开文件夹并切回文件树', r7d);
  ok(r7d.recents.includes('/fake/root'), 'recent: 打开文件夹写入最近记录', r7d);

  // 再次点击当前视图图标 → 收起（最大化阅读区）
  await run(`document.querySelector('.act-btn[data-view="tree"]').click()`);
  let r7e = await run(`(() => ({
    hidden: document.body.classList.contains('tree-hidden'),
    expandVisible: !document.querySelector('#btn-sidebar-expand').hidden,
    saved: JSON.parse(localStorage.getItem('mdv-cfg')).sidebarHidden
  }))()`);
  ok(r7e.hidden === true && r7e.expandVisible === true, 'sidebar: 再次点击当前图标收起', r7e);
  ok(r7e.saved === true, 'sidebar: 收起状态持久化', r7e);

  // 展开按钮 / ⌘B 恢复
  await run(`document.querySelector('#btn-sidebar-expand').click()`);
  let r7f = await run(`!document.body.classList.contains('tree-hidden')`);
  ok(r7f === true, 'sidebar: 展开按钮恢复侧边栏', r7f);

  await run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', metaKey: true, bubbles: true, cancelable: true }))`);
  let r7g = await run(`document.body.classList.contains('tree-hidden')`);
  ok(r7g === true, 'sidebar: ⌘B 收起', r7g);
  await run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', metaKey: true, bubbles: true, cancelable: true }))`);
  let r7g2 = await run(`!document.body.classList.contains('tree-hidden')`);
  ok(r7g2 === true, 'sidebar: 再次 ⌘B 展开', r7g2);

  // 大纲
  const outlineMd = '# 一级\n\n正文\n\n## 二级 A\n\n### 三级\n\n## 二级 B\n';
  await run(`addTab('/fake/root/b.md', ${JSON.stringify(outlineMd)})`);
  await new Promise(r => setTimeout(r, 100));
  await run(`document.querySelector('.act-btn[data-view="outline"]').click()`);
  let r7h = await run(`(() => ({
    rows: Array.from(document.querySelectorAll('#outline-view .outline-row')).map(b => b.textContent.trim()),
    depths: Array.from(document.querySelectorAll('#outline-view .outline-row')).map(b => b.className)
  }))()`);
  ok(r7h.rows.join('|') === '一级|二级 A|三级|二级 B', 'outline: 按标题生成大纲', r7h);
  ok(r7h.depths[0].includes('depth-1') && r7h.depths[2].includes('depth-3'), 'outline: 保留标题层级', r7h);

  let r7i = await run(`(() => {
    document.querySelectorAll('#outline-view .outline-row')[2].click();
    return Array.from(document.querySelectorAll('#outline-view .outline-row')).findIndex(b => b.classList.contains('active'));
  })()`);
  ok(r7i === 2, 'outline: 点击标题高亮对应项', r7i);

  // 最近打开（文件）
  await run(`openLocal('/fake/root/b.md', true)`);
  await new Promise(r => setTimeout(r, 150));
  await run(`document.querySelector('.act-btn[data-view="recent"]').click()`);
  let r7j = await run(`(() => ({
    rows: document.querySelectorAll('#recent-view .list-row').length,
    first: document.querySelector('#recent-view .row-name').textContent,
    title: document.querySelector('#dir-name').textContent,
    clearVisible: !document.querySelector('#btn-clear-recent').hidden
  }))()`);
  ok(r7j.rows === 2 && r7j.first === 'b.md' && r7j.title === '最近打开' && r7j.clearVisible, 'recent: 打开文件后出现在最近列表', r7j);

  await run(`document.querySelector('#btn-clear-recent').click()`);
  let r7k = await run(`(() => ({
    rows: document.querySelectorAll('#recent-view .list-row').length,
    empty: !!document.querySelector('#recent-view .panel-empty'),
    stored: JSON.parse(localStorage.getItem('mdv-recents') || '[]').length
  }))()`);
  ok(r7k.rows === 0 && r7k.empty && r7k.stored === 0, 'recent: 清空最近打开', r7k);

  // 移除收藏
  await run(`document.querySelector('.act-btn[data-view="favorites"]').click()`);
  await run(`document.querySelector('#favorites-view .row-x').click()`);
  let r7l = await run(`(() => ({
    count: favorites.length,
    empty: !!document.querySelector('#favorites-view .panel-empty'),
    stored: JSON.parse(localStorage.getItem('mdv-favorites') || '[]').length,
    starOn: document.querySelector('#btn-fav-current').classList.contains('on')
  }))()`);
  ok(r7l.count === 0 && r7l.empty && r7l.stored === 0, 'favorites: 移除收藏并清空持久化', r7l);
  ok(r7l.starOn === false, 'favorites: 移除后星标复位', r7l);

  // 侧边栏宽度
  let r7m = await run(`(() => { cfg.sidebarW = applySidebarWidth(360); return { w: getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w').trim(), cfg: cfg.sidebarW }; })()`);
  ok(r7m.w === '360px' && r7m.cfg === 360, 'sidebar: 宽度可调整', r7m);
  let r7n = await run(`applySidebarWidth(50)`);
  ok(r7n === 220, 'sidebar: 宽度限制最小 220px', r7n);

  // 重命名 / 删除时同步收藏与最近记录
  let r7o = await run(`(() => {
    favorites = [{ path: '/fake/root/old', name: 'old' }];
    recents = [{ path: '/fake/root/old/a.md', name: 'a.md', isDir: false }];
    retargetStoredPaths('/fake/root/old', '/fake/root/new');
    const renamed = favorites[0].path + '|' + favorites[0].name + '|' + recents[0].path + '|' + recents[0].name;
    prunePathRefs('/fake/root/new');
    return {
      renamed,
      favs: favorites.length,
      recents: recents.length,
      storedFavs: JSON.parse(localStorage.getItem('mdv-favorites') || '[]').length,
      storedRecents: JSON.parse(localStorage.getItem('mdv-recents') || '[]').length
    };
  })()`);
  ok(r7o.renamed === '/fake/root/new|new|/fake/root/new/a.md|a.md', 'favorites: 重命名后路径同步', r7o);
  ok(r7o.favs === 0 && r7o.recents === 0 && r7o.storedFavs === 0 && r7o.storedRecents === 0, 'favorites: 删除后清理失效记录', r7o);

  /* ---------- 8. 图片点击放大（与 Mermaid 共用缩放查看器） ---------- */
  const imgSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="red"/></svg>').toString('base64');
  const imgUrl = 'data:image/svg+xml;base64,' + imgSvg;
  const imgMd = '# 图片\n\n![示例图](' + imgUrl + ')\n\n[![链接图](' + imgUrl + ')](https://example.com)\n';
  await run(`addTab('/fake/root/img.md', ${JSON.stringify(imgMd)})`);
  // 隐藏窗口里 lazy 图片可能不触发加载，测试中改为立即加载
  await run(`docEl.querySelectorAll('img.mdv-zoomable').forEach(i => { i.loading = 'eager'; })`);
  await new Promise(r => setTimeout(r, 300));
  let r8a = await run(`(() => ({
    count: docEl.querySelectorAll('img.mdv-zoomable').length,
    loaded: Array.from(docEl.querySelectorAll('img.mdv-zoomable')).map(i => i.complete && i.naturalWidth > 0),
    cursor: getComputedStyle(docEl.querySelector('img.mdv-zoomable')).cursor
  }))()`);
  ok(r8a.count === 2 && r8a.loaded.every(Boolean), 'image: 预览图片标记为可放大且已加载', r8a);
  ok(r8a.cursor === 'zoom-in', 'image: 图片悬停显示可放大光标', r8a);

  await run(`docEl.querySelectorAll('img.mdv-zoomable')[0].click()`);
  await new Promise(r => setTimeout(r, 250));
  let r8b = await run(`(() => {
    const stageImg = document.querySelector('#diagram-zoom .zoom-stage img');
    return {
      hidden: document.querySelector('#diagram-modal').hidden,
      title: document.querySelector('#modal-title').textContent,
      hasImg: !!stageImg,
      src: stageImg && stageImg.getAttribute('src'),
      w: zoomNatW,
      h: zoomNatH,
      scale: zoomScale,
      stageW: zoomStage && zoomStage.style.width
    };
  })()`);
  ok(r8b.hidden === false && r8b.hasImg, 'image: 点击图片打开全屏放大弹窗', r8b);
  ok(r8b.title.includes('图片'), 'image: 弹窗标题切换为图片', r8b);
  ok(r8b.src === imgUrl && r8b.w === 200 && r8b.h === 100, 'image: 放大视图使用原图与真实尺寸', r8b);
  ok(r8b.scale > 0 && /px$/.test(r8b.stageW || ''), 'image: 打开后自动适应窗口', r8b);

  await run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  let r8c = await run(`(() => ({
    hidden: document.querySelector('#diagram-modal').hidden,
    empty: document.querySelector('#diagram-zoom').children.length === 0
  }))()`);
  ok(r8c.hidden === true && r8c.empty === true, 'image: Esc 关闭弹窗并清理内容', r8c);

  // 图片包在链接里时，点击图片优先放大，不直接跳转外链
  await run(`docEl.querySelectorAll('img.mdv-zoomable')[1].click()`);
  await new Promise(r => setTimeout(r, 100));
  let r8d = await run(`(() => ({
    hidden: document.querySelector('#diagram-modal').hidden,
    opened: window.mdv.__getCalls().filter(c => c[0] === 'openExternal').length
  }))()`);
  ok(r8d.hidden === false && r8d.opened === 0, 'image: 链接图片点击优先放大', r8d);
  await run(`document.querySelector('#diagram-modal .modal-backdrop').click()`);

  // 回归：Mermaid 仍使用同一弹窗
  await run(`renderMarkdown('\\x60\\x60\\x60mermaid\\ngraph TD\\nA-->B\\n\\x60\\x60\\x60')`);
  await new Promise(r => setTimeout(r, 600));
  await run(`state.mermaidItems[0].wrap.click()`);
  await new Promise(r => setTimeout(r, 250));
  let r8e = await run(`(() => ({
    hidden: document.querySelector('#diagram-modal').hidden,
    title: document.querySelector('#modal-title').textContent,
    svg: !!document.querySelector('#diagram-zoom .zoom-stage svg')
  }))()`);
  ok(r8e.hidden === false && r8e.title.includes('Mermaid') && r8e.svg, 'mermaid: 放大弹窗不受图片功能影响', r8e);
  await run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);

  /* ---------- 9. 打印 / 导出 PDF ---------- */
  // 9a. 未打开文档时按钮禁用
  await run(`while (document.querySelector('#tabs .tab-close')) document.querySelector('#tabs .tab-close').click();`);
  await new Promise(r => setTimeout(r, 100));
  let r9a = await run(`({ print: document.querySelector('#btn-print').disabled, pdf: document.querySelector('#btn-pdf').disabled })`);
  ok(r9a.print === true && r9a.pdf === true, 'print: 无文档时打印 / PDF 按钮禁用', r9a);

  const printMd = [
    '# 打印标题', '',
    '正文段落。', '',
    '```mermaid', 'graph TD', 'A-->B', '```', '',
    '```js', 'const longLine = 1;', '', '```', '',
    '![图](data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+PHJlY3Qgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiBmaWxsPSJyZWQiLz48L3N2Zz4=)', ''
  ].join('\n');
  await run(`addTab('/fake/root/print.md', ${JSON.stringify(printMd)})`);
  await new Promise(r => setTimeout(r, 900));

  let r9b = await run(`({ print: document.querySelector('#btn-print').disabled, pdf: document.querySelector('#btn-pdf').disabled })`);
  ok(r9b.print === false && r9b.pdf === false, 'print: 打开文档后按钮可用', r9b);

  // 9b. 点「打印」→ 弹内置预览（不直接调系统打印），预览里点「打印」才调 IPC
  await run(`document.querySelector('#btn-print').click()`);
  await new Promise(r => setTimeout(r, 2500));
  let r9c = await run(`(() => ({
    modalHidden: document.querySelector('#print-preview-modal').hidden,
    loadingHidden: document.querySelector('#pp-loading').hidden,
    pages: document.querySelector('#pp-pages').textContent,
    canvases: document.querySelectorAll('#pp-stage canvas').length,
    previewCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPreview').length,
    printPageCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPage').length
  }))()`);
  ok(r9c.modalHidden === false, 'print: 点「打印」弹出内置打印预览', r9c);
  ok(r9c.previewCalls === 1 && r9c.printPageCalls === 0, 'print: 预览阶段先调 printPreview，不直接调系统打印', r9c);
  ok(r9c.loadingHidden === true && r9c.canvases >= 1, 'preview: PDF 已用 pdf.js 渲染成 canvas', r9c);
  ok(/\d+ 页/.test(r9c.pages), 'preview: 显示页数', r9c);

  // 预览请求带了页面参数（默认 A4 / 纵向 / 1 份）
  let r9pv = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPreview').pop()`);
  ok(r9pv && r9pv[1] && r9pv[1].paperSize === 'A4' && r9pv[1].orientation === 'portrait' && r9pv[1].copies === 1,
    'print: printPreview 带上默认页面参数（A4 / 纵向 / 1 份）', r9pv && r9pv[1]);

  // 页面设置控件：纸张 / 方向 / 份数都在弹窗里，且当前值与设置同步
  let r9ui = await run(`(() => {
    const ps = document.querySelector('#pp-paper-size');
    const or = document.querySelector('#pp-orientation');
    const cp = document.querySelector('#pp-copies');
    return {
      papers: ps ? Array.from(ps.options).map(o => o.value) : null,
      paperVal: ps && ps.value,
      orientations: or ? Array.from(or.options).map(o => o.value) : null,
      orientationVal: or && or.value,
      copiesVal: cp && cp.value,
      copiesMax: cp && cp.max
    };
  })()`);
  ok(r9ui.papers && r9ui.papers.includes('A4') && r9ui.papers.includes('A5') && r9ui.papers.includes('Letter'), 'preview: 可选纸张尺寸', r9ui);
  ok(r9ui.paperVal === 'A4' && r9ui.orientationVal === 'portrait' && r9ui.copiesVal === '1', 'preview: 页面设置控件默认值', r9ui);
  ok(r9ui.orientations && r9ui.orientations.includes('landscape'), 'preview: 可选横向', r9ui);

  // 回归：printPreview 参数必须真的转发到主进程（preload 吞参数就失效了）
  ok(r9pv && r9pv[1] !== undefined, 'print: preload 必须把页面参数转发给主进程', r9pv && r9pv.length);

  // 改纸张 → 重新生成预览且带上新参数
  await run(`(() => {
    const ps = document.querySelector('#pp-paper-size');
    ps.value = 'A5';
    ps.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 2200));
  let r9ps = await run(`(() => {
    const calls = window.mdv.__getCalls().filter(c => c[0] === 'printPreview');
    return {
      lastParams: calls[calls.length - 1][1],
      canvases: document.querySelectorAll('#pp-stage canvas').length,
      loadingHidden: document.querySelector('#pp-loading').hidden
    };
  })()`);
  ok(r9ps.lastParams && r9ps.lastParams.paperSize === 'A5', 'preview: 改纸张后重新生成预览并带上新纸张', r9ps);
  ok(r9ps.canvases >= 1 && r9ps.loadingHidden === true, 'preview: 改纸张后预览重新渲染完成', r9ps);

  // 改方向 → 重新预览
  await run(`(() => {
    const or = document.querySelector('#pp-orientation');
    or.value = 'landscape';
    or.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 2200));
  let r9or = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPreview').pop()`);
  ok(r9or && r9or[1] && r9or[1].orientation === 'landscape' && r9or[1].paperSize === 'A5', 'preview: 改方向后重新预览并保留纸张', r9or && r9or[1]);

  // 改份数：不重新生成预览（份数不影响分页），但打印时带上
  const previewCallsBeforeCopies = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPreview').length`);
  await run(`(() => {
    const cp = document.querySelector('#pp-copies');
    cp.value = '3';
    cp.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 400));
  let r9cp = await run(`({
    previewCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPreview').length,
    copies: ppSettings.copies,
    inputVal: document.querySelector('#pp-copies').value
  })`);
  ok(r9cp.previewCalls === previewCallsBeforeCopies, 'preview: 改份数不重新生成预览（份数不影响版面）', r9cp);
  ok(r9cp.copies === 3 && r9cp.inputVal === '3', 'preview: 份数已记录', r9cp);

  // 份数越界钳制
  await run(`(() => {
    const cp = document.querySelector('#pp-copies');
    cp.value = '999';
    cp.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  let r9cp2 = await run(`({ copies: ppSettings.copies, inputVal: document.querySelector('#pp-copies').value })`);
  ok(r9cp2.copies === 99 && r9cp2.inputVal === '99', 'preview: 份数超上限被钳制到 99', r9cp2);
  await run(`(() => {
    const cp = document.querySelector('#pp-copies');
    cp.value = '1';
    cp.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);

  // 预览里点「打印」→ 才调打印 IPC（带选定打印机，静默送印），并关预览
  await run(`document.querySelector('#pp-print').click()`);
  await new Promise(r => setTimeout(r, 900));
  let r9c2 = await run(`({
    modalHidden: document.querySelector('#print-preview-modal').hidden,
    canvases: document.querySelectorAll('#pp-stage canvas').length,
    printPageCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPage')
  })`);
  ok(r9c2.modalHidden === true && r9c2.canvases === 0, 'preview: 确认打印后关闭预览并清理 canvas', r9c2);
  ok(r9c2.printPageCalls.length === 1, 'print: 预览确认后调打印 IPC', r9c2);
  ok(r9c2.printPageCalls[0][1] && r9c2.printPageCalls[0][1].deviceName === 'Fake Printer A', 'print: 默认选中默认打印机并传给打印 IPC（静默打印，不弹系统对话框）', r9c2.printPageCalls[0][1]);
  // 打印时也带上当前页面设置（A5 / 横向，由前面的设置步骤留下）
  const sentOpts = r9c2.printPageCalls[0][1] || {};
  ok(sentOpts.paperSize === 'A5' && sentOpts.orientation === 'landscape' && sentOpts.copies === 1,
    'print: 打印 IPC 带上页面设置（纸张 / 方向 / 份数）', sentOpts);

  // 预览取消：不调打印
  await run(`document.querySelector('#btn-print').click()`);
  await new Promise(r => setTimeout(r, 2000));
  await run(`document.querySelector('#pp-cancel').click()`);
  let r9c3 = await run(`({
    modalHidden: document.querySelector('#print-preview-modal').hidden,
    printPageCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPage').length
  })`);
  ok(r9c3.modalHidden === true && r9c3.printPageCalls === 1, 'preview: 取消预览不会触发打印', r9c3);

  // 打印机选择器：列出系统打印机、默认选中项、切换后传给打印 IPC
  await run(`document.querySelector('#btn-print').click()`);
  await new Promise(r => setTimeout(r, 2000));
  let r9p = await run(`(() => {
    const sel = document.querySelector('#pp-printer-select');
    return {
      options: Array.from(sel.options).map(o => o.value),
      labels: Array.from(sel.options).map(o => o.textContent),
      value: sel.value,
      disabled: sel.disabled,
      printDisabled: document.querySelector('#pp-print').disabled
    };
  })()`);
  ok(r9p.options.length === 2 && r9p.options[0] === 'Fake Printer A' && r9p.options[1] === 'Fake Printer B', 'preview: 列出系统打印机', r9p);
  ok(r9p.value === 'Fake Printer A', 'preview: 默认选中默认打印机', r9p);
  ok(r9p.labels[0].includes('默认'), 'preview: 默认打印机带标记', r9p);
  ok(r9p.disabled === false && r9p.printDisabled === false, 'preview: 有打印机时打印按钮可用', r9p);
  // 切到第二台打印机再打印
  await run(`(() => {
    const sel = document.querySelector('#pp-printer-select');
    sel.value = 'Fake Printer B';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  await run(`document.querySelector('#pp-print').click()`);
  await new Promise(r => setTimeout(r, 900));
  let r9p2 = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPage').pop()`);
  ok(!!r9p2 && r9p2[1] && r9p2[1].deviceName === 'Fake Printer B', 'preview: 切换打印机后按所选打印机打印', r9p2);

  // 预览里导出 PDF
  await run(`document.querySelector('#btn-print').click()`);
  await new Promise(r => setTimeout(r, 2000));
  await run(`document.querySelector('#pp-export').click()`);
  await new Promise(r => setTimeout(r, 600));
  let r9c4 = await run(`({
    modalHidden: document.querySelector('#print-preview-modal').hidden,
    exportCalls: window.mdv.__getCalls().filter(c => c[0] === 'exportPdf').length
  })`);
  ok(r9c4.modalHidden === true && r9c4.exportCalls === 1, 'preview: 预览里可直接导出 PDF', r9c4);

  /* ---------- 页码选择 ---------- */
  // 预览用 10 页 PDF，方便测越界
  await run(`window.mdv.__setPreviewPages(10)`);
  await run(`document.querySelector('#btn-print').click()`);
  /* 等预览把 10 页都画完（隐藏窗口 rAF 被节流，固定 sleep 不够） */
  await waitFor(run, `document.querySelector('#pp-loading').hidden && document.querySelectorAll('#pp-stage canvas').length === 10`);

  let r9pr0 = await run(`(() => ({
    has: !!document.querySelector('#pp-page-ranges'),
    value: document.querySelector('#pp-page-ranges') && document.querySelector('#pp-page-ranges').value,
    placeholder: document.querySelector('#pp-page-ranges') && document.querySelector('#pp-page-ranges').placeholder,
    pages: document.querySelector('#pp-pages').textContent,
    canvases: document.querySelectorAll('#pp-stage canvas').length
  }))()`);
  ok(r9pr0.has === true, '页码: 预览弹窗有页码输入框', r9pr0);
  ok(r9pr0.value === '', '页码: 默认留空（打印全部）', r9pr0);
  ok(r9pr0.pages === '10 页', '页码: 多页预览页数正确（10 页）', r9pr0);
  ok(/10/.test(r9pr0.placeholder), '页码: placeholder 提示总页数', r9pr0);

  // 预览请求不应带 pageRanges（预览始终展示全文，用户才对照得了）
  let r9pr1 = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPreview').pop()`);
  ok(r9pr1 && r9pr1[1] && r9pr1[1].pageRanges === undefined, '页码: 预览参数不带 pageRanges（始终展示全文）', r9pr1 && r9pr1[1]);

  // 填页码 → 规范化后入状态，提示条显示范围；不重新生成预览
  const previewCallsBeforeRange = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPreview').length`);
  await run(`(() => {
    const el = document.querySelector('#pp-page-ranges');
    el.value = '1-3, 5';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  await new Promise(r => setTimeout(r, 300));
  let r9pr2 = await run(`({
    pageRanges: ppSettings.pageRanges,
    hint: document.querySelector('#pp-hint').textContent,
    previewCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPreview').length
  })`);
  ok(r9pr2.pageRanges === '1-3,5', '页码: 输入被规范化（1-3, 5 → 1-3,5）', r9pr2);
  ok(/第 1-3,5 页/.test(r9pr2.hint), '页码: 提示条显示所选页码', r9pr2);
  ok(r9pr2.previewCalls === previewCallsBeforeRange, '页码: 改页码不重新生成预览', r9pr2);

  // 合并 / 去重 / 各种分隔符
  let r9pr3 = await run(`(() => {
    const el = document.querySelector('#pp-page-ranges');
    const cases = ['1-3,2-4', '2', '1、3，5', '5-3', 'abc', '0', '99'];
    const out = [];
    for (const c of cases) {
      el.value = c;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      out.push({ input: c, parsed: parsePageRangeInput(c) });
    }
    el.value = '1-3, 5';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return out;
  })()`);
  const prOf = (s) => r9pr3.find(x => x.input === s).parsed;
  ok(prOf('1-3,2-4').str === '1-4', '页码: 重叠区间合并', prOf('1-3,2-4'));
  ok(prOf('2').str === '2' && prOf('2').count === 1, '页码: 单页', prOf('2'));
  ok(prOf('1、3，5').str === '1,3,5', '页码: 中文分隔符可识别', prOf('1、3，5'));
  ok(prOf('5-3').ok === false, '页码: 范围写反被判错', prOf('5-3'));
  ok(prOf('abc').ok === false, '页码: 非法字符被判错', prOf('abc'));
  ok(prOf('0').ok === false, '页码: 0 页被判错', prOf('0'));
  ok(prOf('99').ok === true && prOf('99').max === 99, '页码: 99 解析正常（越界在 change 时校验）', prOf('99'));

  // 超出总页数：change 时提示且不采纳
  await run(`(() => {
    const el = document.querySelector('#pp-page-ranges');
    el.value = '99';
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 1;
  })()`);
  let r9pr4 = await run(`({
    pageRanges: ppSettings.pageRanges,
    toast: (document.querySelector('#mdv-toast') || {}).textContent || ''
  })`);
  ok(r9pr4.pageRanges === '1-3,5', '页码: 越界页码不被采纳（保留上次有效值）', r9pr4);
  ok(/超出范围/.test(r9pr4.toast), '页码: 越界时提示总页数', r9pr4);

  // 打印时带上页码
  await run(`document.querySelector('#pp-print').click()`);
  await new Promise(r => setTimeout(r, 900));
  let r9pr5 = await run(`window.mdv.__getCalls().filter(c => c[0] === 'printPage').pop()`);
  ok(r9pr5 && r9pr5[1] && r9pr5[1].pageRanges === '1-3,5', '页码: 打印 IPC 带上所选页码', r9pr5 && r9pr5[1]);

  // 导出也带页码
  await run(`document.querySelector('#btn-print').click()`);
  await waitFor(run, `document.querySelector('#pp-loading').hidden && document.querySelectorAll('#pp-stage canvas').length > 0`);
  await run(`document.querySelector('#pp-export').click()`);
  await new Promise(r => setTimeout(r, 600));
  let r9pr6 = await run(`window.mdv.__getCalls().filter(c => c[0] === 'exportPdf').pop()`);
  ok(r9pr6 && r9pr6[1] && r9pr6[1].pageRanges === '1-3,5', '页码: 导出 PDF 也带上所选页码', r9pr6 && r9pr6[1]);

  // 换纸张后页数变少 → 旧页码越界自动清空
  await run(`window.mdv.__setPreviewPages(3)`);
  await run(`document.querySelector('#btn-print').click()`);
  await waitFor(run, `document.querySelector('#pp-loading').hidden && document.querySelectorAll('#pp-stage canvas').length === 3`);
  let r9pr7 = await run(`({
    pageRanges: ppSettings.pageRanges,
    inputVal: document.querySelector('#pp-page-ranges').value,
    pages: document.querySelector('#pp-pages').textContent
  })`);
  ok(r9pr7.pages === '3 页', '页码: 页数变少后预览更新', r9pr7);
  ok(r9pr7.pageRanges === '' && r9pr7.inputVal === '', '页码: 页数变少后越界页码自动清空', r9pr7);
  await run(`document.querySelector('#pp-cancel').click()`);
  await run(`window.mdv.__setPreviewPages(1)`);

  // 无打印机时：打印按钮禁用，并提示改用导出
  await run(`window.mdv.__setPrinterMode('none')`);
  await run(`document.querySelector('#btn-print').click()`);
  await new Promise(r => setTimeout(r, 2000));
  let r9np = await run(`({
    printDisabled: document.querySelector('#pp-print').disabled,
    selDisabled: document.querySelector('#pp-printer-select').disabled,
    hint: document.querySelector('#pp-hint').textContent
  })`);
  ok(r9np.printDisabled === true && r9np.selDisabled === true, 'preview: 未检测到打印机时禁用打印按钮', r9np);
  ok(/导出 PDF/.test(r9np.hint), 'preview: 未检测到打印机时提示改用导出 PDF', r9np);
  await run(`document.querySelector('#pp-cancel').click()`);
  await run(`window.mdv.__setPrinterMode('normal')`);
  // 预览缩放
  await run(`document.querySelector('#btn-print').click()`);
  await new Promise(r => setTimeout(r, 2000));
  let r9z = await run(`(async () => {
    const before = ppZoom;
    document.querySelector('#pp-zoom-in').click();
    await new Promise(r => setTimeout(r, 300));
    const zoomed = ppZoom;
    $('#pp-zoom-out').click();
    await new Promise(r => setTimeout(r, 300));
    const back = ppZoom;
    const fit = ppZoom;
    $('#pp-zoom-fit').click();
    await new Promise(r => setTimeout(r, 300));
    return { before, zoomed, back, fitAfter: ppZoom, val: document.querySelector('#pp-zoom-val').textContent };
  })()`);
  ok(r9z.zoomed > r9z.before && r9z.back < r9z.zoomed, 'preview: 缩放按钮生效', r9z);
  ok(/^\d+%$/.test(r9z.val), 'preview: 缩放比例显示', r9z);
  await run(`document.querySelector('#pp-cancel').click()`);

  await run(`document.querySelector('#btn-pdf').click()`);
  await new Promise(r => setTimeout(r, 900));
  let r9d = await run(`window.mdv.__getCalls().filter(c => c[0] === 'exportPdf').pop()`);
  ok(!!r9d && r9d[1] && r9d[1].filename === 'print.pdf', 'pdf: 导出默认文件名取当前文档名', r9d);
  let r9d2 = await run(`(document.querySelector('#mdv-toast') || {}).textContent || ''`);
  ok(/已导出 PDF/.test(r9d2), 'pdf: 导出成功后提示路径', r9d2);

  // 9c. 快捷键兜底（无原生菜单拦截时）—— 打印快捷键同样走预览
  await run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true }))`);
  await new Promise(r => setTimeout(r, 2200));
  let r9e = await run(`({
    modalHidden: document.querySelector('#print-preview-modal').hidden,
    previewCalls: window.mdv.__getCalls().filter(c => c[0] === 'printPreview').length
  })`);
  ok(r9e.modalHidden === false && r9e.previewCalls >= 4, 'print: Ctrl+P 弹内置预览', r9e);
  await run(`document.querySelector('#pp-cancel').click()`);
  await run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))`);
  await new Promise(r => setTimeout(r, 900));
  let r9f = await run(`window.mdv.__getCalls().filter(c => c[0] === 'exportPdf').length`);
  ok(r9f >= 2, 'pdf: Ctrl+Shift+P 导出 PDF', r9f);

  // 9d. 深色主题：打印前临时强制浅色图表，结束后恢复
  await run(`cfg.theme = 'dark'; applyCfg();`);
  let r9g = await run(`(async () => {
    const before = mermaidTheme();
    await prepareForPrint();
    const during = { theme: mermaidTheme(), flag: document.body.dataset.printLight, svg: !!document.querySelector('.mermaid-wrap svg') };
    await cleanupAfterPrint();
    return { before, during, after: mermaidTheme(), flagAfter: document.body.dataset.printLight || null };
  })()`);
  ok(r9g.before === 'dark' && r9g.during.theme === 'default' && r9g.during.flag === '1' && r9g.during.svg === true, 'print: 深色主题打印前临时切换浅色并重渲图表', r9g);
  ok(r9g.after === 'dark' && r9g.flagAfter === null, 'print: 打印结束后恢复深色主题', r9g);
  await run(`cfg.theme = 'light'; applyCfg();`);

  // 9f. 图片懒加载 → 打印前强制 eager 加载
  let r9h = await run(`(async () => {
    docEl.querySelectorAll('img').forEach(i => { i.loading = 'lazy'; });
    await ensureImagesLoaded();
    return Array.from(docEl.querySelectorAll('img')).map(i => ({ loading: i.getAttribute('loading'), ok: i.complete && i.naturalWidth > 0 }));
  })()`);
  ok(r9h.length === 1 && r9h[0].loading === 'eager' && r9h[0].ok === true, 'print: 打印前强制加载懒加载图片', r9h);

  // 9g. 打印前同步未刷新的编辑内容
  await run(`(() => { state.editing = true; editorEl.value = '# 新内容'; const t = getActiveTab(); t.dirty = true; t.editMode = 'source'; t.editorContent = '# 未同步'; })()`);
  let r9i = await run(`(() => { flushPendingEdits(); return { h1: (docEl.querySelector('h1') || {}).textContent, h: docEl.querySelectorAll('h1').length }; })()`);
  ok(r9i.h1 === '新内容', 'print: 打印前先渲染未刷新的编辑内容', r9i);
  await run(`exitEdit()`);

  // 9g. 打印样式：@media print 下只保留文档内容，且取消滚动裁剪
  await run(`renderMarkdown(${JSON.stringify(printMd)})`);
  await new Promise(r => setTimeout(r, 900));
  win.webContents.debugger.attach('1.3');
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { media: 'print' });
  let r9j = await run(`(() => {
    const g = (sel, p) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[p] : null; };
    return {
      sidebar: g('#sidebar', 'display'), head: g('#content-head', 'display'), tabbar: g('#tab-bar', 'display'),
      appOverflow: g('#app', 'overflow'), appHeight: g('#app', 'height'),
      docOverflow: g('#doc', 'overflow'), docMaxWidth: g('#doc', 'maxWidth'),
      preWrap: g('#doc pre', 'whiteSpace'),
      mermaidSvgMaxW: g('.mermaid-wrap svg', 'maxWidth')
    };
  })()`);
  ok(r9j.sidebar === 'none' && r9j.head === 'none' && r9j.tabbar === 'none', 'print css: 隐藏侧栏 / 顶栏 / 标签栏', r9j);
  ok(r9j.appOverflow === 'visible' && r9j.docOverflow === 'visible', 'print css: 取消定高与滚动裁剪（长文档可完整打印）', r9j);
  ok(r9j.docMaxWidth === 'none', 'print css: 文档宽度占满页面', r9j);
  ok(r9j.preWrap === 'pre-wrap', 'print css: 代码块折行不裁切', r9j);
  ok(r9j.mermaidSvgMaxW === '100%', 'print css: 图表按页宽缩放', r9j);
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { media: '' });
  win.webContents.debugger.detach();

  console.log(failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED');
  app.exit(failures === 0 ? 0 : 1);
}).catch(err => {
  console.log('TEST CRASH: ' + (err && err.stack || err));
  app.exit(1);
});
