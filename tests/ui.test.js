const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const M=require('../model');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf-8');
function run(saved=new Map()){
 const nodes=new Map(),events={};
 function node(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:'',textContent:'',value:'',classList:{toggle(){}},insertAdjacentHTML(){},querySelector:node});return nodes.get(sel);}
 const root={querySelector:node,querySelectorAll:()=>[],contains:()=>true,addEventListener:(name,fn)=>events[name]=fn};
 const sandbox={PurchaseModel:M,document:{getElementById:()=>root},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},navigator:{},location:{protocol:'http:'},confirm:()=>true,FormData:class{constructor(f){this.f=f;}get(k){return this.f.values?.[k]??null;}entries(){return Object.entries(this.f.values||{});}},console};
 vm.runInNewContext(code,sandbox);
 const click=(action,props={})=>events.click({target:{closest:()=>({dataset:{action,...props},classList:{toggle(){}},setAttribute(){}})}});
 const submit=(type,values)=>{const f=node('[data-form="'+type+'"]');f.dataset={form:type};f.values=values;events.submit({target:f,preventDefault(){}});};
 return {click,submit,node,read:()=>JSON.parse(saved.get('purchase-tracker:v1')),saved};
}
test('创建项目、录入、双视图、重新打开和调整计划',()=>{
 const a=run();assert.match(a.node('.base .main').innerHTML,/新建项目/);a.click('new-project');
 a.submit('project',{name:'测试',rule:'3',target:'10',days:'3',startDate:'2026-12-31',price:'3.02',sold:'10',platform:'闲鱼',feeRate:'0.6'});
 assert.equal(a.read().projects[0].name,'测试');
 a.click('group',{aid:'3',day:'1'});
 a.submit('record',{pid:'1',aid:'3',day:'1',source:'88VIP',coupon:'2',cost:'0.01',qty:'2'});
 assert.equal(a.read().records.length,2);assert.match(a.node('.base .main').innerHTML,/2\/30/);
 a.click('view',{view:'account'});assert.equal(a.read().view,'account');assert.match(a.node('.base .main').innerHTML,/account-view/);
 const b=run(a.saved);b.click('open-project',{pid:'1'});assert.match(b.node('.base .main').innerHTML,/2\/30/);
 b.click('edit-project');b.click('edit-plan');b.submit('plan',{'1:3':'1','2:3':'2','3:3':'3'});assert.equal(b.read().projects[0].plan['1:3'],1);
 b.click('group',{aid:'3',day:'1'});assert.match(b.node('.sheet .main').innerHTML,/编辑|88VIP/);
 b.click('edit-record',{id:'1'});b.submit('record',{pid:'1',aid:'3',day:'1',source:'点淘',coupon:'2',cost:'0',qty:'1'});assert.equal(b.read().records[0].source,'点淘');
 b.click('accounts');b.click('edit-account:3');b.submit('account',{name:'3号',custom:'#FFAA00'});assert.equal(b.read().accounts[2].color,'#FFAA00');
});
test('彩色账号多选批量保存、常用金额自动填充、单条编辑不扩散',()=>{
 const a=run();a.click('new-project');a.submit('project',{name:'测试',rule:'3',target:'10',days:'3',startDate:'2026-12-31',price:'3.02',sold:'10',platform:'闲鱼',feeRate:'0.6'});
 a.click('new-record');assert.match(a.node('.sheet .main').innerHTML,/aria-pressed="true"/);
 for(const aid of ['2','3','4'])a.click('choose-account',{aid});
 a.submit('record',{pid:'1',day:'1',source:'淘特',coupon:'2',cost:'0.01',qty:'2'});
 let state=a.read();assert.equal(state.records.length,8);assert.deepEqual([1,2,3,4].map(id=>state.records.filter(r=>r.aid===id).length),[2,2,2,2]);assert.equal(M.stats(state.projects[0],state.records).cost,8);
 assert.equal(new Set(state.records.map(r=>r.id)).size,8);assert.equal(state.records.some(r=>'aids' in r),false);
 const b=run(a.saved);b.click('open-project',{pid:'1'});b.click('new-record');assert.match(b.node('.sheet .main').innerHTML,/id="pp-cost"[^>]*value="0.01"/);
 b.click('choose-account',{aid:'1'});assert.equal(b.node('#pp-record-save').disabled,true);
 b.submit('record',{pid:'1',day:'1',source:'淘特',coupon:'2',cost:'0.01',qty:'1'});assert.equal(b.read().records.length,8);
 b.click('back');b.click('group',{aid:'1',day:'1'});b.click('edit-record',{id:'1'});b.click('choose-account',{aid:'2'});
 b.submit('record',{pid:'1',day:'1',source:'淘特',coupon:'2',cost:'0',qty:'1'});
 state=b.read();assert.equal(state.records.length,8);assert.equal(state.records[0].aid,2);assert.equal(state.records[0].cost,0);
 b.click('new-record');assert.match(b.node('.sheet .main').innerHTML,/id="pp-cost"[^>]*value="0.01"/);
});
test('首页自动打开唯一或最后使用的项目，项目列表仍能新增与切换',()=>{
 const a=run();assert.match(a.node('.base .main').innerHTML,/新建项目/);
 const data={rule:'3',target:'10',days:'3',startDate:'2026-12-31',price:'3.02',sold:'10',platform:'闲鱼',feeRate:'0.6'};
 a.click('new-project');a.submit('project',{...data,name:'第一项目'});
 let b=run(a.saved);assert.match(b.node('.base .top').innerHTML,/第一项目/);assert.match(b.node('.base .main').innerHTML,/下单进度/);
 b.click('projects');assert.match(b.node('.base .main').innerHTML,/第一项目/);
 b.click('new-project');b.submit('project',{...data,name:'第二项目'});
 assert.equal(b.read().activeProjectId,2);
 let c=run(a.saved);assert.match(c.node('.base .top').innerHTML,/第二项目/);
 c.click('projects');c.click('open-project',{pid:'1'});assert.equal(c.read().activeProjectId,1);
 let d=run(a.saved);assert.match(d.node('.base .top').innerHTML,/第一项目/);
 d.click('delete-project');assert.match(d.node('.base .top').innerHTML,/第二项目/);
 d.click('delete-project');assert.match(d.node('.base .main').innerHTML,/新建项目/);
});
test('实际与计划预览独立显示：实际灰块、预览浅色，真实已下单始终实色',()=>{
 const a=run();a.click('new-project');assert.doesNotMatch(a.node('.sheet .main').innerHTML,/name="sold"/);
 a.submit('project',{name:'测试计划',rule:'3',target:'10',days:'3',startDate:'2026-12-31',price:'3.02',platform:'闲鱼',feeRate:'0.6'});
 const html=()=>a.node('.base .main').innerHTML;
 const countClass=(cls)=>(html().match(new RegExp('class="tile '+cls,'g'))||[]).length;
 let state=a.read();assert.equal(state.projects[0].sold,10);assert.equal(M.stats(state.projects[0],state.records).income,3020);
 assert.equal(countClass('plan'),0);a.click('plan-view');assert.equal(countClass('plan'),30);
 a.click('new-record');a.submit('record',{pid:'1',day:'1',source:'测试',coupon:'2',cost:'0.01',qty:'1'});
 assert.equal(countClass('done'),1);assert.equal(countClass('plan'),29);
 a.click('view',{view:'account'});assert.equal(countClass('plan'),29);
 a.click('plan-view');assert.equal(countClass('done'),1);assert.equal(countClass('plan'),0);
 a.click('plan-view');a.click('edit-plan');assert.match(a.node('.sheet .main').innerHTML,/30 \/ 30/);
 a.submit('plan',{'1:1':'2','1:2':'2','2:1':'2'});assert.equal(countClass('plan'),5);assert.equal(a.read().records.length,1);
 const b=run(a.saved);assert.doesNotMatch(b.node('.base .main').innerHTML,/class="tile plan/);
 b.click('projects');b.click('new-project');b.submit('project',{name:'自用',rule:'3',target:'5',days:'3',startDate:'2026-12-31',price:'',platform:'闲鱼',feeRate:'0.6'});
 state=b.read();assert.equal(state.projects[1].sold,0);assert.equal(M.stats(state.projects[1],state.records).profit,null);
});

test('渠道多选与账号多选独立相乘，按渠道调整金额不影响历史',()=>{
 const a=run();a.click('new-project');a.submit('project',{name:'批量渠道',rule:'3',target:'10',days:'3',startDate:'2026-12-31',price:'3.02',platform:'闲鱼',feeRate:'0.6'});
 a.click('new-record');for(const aid of ['2','3','4'])a.click('choose-account',{aid});
 a.click('choose-channel',{source:'淘特'});a.click('choose-channel',{source:'点淘'});
 assert.equal(a.node('#pp-record-save').textContent,'保存 · 12单');
 a.click('separate-amounts');
 a.submit('record',{pid:'1',day:'1',coupon:'2',cost:'0.01',qty:'1','override-cost-1':'0.03','override-coupon-1':'1.5'});
 let state=a.read();assert.equal(state.records.length,12);
 assert.equal(M.stats(state.projects[0],state.records).cost,20);
 assert.equal(state.records.filter(r=>r.source==='淘特'&&r.cost===0.03&&r.coupon===1.5).length,4);
 assert.equal(new Set(state.records.map(r=>r.id)).size,12);
 assert.equal(M.stats(state.projects[0],state.records).finished,4);
 const b=run(a.saved);b.click('new-record');b.click('more-channels');b.click('channel-manage');
 const form=b.node('[data-form="record"]');form.values={pid:'1',day:'1',coupon:'2',cost:'0.01',qty:'1','admin-source':'88VIP','admin-name':'签到'};
 b.click('channel-add');state=b.read();assert.ok(state.channels.includes('签到'));assert.equal(state.records.length,12);
 form.values={pid:'1',day:'1',coupon:'2',cost:'0.01',qty:'1','admin-source':'签到','admin-name':'每日签到'};
 b.click('channel-rename');assert.ok(b.read().channels.includes('每日签到'));
 form.values={pid:'1',day:'1',coupon:'2',cost:'0.01',qty:'1','admin-source':'淘特','admin-name':''};
 b.click('channel-remove');assert.ok(!b.read().channels.includes('淘特'));assert.equal(b.read().records.filter(r=>r.source==='淘特').length,4);
});
