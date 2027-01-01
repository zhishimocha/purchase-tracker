
  (function(){
    const root=document.getElementById('purchase-app');
    let renderingModal=false; const $=s=>root.querySelector((renderingModal&&['.top','.main'].includes(s)?'.sheet ':(!renderingModal&&['.top','.main'].includes(s)?'.base ':''))+s);
    const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const M=PurchaseModel, palette=M.palette,storageKey='purchase-tracker:v1';
    let state=M.initial(),storageError='',storageBlocked=false;
    try{const raw=localStorage.getItem(storageKey);if(raw)state=M.validate(JSON.parse(raw));}catch{storageError='无法读取本机数据，请先导入备份恢复。';storageBlocked=true;}
    let {accounts,projects,records,seq,view,channels}=state;
    let pid=state.activeProjectId||projects[0]?.id||null,page=pid?'detail':'projects',modal=null,formData=null,showPlan=false;
    function snapshot(){return {schemaVersion:M.version,paletteVersion:M.paletteVersion,accounts,projects,records,seq,view,channels,activeProjectId:pid};}
    function persist(){if(storageBlocked)return false;try{localStorage.setItem(storageKey,JSON.stringify(M.validate(snapshot())));storageError='';return true;}catch(e){storageError='保存失败，请导出备份后检查浏览器存储空间。';return false;}}
    function saveRender(){persist();render();}
    const paths={'chevron-left':'M15 18l-6-6 6-6','chevron-right':'M9 18l6-6-6-6','pencil':'M16 3l5 5L8 21H3v-5L16 3z M13 6l5 5','settings':'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M10 2h4l1 3 3 1 3 3-1 3 1 3-3 3-3 1-1 3h-4l-1-3-3-1-3-3 1-3-1-3 3-3 3-1z','x':'M6 6l12 12M18 6L6 18','plus':'M12 5v14M5 12h14','package':'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4M12 11v10','layers':'M12 3L2 8l10 5 10-5z M2 12l10 5 10-5M2 16l10 5 10-5'};
    const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.package)+'"/></svg>';
    const money=n=>'¥'+Number(n).toFixed(2);
    const project=()=>projects.find(p=>p.id===pid);
    const acc=id=>accounts.find(a=>a.id===id);
    const entries=(p=pid)=>records.filter(r=>r.pid===p);
    const groupRecords=(p,a,d)=>entries(p.id).filter(r=>r.aid===a.id&&r.day===d);
    const total=p=>entries(p.id).length;
    const finished=(p,use)=>M.redemptions(p,records).filter(r=>!use||r.use===use).length;
    const plan=(p,a,d)=>M.planned(p,a.id,d);
    const feeAmount=p=>M.feeCents(p)===null?null:M.feeCents(p)/100;
    const stats=p=>M.stats(p,records);
    function title(text,left='',right=''){ const el=$('.top'); el.classList.toggle('toolbar-only',!text); el.innerHTML=(left||'<span class="empty" style="width:44px"></span>')+'<h2>'+escape(text)+'</h2>'+(right||'<span class="empty" style="width:44px"></span>');}
    const actionIcon=(action,name,label)=>'<button type="button" class="icon-btn" data-action="'+action+'" aria-label="'+label+'">'+icon(name)+'</button>';
    const goBack=()=>actionIcon('back',modal==='account-form'?'chevron-left':'x',modal==='account-form'?'返回账号设置':'关闭');
    function refreshIcons(){}
    function dayLabel(d){return '第'+d+'天';}
    function group(p,a,d){const list=groupRecords(p,a,d),direct=list.filter(r=>r.mode==='direct').length,regular=list.length-direct,planned=plan(p,a,d),n=regular+direct*p.rule;const slots=Math.max(p.rule,n,planned);let t='';
      for(let i=0;i<direct;i++)t+='<span class="tile done direct" style="--tile:'+a.color+'" title="直购 1件"></span>';
      for(let i=direct*p.rule;i<slots;i++){let state=i<n?(i>=planned?'done extra':'done'):(showPlan&&i<planned?'plan':'');t+='<span class="tile '+state+'" style="--tile:'+a.color+'"></span>'}
      return '<button type="button" class="heat-group" data-action="group" data-aid="'+a.id+'" data-day="'+d+'" aria-label="'+escape(a.name)+' '+dayLabel(d)+(direct?' 实际下单 '+list.length+'单，直购 '+direct+'件，攒单 '+regular+'单':' 下单 '+list.length+'/'+planned)+'">'+t+'</button>'}
    function heat(p){let h='';let cols=view==='day'?accounts.length:p.days;if(view==='day'){
      h+='<div class="legend" style="grid-template-columns:repeat('+accounts.length+',minmax(0,1fr))">'+accounts.map(a=>'<span><i class="dot" style="background:'+a.color+'"></i>'+escape(a.name)+'</span>').join('')+'</div>';
      for(let d=1;d<=p.days;d++){h+='<div class="heat-row"><div class="heat-title"><b>'+dayLabel(d)+'</b></div><div class="heat-grid" style="grid-template-columns:repeat('+accounts.length+',minmax(0,1fr))">'+accounts.map(a=>group(p,a,d)).join('')+'</div></div>'}
    }else{
      h+='<div class="legend account-view" style="grid-template-columns:repeat('+p.days+',minmax(0,1fr))">'+Array.from({length:p.days},(_,i)=>'<span>'+dayLabel(i+1)+'</span>').join('')+'</div>';
      accounts.forEach(a=>{h+='<div class="heat-row"><div class="heat-title"><b><i class="dot" style="background:'+a.color+';margin-right:6px"></i>'+escape(a.name)+'</b></div><div class="heat-grid account-view" style="grid-template-columns:repeat('+p.days+',minmax(0,1fr))">'+Array.from({length:p.days},(_,i)=>group(p,a,i+1)).join('')+'</div></div>'});
    }return '<div class="heat-scroll"><div class="heat-inner" style="--heat-min:'+ (cols>4?cols*78:0)+'px">'+h+'</div></div>';}
    function detail(){const p=project(),f=finished(p),n=total(p),s=stats(p),hasDirect=entries(p.id).some(r=>r.mode==='direct');title(p.name,actionIcon('projects','layers','项目列表'),'<div class="toolbar">'+actionIcon('edit-project','pencil','编辑项目')+actionIcon('accounts','settings','设置')+'</div>');
      let bar='<span class="fill" style="width:'+Math.min(100,f/p.target*100)+'%"></span>';
      const profit=s.profit===null?'—':M.money(s.profit);
      $('.main').innerHTML='<section class="panel hero"><div class="summary"><div><div class="muted">采购完成</div><div class="large">'+f+' <small>/ '+p.target+' 件</small></div></div><div class="right"><div class="muted">'+(hasDirect?'实际下单':'下单进度')+'</div><strong>'+n+(hasDirect?' 单':'/'+p.target*p.rule)+'</strong></div></div><div class="progress" aria-label="商品完成进度">'+bar+'</div><div class="money"><div><div class="muted">累计成本</div><strong>'+M.money(s.cost)+'</strong></div><div><div class="muted">订单金额</div><strong>'+M.money(s.income)+'</strong></div><div><div class="muted">利润</div><strong class="accent">'+profit+'</strong></div></div></section><section class="panel"><div class="view-tools"><div class="switch"><button type="button" class="'+(view==='day'?'active':'')+'" data-action="view" data-view="day">按日期</button><button type="button" class="'+(view==='account'?'active':'')+'" data-action="view" data-view="account">按账号</button></div><button type="button" class="plan-toggle'+(showPlan?' active':'')+'" data-action="plan-view" aria-label="计划预览" aria-pressed="'+showPlan+'">计划</button>'+(showPlan?actionIcon('edit-plan','pencil','调整采购计划'):'')+'<button type="button" class="quick-add" data-action="new-record" aria-label="记一单">'+icon('plus')+'</button></div>'+heat(p)+'</section>';
    }
    function projectList(){title('','', '<div class="toolbar">'+(projects.length?actionIcon('new-project','plus','新建项目'):'')+actionIcon('accounts','settings','设置')+'</div>');$('.main').innerHTML='<section class="panel">'+(projects.length?projects.map(p=>'<button type="button" class="project" data-action="open-project" data-pid="'+p.id+'"><span class="project-mark">'+icon(p.id===1?'package':'layers')+'</span><span class="grow"><span class="name">'+escape(p.name)+'</span><span class="mini-bar">'+'<span class="fill" style="width:'+Math.min(100,finished(p)/p.target*100)+'%"></span>'+'</span></span><span class="right"><strong>'+finished(p)+'/'+p.target+'</strong><br><span class="muted">'+total(p)+'单</span></span>'+icon('chevron-right')+'</button>').join(''):'<div class="empty-state"><button class="primary" data-action="new-project">新建项目</button></div>')+'</section>'}
    function recordRow(r){let a=acc(r.aid);return '<button type="button" class="record" data-action="edit-record" data-id="'+r.id+'"><i class="dot" style="background:'+a.color+';width:12px;height:12px"></i><span class="grow"><strong style="font-weight:500">'+escape(a.name)+' · '+escape(r.source)+'</strong><br><span class="muted">'+dayLabel(r.day)+' · '+r.use+(r.mode==='direct'?' · 直购':'')+'</span></span><strong style="font-weight:500">'+money(r.cost)+'</strong>'+icon('chevron-right')+'</button>'}
    function accountList(){title('账号设置',goBack(),actionIcon('new-account','plus','新增账号'));$('.main').innerHTML='<section class="panel">'+accounts.map(a=>'<div class="account-row"><span class="account-color" style="background:'+a.color+'"></span><span class="grow name">'+escape(a.name)+'</span>'+actionIcon('edit-account:'+a.id,'pencil','编辑'+escape(a.name))+'</div>').join('')+'<div class="settings-actions"><button class="tiny-action" data-action="export">导出备份</button><button class="tiny-action" data-action="import">导入备份</button><input type="file" accept="application/json,.json" id="backup-file" hidden></div></section>'}
    function field(label,name,type,value,extra=''){return '<div class="field"><label for="pp-'+name+'">'+label+'</label><input id="pp-'+name+'" name="'+name+'" type="'+type+'" value="'+escape(value)+'" '+extra+'></div>'}
    function select(label,name,items,selected){return '<div class="field"><label for="pp-'+name+'">'+label+'</label><select id="pp-'+name+'" name="'+name+'">'+items.map(([v,l])=>'<option value="'+escape(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+escape(l)+'</option>').join('')+'</select></div>'}
    function chosenAccounts(r=formData){return r.id?[r.aid]:(r.aids||[r.aid]);}
    function accountPicker(r){const selected=chosenAccounts(r);return '<div class="field"><label id="pp-accounts-label">账号</label><div class="account-picker" role="group" aria-labelledby="pp-accounts-label">'+accounts.map(a=>'<button type="button" class="account-choice'+(selected.includes(a.id)?' selected':'')+'" data-action="choose-account" data-aid="'+a.id+'" aria-pressed="'+selected.includes(a.id)+'" style="--account-color:'+a.color+'"><i class="dot" style="background:'+a.color+'"></i><span>'+escape(a.name)+'</span><span class="choice-check" aria-hidden="true">✓</span></button>').join('')+'</div></div>';}
    function chosenChannels(r=formData){return r.sources??(r.source?[r.source]:[]);}
    function channelPicker(r){
      const selected=chosenChannels(r),list=M.channelList(records,channels);
      if(r.id&&!list.includes(r.source))list.push(r.source);
      const common=list.slice(0,3),rest=list.slice(3),hidden=rest.filter(x=>selected.includes(x)).length;
      const chip=x=>'<button type="button" class="channel-choice'+(selected.includes(x)?' selected':'')+'" data-action="choose-channel" data-source="'+escape(x)+'" aria-pressed="'+selected.includes(x)+'">'+escape(x)+'</button>';
      return '<div class="field"><label>红包渠道</label><div class="channel-picker">'+common.map(chip).join('')+'<button type="button" class="channel-choice more'+(r.more||hidden?' expanded':'')+'" data-action="more-channels" aria-expanded="'+!!r.more+'">更多'+(hidden?' · '+hidden:'')+'</button></div>'+
        (r.more?'<div class="channel-extra">'+(rest.length?'<div class="channel-picker extra">'+rest.map(chip).join('')+'</div>':'')+
        '<button type="button" class="channel-manage" data-action="channel-manage">'+(r.manage?'收起管理':'管理渠道')+'</button>'+
        (r.manage?'<div class="channel-admin">'+select('现有渠道','admin-source',list.map(x=>[x,x]),r.adminSource||list[0])+field('渠道名称','admin-name','text',r.adminName||'','maxlength="24" placeholder="新增或修改名称"')+'<div class="admin-actions"><button type="button" data-action="channel-add">新增</button><button type="button" data-action="channel-rename">重命名</button><button type="button" data-action="channel-remove">移除</button></div><div class="error" id="pp-channel-error" role="alert"></div></div>':'')+'</div>':'')+'</div>';
    }
    // In a direct-purchase form, the first amount is the original price. Stored coupon remains the discount.
    const validRecordAmount=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=10000000;
    function channelAmounts(r,source){const o=r.separate&&chosenChannels(r).length>1?r.overrides?.[source]:null;return {coupon:o?.coupon??r.coupon,cost:o?.cost??r.cost};}
    function recordSaveLabel(r=formData){const n=chosenAccounts(r).length*chosenChannels(r).length*(r.id?1:(Number(r.qty)||0));return !r.id&&r.mode==='direct'?'保存 · '+n+'件':!r.id&&n>1?'保存 · '+n+'单':'保存';}
    function syncRecordSave(){const b=$('#pp-record-save');b.textContent=recordSaveLabel();b.disabled=!chosenAccounts().length||!chosenChannels().length;const n=chosenAccounts().length*(formData.id?1:(Number(formData.qty)||0));const costs=chosenChannels().map(x=>channelAmounts(formData,x).cost);const known=costs.length&&costs.every(x=>x!==null&&String(x).trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0);$('#pp-batch-total').textContent=known?M.money(costs.reduce((sum,x)=>sum+M.cents(x),0)*n):'—';if(formData.mode==='direct'){const amounts=chosenChannels().map(x=>channelAmounts(formData,x));const valid=amounts.length&&amounts.every(x=>validRecordAmount(x.coupon)&&validRecordAmount(x.cost)&&M.cents(x.coupon)>=M.cents(x.cost));$('#pp-discount-total').textContent=valid?M.money(amounts.reduce((sum,x)=>sum+M.cents(x.coupon)-M.cents(x.cost),0)*n):'—';}}
    function recordForm(){let r=formData,p=projects.find(x=>x.id===r.pid),selected=chosenChannels(r);title(r.id?'编辑记录':'记一单',goBack());$('.main').innerHTML='<form class="panel" data-form="record">'+'<div class="pair">'+select('项目','pid',projects.map(x=>[x.id,x.name]),r.pid)+select('日期','day',Array.from({length:p.days},(_,i)=>[i+1,dayLabel(i+1)+' · '+M.dateFor(p.startDate,i+1).slice(5)]),r.day)+ '</div>'+accountPicker(r)+'<div class="record-switches"><div class="switch" role="group" aria-label="用途"><button type="button" class="'+(r.use==='采购'?'active':'')+'" data-action="purpose" data-use="采购">采购</button><button type="button" class="'+(r.use==='自用'?'active':'')+'" data-action="purpose" data-use="自用">自用</button></div><div class="switch" role="group" aria-label="购买方式"><button type="button" class="'+(r.mode!=='direct'?'active':'')+'" data-action="purchase-mode" data-mode="accumulate" aria-pressed="'+(r.mode!=='direct')+'">攒单</button><button type="button" class="'+(r.mode==='direct'?'active':'')+'" data-action="purchase-mode" data-mode="direct" aria-pressed="'+(r.mode==='direct')+'">直购</button></div></div>' +channelPicker(r)+'<div class="pair">'+field(r.mode==='direct'?'原价 / 单':'红包金额 / 单','coupon','number',r.coupon,'min="0" max="10000000" step="0.01" placeholder="0.00"')+field('实际支付 / 单','cost','number',r.cost,'min="0" max="10000000" step="0.01" '+(r.separate?'':'required ')+'placeholder="0.00"')+'</div>'+
      (!r.id&&selected.length>1?'<button type="button" class="channel-manage separate-toggle" data-action="separate-amounts" aria-expanded="'+!!r.separate+'">'+(r.separate?'统一金额':'分别调整渠道金额')+'</button>':'')+
      (!r.id&&r.separate&&selected.length>1?'<div class="channel-amounts">'+selected.map((x,i)=>'<div class="channel-amount-row"><strong>'+escape(x)+'</strong><div class="pair">'+field(r.mode==='direct'?'原价 / 单':'红包 / 单','override-coupon-'+i,'number',r.overrides?.[x]?.coupon??'','min="0" max="10000000" step="0.01" placeholder="'+escape(r.coupon||'0.00')+'"')+field('支付 / 单','override-cost-'+i,'number',r.overrides?.[x]?.cost??'','min="0" max="10000000" step="0.01" placeholder="'+escape(r.cost||'0.00')+'"')+'</div></div>').join('')+'</div>':'')+
      (r.id?'':field(r.mode==='direct'?(selected.length>1?'购买件数 / 账号 · 渠道':'购买件数 / 账号'):(selected.length>1?'下单次数 / 账号 · 渠道':'下单次数 / 账号'),'qty','number',r.qty||1,'min="1" max="30" step="1" required'))+'<div class="'+(r.mode==='direct'?'direct-totals':'')+'">'+(r.mode==='direct'?'<div class="batch-total"><span>优惠合计</span><strong id="pp-discount-total">—</strong></div>':'')+'<div class="batch-total"><span>实际支付合计</span><strong id="pp-batch-total">—</strong></div></div><div role="alert" class="error"></div><button class="primary" id="pp-record-save" type="submit" '+(!chosenAccounts(r).length||!selected.length?'disabled':'')+'>'+recordSaveLabel(r)+'</button>'+(r.id?'<button type="button" class="danger" data-action="delete-record">删除记录</button>':'')+'</form>';syncRecordSave();
    }
    function projectForm(){let p=formData;title(p.id?'项目设置':'新建项目',goBack());$('.main').innerHTML='<form class="panel" data-form="project">'+field('项目名称','name','text',p.name,'required maxlength="28"')+'<div class="pair">'+field('几单攒成一件','rule','number',p.rule,'min="1" max="30" required')+field('目标件数','target','number',p.target,'min="1" max="1000" required')+'</div>'+'<div class="pair">'+field('开始日期','startDate','date',p.startDate,'required')+field('计划天数','days','number',p.days,'min="1" max="90" required')+'</div>'+'<div class="pair">'+field('售价 / 件','price','number',p.price,'min="0" max="10000000" step="0.01" placeholder="0.00"')+field('销售平台','platform','text',p.platform||'闲鱼','required maxlength="24" list="pp-platform-options"')+'</div>'+'<datalist id="pp-platform-options"><option value="闲鱼"></option></datalist><div class="pair">'+field('手续费率（%）','feeRate','number',p.feeRate??'','min="0" max="100" step="0.01" placeholder="手续费率"')+'<div class="field"><label>预计手续费</label><output class="fee-output" id="pp-fee-output" aria-live="polite">'+(feeAmount({...p,sold:Number(p.price)>0?p.target:0})===null?'—':money(feeAmount({...p,sold:Number(p.price)>0?p.target:0})))+'</output></div></div>'+'<div role="alert" class="error"></div><button class="primary" type="submit">保存</button>'+(p.id?'<button type="button" class="secondary" data-action="edit-plan">调整采购计划</button><button type="button" class="danger" data-action="delete-project">删除项目</button>':'')+'</form>'}
    function accountForm(){let a=formData;title(a.id?'编辑账号':'新增账号',goBack());$('.main').innerHTML='<form class="panel" data-form="account">'+field('账号名称','name','text',a.name,'required maxlength="12"')+'<div class="field"><label>账号颜色</label><div class="palette">'+palette.map(c=>'<button type="button" data-action="color" data-color="'+c+'" class="swatch" style="background:'+c+'" aria-label="颜色 '+c+'">'+(a.color===c?'✓':'')+'</button>').join('')+'</div></div>'+field('自定义颜色','custom','color',a.color)+'<div role="alert" class="error"></div><button type="submit" class="primary">保存</button></form>'}
    function groupDetail(){let p=project(),a=acc(formData.aid),d=formData.day,list=entries().filter(r=>r.aid===a.id&&r.day===d);title(a.name+' · '+dayLabel(d),goBack());$('.main').innerHTML='<section class="panel"><div class="summary"><div><div class="large">'+list.length+' <small>'+(list.some(r=>r.mode==='direct')?'单':'/ '+plan(p,a,d)+' 单')+'</small></div></div><div class="right muted">'+(list.some(r=>r.mode==='direct')?'直购 '+list.filter(r=>r.mode==='direct').length+'件':p.rule+'单 / 件')+'</div></div>'+group(p,a,d)+'</section><section class="panel">'+(list.length?list.map(recordRow).join(''):'<div class="muted" style="text-align:center;padding:16px 0">暂无下单记录</div>')+'</section><button type="button" class="primary" data-action="group-add">记一单</button>'}
    function planForm(){const p=project(),n=Object.values(p.plan||{}).reduce((sum,v)=>sum+v,0);title('采购计划',goBack());$('.main').innerHTML='<form data-form="plan"><div class="plan-summary"><span>计划单数</span><strong id="pp-plan-total">'+n+' / '+(p.target*p.rule)+'</strong></div><div class="error" role="alert"></div>' +Array.from({length:p.days},(_,i)=>'<section class="panel"><div class="heat-title"><b>'+dayLabel(i+1)+'</b></div>'+accounts.map(a=>'<label class="plan-row"><span><i class="dot" style="background:'+a.color+'"></i> '+escape(a.name)+'</span><input type="number" min="0" max="30000" step="1" required name="'+(i+1)+':'+a.id+'" value="'+plan(p,a,i+1)+'" aria-label="'+escape(a.name)+' 计划单数"></label>').join('')+'</section>').join('')+'<button class="primary" type="submit">保存</button></form>';}
    function render(){
      renderingModal=false;
      if(page==='detail'&&project())detail();else {page='projects';projectList();}if(storageError)$('.main').insertAdjacentHTML('afterbegin','<div class="storage-error" role="alert">'+escape(storageError)+'</div>');
      const layer=$('.overlay'),base=$('.base');
      layer.hidden=!modal;base.inert=!!modal;if(!modal){root.querySelector('.sheet .main').innerHTML='';root.querySelector('.sheet .top').innerHTML='';}
      layer.classList.toggle('compact',modal==='accounts'||modal==='account-form');
      if(modal){
        renderingModal=true;
        if(modal==='accounts')accountList();else if(modal==='record-form')recordForm();else if(modal==='project-form')projectForm();else if(modal==='account-form')accountForm();else if(modal==='group')groupDetail();else if(modal==='plan')planForm();
        renderingModal=false;
      }
      refreshIcons();
    }
    function openRecord(aid=accounts[0].id,day=Math.max(1,Math.min(project().days,M.dayFor(project().startDate)))){modal='record-form';formData={pid,aid,aids:[aid],day,use:'采购',mode:'accumulate',source:M.channelList(records,channels).includes('88VIP')?'88VIP':M.channelList(records,channels)[0],coupon:'2',cost:M.defaultCost(records,pid),qty:1};render();}
    function readRecordForm(){let f=$('[data-form="record"]');if(!f)return;let d=new FormData(f);if(d.get('pid')===null)return;Object.assign(formData,{pid:+d.get('pid'),day:+d.get('day'),coupon:d.get('coupon'),cost:d.get('cost'),qty:+(d.get('qty')||1)});
      if(d.get('source')!==null){formData.source=d.get('source');formData.sources=[formData.source];}
      if(formData.separate&&chosenChannels().length>1){const overrides=Object.create(null);chosenChannels().forEach((x,i)=>{const coupon=d.get('override-coupon-'+i),cost=d.get('override-cost-'+i);overrides[x]={coupon:coupon===''||coupon===null?undefined:coupon,cost:cost===''||cost===null?undefined:cost};});formData.overrides=overrides;}
      if(formData.manage){formData.adminSource=d.get('admin-source');formData.adminName=d.get('admin-name');}
    }
    root.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal){modal=modal==='account-form'?'accounts':null;render();}});
    root.addEventListener('click',e=>{if(e.target===$('.overlay')){modal=modal==='account-form'?'accounts':null;render();return;}let b=e.target.closest('[data-action]');if(!b||!root.contains(b))return;let a=b.dataset.action;
      if(a==='projects'){page=a;modal=null;render();return;}if(a==='accounts'){modal='accounts';render();return;}
      if(a==='back'){modal=modal==='account-form'?'accounts':null;render();return;}
      if(a==='open-project'){const next=+b.dataset.pid;if(!projects.some(p=>p.id===next))return;pid=next;page='detail';modal=null;showPlan=false;saveRender();return;}
      if(a==='view'){view=b.dataset.view;saveRender();return;}
      if(a==='plan-view'){showPlan=!showPlan;render();return;}
      if(a==='group'){if(modal==='group')return;const aid=+b.dataset.aid,day=+b.dataset.day;if(!entries().some(r=>r.aid===aid&&r.day===day)){openRecord(aid,day);return;}modal='group';formData={aid,day};render();return;}
      if(a==='new-record'){openRecord();return;}
      if(a==='group-add'){openRecord(formData.aid,formData.day);return;}
      if(a==='choose-account'&&modal==='record-form'){
        const aid=+b.dataset.aid;if(!acc(aid))return;
        const selected=chosenAccounts();
        if(formData.id){formData.aid=aid;root.querySelectorAll('.account-choice').forEach(x=>{const active=+x.dataset.aid===aid;x.classList.toggle('selected',active);x.setAttribute('aria-pressed',String(active));});}
        else {formData.aids=selected.includes(aid)?selected.filter(x=>x!==aid):[...selected,aid];const active=formData.aids.includes(aid);b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));}
        syncRecordSave();return;
      }
      if(modal==='record-form'&&['choose-channel','more-channels','channel-manage','separate-amounts','channel-add','channel-rename','channel-remove'].includes(a)){
        readRecordForm();
        if(a==='choose-channel'){const x=b.dataset.source,selected=chosenChannels();formData.sources=formData.id?[x]:selected.includes(x)?selected.filter(v=>v!==x):[...selected,x];if(formData.sources.length<2)formData.separate=false;}
        if(a==='more-channels'){formData.more=!formData.more;if(!formData.more)formData.manage=false;}
        if(a==='channel-manage')formData.manage=!formData.manage;
        if(a==='separate-amounts'){formData.separate=!formData.separate;if(!formData.separate)formData.overrides=Object.create(null);}
        if(['channel-add','channel-rename','channel-remove'].includes(a)){
          const list=M.channelList(records,channels),old=formData.adminSource,name=(formData.adminName||'').trim(),fail=msg=>{$('#pp-channel-error').textContent=msg;};
          if(a!=='channel-remove'&&(!name||name.length>24||list.includes(name))){fail('请填写不重复的渠道名称');return;}
          if(a!=='channel-add'&&!list.includes(old)){fail('请选择渠道');return;}
          if(a==='channel-remove'&&list.length===1){fail('至少保留一个渠道');return;}
          if(a==='channel-add'){channels=[...list,name];formData.sources=formData.id?[name]:[...new Set([...chosenChannels(),name])];}
          if(a==='channel-rename'){channels=list.map(x=>x===old?name:x);formData.sources=chosenChannels().map(x=>x===old?name:x);if(formData.overrides?.[old]){formData.overrides[name]=formData.overrides[old];delete formData.overrides[old];}}
          if(a==='channel-remove'){channels=list.filter(x=>x!==old);if(!formData.id)formData.sources=chosenChannels().filter(x=>x!==old);}
          if(formData.sources?.length<2)formData.separate=false;
          formData.adminName='';formData.adminSource=a==='channel-remove'?channels[0]:name;persist();
        }
        render();return;
      }
      if(a==='purchase-mode'&&modal==='record-form'){
        const next=b.dataset.mode,old=formData.mode||'accumulate';if(next===old)return;
        readRecordForm();
        if(!formData.id){
          const drafts=formData.modeDrafts||(formData.modeDrafts={});
          drafts[old]={coupon:formData.coupon,cost:formData.cost,qty:formData.qty,separate:formData.separate,overrides:formData.overrides,costTouched:formData.costTouched};
          Object.assign(formData,drafts[next]||{coupon:next==='direct'?'':'2',cost:M.defaultCost(records,formData.pid,next),qty:1,separate:false,overrides:undefined,costTouched:false});
        }
        if(formData.id&&validRecordAmount(formData.coupon)&&validRecordAmount(formData.cost)){
          formData.coupon=((next==='direct'?M.cents(formData.coupon)+M.cents(formData.cost):Math.max(0,M.cents(formData.coupon)-M.cents(formData.cost)))/100).toFixed(2);
        }
        formData.mode=next;render();return;
      }
      if(a==='purpose'){readRecordForm();formData.use=b.dataset.use;render();return;}
      if(a==='edit-record'){let r=records.find(r=>r.id===+b.dataset.id);modal='record-form';formData={...r,...(r.mode==='direct'?{coupon:((M.cents(r.coupon)+M.cents(r.cost))/100).toFixed(2)}:{})};render();return;}
      if(a==='delete-record'){if(b.dataset.confirm==='yes'){records=records.filter(r=>r.id!==formData.id);modal=null;saveRender();}else{b.dataset.confirm='yes';b.textContent='确认删除';}return;}
      if(a==='new-project'||a==='edit-project'){modal='project-form';formData=a==='edit-project'?{...project()}:{name:'',rule:3,target:1,days:3,startDate:M.today(),price:'',sold:'',platform:'闲鱼',feeRate:.6};render();return;}
      if(a==='new-account'||a.startsWith('edit-account:')){modal='account-form';formData=a==='new-account'?{name:'',color:M.nextColor(accounts)}:{...acc(+a.split(':')[1])};render();return;}
      if(a==='edit-plan'){modal='plan';render();return;}
      if(a==='delete-project'){if(confirm('删除项目及其全部记录？此操作无法撤销。')){projects=projects.filter(p=>p.id!==pid);records=records.filter(r=>r.pid!==pid);pid=projects[0]?.id||null;page=pid?'detail':'projects';modal=null;saveRender();}return;}
      if(a==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='采购备份-'+M.today()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
      if(a==='import'){$('#backup-file').click();return;}
      if(a==='color'){formData.name=$('#pp-name').value;formData.color=b.dataset.color;render();}
    });
    function updateFeePreview(){const f=$('[data-form="project"]');if(!f)return;const v=new FormData(f),fee=feeAmount({price:+v.get('price')||0,sold:+v.get('price')>0?+v.get('target')||0:0,feeRate:v.get('feeRate')});$('#pp-fee-output').textContent=fee===null?'—':money(fee);}
    root.addEventListener('input',e=>{if(modal==='project-form'&&['price','target','feeRate'].includes(e.target.name))updateFeePreview();else if(modal==='plan'){const f=$('[data-form="plan"]');const n=Array.from(new FormData(f).entries()).reduce((sum,[,v])=>sum+(Number(v)||0),0);$('#pp-plan-total').textContent=n+' / '+(project().target*project().rule);}else if(modal==='record-form'&&(/^(qty|coupon|cost|override-)/.test(e.target.name||''))){if(e.target.name==='cost')formData.costTouched=true;readRecordForm();syncRecordSave();}});
    root.addEventListener('change',async e=>{if(e.target.id==='backup-file'){const f=e.target.files[0];if(!f)return;try{const data=M.validate(JSON.parse(await f.text()));if(confirm('导入备份将替换本机现有数据，继续？')){localStorage.setItem(storageKey,JSON.stringify(data));({accounts,projects,records,seq,view,channels}=data);storageBlocked=false;storageError='';pid=data.activeProjectId||projects[0]?.id||null;page=pid?'detail':'projects';modal=null;render();}}catch(err){alert('导入失败：'+err.message);}return;}if(modal==='project-form'&&e.target.name==='platform'){const rate=$('#pp-feeRate');rate.value=e.target.value.trim()==='闲鱼'?'0.6':'';updateFeePreview();}else if(modal==='record-form'&&e.target.name==='pid'){readRecordForm();formData.day=1;if(!formData.id&&!formData.costTouched)formData.cost=M.defaultCost(records,formData.pid,formData.mode||'accumulate');render();}else if(modal==='account-form'&&e.target.name==='custom'){formData.name=$('#pp-name').value;formData.color=e.target.value;render();}});
    root.addEventListener('submit',e=>{const f=e.target;if(!f.dataset.form)return;e.preventDefault();let d=new FormData(f);if(storageBlocked){f.querySelector('.error').textContent='请先导入有效备份恢复本机数据';return;}
      if(f.dataset.form==='record'){
        readRecordForm();
        const selected=chosenAccounts(),p=projects.find(p=>p.id===formData.pid),q=formData.id?1:formData.qty;
        const fail=message=>{f.querySelector('.error').textContent=message;};
        if(!selected.length||selected.some(aid=>!acc(aid))){fail('至少选择一个账号');return;}
        if(!p||!Number.isInteger(formData.day)||formData.day<1||formData.day>p.days||!Number.isInteger(q)||q<1||q>30){fail('请选择有效日期及下单次数');return;}
        const sources=chosenChannels(),validAmount=validRecordAmount;
        if(!sources.length||sources.some(x=>typeof x!=='string'||!x.trim()||x.length>24)){fail('至少选择一个有效渠道');return;}
        const batch=sources.map(source=>({source,...channelAmounts(formData,source)}));
        if(batch.some(r=>!validAmount(r.cost)||!validAmount(r.coupon))){fail(formData.mode==='direct'?'请填写有效的原价和实际支付':'请填写有效的红包金额和实际支付');return;}
        if(formData.mode==='direct'&&batch.some(r=>M.cents(r.coupon)<M.cents(r.cost))){fail('原价不能低于实际支付');return;}
        const makeRecord=({source,cost,coupon})=>({pid:p.id,day:formData.day,date:M.dateFor(p.startDate,formData.day),use:formData.use,...(formData.mode==='direct'?{mode:'direct'}:{}),source,cost:M.cents(cost)/100,coupon:(M.cents(coupon)-(formData.mode==='direct'?M.cents(cost):0))/100});
        if(formData.id){const r=makeRecord(batch[0]);records=records.map(x=>x.id===formData.id?{...r,aid:selected[0],id:x.id}:x);}
        else {for(const aid of selected)for(const item of batch)for(let i=0;i<q;i++)records.push({...makeRecord(item),aid,id:seq++});}
        pid=p.id;page='detail';modal=null;saveRender();
      }
      if(f.dataset.form==='project'){const p={...formData,name:d.get('name').trim(),rule:+d.get('rule'),target:+d.get('target'),days:+d.get('days'),startDate:d.get('startDate'),price:+d.get('price')||0,sold:+d.get('price')>0?+d.get('target'):0,platform:d.get('platform').trim(),feeRate:d.get('feeRate')===''?null:+d.get('feeRate')};
        if(!p.name||!p.platform){f.querySelector('.error').textContent='请输入项目名称和销售平台';return;}
        if(p.id&&entries(p.id).length&&(p.rule!==project().rule||p.startDate!==project().startDate)){f.querySelector('.error').textContent='已有记录，不能修改开始日期或攒单规则';return;}
        if(p.id&&entries(p.id).some(r=>r.day>p.days)){f.querySelector('.error').textContent='已有该日期的记录，不能缩短天数';return;}
        if(p.id){const old=project();if(old.rule!==p.rule||old.days!==p.days||old.target!==p.target)p.plan=M.buildPlan(p,accounts);projects=projects.map(x=>x.id===p.id?p:x);}else{p.id=Math.max(...projects.map(x=>x.id),0)+1;p.plan=M.buildPlan(p,accounts);projects.push(p);}pid=p.id;page='detail';modal=null;saveRender();}
      if(f.dataset.form==='account'){const a={...formData,name:d.get('name').trim(),color:d.get('custom')};if(!a.name){f.querySelector('.error').textContent='请输入账号名称';return;}if(accounts.some(x=>x.id!==a.id&&x.name===a.name)){f.querySelector('.error').textContent='账号名称已存在';return;}if(a.id){accounts=accounts.map(x=>x.id===a.id?a:x);}else{a.id=Math.max(...accounts.map(x=>x.id),0)+1;accounts.push(a);}modal='accounts';saveRender();}
      if(f.dataset.form==='plan'){const p=project(),next={};for(const [k,v] of d.entries())next[k]=+v;p.plan=next;showPlan=true;modal=null;saveRender();}
    });
    render();
    if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
  })();
  