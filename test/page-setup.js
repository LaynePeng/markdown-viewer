/* 专项测试：验证「应用内页面设置 → printToPDF 真实生效」。
   加载真实 main.js + 真实 preload，从渲染进程走完整 IPC 链路，
   检查不同纸张/方向生成的 PDF MediaBox 与页数确实不同。 */
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');
app.disableHardwareAcceleration();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'mdv-pagesetup-')));

process.argv.push('');
require(path.join(__dirname, '..', 'main.js'));

let failures = 0;
function ok(cond, label, extra) {
  if (cond) console.log('PASS ' + label);
  else { failures++; console.log('FAIL ' + label + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); }
}

const mediaBox = (buf) => {
  const s = buf.toString('latin1');
  const m = /\/MediaBox\s*\[([^\]]+)\]/.exec(s);
  return m ? m[1].trim().split(/\s+/).map(Number) : null;
};
const countPages = (buf) => {
  const s = buf.toString('latin1');
  const all = [...s.matchAll(/\/Count (\d+)/g)].map(m => Number(m[1]));
  return all.length ? Math.max(...all) : -1;
};

app.whenReady().then(async () => {
  await new Promise(r => setTimeout(r, 3500));
  const win = BrowserWindow.getAllWindows()[0];
  if (!win) { console.log('FAIL no window'); app.exit(1); return; }
  const run = (code) => win.webContents.executeJavaScript(code, true);

  const md = ['# 纸张测试', '', ...Array.from({ length: 50 }, (_, i) => `## 章 ${i}\n\n` + '文字内容 '.repeat(80))].join('\n');
  await run(`addTab('/fake/pagesetup.md', ${JSON.stringify(md)})`);
  await new Promise(r => setTimeout(r, 800));

  const get = async (params) => {
    const r = await run(`window.mdv.printPreview(${JSON.stringify(params)})`);
    if (!r || !r.ok) return { err: (r && r.error) || 'unknown' };
    const buf = Buffer.from(r.data, 'base64');
    return { box: mediaBox(buf), pages: countPages(buf), size: buf.length };
  };

  const a4 = await get({ paperSize: 'A4', orientation: 'portrait' });
  ok(!!a4 && Math.abs(a4.box[2] - 595.92) < 1 && Math.abs(a4.box[3] - 842.88) < 1, 'A4 纵向尺寸正确', a4);
  ok(a4.pages > 5, 'A4 长文档分页正常', a4);

  const a5 = await get({ paperSize: 'A5', orientation: 'portrait' });
  ok(!!a5 && Math.abs(a5.box[2] - 420) < 1 && Math.abs(a5.box[3] - 595.92) < 1, 'A5 尺寸正确（纸张设置生效）', a5);
  ok(a5.pages > a4.pages, 'A5 页数多于 A4', { a4: a4.pages, a5: a5.pages });

  const land = await get({ paperSize: 'A4', orientation: 'landscape' });
  ok(!!land && land.box[2] > land.box[3], '横向：宽 > 高', land);
  ok(Math.abs(land.box[2] - 842.88) < 1, '横向尺寸 = A4 旋转', land);

  const letter = await get({ paperSize: 'Letter', orientation: 'portrait' });
  ok(!!letter && Math.abs(letter.box[2] - 612) < 1 && Math.abs(letter.box[3] - 792) < 1, 'Letter 尺寸正确', letter);

  const a3 = await get({ paperSize: 'A3', orientation: 'portrait' });
  ok(!!a3 && a3.box[2] > 800 && a3.box[3] > 1100, 'A3 尺寸正确', a3);
  ok(a3.pages < a4.pages, 'A3 页数少于 A4', { a3: a3.pages, a4: a4.pages });

  /* 非法参数必须回落到默认，不能把坏值透给 printToPDF */
  const bad = await get({ paperSize: 'NOT_A_PAPER', orientation: 'diagonal', copies: -5 });
  ok(!!bad && Math.abs(bad.box[2] - 595.92) < 1, '非法纸张回落 A4 不报错', bad);

  /* ---------- 页码选择（pageRanges 真实生效） ---------- */
  const base = { paperSize: 'A4', orientation: 'portrait' };
  const r13 = await get({ ...base, pageRanges: '1-3' });
  ok(!!r13 && r13.pages === 3, "pageRanges '1-3' → 只输出 3 页", r13);

  const r1 = await get({ ...base, pageRanges: '1' });
  ok(!!r1 && r1.pages === 1, "pageRanges '1' → 只输出 1 页", r1);

  const rMix = await get({ ...base, pageRanges: '1,3,5-6' });
  ok(!!rMix && rMix.pages === 4, "pageRanges '1,3,5-6' → 4 页", rMix);

  const rMerge = await get({ ...base, pageRanges: '1-3,2-4' });
  ok(!!rMerge && rMerge.pages === 4, '重叠区间合并 → 4 页（不重复输出）', rMerge);

  const rCn = await get({ ...base, pageRanges: '1、3，5' });
  ok(!!rCn && rCn.pages === 3, '中文分隔符 → 3 页', rCn);

  /* 横线两侧带空格是最常见的写法，不能被当成多个分隔项拆坏 */
  const rSpace = await get({ ...base, pageRanges: '1 - 3' });
  ok(!!rSpace && rSpace.pages === 3, "'1 - 3'（带空格）→ 3 页", rSpace);

  /* 页码写错必须报错，不能静默回落成「打印全部」（那会把整本都打出去） */
  const rBad = await get({ ...base, pageRanges: 'abc' });
  ok(!!rBad && !!rBad.err, '非法页码：返回错误而不静默打完（不是全部页）', rBad);
  const rOut = await get({ ...base, pageRanges: '999-1000' });
  ok(!!rOut && !!rOut.err, '超出总页数：返回错误而不静默打完', rOut);

  /* ---------- 打印失败回退 ----------
     静默打印遇到需要人工确认的驱动提示（碳粉不足/缺纸等）会直接失败。
     这里用「不存在的打印机」模拟失败：应当报错而不是抛异常；
     dialogFallback:false 时不开系统对话框（否则测试会卡住由人点）；
     pageRanges 非法时不得进回退。 */
  const badPrinter = await run(`window.mdv.printPage({ deviceName: 'NoSuchPrinter-xyz', dialogFallback: false })`);
  ok(!!badPrinter && badPrinter.ok === false && !!badPrinter.error, '打印失败：返回错误信息而不是抛异常', badPrinter);

  const badRange = await run(`window.mdv.printPage({ deviceName: 'NoSuchPrinter-xyz', pageRanges: 'abc', dialogFallback: false })`);
  ok(!!badRange && badRange.ok === false && /页码/.test(badRange.error || ''), '打印失败：页码非法先报错，不浪费一次打印', badRange);

  /* ---------- 打印机状态告警（碳粉不足等）→ 直接走系统对话框 ----------
     实测：静默打印遇到驱动要人工确认时，wc.print 仍回调成功（任务进队列），
     但任务会卡在队列（Retained）不出纸。光靠「失败后回退」拦不住，
     所以要在打印前查打印机状态。 */
  const calls = [];
  win.webContents.print = (opts, cb) => {
    calls.push({ silent: opts.silent, deviceName: opts.deviceName, pageSize: opts.pageSize, copies: opts.copies });
    cb(true, '');
  };
  const toner = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', paperSize: 'A4', copies: 2, printerStatus: 'TonerLow' })`);
  ok(calls.length === 1 && calls[0].silent === false, '碳粉不足（TonerLow）→ 不走静默打印，直接系统对话框', calls);
  ok(toner && toner.ok === true && toner.viaDialog === true && toner.warnStatus === 'TonerLow', '返回 viaDialog + warnStatus', toner);
  ok(calls[0] && calls[0].pageSize === 'A4' && calls[0].copies === 2, '告警回退时保留页面设置', calls[0]);

  /* 正常状态：走静默打印，不弹对话框 */
  calls.length = 0;
  const norm = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', printerStatus: 'Normal' })`);
  ok(calls.length === 1 && calls[0].silent === true && norm && norm.ok === true && !norm.viaDialog, '状态正常：走静默打印，不弹对话框', { calls, norm });

  /* 缺纸/卡纸等同样需要人工确认 */
  for (const st of ['PaperOut', 'PaperJam', 'Offline']) {
    calls.length = 0;
    const rr = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', printerStatus: ${JSON.stringify(st)} })`);
    ok(calls.length === 1 && calls[0].silent === false && rr && rr.viaDialog === true, `状态 \`${st}\` → 走系统对话框`, { calls, rr });
  }

  /* 未知/空状态不应误判为告警（否则正常打印机也会弹对话框） */
  calls.length = 0;
  const blank = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', printerStatus: '' })`);
  ok(calls.length === 1 && calls[0].silent === true, '空状态：视为正常，静默打印', calls);

  /* ---------- 静默打印失败 → 自动回退到系统对话框 ---------- */
  calls.length = 0;
  win.webContents.print = (opts, cb) => {
    calls.push({ silent: opts.silent, deviceName: opts.deviceName, pageSize: opts.pageSize, copies: opts.copies });
    if (opts.silent) { cb(false, 'Print job failed'); return; }
    cb(true, '');
  };
  const fb = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', paperSize: 'A4', copies: 2, printerStatus: 'Normal' })`);
  ok(calls.length === 2 && calls[0].silent === true && calls[1].silent === false,
    '静默失败后自动回退系统对话框（共调 2 次 print）', calls);
  ok(fb && fb.ok === true && fb.viaDialog === true, '回退成功后返回 ok + viaDialog 标记', fb);
  ok(calls[1] && calls[1].pageSize === 'A4' && calls[1].copies === 2, '回退时保留页面设置', calls[1]);

  /* dialogFallback:false 时不回退（防测试弹真实对话框） */
  calls.length = 0;
  win.webContents.print = (opts, cb) => { calls.push(opts.silent); cb(false, 'Print job failed'); };
  const noFb = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', dialogFallback: false })`);
  ok(calls.length === 1 && noFb && noFb.ok === false, 'dialogFallback:false 不触发回退', { calls, noFb });

  /* 静默成功时不应该多弹一次对话框 */
  calls.length = 0;
  win.webContents.print = (opts, cb) => { calls.push(opts.silent); cb(true, ''); };
  const okSilent = await run(`window.mdv.printPage({ deviceName: 'TestPrinter', printerStatus: 'Normal' })`);
  ok(calls.length === 1 && okSilent && okSilent.ok === true && !okSilent.viaDialog, '静默成功不回退', { calls, okSilent });

  console.log(failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED');
  app.exit(failures === 0 ? 0 : 1);
}).catch(err => { console.log('TEST CRASH: ' + (err && err.stack || err)); app.exit(1); });
