const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const M=require('../model');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf-8');
function run(saved=new Map()){
 const nodes=new Map(),events={};
 function node(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:'',textContent:'',value:'',classList:{toggle(){}},insertAdjacentHTML(){},querySelector:node});return nodes.get(sel);}
 const root={querySelector:node,contains:()=>true,addEventListener:(name,fn)=>events[name]=fn};
 const sandbox={PurchaseModel:M,document:{getElementById:()=>root},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},navigator:{},location:{protocol:'http:'},confirm:()=>true,FormData:class{constructor(f){this.f=f;}get(k){return this.f.values[k]??null;}entries(){return Object.entries(this.f.values);}},console};
 vm.runInNewContext(code,sandbox);
 const click=(action,props={})=>events.click({target:{closest:()=>({dataset:{action,...props}})}});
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
