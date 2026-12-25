// v195: كارت «اقفل الأوردرات اللي QP دفعت فلوسها» — بيانات وهمية بنفس أرقام السجلات والمبالغ اللي الكارت متأمّن بيها
const { open, tab, data, R } = require("./lib"), F = require("./fixtures");
const POS = [["mvcr6wihmdi32", 79, 25, "2026-10-22"], ["mw6acqzmuzleo", 156, 265, "2026-11-08"], ["mwhpr7km039fu", 187, 190, "2026-11-17"], ["mwouqw8p51l62", 196, 30, "2026-11-25"],
  ["mwt9akt6zyqk5", 199, 190, "2026-11-25"], ["mx4mogbxao5ah", 213, 15, "2026-12-02"], ["mxkc84t0de0xt", 241, 110, "2026-12-13"], ["mxkrf51cqyjzf", 245, 95, "2026-12-14"]];
const NEG = [["mvjbe2bg5dah8", 96, 100], ["mvjgx9ef0v8bv", 97, 100], ["mvu2t11ll3cvi", 127, 90], ["mw8927pejkal3", 161, 95], ["mwdjopikbkp73", 176, 95], ["mwf8mw6w4l8z8", 182, 105],
  ["mwmcmv4ynfktx", 188, 95], ["mwukbgbzji9vd", 201, 20], ["mx3oqiriearz1", 210, 15], ["mx1ujhiish741", 202, 20], ["mx4zubktsyg55", 217, 90], ["mxenkq7lik4pp", 233, 95]];
const ST = { mw6acqzmuzleo:["mw9luprep24zs", 80, "2026-11-09"], mwhpr7km039fu:["mwnt2j7onmvrb", 470, "2026-11-19"], mwt9akt6zyqk5:["mx3cre5rk2hxl", 90, "2026-11-30"],
  mx4mogbxao5ah:["mxaidce7etj8w", 520, "2026-12-05"], mxkc84t0de0xt:["mxnkaoukluxd1", 245, "2026-12-14"], mxkrf51cqyjzf:["mxrqsd3iol920", 265, "2026-12-17"] };
function db(late){
  const d = F.shop();
  d.sales = d.sales.filter(s => s.shipCo !== "QP"); d.cash = d.cash.filter(c => c.type !== "settle");
  const settle = (id, date, amount, o) => d.cash.push({ id, date, type:"settle", partyId:"", shipCo:"QP", amount, orders:[o], note:"تجربة", at:1 });
  POS.forEach(([id, no, left, del]) => {
    const st = ST[id], got = st ? st[1] : 300, price = got + left;
    d.sales.push(F.sale({ id, no, date:"2026-10-20", shippedAt:"2026-10-20", deliveredAt:del, status:"delivered", payVia:"ship", shipCo:"QP", shipCode:"T" + no, shipIn:0, shipOut:0, paid:price,
      lines:[F.line("i1", "اسود", "38", 1, price, { unitCost:150, trCost:0 })] }));
    settle(st ? st[0] : "g" + no, st ? st[2] : "2026-11-26", got, id);
  });
  NEG.forEach(([id, no, out]) => d.sales.push(F.sale({ id, no, date:"2026-10-20", shippedAt:"2026-10-20", cancelledAt:"2026-11-08", deliveredAt:"", status:"cancelled", rsn:"refused", payVia:"ship", shipCo:"QP",
    shipCode:"T" + no, shipIn:0, shipOut:out, paid:0, lines:[F.line("i1", "اسود", "38", 1, 300, { ret:1, backAt:"2026-11-08" })] })));
  d.sales.push(F.sale({ id:"wait", no:247, date:"2026-12-14", shippedAt:"2026-12-19", deliveredAt:"2026-12-19", status:"delivered", payVia:"ship", shipCo:"QP", shipCode:"T247", shipIn:85, shipOut:105, paid:455,
    lines:[F.line("i1", "اسود", "38", 1, 370, { unitCost:150, trCost:0 })] }));
  if(late) settle("dup", "2026-12-24", 95, "mxkrf51cqyjzf");
  return d;
}
const nums = p => p.evaluate(() => { const T = window.__T; return { cash:T.cashBox(), led:T.cashLedger().reduce((a, x) => a + x.inn - x.out, 0), qp:T.walletOf("QP"), net:T.periodStats(null).net, diff:T.finBS().diff }; });
module.exports = async ({ browser, ok }) => {
  const p = await open(browser, { db:db(), time:"2026-12-25T12:00:00" });
  ok(await p.evaluate(() => /اقفل 8 أوردرات/.test(document.getElementById("tab-dash").textContent)), "الرئيسية فيها سطر القفل");
  const b = await nums(p);
  await tab(p, "ship");
  const txt = await p.evaluate(() => (document.getElementById("fx195") || {}).textContent || "");
  ok(/9 ← 1/.test(txt) && /#247/.test(txt), "المعاينة: 9 أوردرات ← 1 والباقي #247: " + txt.slice(0, 400));
  const d0 = await data(p);
  ok(d0.db.cash.filter(c => c.orders && c.orders.length > 1).length === 0, "المعاينة ما غيّرتش حاجة");
  await p.click("#b-fx195"); await p.waitForTimeout(300);
  const a = await nums(p);
  ok(R(a.cash) === R(b.cash) && R(a.led) === R(a.cash), "الخزنة ما اتغيّرتش و= دفتر الخزنة");
  ok(R(a.qp) === R(b.qp) && R(a.qp) === 350, "رصيد QP زي ما هو 350: " + a.qp);
  ok(R(a.net) === R(b.net) && Math.abs(a.diff) < 0.01, "الربح زي ما هو والميزانية متوازنة");
  ok(!(await p.$("#fx195")), "الكارت اختفى");
  const d = await data(p), S = d.db.cash.filter(c => c.fx === "195");
  ok(S.length === 6 && S.reduce((x, c) => x + c.orders.length - 1, 0) === 12 && !!d.settings.fix195, "12 مرتجع اتربطوا بـ6 استلامات");
  ok(!p.errs.length, "أخطاء الصفحة: " + p.errs.join(";"));
  await p.close();
  // حد سجّل استلام لأوردر منهم بعد كده → الكارت ما يظهرش
  const q = await open(browser, { db:db(true), time:"2026-12-25T12:00:00" });
  await tab(q, "ship");
  ok(!(await q.$("#fx195")), "لو أوردر اتغيّر الكارت ما بيظهرش");
  await q.close();
};
