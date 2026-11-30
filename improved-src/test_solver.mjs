// 求解器功能测试：回归 + 多源配比/优先级
import { t as v } from '../solver_test.mjs';
import * as gdm from '../gd_test.mjs';
import fs from 'fs';

globalThis.alert = (m) => { throw new Error('ALERT:' + m); };
globalThis.self = globalThis;
function _e(ws, o, fn) { return fn; }
function ge() {}
function d(t, n, r) { t[n] = r; }

function loadCalc(file, patched) {
  const s = fs.readFileSync(file, 'utf8');
  const a = s.indexOf('function ve(e){');
  const b = patched ? s.indexOf('var _voidMarked=new WeakSet;', a) : s.indexOf('var I=M(),ke={', a);
  const region = s.slice(a, b);
  const fn = new Function('v', '_e', 'ge', 'd', region + '\nreturn { ye: ye, xe: xe };');
  return fn(v, _e, ge, d);
}
const origCalc = loadCalc('index-CCY0G3kC.orig.js', false);
const patchCalc = loadCalc('../assets/index-CCY0G3kC.js', true);

function buildGameData(vd) {
  const t = {};
  t.mods = []; t.game_name = 'Vanilla';
  t.item_grid = {}; t.item_icon_name = {}; t.recipe_data = []; t.factory_data = [];
  t.proliferator_data = []; t.proliferator_effect = []; t.name_id_dict = {}; t.id_name_dict = {};
  t.id_item_dict = {}; t.json_data = vd; t.factory_typeinfo = {};
  vd.items.forEach(e => {
    t.item_grid[e.Name] = e.GridIndex; t.name_id_dict[e.Name] = e.ID; t.id_name_dict[e.ID] = e.Name; t.id_item_dict[e.ID] = e;
  });
  const a = (e) => t.id_item_dict[e];
  const o = [];
  vd.recipes.forEach(e => {
    const n = {}; for (let i = 0; i < e.Items.length; i++) n[a(e.Items[i]).Name] = e.ItemCounts[i];
    const r = {}; for (let i = 0; i < e.Results.length; i++) r[a(e.Results[i]).Name] = e.ResultCounts[i];
    let fi = -1; for (let i = 0; i < o.length; i++) if (o[i].toString() === e.Factories.toString()) { fi = i; break; }
    if (fi === -1) { fi = o.length; o.push(e.Factories); }
    t.recipe_data.push({ Name: e.Name, 原料: n, 产物: r, 设施: fi, 时间: e.TimeSpend / 60, 增产: e.Proliferator, oid: e.ID });
  });
  for (let e = 0; e < o.length; e++) {
    const n = [];
    for (let i = 0; i < o[e].length; i++) { const x = a(o[e][i]); n.push({ 名称: x.Name, 耗能: x.WorkEnergyPerTick * 6e-5, 倍率: x.Speed, 占地: x.Space }); }
    t.factory_data.push(n);
  }
  t.proliferator_effect = [{ 增产效果: 1, 加速效果: 1, 耗电倍率: 1 }];
  t.proliferator_data = [{ 名称: '不使用增产剂', 增产剂: 0, 喷涂次数: 1, 增产点数: 0, 增产效果: 1, 加速效果: 1, 耗电倍率: 1 }];
  return t;
}
const gd = buildGameData(gdm.t);
const settings = {
  mining_speed_oil: 3, mining_speed_hydrogen: 1, mining_speed_deuterium: .05, mining_speed_gas_hydrate: .8,
  mining_speed_helium: .02, mining_speed_ammonia: .3, mining_speed_nitrogen: 1.2, mining_speed_oxygen: .6,
  mining_speed_carbon_dioxide: .4, mining_speed_sulfur_dioxide: .6, hide_mines: !1, covered_veins_small: 8,
  covered_veins_large: 16, mining_efficiency_large: 3, mining_speed_multiple: 1, enemy_drop_multiple: 1,
  icarus_manufacturing_speed: 1, fractionating_speed: 30, is_time_unit_minute: !1, fixed_num: 2,
  stack_research_lab: 15, proliferate_itself: !0, acc_rate: 1, inc_rate: 1, blue_buff: !1,
  mineralize_list: {}, natural_production_line: []
};
function buildScheme(itemData) {
  const scheme = {
    item_multi_source: {}, item_recipe_choices: {}, scheme_for_recipe: [],
    cost_weight: { 占地: 1, 电力: 0, 建筑成本: null, 物品额外成本: {} }
  };
  for (const k in itemData) {
    scheme.item_recipe_choices[k] = 1;
    scheme.cost_weight.物品额外成本[k] = { 成本: 0, 启用: 0, 与其它成本累计: 0, 溢出时处理成本: 0 };
  }
  for (let i = 0; i < gd.recipe_data.length; i++) scheme.scheme_for_recipe.push({ 建筑: 0, 增产点数: 0, 增产模式: 0 });
  scheme.cost_weight.建筑成本 = { 分拣器: 0 };
  gd.factory_data.forEach(f => f.forEach(m => { scheme.cost_weight.建筑成本[m.名称] = 0; }));
  return scheme;
}
function makeCalc(cls, scheme) {
  const data = new cls.ye(gd);
  return new cls.xe(data, scheme, settings);
}
function round(x, p = 3) { return Math.round(x * 10 ** p) / 10 ** p; }
function dumpFlow(f) {
  const out = {};
  for (const k in f) if (Math.abs(f[k]) > 1e-6) out[k] = round(f[k]);
  return out;
}
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, JSON.stringify(detail)); }
}
const data0 = new patchCalc.ye(gd);
function msOf(calc, item) {
  return (calc.ms_results[item] || []).map(m => ({ recipe: gd.recipe_data[m.recipe].Name, amount: round(m.amount) }));
}

// ---- T1 回归 ----
{
  const sc = buildScheme(data0.item_data);
  const a = makeCalc(origCalc, structuredClone(sc));
  const b = makeCalc(patchCalc, structuredClone(sc));
  const [fa, na] = a.calculate({ 氢: 2 });
  const [fb, nb] = b.calculate({ 氢: 2 });
  check('T1 回归一致', JSON.stringify(dumpFlow(fa)) === JSON.stringify(dumpFlow(fb)), { fa: dumpFlow(fa), fb: dumpFlow(fb) });
  check('T1 net 一致', JSON.stringify(na) === JSON.stringify(nb), { na, nb });
  // 第二个回归场景：精炼油+电路板
  const [fa2, na2] = a.calculate({ 精炼油: 1, 电路板: 2 });
  const [fb2, nb2] = b.calculate({ 精炼油: 1, 电路板: 2 });
  check('T1b 回归一致', JSON.stringify(dumpFlow(fa2)) === JSON.stringify(dumpFlow(fb2)) && JSON.stringify(na2) === JSON.stringify(nb2), { fa2: dumpFlow(fa2), fb2: dumpFlow(fb2) });
}

// ---- T2 优先级：石油在前，可燃冰在后 ----
{
  const sc = buildScheme(data0.item_data);
  sc.item_multi_source['氢'] = { 启用: 1, 模式: 'priority', 来源: [{ choice: 1, 权重: 1 }, { choice: 2, 权重: 1 }] };
  const b = makeCalc(patchCalc, sc);
  const [fb, nb] = b.calculate({ 氢: 2 });
  const f = dumpFlow(fb);
  console.log('T2 flows:', JSON.stringify(f), 'ms:', JSON.stringify(msOf(b, '氢')));
  const hyd = (f['氢'] || 0) + (f['精炼油'] || 0) * 0.5;
  check('T2 氢供给≥2', hyd >= 2 - 1e-6, f);
  check('T2 可燃冰链未被使用', !f['可燃冰'] && !f['石墨烯'], f);
}

// ---- T3 配比 1:3 ----
{
  const sc = buildScheme(data0.item_data);
  sc.item_multi_source['氢'] = { 启用: 1, 模式: 'ratio', 来源: [{ choice: 1, 权重: 1 }, { choice: 2, 权重: 3 }] };
  const b = makeCalc(patchCalc, sc);
  const [fb, nb] = b.calculate({ 氢: 2 });
  const ms = msOf(b, '氢');
  console.log('T3 ms:', JSON.stringify(ms), 'flows:', JSON.stringify(dumpFlow(fb)));
  const oil = ms.find(x => /等离子/.test(x.recipe)), ice = ms.find(x => /石墨烯/.test(x.recipe));
  check('T3 两来源均使用', oil && ice && oil.amount > 0.3 && ice.amount > 0.9, ms);
  check('T3 配比≈1:3', oil && ice && Math.abs(oil.amount / (oil.amount + ice.amount) - 0.25) < 0.05, ms);
  check('T3 总氢=2', Math.abs(oil.amount + ice.amount - 2) < 1e-6, ms);
}

// ---- T4 副产物 ----
{
  const sc = buildScheme(data0.item_data);
  const b = makeCalc(patchCalc, sc);
  const [fb, nb] = b.calculate({ 精炼油: 1 });
  console.log('T4 net:', JSON.stringify(nb));
  check('T4 精炼油产出', (fb['精炼油'] || 0) > 0.99, fb['精炼油']);
  check('T4 氢副产物溢出显示', Math.abs((nb['氢'] || 0) - 0.5) < 1e-6, nb);
}

// ---- T5 优先级：可燃冰在前，石油在后 ----
{
  const sc = buildScheme(data0.item_data);
  sc.item_multi_source['氢'] = { 启用: 1, 模式: 'priority', 来源: [{ choice: 2, 权重: 1 }, { choice: 1, 权重: 1 }] };
  const b = makeCalc(patchCalc, sc);
  const [fb, nb] = b.calculate({ 氢: 2 });
  const f = dumpFlow(fb);
  console.log('T5 flows:', JSON.stringify(f), 'ms:', JSON.stringify(msOf(b, '氢')));
  check('T5 可燃冰链被优先使用', f['可燃冰'] > 0.01, f);
  check('T5 石油链未使用', !f['原油'] && !f['精炼油'], f);
}

// ---- T6 配比含三个来源(含未列出的[无中生有]氢为最末) ----
{
  const sc = buildScheme(data0.item_data);
  sc.item_multi_source['氢'] = { 启用: 1, 模式: 'priority', 来源: [{ choice: 4, 权重: 1 }, { choice: 2, 权重: 1 }, { choice: 1, 权重: 1 }] };
  const b = makeCalc(patchCalc, sc);
  const [fb, nb] = b.calculate({ 氢: 2 });
  const f = dumpFlow(fb);
  console.log('T6 flows:', JSON.stringify(f), 'ms:', JSON.stringify(msOf(b, '氢')));
  const ms = msOf(b, '氢');
  const photon = ms.find(x => /质能储存/.test(x.recipe));
  const ice = ms.find(x => /石墨烯/.test(x.recipe));
  const oil = ms.find(x => /等离子/.test(x.recipe));
  check('T6 优先级最高(光子)先被用满', photon && photon.amount > 0.01, ms);
  check('T6 未到后面的来源', (!ice || Math.abs(ice.amount) < 1e-3) && (!oil || Math.abs(oil.amount) < 1e-3), ms);
}

console.log('\n==== 结果: PASS=' + pass + ' FAIL=' + fail + ' ====');
process.exit(fail > 0 ? 1 : 0);
