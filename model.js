(function (root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.PurchaseModel = model;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const palette = ["#F1D478","#82C9CA","#9ACBA2","#BAC2CD","#EFB18B","#94B9E3","#E99DAE","#B9AAD9"];
  const defaultColors = ["#E99DAE","#82C9CA","#B9AAD9","#F1D478"];
  const oldDefaultColors = ["#F28F93","#71C9D3","#B5A0D5","#F6D65B"];
  const paletteVersion = 2;
  const nextColor = accounts => palette.find(c=>!accounts.some(a=>a.color.toUpperCase()===c))||palette[accounts.length%palette.length];
  const version = 1;
  const cents = value => Math.round(Number(value) * 100);
  const money = value => "¥" + (value / 100).toFixed(2);
  const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  const amount = n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 10000000;
  const today = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
  function dateFor(start, day) {
    const d = new Date(start + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + day - 1);
    return d.toISOString().slice(0,10);
  }
  function validDate(s) {
    try { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && dateFor(s,1) === s; }
    catch { return false; }
  }
  function dayFor(start, date=today()) {
    return Math.floor((new Date(date+"T00:00:00Z")-new Date(start+"T00:00:00Z"))/86400000)+1;
  }
  const starterChannels = ["88VIP","淘特","点淘"];
  function channelList(records, configured) {
    const list = configured ?? [...new Set([...starterChannels,...records.map(r=>r.source)])];
    const counts = new Map();
    for(const r of records) counts.set(r.source,(counts.get(r.source)||0)+1);
    return [...list].sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0));
  }
  function initial() {
    return {schemaVersion:version,paletteVersion,accounts:defaultColors.map((color,i)=>({id:i+1,name:(i+1)+"号",color})),projects:[],records:[],seq:1,view:"day",activeProjectId:null};
  }
  function buildPlan(p, accounts) {
    const plan = {};
    const perSlot = Math.max(1, Math.ceil(p.target / (p.days * accounts.length)));
    let left = p.target;
    for (let day=1;day<=p.days;day++) for (const account of accounts) {
      const units = Math.min(left,perSlot);
      plan[day+":"+account.id] = units*p.rule;
      left -= units;
    }
    return plan;
  }
  function planned(p, aid, day) { return p.plan?.[day+":"+aid] ?? 0; }
  function redemptions(p, records) {
    const groups = new Map();
    const result = [];
    for (const r of records.filter(r=>r.pid===p.id).sort((a,b)=>a.day-b.day||a.id-b.id)) {
      // Direct purchases deliver one whole item without consuming a savings-order slot.
      if(r.mode==="direct"){
        result.push({aid:r.aid,day:r.day,id:r.id,use:r.use,cost:cents(r.cost),recordIds:[r.id]});
        continue;
      }
      const key=r.aid+":"+r.use;
      if (!groups.has(key)) groups.set(key,[]);
      const bucket=groups.get(key);
      bucket.push(r);
      if(bucket.length===p.rule){
        result.push({aid:r.aid,day:r.day,id:r.id,use:r.use,cost:bucket.reduce((sum,x)=>sum+cents(x.cost),0),recordIds:bucket.map(x=>x.id)});
        groups.set(key,[]);
      }
    }
    return result.sort((a,b)=>a.day-b.day||a.id-b.id);
  }
  // Prefer the most frequently saved amount for this project, then all history.
  // Resolve ties using the latest recorded order; no history means no assumed cost.
  function defaultCost(records, pid, mode="accumulate") {
    const matching=records.filter(r=>(r.mode||"accumulate")===mode);
    const local=matching.filter(r=>r.pid===pid);
    const list=local.length?local:matching;
    const amounts=new Map();
    for(const r of list){
      if(!amount(r.cost))continue;
      const key=cents(r.cost), item=amounts.get(key)||{n:0,last:0};
      item.n++;item.last=Math.max(item.last,r.id||0);amounts.set(key,item);
    }
    const best=[...amounts].sort((a,b)=>b[1].n-a[1].n||b[1].last-a[1].last)[0];
    return best? (best[0]/100).toFixed(2):'';
  }
  function feeCents(p) {
    if (p.feeRate===null || p.feeRate==="" || p.feeRate===undefined) return null;
    return Math.round(cents(p.price)*p.sold*Number(p.feeRate)/100);
  }
  function stats(p, records) {
    const list=records.filter(r=>r.pid===p.id), units=redemptions(p,list), procurement=units.filter(u=>u.use==="采购");
    const income=cents(p.price)*p.sold, fee=feeCents(p);
    const enough=procurement.length>=p.sold && p.sold>0 && fee!==null;
    const soldCost=enough?procurement.slice(0,p.sold).reduce((sum,u)=>sum+u.cost,0):null;
    return {cost:list.reduce((sum,r)=>sum+cents(r.cost),0),income,fee,finished:units.length,ordered:list.length,profit:enough?income-soldCost-fee:null};
  }
  // Sales are recognized once, on the manually confirmed completion/archival date.
  // Self use is recognized by actual order date, including unfinished groups.
  function report(projects,records,{month=null,product=null,use="sale"}={}) {
    const result={income:0,cost:0,fee:0,gross:0,profit:0,discount:0,units:0,orders:0,batches:0,items:[]};
    const items=new Map();
    for(const p of projects){
      if(product!==null && p.name!==product)continue;
      const list=records.filter(r=>r.pid===p.id), units=redemptions(p,list);
      let row;
      if(use==="sale"){
        const s=stats(p,list);
        if(!p.archivedAt || (month && !p.archivedAt.startsWith(month)) || s.profit===null)continue;
        const sold=units.filter(x=>x.use==="采购").slice(0,p.sold);
        row={income:s.income,cost:s.income-s.fee-s.profit,fee:s.fee,gross:s.profit+s.fee,profit:s.profit,discount:0,units:p.sold,orders:sold.reduce((n,x)=>n+x.recordIds.length,0),batches:1};
      }else{
        const relevant=list.filter(r=>r.use==="自用"&&(!month||r.date.startsWith(month)));
        if(!relevant.length)continue;
        row={income:0,cost:relevant.reduce((n,r)=>n+cents(r.cost),0),fee:0,gross:0,profit:0,discount:relevant.reduce((n,r)=>n+cents(r.coupon),0),units:units.filter(x=>x.use==="自用"&&(!month||dateFor(p.startDate,x.day).startsWith(month))).length,orders:relevant.length,batches:1};
      }
      if(!items.has(p.name))items.set(p.name,{name:p.name,income:0,cost:0,fee:0,gross:0,profit:0,discount:0,units:0,orders:0,batches:0});
      for(const k of Object.keys(row)){result[k]+=row[k];items.get(p.name)[k]+=row[k];}
    }
    result.items=[...items.values()];
    result.grossRate=result.income?result.gross/result.income*100:null;
    result.netRate=result.income?result.profit/result.income*100:null;
    return result;
  }
  function validate(raw) {
    if(!raw||raw.schemaVersion!==version||!Array.isArray(raw.accounts)||!raw.accounts.length||!Array.isArray(raw.projects)||!Array.isArray(raw.records))throw new Error("备份格式或版本不兼容");
    const ids = arr => new Set(arr.map(x=>x.id));
    const aIds=ids(raw.accounts),pIds=ids(raw.projects),rIds=ids(raw.records);
    if(aIds.size!==raw.accounts.length||pIds.size!==raw.projects.length||rIds.size!==raw.records.length)throw new Error("数据编号重复");
    for(const a of raw.accounts)if(!integer(a.id,1,Number.MAX_SAFE_INTEGER)||typeof a.name!=="string"||!a.name.trim()||a.name.length>12||typeof a.color!=="string"||!/^#[\da-f]{6}$/i.test(a.color))throw new Error("账号数据无效");
    for(const p of raw.projects){
      if(!integer(p.id,1,Number.MAX_SAFE_INTEGER)||typeof p.name!=="string"||!p.name.trim()||p.name.length>28||!integer(p.rule,1,30)||!integer(p.target,1,1000)||!integer(p.days,1,90)||!validDate(p.startDate)||!amount(p.price)||!integer(p.sold,0,100000)||!((p.feeRate===null)||(amount(p.feeRate)&&p.feeRate<=100))||typeof p.platform!=="string"||!p.platform.trim()||p.platform.length>24||!p.plan||typeof p.plan!=="object"||Array.isArray(p.plan))throw new Error("项目数据无效");
      if(p.archivedAt!==undefined&&!validDate(p.archivedAt))throw new Error("归档日期无效");
      for(const [key,value] of Object.entries(p.plan)){
        const [d,a]=key.split(":").map(Number);
        if(key!==d+":"+a||!integer(d,1,p.days)||!aIds.has(a)||!integer(value,0,30000))throw new Error("采购计划无效");
      }
    }
    for(const r of raw.records){
      const p=raw.projects.find(p=>p.id===r.pid);
      if(!integer(r.id,1,Number.MAX_SAFE_INTEGER)||!p||!pIds.has(r.pid)||!aIds.has(r.aid)||!integer(r.day,1,p.days)||!validDate(r.date)||r.date!==dateFor(p.startDate,r.day)||!["采购","自用"].includes(r.use)||typeof r.source!=="string"||!r.source.trim()||r.source.length>24||!amount(r.cost)||!amount(r.coupon)||(r.mode!==undefined&&!["accumulate","direct"].includes(r.mode)))throw new Error("采购记录无效");
    }
    const result=JSON.parse(JSON.stringify(raw));
    result.seq=Math.max(1,Number.isSafeInteger(raw.seq)?raw.seq:1,...raw.records.map(r=>r.id+1));
    result.view=raw.view==="account"?"account":"day";
    result.activeProjectId=raw.projects.some(p=>p.id===raw.activeProjectId&&!p.archivedAt)?raw.activeProjectId:null;
    // Migrate only legacy colors that exactly match the original default for that account.
    // Do not change any user-assigned custom color or record.
    if(raw.paletteVersion!==paletteVersion){
      for(const a of result.accounts){
        const index=a.id-1;
        if(index>=0&&index<oldDefaultColors.length&&a.color.toUpperCase()===oldDefaultColors[index])a.color=defaultColors[index];
      }
    }
    if(raw.channels!==undefined){
      if(!Array.isArray(raw.channels)||!raw.channels.length||new Set(raw.channels).size!==raw.channels.length||raw.channels.some(x=>typeof x!=="string"||!x.trim()||x.length>24))throw new Error("红包渠道无效");
    }
    result.paletteVersion=paletteVersion;
    return result;
  }
  return {version,channelList,palette,paletteVersion,nextColor,cents,money,today,dateFor,dayFor,initial,buildPlan,planned,redemptions,defaultCost,feeCents,stats,report,validate};
});
