const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');
function fixture(){
 const state=M.initial();const p={id:1,name:'测试项目',rule:3,target:10,days:3,startDate:'2026-12-31',price:3.02,sold:10,platform:'闲鱼',feeRate:.6};
 p.plan=M.buildPlan(p,state.accounts);state.projects.push(p);return {state,p};
}
function add(state,p,aid,day,n,use='采购',cost=.01){
 for(let i=0;i<n;i++)state.records.push({id:state.seq++,pid:p.id,aid,day,date:M.dateFor(p.startDate,day),source:'测试渠道',coupon:2,cost,use});
}
test('10件三天计划为12、12、6单',()=>{const {state,p}=fixture();assert.deepEqual([1,2,3].map(d=>state.accounts.reduce((sum,a)=>sum+M.planned(p,a.id,d),0)),[12,12,6]);});
test('跨天同账号攒单，不跨账号合并',()=>{const {state,p}=fixture();add(state,p,3,1,1);add(state,p,3,2,1);add(state,p,4,2,1);assert.equal(M.stats(p,state.records).finished,0);add(state,p,3,3,1);assert.equal(M.stats(p,state.records).finished,1);});
test('十件、0.6%费率、成本和利润精确到分',()=>{const {state,p}=fixture();for(let d=1;d<=3;d++)for(const a of state.accounts)add(state,p,a.id,d,M.planned(p,a.id,d));assert.deepEqual(M.stats(p,state.records),{cost:30,income:3020,fee:18,finished:10,ordered:30,profit:2972});assert.deepEqual(M.validate(state),state);});
test('自用、采购与额外库存的成本区分',()=>{const {state,p}=fixture();p.sold=1;add(state,p,1,1,3,'自用',.05);add(state,p,2,1,3,'采购',.01);add(state,p,3,1,3,'采购',.1);const s=M.stats(p,state.records);assert.equal(s.cost,48);assert.equal(s.profit,297);});
test('日期跨年和无效备份校验',()=>{const {state,p}=fixture();assert.equal(M.dateFor(p.startDate,2),'2027-01-01');assert.equal(M.dayFor(p.startDate,'2027-01-02'),3);assert.throws(()=>M.validate({...state,accounts:[]}));add(state,p,1,1,1);state.records[0].aid=99;assert.throws(()=>M.validate(state));});
test('常用实际支付金额：项目优先、次数优先、并列取最近、没有历史留空',()=>{
 const r=[{id:1,pid:1,cost:.01},{id:2,pid:1,cost:.01},{id:3,pid:1,cost:0},{id:4,pid:2,cost:.03},{id:5,pid:2,cost:0}];
 assert.equal(M.defaultCost(r,1),'0.01');assert.equal(M.defaultCost(r,2),'0.00');assert.equal(M.defaultCost(r,3),'0.00');assert.equal(M.defaultCost([],1),'');
});
test('新版清透色卡颜色唯一，黄色与青色在前、紫色在末；默认账号映射独立且兼容旧数据',()=>{
 assert.equal(M.palette.length,8);assert.equal(new Set(M.palette).size,8);
 assert.deepEqual(M.palette.slice(0,2),['#F1D478','#82C9CA']);assert.equal(M.palette.at(-1),'#B9AAD9');
 const {state,p}=fixture();add(state,p,1,1,1);
 delete state.paletteVersion;state.accounts[0].color='#F28F93';state.accounts[1].color='#123456';state.accounts[2].color='#B5A0D5';state.accounts[3].color='#F6D65B';
 const migrated=M.validate(state);
 assert.deepEqual(migrated.accounts.map(a=>a.color),['#E99DAE','#123456','#B9AAD9','#F1D478']);
 assert.deepEqual(migrated.records,state.records);assert.deepEqual(migrated.projects,state.projects);
 migrated.accounts[0].color='#F28F93';assert.equal(M.validate(migrated).accounts[0].color,'#F28F93');
 assert.ok(!migrated.accounts.some(a=>a.color===M.nextColor(migrated.accounts)));
});
test('直购独立成件，不占用攒单桶，成本利润正确且旧备份兼容',()=>{
 const {state,p}=fixture();p.sold=2;p.target=2;
 add(state,p,1,1,2,'采购',.01);
 add(state,p,1,2,1,'采购',1.05);state.records.at(-1).mode='direct';
 assert.equal(M.stats(p,state.records).finished,1);
 assert.equal(M.stats(p,state.records).ordered,3);
 assert.equal(M.stats(p,state.records).profit,null);
 add(state,p,1,3,1,'采购',.01);
 assert.deepEqual(M.stats(p,state.records),{cost:108,income:604,fee:4,finished:2,ordered:4,profit:492});
 assert.deepEqual(M.redemptions(p,state.records).map(x=>x.recordIds),[[3],[1,2,4]]);
 assert.equal(M.defaultCost(state.records,p.id),'0.01');
 assert.equal(M.defaultCost(state.records,p.id,'direct'),'1.05');
 assert.deepEqual(M.validate(state),state);
 state.records.at(-1).mode='invalid';assert.throws(()=>M.validate(state));
});
test('归档月份、同名多个批次、恢复和自用采购日期分别统计，历史不改写',()=>{
 const {state,p}=fixture();p.sold=2;p.target=2;p.archivedAt='2027-01-02';
 add(state,p,1,1,3,'采购',.01);
 add(state,p,1,2,1,'采购',1.05);state.records.at(-1).mode='direct';
 add(state,p,1,1,1,'自用',.05);state.records.at(-1).mode='direct';
 const p2={...p,id:2,archivedAt:'2027-02-01'};state.projects.push(p2);
 add(state,p2,2,1,2,'采购',.5);state.records.slice(-2).forEach(x=>x.mode='direct');
 assert.equal(M.report(state.projects,state.records,{month:'2026-12'}).profit,0);
 let r=M.report(state.projects,state.records,{month:'2027-01'});
 assert.deepEqual([r.batches,r.income,r.cost,r.fee,r.gross,r.profit,r.units,r.orders],[1,604,108,4,496,492,2,4]);
 assert.equal(M.report(state.projects,state.records,{product:p.name}).batches,2);
 assert.equal(M.report(state.projects,state.records,{month:'2026-12',use:'self'}).cost,5);
 assert.equal(M.report(state.projects,state.records,{month:'2026-12',use:'self'}).units,1);
 const before=JSON.stringify(state.records);delete p.archivedAt;
 assert.equal(M.report(state.projects,state.records,{month:'2027-01'}).profit,0);
 assert.equal(JSON.stringify(state.records),before);
 assert.deepEqual(M.validate(state).records,state.records);
});
test('同账号采购和自用不混合攒成一件',()=>{
 const {state,p}=fixture();add(state,p,1,1,2,'采购');add(state,p,1,1,1,'自用');
 assert.equal(M.stats(p,state.records).finished,0);add(state,p,1,2,1,'采购');
 assert.equal(M.redemptions(p,state.records)[0].use,'采购');
});
