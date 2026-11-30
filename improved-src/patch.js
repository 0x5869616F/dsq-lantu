// 补丁脚本：为 index-CCY0G3kC.js 注入两项改进
//   特性2：多源生产方式配比/优先级（LP 多变量扩展 + UI 编辑器 + 蓝图导出支持）
//   特性1：省传送带布局（依赖相邻排序 + 打包顺序保持）
// 用法：node patch.js  ->  生成 index-CCY0G3kC.patched.js
const fs = require('fs');
const SRC = process.argv[2] || 'index-CCY0G3kC.js';
let s = fs.readFileSync(SRC, 'utf8');
const origLen = s.length;
const Q = String.fromCharCode(96); // 反引号（用于拼接进生成代码的字符串字面量）

function L() { return Array.prototype.slice.call(arguments).join('\n') + '\n'; }
function cutBetween(startMarker, endMarker, from = 0) {
  const a = s.indexOf(startMarker, from);
  if (a < 0) throw new Error('start marker not found: ' + startMarker);
  const b = s.indexOf(endMarker, a);
  if (b < 0) throw new Error('end marker not found after ' + a + ': ' + endMarker);
  return { a, b };
}
function count(x) { return s.split(x).length - 1; }
function mustUnique(x, label) {
  const c = count(x);
  if (c !== 1) throw new Error('anchor "' + label + '" count=' + c);
}
function rep(oldS, newS, label) {
  mustUnique(oldS, label);
  s = s.replace(oldS, newS);
  console.log('OK  rep:', label);
}

// ---------- 0. 工具函数（附加在 var I=M() 之前） ----------
const helpers = L(
  'var _voidMarked=new WeakSet;',
  'function _adjRank(targets,nodes){if(!this.setting||!this.setting.beltSaving)return;var seen=new Set,cnt=0;function visit(nd){if(!nd||seen.has(nd))return;seen.add(nd);for(var i=0;i<nd.children.length;i++)visit(nd.children[i]);nd.adjRank=cnt++}for(var i=0;i<targets.length;i++)visit(targets[i])}',
  'function _adjCmp(a,b){return a&&a.adjRank!==void 0&&b&&b.adjRank!==void 0?a.adjRank-b.adjRank:a&&a.adjRank!==void 0?-1:b&&b.adjRank!==void 0?1:0}'
);

// ---------- 1. 重写 Ce（物品图构建 + 多源节点构建） ----------
const newCe = L(
  'function Ce(){var t=this.game_data,r=this.item_data,n=this.scheme_data,s=this.settings,i=this.proliferator_price,a={},o={};',
  'for(var x in r)o[x]={原料:{},可生产:{},产出倍率:0,副产物:{}};',
  'for(var x in r)_msBuildNode(this,x,r[x][n.item_recipe_choices[x]],o[x],o,a);',
  'this.item_graph=o,this.multi_sources=a;',
  'this.multi_source_nodes={},this.multi_source_map={};',
  'var mc=n.item_multi_source||{};',
  'for(var x in mc){var cf=mc[x];',
  'if(!cf||!cf.启用||!cf.来源||!cf.来源.length||!(x in r))continue;',
  'var list=[];',
  'for(var k=0;k<cf.来源.length;k++){var ci=cf.来源[k];',
  'if(ci&&typeof ci=="object")ci=ci.choice;if(typeof ci!="number"||ci<1||ci>=r[x].length)continue;',
  'var ri2=r[x][ci];if(ri2==null||ri2<0)continue;',
  'var nd={原料:{},产出倍率:0,副产物:{}};_msBuildNode(this,x,ri2,nd,null,null);',
  'nd.choiceIdx=ci,nd.recipeIdx=ri2,nd.varName=' + Q + 'v_' + Q + '+x+' + Q + '_' + Q + '+k,list.push(nd),this.multi_source_map[nd.varName]={item:x,choice:ci,recipe:ri2,node:nd}}',
  'list.length>0&&(this.multi_source_nodes[x]=list)}}',
  'function _msBuildNode(self,s,c,node,ig,ms){var e=self.game_data,r=self.settings,i=self.proliferator_price,n=self.scheme_data;',
  'if(s in r.mineralize_list){node.产出倍率=1e8**(r.fixed_num+1);return}',
  'var l=e.recipe_data[c];',
  'e.TheyComeFromVoidEnable&&r.blue_buff&&Object.keys(l.原料).length>=2&&!_voidMarked.has(l)&&(_voidMarked.add(l),l.产物[Object.keys(l.原料)[0]]=Object.values(l.产物)[0]);',
  'node.产出倍率=1*e.recipe_data[c].产物[s];',
  'var u=1,d=0,f=0,p=n.scheme_for_recipe[c].增产模式,m=n.scheme_for_recipe[c].增产点数;',
  'for(var t in e.recipe_data[c].原料)d=e.recipe_data[c].原料[t]/e.recipe_data[c].产物[s],node.原料[t]=d,f+=d;',
  'if(p&&m){',
  'if(p==1){for(var x in i[m])x in node.原料?node.原料[x]+=f*i[m][x]:node.原料[x]=f*i[m][x];node.产出倍率*=e.proliferator_effect[m].加速效果*self.settings.acc_rate}',
  'else if(p==2){for(var x in i[m])x in node.原料?node.原料[x]+=f*i[m][x]:node.原料[x]=f*i[m][x];u*=e.proliferator_effect[m].增产效果*self.settings.inc_rate,node.产出倍率*=u}',
  'else if(p==3){for(var x in i[m])x in node.原料?node.原料[x]+=f*i[m][x]:node.原料[x]=f*i[m][x];u*=e.proliferator_effect[m].加速效果*self.settings.acc_rate,node.产出倍率*=u}',
  'else if(p==4){for(var x in i[m])x in node.原料?node.原料[x]+=f*i[m][x]:node.原料[x]=f*i[m][x];node.产出倍率*=m/10}}',
  'for(var t in node.原料)node.原料[t]/=u;',
  'if(node.产出倍率/=e.recipe_data[c].时间,s in node.原料){var g=1/(1-node.原料[s]);node.产出倍率/=g,node.自消耗=g-1,delete node.原料[s];for(var t in node.原料)node.原料[t]*=g}',
  'if(ig)for(var t in node.原料)ig[t].可生产[s]=1/node.原料[t];',
  'if(Object.keys(e.recipe_data[c].产物).length>1){var y=0;' + Q + '自消耗' + Q + 'in node&&(y=node.自消耗);',
  'for(var nn in e.recipe_data[c].产物)if(nn!=s){',
  'if(nn in node.原料){if(Math.min(e.recipe_data[c].产物[nn]/(e.recipe_data[c].产物[s]-y),node.原料[nn])==node.原料[nn]){node.副产物[nn]=e.recipe_data[c].产物[nn]/(e.recipe_data[c].产物[s]-y)-node.原料[nn],node.原料[nn]=0,ms&&(nn in ms?ms[nn].push(s):ms[nn]=[s])}',
  'else node.原料[nn]-=e.recipe_data[c].产物[nn]/(e.recipe_data[c].产物[s]-y)}',
  'else{node.副产物[nn]=e.recipe_data[c].产物[nn]/(e.recipe_data[c].产物[s]-y),ms&&(nn in ms?ms[nn].push(s):ms[nn]=[s])}}}',
  'var h=e.recipe_data[c].设施,g2=e.factory_data[h][n.scheme_for_recipe[c].建筑].名称;',
  'node.产出倍率=Oe(node.产出倍率,g2,s,r)}'
);
{
  const { a, b } = cutBetween('function Ce(){', 'function we(');
  console.log('Ce region len =', b - a);
  s = s.slice(0, a) + newCe + s.slice(b);
}

// ---------- 2. 重写 we（成本函数，支持按选择节点） ----------
const newWe = L(
  'function we(e,t){var n=this.game_data,r=this.scheme_data,a=this.item_data,i=t||this.item_graph[e],o=this.settings.stack_research_lab,d=0;',
  'if(r.cost_weight.物品额外成本[e].启用&&(d=Number(d)+r.cost_weight.物品额外成本[e].额外成本,!r.cost_weight.物品额外成本[e].与其它成本累计))return d;',
  'var c=t?t.choiceIdx:a[e][r.item_recipe_choices[e]],l=n.factory_data[n.recipe_data[c].设施][r.scheme_for_recipe[c].建筑],g=1/i.产出倍率/l.倍率,u=l.名称.endsWith(' + Q + '研究站' + Q + ')?o:1;',
  'return d=Number(d)+g*r.cost_weight.占地*l.占地/u,d=Number(d)+g*r.cost_weight.电力*l.耗能*n.proliferator_effect[r.scheme_for_recipe[c].增产点数].耗电倍率,d=Number(d)+g*(0*r.cost_weight.建筑成本.分拣器/u+r.cost_weight.建筑成本[l.名称]),d}'
);
{
  const { a, b } = cutBetween('function we(', 'function Te(){');
  console.log('we region len =', b - a);
  s = s.slice(0, a) + newWe + s.slice(b);
}

// ---------- 3. 重写 De（LP：多源变量 + 配比/优先级，来自 newde_template.fn） ----------
const newDe = fs.readFileSync(__dirname + '/newde_template.fn', 'utf8').replace(/[\r\n]+$/, '');
{
  const rg = cutBetween('function De(', 'function Oe(');
  console.log('De region len =', rg.b - rg.a);
  s = s.slice(0, rg.a) + newDe + s.slice(rg.b);
}

// ---------- 4. 注入工具函数 ----------
{
  const m = 'var I=M(),ke={';
  mustUnique(m, 'helpers-inject-point');
  s = s.replace(m, helpers + m);
  console.log('OK  inject: helpers');
}

// ---------- 5. 方案默认结构（ke 与 je） ----------
rep('var I=M(),ke={item_recipe_choices:{氢:1},',
    'var I=M(),ke={item_multi_source:{},item_recipe_choices:{氢:1},', 'ke default');
rep('for(let e in n)t.item_recipe_choices[e]=1;',
    'for(let e in n)t.item_recipe_choices[e]=1;t.item_multi_source={};', 'je default');

// ---------- 6. UI：Msc 组件（多源配比编辑器） ----------
const M = [];
M.push('function Msc(props){var e=props.item,t=props.compact;'
);
M.push('var r=(0,F.useContext)($e),a=(0,F.useContext)(Ze),i=r.game_data,o=r.item_data,c=r.scheme_data;');
M.push('var lu=(0,F.useState)(!1),open=lu[0],u=lu[1];');
M.push('var cf=(c.item_multi_source||{})[e];');
M.push('var f=cf&&cf.启用&&cf.来源&&cf.来源.length?cf.来源.length:0;');
M.push('var g=cf&&cf.模式=='+Q+'priority'+Q+'?'+Q+'优先级'+Q+':'+Q+'配比'+Q+';');
M.push('var w=function(x){a(function(y){var b=structuredClone(y);b.item_multi_source=b.item_multi_source||{};return x(b)})};');
M.push('var btn=(0,I.jsx)('+Q+'button'+Q+',{className:'+Q+'btn btn-sm btn-outline-secondary ssmall text-nowrap'+Q+',title:'+Q+'多生产方式配比/优先级(如:氢-石油/可燃冰/气巨)'+Q+',onClick:function(){u(!0)},children:f>0?'+Q+'多源×'+Q+'+f+'+Q+'·'+Q+'+g:'+Q+'多源配比'+Q+'});');
M.push('var hdr=(0,I.jsxs)('+Q+'div'+Q+',{className:'+Q+'d-flex justify-content-between align-items-center mb-2'+Q+',children:[(0,I.jsxs)('+Q+'b'+Q+',{children:['+Q+'多源生产方式配置：'+Q+',e]}),(0,I.jsx)('+Q+'button'+Q+',{className:'+Q+'btn-close'+Q+',onClick:function(){u(!1)}})]});');
M.push('var en=(0,I.jsx)('+Q+'div'+Q+',{className:'+Q+'form-check'+Q+',children:(0,I.jsxs)('+Q+'label'+Q+',{className:'+Q+'form-check-label'+Q+',children:[(0,I.jsx)('+Q+'input'+Q+',{type:'+Q+'checkbox'+Q+',className:'+Q+'form-check-input'+Q+',checked:!!(cf&&cf.启用),onChange:function(x){w(function(b){var d2=b.item_multi_source[e]||{启用:!1,模式:'+Q+'ratio'+Q+',来源:[]};d2.启用=x.target.checked,b.item_multi_source[e]=d2;return b})}}),'+Q+'启用多源生产方式'+Q+']})});');
M.push('var mo=cf&&cf.启用?(0,I.jsxs)('+Q+'div'+Q+',{className:'+Q+'my-2'+Q+',children:['+Q+'模式：'+Q+',(0,I.jsx)('+Q+'select'+Q+',{className:'+Q+'form-select form-select-sm d-inline-block'+Q+',style:{width:280},value:cf.模式=='+Q+'priority'+Q+'?'+Q+'priority'+Q+':'+Q+'ratio'+Q+',onChange:function(x){w(function(b){b.item_multi_source[e].模式=x.target.value;return b})},children:[(0,I.jsx)('+Q+'option'+Q+',{value:'+Q+'ratio'+Q+',children:'+Q+'按配比生产(按权重比例分摊)'+Q+'}),(0,I.jsx)('+Q+'option'+Q+',{value:'+Q+'priority'+Q+',children:'+Q+'按优先级生产(先用前面,不足再用后面)'+Q+'})]})]}):null;');
M.push('var srs=(cf&&cf.来源||[]).map(function(src,k){var ri=o[e][src.choice],rd=ri!==void 0?i.recipe_data[ri]:null;');
M.push('if(!rd)return null;');
M.push('return(0,I.jsxs)('+Q+'tr'+Q+',{children:[(0,I.jsx)('+Q+'td'+Q+',{children:k+1}),cf.模式!='+Q+'priority'+Q+'?(0,I.jsx)('+Q+'td'+Q+',{children:(0,I.jsx)('+Q+'input'+Q+',{type:'+Q+'number'+Q+',className:'+Q+'form-control form-control-sm'+Q+',style:{width:88},min:0,step:'+Q+'any'+Q+',value:src.权重==null?1:src.权重,onChange:function(x){w(function(b){b.item_multi_source[e].来源[k].权重=Number(x.target.value);return b})}})}):(0,I.jsx)('+Q+'td'+Q+',{}),(0,I.jsx)('+Q+'td'+Q+',{children:(0,I.jsx)(ft,{recipe:rd,compact:t})}),(0,I.jsxs)('+Q+'td'+Q+',{children:[(0,I.jsx)('+Q+'button'+Q+',{className:'+Q+'btn btn-sm btn-outline-secondary me-1'+Q+',disabled:k==0,onClick:function(){w(function(b){var d2=b.item_multi_source[e].来源;d2.splice(k,1),d2.splice(k-1,0,src);return b})},children:'+Q+'↑'+Q+'}),(0,I.jsx)('+Q+'button'+Q+',{className:'+Q+'btn btn-sm btn-outline-secondary me-1'+Q+',disabled:k==cf.来源.length-1,onClick:function(){w(function(b){var d2=b.item_multi_source[e].来源;d2.splice(k,1),d2.splice(k+1,0,src);return b})},children:'+Q+'↓'+Q+'}),(0,I.jsx)('+Q+'button'+Q+',{className:'+Q+'btn btn-sm btn-outline-danger'+Q+',onClick:function(){w(function(b){b.item_multi_source[e].来源.splice(k,1);return b})},children:'+Q+'移除'+Q+'})]})]},k)});');
M.push('var adr=(0,I.jsx)('+Q+'tr'+Q+',{children:(0,I.jsxs)('+Q+'td'+Q+',{colSpan:4,children:[(0,I.jsx)('+Q+'select'+Q+',{className:'+Q+'form-select form-select-sm d-inline-block'+Q+',style:{width:260},value:'+Q+''+Q+',onChange:function(x){var v2=Number(x.target.value);if(!v2)return;w(function(b){b.item_multi_source[e].来源.push({choice:v2,权重:1});return b})},children:[(0,I.jsx)('+Q+'option'+Q+',{value:'+Q+''+Q+',children:'+Q+'＋ 添加生产方式…'+Q+'})].concat(o[e].map(function(ri,si){return si>0?(0,I.jsx)('+Q+'option'+Q+',{value:si,children:'+Q+'[方案'+Q+'+si+'+Q+'] '+Q+'+i.recipe_data[ri].Name},si):null}))})]})});');
M.push('var tb=cf&&cf.启用?(0,I.jsx)('+Q+'table'+Q+',{className:'+Q+'table table-sm'+Q+',children:(0,I.jsxs)('+Q+'tbody'+Q+',{children:[(0,I.jsxs)('+Q+'tr'+Q+',{children:[(0,I.jsx)('+Q+'th'+Q+',{children:'+Q+'顺序'+Q+'}),cf.模式!='+Q+'priority'+Q+'&&(0,I.jsx)('+Q+'th'+Q+',{children:'+Q+'权重'+Q+'}),(0,I.jsx)('+Q+'th'+Q+',{children:'+Q+'生产方式(配方)'+Q+'}),(0,I.jsx)('+Q+'th'+Q+',{children:'+Q+'操作'+Q+'})]})].concat(srs).concat([adr])})}):null;');
M.push('var tip=cf&&cf.启用?(0,I.jsx)('+Q+'small'+Q+',{className:'+Q+'text-muted d-block mt-1'+Q+',children:'+Q+'说明：链内副产物始终优先抵扣需求；优先级模式下按顺序先用前面的来源，不足才用后面的来源(如:气态巨行星采集放最后)。'+Q+'}):null;');
M.push('var panel=open?[');
M.push('(0,I.jsx)('+Q+'div'+Q+',{className:'+Q+'position-fixed top-0 start-0 w-100 h-100'+Q+',style:{zIndex:1990,background:'+Q+'rgba(0,0,0,.35)'+Q+'},onClick:function(){u(!1)}}),');
M.push('(0,I.jsx)('+Q+'div'+Q+',{className:'+Q+'position-fixed top-50 start-50 translate-middle bg-white border rounded p-3 shadow'+Q+',style:{zIndex:2000,minWidth:560,maxWidth:760,maxHeight:460,overflowY:'+Q+'auto'+Q+'},children:[hdr,en,mo,tb,tip]})]:null;');
M.push('return(0,I.jsxs)(I.Fragment,{children:[btn].concat(panel)});');
M.push('}');
// 关键：把上面拼好的 Msc 组件真正写回 bundle（原脚本缺失这一步，导致 Msc is not defined）
{
  const anchor = 'var I=M(),ke={';
  mustUnique(anchor, 'Msc-inject-point');
  s = s.replace(anchor, M.join('\n') + '\n' + anchor);
  console.log('OK  inject: Msc');
}
// ---------- 7. UI：表格注入 多源配比 列 ----------
rep('(0,I.jsx)(`td`,{children:(0,I.jsx)(Gc,{item:n,onChange:p,choice:tt.item_recipe_choices[n],compact:Ke})}),(0,I.jsx)(`td`,{children:(0,I.jsx)(Jc,',
    '(0,I.jsx)(`td`,{children:(0,I.jsx)(Gc,{item:n,onChange:p,choice:tt.item_recipe_choices[n],compact:Ke})}),(0,I.jsx)(`td`,{children:(0,I.jsx)(Msc,{item:n,compact:Ke})}),(0,I.jsx)(`td`,{children:(0,I.jsx)(Jc,',
    'row Msc td');
rep('(0,I.jsx)(`th`,{width:200,children:`配方选取`}),(0,I.jsx)(`th`,{width:100,children:`增产模式`})',
    '(0,I.jsx)(`th`,{width:200,children:`配方选取`}),(0,I.jsx)(`th`,{width:130,children:`多源配比`}),(0,I.jsx)(`th`,{width:100,children:`增产模式`})',
    'header Msc th');

// ---------- 8. UI：At 按源节点计算副产物 ----------
rep('let At={};Object.entries(ut).forEach(([e,t])=>{Object.entries(at[e].副产物).forEach(([n,r])=>{At[n]=At[n]||{},At[n][e]=t*r})});',
    'let At={};Object.entries(ut).forEach(([e,t])=>{let ms=Ue.ms_results&&Ue.ms_results[e];if(ms){ms.forEach(m=>{Object.entries(m.node.副产物).forEach(([n2,v2])=>{At[n2]=At[n2]||{},At[n2][e]=(At[n2][e]||0)+m.amount*v2})})}else Object.entries(at[e].副产物).forEach(([n2,r])=>{At[n2]=At[n2]||{},At[n2][e]=t*r})});',
    'At per-source byproducts');

// ---------- 9. UI：Ot 按源节点计算建筑数 ----------
const newOt = L(
  'function Ot(t){var ms=Ue.ms_results&&Ue.ms_results[t],srcs=ms&&ms.length?ms.map(function(m){return{amount:m.amount,node:m.node,choice:m.node.recipeIdx}}):[{amount:ut[t],node:at[t],choice:rt[t][tt.item_recipe_choices[t]]}],parts=[],total=0;',
  'for(var k=0;k<srcs.length;k++){var m=srcs[k],n=m.choice,r=tt.scheme_for_recipe[n],i=L.recipe_data[n].设施,a=L.factory_data[i][r.建筑],o=a.名称,s=1/m.node.产出倍率/a.倍率,c=.49994*.1**ht,l=m.amount/ot*s+c;',
  'if(Math.ceil(l-.5*.1**ht)!==0&&(o in vt?vt[o]=Number(vt[o])+Math.ceil(l-.5*.1**ht):vt[o]=Math.ceil(l-.5*.1**ht)),o!==`轨道采集器`){let e2=(l-c)*a.耗能;',
  'o===`大型采矿机`?e2=nt.mining_efficiency_large/100*nt.mining_efficiency_large/100*2.772+.168:o.endsWith(`分馏塔`)&&(L.mods.GenesisBookEnable?nt.fractionating_speed>60&&(e2*=(nt.fractionating_speed*.036-.72)/1.44):nt.fractionating_speed>30&&(e2*=(nt.fractionating_speed*.036-.36)/.72)),r.增产模式!=0&&r.增产点数!=0&&(e2*=L.proliferator_effect[r.增产点数].耗电倍率),o===`采矿机`||o===`大型采矿机`||o===`抽水机`||o===`聚束液体汲取设施`||o===`原油萃取站`?_t+=e2:gt+=e2}',
  'parts.push(l),total=Number(total)+l}',
  'return{parts:parts,total:total}}'
);
{
  const { a, b } = cutBetween('function Ot(e,t){', 'function kt(e,t){');
  console.log('Ot region len =', b - a);
  s = s.slice(0, a) + newOt + s.slice(b);
}

// ---------- 10. UI：行生成重构（多源物品每来源一行） ----------
{
  const startM = 'let r={};qe.push(r);';
  mustUnique(startM, 'row-region-start');
  const a0 = s.indexOf(startM);
  const pushI = s.indexOf('It.push(', a0);
  if (pushI < 0) throw new Error('It.push not found');
  const endM = ']},n))}';
  const b0 = s.indexOf(endM, pushI);
  if (b0 < 0) throw new Error('row-region-end not found');
  const bEnd = b0 + endM.length;
  const region = s.slice(a0, bEnd);
  console.log('row region len =', region.length);
  const jsxRaw = region.slice(pushI - a0); // It.push(...) 完整原文
  const pI = region.indexOf('let p=e=>{');
  if (pI < 0) throw new Error('let p= not found in region');
  const handlersRaw = region.slice(pI, pushI - a0);
  const prefix = [
    'let aRes=Ot(n),rows=[],msList=Ue.ms_results&&Ue.ms_results[n]?Ue.ms_results[n].filter(m=>m.amount>1e-8):null;',
    'if(msList){msList.forEach((m,k)=>{rows.push({recipe_id:L.recipe_data[m.node.recipeIdx].oid,outputCount:m.amount,mainItemId:L.name_id_dict[n],productionMode:parseInt(tt.scheme_for_recipe[m.node.recipeIdx].增产模式),increaseLv:tt.scheme_for_recipe[m.node.recipeIdx].增产点数,factory_number:aRes.parts[k],_choice:m.node.recipeIdx})}),nt.hide_mines&&n in st&&(rows=[])}',
    'else{let r={};let i0=rt[n][tt.item_recipe_choices[n]];',
    'if(!(nt.hide_mines&&(n in st||Object.keys(L.recipe_data[i0].原料).length<1))){r.recipe_id=L.recipe_data[i0].oid,r.outputCount=ut[n],r.mainItemId=L.name_id_dict[n],r.productionMode=parseInt(tt.scheme_for_recipe[i0].增产模式),r.increaseLv=tt.scheme_for_recipe[i0].增产点数,r.factory_number=aRes.total,r._choice=i0,rows.push(r)}}',
    'if(rows.length==0)continue;',
    'let o=Object.entries(At[n]).map(([e2,t2])=>(0,I.jsxs)(`div`,{className:`text-nowrap`,children:[`+`,t2.toFixed(ht),` (`,(0,I.jsx)(R,{item:e2,size:Ye?18:26}),`)`]},e2));',
    'let a=aRes.total;'
  ].join('\n') + '\n';
  const perRow = [
    'rows.forEach(r=>{let i=r._choice,s=L.factory_data[L.recipe_data[i].设施][tt.scheme_for_recipe[i].建筑].名称;r.factory_name=s,r.machineId=L.name_id_dict[s];',
    'let c=n in st,l=c?`table-secondary`:``;r.ignore=c;',
    'let u=nl(r),d=Fe(r),f=0;if(d){let e3=1;v>1800&&(e3=v/1800);let t3=Pt(r);f=Y.clacMaxMixMachine(r.recipe_id,r.machineId,e3,null,t3)}'
  ].join('\n') + '\n';
  const replacement = prefix + handlersRaw + perRow + jsxRaw + ')}';
  s = s.slice(0, a0) + replacement + s.slice(bEnd);
  console.log('OK  rewire: row generation (multi-source rows)');
}

// ---------- 11. 规划器：依赖相邻排序（省传送带） ----------
rep('for(let e=0;e<n.length;e++)n[e].UpdateLv(1);e.sort((e,n)=>{let r=t[e.mainItemId],i=t[n.mainItemId];return r==i?e.machineType==n.machineType?e.recipeId-n.recipeId:e.machineType-n.machineType:r.lv-i.lv})}',
    'for(let e=0;e<n.length;e++)n[e].UpdateLv(1);_adjRank.call(this,n,t),e.sort((e,n)=>{let r=t[e.mainItemId],i=t[n.mainItemId];return _adjCmp(r,i)||(r==i?e.machineType==n.machineType?e.recipeId-n.recipeId:e.machineType-n.machineType:r.lv-i.lv)})}',
    'sort adj copy1');
rep('for(let e=0;e<n.length;e++)n[e].UpdateLv(1);e.sort((e,n)=>{let r=t[e.mainItemId],i=t[n.mainItemId];return r.lv-i.lv})}',
    'for(let e=0;e<n.length;e++)n[e].UpdateLv(1);_adjRank.call(this,n,t),e.sort((e,n)=>{let r=t[e.mainItemId],i=t[n.mainItemId];return _adjCmp(r,i)||r.lv-i.lv})}',
    'sort adj copy2');

// ---------- 12. 规划器：打包保持依赖顺序 ----------
rep('let a=[...r].sort((e,t)=>t.height===e.height?t.width-e.width:t.height-e.height),o=Math.max(e,i),s=[...a],c=[],l=0,u=0,d=0,f=!0;',
    'let a=this.setting.beltSaving?[...r]:[...r].sort((e,t)=>t.height===e.height?t.width-e.width:t.height-e.height),o=Math.max(e,i),s=[...a],c=[],l=0,u=0,d=0,f=!0;',
    'packing order beltSaving');

// ---------- 13. pc 设置类 + wt + UI 开关 ----------
rep('d(this,`mergeType`,2),', 'd(this,`mergeType`,2),d(this,`beltSaving`,!1),', 'pc field');
rep('e.mergeType=p,e.blockWidthLimit=pe,', 'e.mergeType=p,e.beltSaving=zbs,e.blockWidthLimit=pe,', 'wt beltSaving');
rep('[je,Me]=(0,F.useState)(!1),[Ne,Pe]=(0,F.useState)(null);',
    '[je,Me]=(0,F.useState)(!1),[zbs,zsb]=(0,F.useState)(!1),[Ne,Pe]=(0,F.useState)(null);', 'rl state');
rep("(0,I.jsx)(i,{value:p,options:Hc,onChange:Be,style:{width:160}})})}),",
    "(0,I.jsx)(i,{value:p,options:Hc,onChange:Be,style:{width:160}})})}),(0,I.jsxs)(`tr`,{children:[(0,I.jsxs)(`td`,{children:[(0,I.jsx)(`small`,{children:`省传送带布局`}),(0,I.jsx)(m,{size:`small`,checked:zbs,onChange:zsb})]}),(0,I.jsx)(`td`,{})]}),",
    'beltSaving checkbox');;;

// ---------- 输出 ----------
const OUT = process.argv[3] || 'index-CCY0G3kC.patched.js';
fs.writeFileSync(OUT, s);
console.log('written ' + OUT, origLen, '->', s.length);

