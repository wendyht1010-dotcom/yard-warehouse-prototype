'use strict';
const app=document.querySelector('#app'), dialog=document.querySelector('#dialog'), title=document.querySelector('#pageName');
const allowed=['xlsx','xls','csv','doc','docx','jpg','jpeg','png','pdf','rtf','zip','rar','txt','eml'];
const boxes=[{id:'NB-261221000100',no:'NEPU1234561',size:'40HQ',kind:'普货箱',rail:'P623001',release:'DEMO-FX001',pickupPlace:'广州',pickupYard:'广州示例堆场'},{id:'NB-261221000101',no:'NEPU1234562',size:'40HQ',kind:'普货箱',rail:'P623002',release:'DEMO-FX002',pickupPlace:'青岛',pickupYard:'青岛示例堆场'}];
const samples=[{id:'JWLDEMO20260001',work:'RUNDEMO20260001',type:'仓储',business:'出口',services:['仓储','装箱','加固'],warehouse:'阿拉山口仓库',plans:[{bill:'RC20260001',shipper:'示例发货人',name:'机械配件',weight:'1200',volume:'8',count:'20',packing:'纸箱',time:'2026-12-22T10:00'}],req:'请按入仓计划安排作业',boxIds:[0,1],files:[]},{id:'JWLDEMO20260002',work:'RUNDEMO20260002',type:'堆场',business:'进口',services:['提空','重柜进出'],pickup:'TX20260002',pickupTime:'2026-12-23T10:00',req:'',boxIds:[0,1],files:['提箱单示例.pdf']},{id:'JWLDEMO20260003',work:'RUNDEMO20260003',type:'堆场',business:'出口',services:['提空','重柜进出'],pickup:'TX20260003',pickupTime:'2026-12-23T10:00',req:'',boxIds:[0,1],files:['提箱单示例.pdf']}];
const exampleCompany={team:'示例接单团队',department:'示例接单部门',sales:'示例业务员',operator:'示例操作员',company:'示例操作公司',operationDepartment:'示例操作部门',manager:'示例操作负责人',settlement:'示例结算公司',purchase:'示例海外采购'};
samples.forEach(s=>{s.company={...exampleCompany}});
let page='follow',filter='全部', modalReturnPage='follow', orderReturnPage='orders', current=0, detailTab='基本信息', dialogTab='基本信息',serviceTab='堆场', chosen=new Set(), warehouseChosen=new Set(), activeBoxSelection=null, uploaded=[], plans=[{}],formData={};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,cls='')=>`<button type="button" class="btn ${cls}" data-action="${action}">${label}</button>`;
const field=(label,value='',wide='')=>`<div class="field ${wide}"><label>${label}</label><div><input readonly value="${esc(value)}"></div></div>`;
const table=(headers,rows)=>`<div class="tablewrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${headers.length}" class="empty">暂无数据</td></tr>`}</tbody></table></div>`;
const boxTable=(ids,selectable=false,selection=chosen,query='')=>{
  const entries=(selectable?boxes.map((b,index)=>({b,index})):ids.map(index=>({b:boxes[index],index}))).filter(({b})=>b&&(!selectable||b.pickupYard.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  return table([selectable?'选择':'序号','最小单元号','柜号','箱型','箱子类型','放箱号','提箱地点','提箱堆场','车皮号','换装车皮号'],entries.map(({b,index},i)=>`<tr><td>${selectable?`<input type="checkbox" class="box-check" data-index="${index}" ${selection.has(index)?'checked':''}>`:i+1}</td><td>${esc(b.id)}</td><td>${esc(b.no)}</td><td>${esc(b.size)}</td><td>${esc(b.kind)}</td><td>${esc(b.release)}</td><td>${esc(b.pickupPlace)}</td><td>${esc(b.pickupYard)}</td><td>${esc(b.rail)}</td><td>—</td></tr>`));
};
function notify(s){let el=document.querySelector('#toast');el.textContent=s;el.style.display='block';setTimeout(()=>el.style.display='none',2600)}
function navigate(p){page=p;detailTab='基本信息';render()}
function render(){document.querySelectorAll('.sub').forEach(x=>x.classList.toggle('on',x.dataset.page===page));let names={follow:'操作单',orders:'内部委托订单',operations:'内部委托操作单',storageRules:'堆场超期堆存费配置',orderDetail:'内部委托订单详情',operationDetail:'内部委托操作单详情'};title.textContent=names[page]+'　×'; if(page==='follow')renderFollow();else if(page==='orders')renderList(true);else if(page==='operations')renderList(false);else if(page==='storageRules')renderStorageRules();else renderDetail(page==='orderDetail')}
function renderFollow(){app.innerHTML=`<div class="panel"><div class="bar"><b>操作单</b><div>${button('返回列表','demo','light')}</div></div><div class="fields">${field('工作单','RUNDEMO20260001')}${field('业务类型','出口')}${field('所属业务','铁运')}${field('委托人','示例委托人')}</div><div class="head">内部委托</div><div class="toolbar"><div>${button('新增内部委托','new')}</div></div>${table(['序号','委托单号','委托类型','状态','操作'],samples.map((s,i)=>`<tr><td>${i+1}</td><td>${s.id}</td><td>${s.type}</td><td>待接收</td><td><a data-open-history="${i}">查看详情</a></td></tr>`))}</div>`}
// 两类列表各有固定字段；操作单页签只改变筛选条件。
const orderListColumns=['序号','状态','委托单号','订单号','海外采购','工作单','委托人','运输方式','起运站/地/港','目的站/地/港','业务性质','业务类型','境外段服务','业务员','操作员','申请人','拒绝人','接受日期','接受人','申请时间','拒绝时间','拒绝理由','委托类型','操作'];
const operationListColumns=['序号','状态','委托单号','工作单','业务大类','关联单号','境外服务类型','所属业务','委托人','计费量','业务日期','实际订舱箱量/车辆','接单日期','关联单订单状态','完成时间','ETD','ETA','ATD','ATA','订单起运日期(财务)','订单交付日期(财务)','是否确认完成关联','起运站','目的站','航线','接单团队','业务员','操作公司','操作','关联单是否到站','关联单是否发车','完结单','委托类型'];
function listValues(s,i){
  const c=s.company||{}, count=(s.boxIds||[]).length;
  const {atd,ata}=trackingSummary(s);
  return {'状态':'待接收','委托单号':s.id,'订单号':`DEMO2026000${i+1}`,'海外采购':c.purchase||'—','工作单':s.work,'委托人':'示例委托人','运输方式':'铁运','起运站/地/港':'示例起运站','目的站/地/港':'示例目的站','业务性质':s.business,'业务类型':'自营','境外段服务':'—','业务员':c.sales||'—','操作员':c.operator||'—','申请人':'示例用户','拒绝人':'—','接受日期':'—','接受人':'—','申请时间':'2026-12-21 19:28:32','拒绝时间':'—','拒绝理由':'—','委托类型':s.type,'业务大类':'综合物流','关联单号':`DEMO2026000${i+1}`,'境外服务类型':'—','所属业务':'铁运','计费量':'—','业务日期':'2026-12-21','实际订舱箱量/车辆':`${count} 箱 / ${count} 车皮`,'接单日期':'—','关联单订单状态':'—','完成时间':'—','ETD':'2026-12-22','ETA':'2026-12-30','ATD':atd,'ATA':ata,'订单起运日期(财务)':'—','订单交付日期(财务)':'—','是否确认完成关联':'否','起运站':'示例起运站','目的站':'示例目的站','航线':'示例航线','接单团队':c.team||'—','操作公司':c.company||'—','操作':c.operator||'—','关联单是否到站':'否','关联单是否发车':'否','完结单':'—'};
}
function renderList(isOrder){
  const groups=isOrder?['全部','待接收','已接收','已拒绝']:['全部','段服务','端服务','境外清关','仓储','堆场'];
  const columns=isOrder?orderListColumns:operationListColumns;
  const shown=samples.map((s,i)=>({s,i})).filter(({s})=>isOrder?(filter==='全部'||filter==='待接收'):(filter==='全部'||filter===s.type));
  const rows=shown.map(({s,i},j)=>{
    const values=listValues(s,i);
    return `<tr data-row="${i}">${columns.map(column=>{
      if(column==='序号')return `<td>${j+1}</td>`;
      if(column==='委托单号')return `<td><a data-open-${isOrder?'order':'operation'}="${i}">${esc(s.id)}</a></td>`;
      if(isOrder&&column==='操作')return `<td><a data-open-order="${i}">查看详情</a></td>`;
      return `<td>${esc(values[column]??'—')}</td>`;
    }).join('')}</tr>`;
  });
  app.innerHTML=`<div class="panel"><div class="toolbar"><div><input id="query" placeholder="委托单号 / 工作单号"><button class="btn" data-action="search">查询</button><button class="btn light" data-action="reset-search">重置</button></div><div>${button('刷新','refresh','green')}</div></div><div class="tabs">${groups.map(g=>`<button data-filter="${g}" class="${filter===g?'active':''}">${g}</button>`).join('')}</div>${table(columns,rows)}<div class="pagination">共 ${shown.length} 条　 1　 /　 1　　10 条/页</div></div>`;
}
// 配置数据仅保存在当前原型会话，不执行实际计提。
const storageRules=[{yard:'广州示例堆场',currency:'CNY',custom:'否',client:'',start:'2026-12-01',end:'2027-02-28',sizes:[newRuleSize('40HQ')],updatedBy:'示例用户',updatedAt:'2026-12-22 10:00',active:true}];
let selectedRule=null,ruleDraft=null,ruleMode='',ruleSize=0,ruleQuery='';
function ruleCopy(value){return JSON.parse(JSON.stringify(value))}
function newRuleSize(name){return {name,enabled:true,tiers:[{start:'1',end:'',amount:'0'}]}}
function renderStorageRules(){
 const rows=storageRules.map((rule,i)=>({rule,i})).filter(({rule})=>rule.yard.includes(ruleQuery));
 if(!rows.some(({i})=>i===selectedRule))selectedRule=null;
 app.innerHTML=`<div class="panel rule-panel"><div class="toolbar"><div><input id="rule-query" aria-label="堆场" placeholder="请输入堆场" value="${esc(ruleQuery)}">${button('查询','rule-search')}${button('重置','rule-reset','light')}</div><div>${button('刷新','refresh','green')}${button('新增','rule-new')}${button('复制','rule-copy')}${button('修改','rule-edit')}${button('失效','rule-disable','red')}</div></div>${table(['序号','堆场','是否定制','结算币种','柜型','价格有效期','更新人','更新时间','状态'],rows.map(({rule,i},j)=>`<tr data-rule-row="${i}" class="${selectedRule===i?'rule-selected':''}"><td>${j+1}</td><td><button type="button" class="rule-row-button link" aria-pressed="${selectedRule===i}">${esc(rule.yard)}</button></td><td>${esc(rule.custom==='是'?`是：${rule.client}`:'否')}</td><td>${esc(rule.currency)}</td><td>${esc(rule.sizes.map(x=>x.name).join('、'))}</td><td>${esc(rule.start)} ~ ${esc(rule.end)}</td><td>${esc(rule.updatedBy)}</td><td>${esc(rule.updatedAt)}</td><td>${rule.active?'有效':'已失效'}</td></tr>`))}<div class="pagination">共 ${rows.length} 条　 1 / 1</div></div>`;
}
function openRule(mode){
 if(mode!=='new'&&(selectedRule===null||!storageRules[selectedRule])){notify('请先选择一条配置');return}
 ruleMode=mode;ruleSize=0;
 ruleDraft=mode==='new'?{yard:'',currency:'',custom:'否',client:'',start:'',end:'',sizes:[newRuleSize('40HQ')],active:true}:ruleCopy(storageRules[selectedRule]);
 if(mode==='copy')ruleDraft.active=true;
 renderRuleDialog();
}
function ruleTiers(){
 const size=ruleDraft.sizes[ruleSize], rows=size.tiers, disabled=size.enabled?'':'disabled';
 return `<div class="rule-tier"><div class="bar"><b>堆存费</b><label>开启计提 <input type="checkbox" data-rule-enabled="1" ${size.enabled?'checked':''}></label></div>${table(['序号','起始天数（含）','结束天数（含）','金额（每天/柜）','操作'],rows.map((row,i)=>`<tr><td>${i+1}</td><td><input type="number" min="1" aria-label="起始天数" data-rule-tier="tiers" data-tier="${i}" data-key="start" value="${esc(row.start)}" ${disabled}></td><td><input type="number" min="1" aria-label="结束天数" placeholder="${i===rows.length-1?'以上':''}" data-rule-tier="tiers" data-tier="${i}" data-key="end" value="${esc(row.end)}" ${disabled}></td><td><input type="number" min="0" step="any" aria-label="金额" data-rule-tier="tiers" data-tier="${i}" data-key="amount" value="${esc(row.amount)}" ${disabled}></td><td>${i===rows.length-1?`<button type="button" class="rule-row-button link" data-rule-add-tier="tiers" ${disabled}>添加</button>`:''} ${rows.length>1?`<button type="button" class="rule-row-button link" data-rule-delete-tier="tiers" data-tier="${i}" ${disabled}>删除</button>`:''}</td></tr>`))}</div>`;
}
function renderRuleDialog(){
 const d=ruleDraft;
 dialog.innerHTML=`<div class="overlay"><div class="modal rule-modal" role="dialog" aria-modal="true" aria-labelledby="rule-title">
 <div class="modal-title" id="rule-title">堆场超期堆存费配置<button data-action="close" aria-label="关闭">×</button></div>
 <div class="modal-body">
 <div class="fields rule-fields">
 <div class="field"><label for="rule-yard"><span class="required">*</span> 堆场</label><div><input id="rule-yard" data-rule-field="yard" value="${esc(d.yard)}"></div></div>
 <div class="field"><label for="rule-currency"><span class="required">*</span> 币种</label><div><input id="rule-currency" list="rule-currencies" data-rule-field="currency" value="${esc(d.currency)}" placeholder="请选择或输入币种"><datalist id="rule-currencies"><option value="CNY"></option></datalist></div></div>
 <div class="field"><label for="rule-custom"><span class="required">*</span> 是否定制</label><div><select id="rule-custom" data-rule-field="custom"><option ${d.custom==='否'?'selected':''}>否</option><option ${d.custom==='是'?'selected':''}>是</option></select></div></div>
 ${d.custom==='是'?`<div class="field"><label for="rule-client"><span class="required">*</span> 委托人</label><div><input id="rule-client" data-rule-field="client" value="${esc(d.client)}"></div></div>`:''}
 <div class="field rule-period"><label for="rule-start"><span class="required">*</span> 价格有效期</label><div class="rule-dates"><input id="rule-start" type="date" aria-label="有效期开始日期" data-rule-field="start" value="${esc(d.start)}"><span>至</span><input type="date" aria-label="有效期结束日期" data-rule-field="end" value="${esc(d.end)}"></div></div>
 </div>
 <div class="toolbar rule-size-toolbar"><b>柜型</b><div><input id="rule-size-name" aria-label="新增柜型名称" placeholder="请输入柜型">${button('＋ 新增柜型','rule-add-size')}${d.sizes.length>1?button('移除当前柜型','rule-remove-size','light'):''}</div></div>
 <div class="rule-layout"><div class="rule-sizes">${d.sizes.map((item,i)=>`<button type="button" class="${i===ruleSize?'active':''}" aria-pressed="${i===ruleSize}" data-rule-size="${i}">${esc(item.name)}</button>`).join('')}</div><div class="rule-tiers">${ruleTiers()}</div></div>
 <div class="error" id="rule-error" role="alert"></div>
 </div><div class="modal-footer">${button('取消','close','light')}${button('提交','rule-submit')}</div></div></div>`;
}
function addRuleSize(){
 const input=dialog.querySelector('#rule-size-name'), name=input.value.trim();
 if(!name||ruleDraft.sizes.some(x=>x.name.toUpperCase()===name.toUpperCase())){
  dialog.querySelector('#rule-error').textContent=name?'柜型已存在':'请输入柜型';input.focus();return;
 }
 ruleDraft.sizes.push(newRuleSize(name));ruleSize=ruleDraft.sizes.length-1;renderRuleDialog();
}
function removeRuleSize(){
 if(ruleDraft.sizes.length<=1)return;
 ruleDraft.sizes.splice(ruleSize,1);ruleSize=Math.min(ruleSize,ruleDraft.sizes.length-1);renderRuleDialog();
}
function addRuleTier(key){ruleDraft.sizes[ruleSize][key].push({start:'',end:'',amount:''});renderRuleDialog()}
function deleteRuleTier(key,i){ruleDraft.sizes[ruleSize][key].splice(i,1);renderRuleDialog()}
function saveRule(){
 const d=ruleDraft, error=dialog.querySelector('#rule-error');
 if(!d.yard.trim()||!d.currency.trim()||!d.start||!d.end||(d.custom==='是'&&!d.client.trim())){error.textContent='请填写必填字段';return}
 if(d.start>d.end){error.textContent='价格有效期结束日期不能早于开始日期';return}
 for(const size of d.sizes){
  if(!size.enabled)continue;
  const rows=size.tiers;
  for(const [i,row] of rows.entries()){
   const start=Number(row.start), end=Number(row.end), amount=Number(row.amount);
   if(!Number.isSafeInteger(start)||start<1||row.amount===''||!Number.isFinite(amount)||amount<0||
      (row.end===''?i<rows.length-1:!Number.isSafeInteger(end)||end<start)){
    error.textContent=`请检查 ${size.name} 堆存费第 ${i+1} 阶梯的天数和金额`;return;
   }
  }
 }
 d.yard=d.yard.trim();d.currency=d.currency.trim().toUpperCase();d.client=d.custom==='是'?d.client.trim():'';
 d.updatedBy='示例用户';d.updatedAt=new Date().toLocaleString('zh-CN',{hour12:false});
 if(ruleMode==='edit')storageRules[selectedRule]=ruleCopy(d);else{storageRules.unshift(ruleCopy(d));selectedRule=0}
 if(!d.yard.includes(ruleQuery))ruleQuery='';
 dialog.innerHTML='';renderStorageRules();notify('配置已保存至当前原型会话');
}
function disableRule(){
 const rule=storageRules[selectedRule];
 if(!rule){notify('请先选择一条配置');return}
 if(!rule.active){notify('此配置已失效');return}
 rule.active=false;rule.updatedBy='示例用户';rule.updatedAt=new Date().toLocaleString('zh-CN',{hour12:false});
 renderStorageRules();notify('已在当前原型会话中设为失效');
}
app.addEventListener('click',e=>{
 const row=e.target.closest('[data-rule-row]');
 if(page!=='storageRules'||!row)return;
 selectedRule=Number(row.dataset.ruleRow);
 app.querySelectorAll('[data-rule-row]').forEach(item=>{
  item.classList.toggle('rule-selected',item===row);
  item.querySelector('button').setAttribute('aria-pressed',item===row);
 });
});
dialog.addEventListener('click',e=>{
 const button=e.target.closest('[data-rule-size],[data-rule-add-tier],[data-rule-delete-tier],[data-action^="rule-"]');
 if(!button)return;
 if(button.dataset.ruleSize!==undefined){ruleSize=Number(button.dataset.ruleSize);renderRuleDialog()}
 else if(button.dataset.ruleAddTier!==undefined){addRuleTier(button.dataset.ruleAddTier)}
 else if(button.dataset.ruleDeleteTier!==undefined){deleteRuleTier(button.dataset.ruleDeleteTier,Number(button.dataset.tier))}
 else if(button.dataset.action==='rule-remove-size'){removeRuleSize()}
 else if(button.dataset.action==='rule-add-size'){addRuleSize()}
 else if(button.dataset.action==='rule-submit'){saveRule()}
});
function planReadOnly(s){let p=s.plans||[];return `<div class="summary">总毛重：<b>${sum(p,'weight')} KGS</b>总体积：<b>${sum(p,'volume')} CBM</b>件数：<b>${sum(p,'count')}</b></div>`+table(['入仓单号','委托人/发货人','品名','总毛重','总体积','件数','包装种类','预计入仓时间'],p.map(x=>`<tr>${['bill','shipper','name','weight','volume','count','packing','time'].map(k=>`<td>${esc((x[k]||'').replace('T',' '))}</td>`).join('')}</tr>`))}
const sum=(a,k)=>a.reduce((n,x)=>n+(Number(x[k])||0),0).toFixed(2).replace(/\.00$/,'');
// 兼容旧演示数据中分服务填写的要求，避免合并展示时遗漏内容。
function yardRequirement(s){
  const services=s.services||[];
  const pickup=services.includes('提空')?(s.yardReq??s.req??''):'';
  const heavy=services.includes('重柜进出')?(s.heavyReq??s.req??''):'';
  if(pickup&&heavy&&pickup!==heavy)return `提空：${pickup}；重柜进出：${heavy}`;
  return pickup||heavy||'';
}
function supplement(s){if(s.type==='仓储')return `<div class="fields">${field('仓储提供服务',s.services.join('、'),'wide')}${field('仓库',s.warehouse)}${field('其他要求',s.req||'—')}</div><div class="head">入仓计划表</div>${planReadOnly(s)}<div class="head">运单箱列表</div>${boxTable(s.boxIds||[])}`;return `<div class="fields">${field('堆场提供服务',s.services.join('、'))}${s.services.includes('提空')?field('提箱单号',s.pickup||'—')+field('预计提箱时间',(s.pickupTime||'—').replace('T',' ')):''}${field('其他要求',yardRequirement(s)||'—')}</div><div class="head">运单箱列表</div>${boxTable(s.boxIds||[])}`}
function nodeNames(s){if(s.type==='仓储')return ['入库时间','出库时间'];const selected=s.operationServices??s.services;let a=selected.includes('提空'),b=selected.includes('重柜进出');if(a&&b)return s.business==='进口'?['重箱进场时间','重箱出场时间','空箱出场时间']:['空箱出场时间','重箱进场时间','重箱出场时间'];return a?['空箱出场时间']:b?['重箱进场时间','重箱出场时间']:[]}
// 时间节点在当前原型会话中按订单和运单箱分别维护。
function trackingData(s){
  if(!s.tracking){s.tracking={};(s.boxIds||[]).forEach((id,i)=>{s.tracking[id]={};nodeNames(s).forEach((node,j)=>{s.tracking[id][node]=`2026-12-${String(20+j+i).padStart(2,'0')}T10:00`})})}
  return s.tracking;
}
function trackingSummary(s){
  const nodes=nodeNames(s),data=trackingData(s);
  const values=node=>Object.values(data).map(row=>row[node]).filter(Boolean).sort();
  const starts=nodes.length?values(nodes[0]):[],ends=nodes.length?values(nodes[nodes.length-1]):[];
  return {atd:starts.length?starts[0].replace('T',' '):'—',ata:ends.length?ends[ends.length-1].replace('T',' '):'—'};
}
function tracking(s){
  const nodes=nodeNames(s),data=trackingData(s);
  return table(['序号','柜号','箱型','箱子类型','车皮号','换装车皮号',...nodes],(s.boxIds||[]).map((n,i)=>`<tr><td>${i+1}</td><td>${esc(boxes[n].no)}</td><td>${esc(boxes[n].size)}</td><td>${esc(boxes[n].kind)}</td><td>${esc(boxes[n].rail)}</td><td>—</td>${nodes.map(node=>`<td><input type="datetime-local" aria-label="${esc(boxes[n].no+' '+node)}" data-track-box="${n}" data-track-node="${esc(node)}" value="${esc(data[n]?.[node]||'')}"></td>`).join('')}</tr>`));
}

// 订单详情的公共资料和发起委托时填写的信息分别展示。
function orderCompanyField(label,key,required=false,disabled=false){
  const value=(samples[current].company||{})[key]||'';
  return `<div class="field"><label>${required?'<span class="required">* </span>':''}${label}</label><div><input ${disabled?'readonly':`data-company="${key}"`} value="${esc(value)}" ${key==='department'||key==='operationDepartment'?'placeholder="请选择"':''}></div></div>`;
}
function orderBoxTable(ids){
  return table(['序号','最小单元号','柜号','箱型','箱子类型','放箱号','提箱地点','提箱堆场','用箱申请号','车皮号','换装车皮号'],ids.map((n,i)=>{const b=boxes[n];if(!b)return '';return `<tr><td>${i+1}</td><td>${esc(b.id)}</td><td>${esc(b.no)}</td><td>${esc(b.size)}</td><td>${esc(b.kind)}</td><td>${esc(b.release)}</td><td>${esc(b.pickupPlace)}</td><td>${esc(b.pickupYard)}</td><td></td><td>${esc(b.rail)}</td><td>—</td></tr>`}));
}
function orderSupplement(s){
  if(s.type==='仓储')return `<div class="fields">${field('仓库',s.warehouse||'')}${field('其他要求',s.req||'')}</div><div class="toolbar"><b>入仓计划表</b></div>${planReadOnly(s)}`;
  const pickup=(s.services||[]).includes('提空');
  return `<div class="fields">${pickup?field('提箱单号',s.pickup||'')+field('预计提箱时间',(s.pickupTime||'').replace('T',' ')):''}${field('其他要求',yardRequirement(s))}</div>`;
}
function renderOrderDetail(){
  const s=samples[current],services=s.type==='仓储'?['仓储','装箱','掏箱','加固']:['提空','重柜进出'];
  let content;
  if(detailTab==='附件'){
    content=`<div class="toolbar"><div><input placeholder="文件名 / 文件归类"><input placeholder="柜号"></div><div>${button('上传','attachment')}${button('下载','demo')}${button('修改','demo')}${button('删除','demo','red')}</div></div>${table(['序号','文件名','文件归类','上传人','上传时间','文件状态','预览'],(s.files||[]).map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x)}</td><td>提箱单</td><td>演示用户</td><td>2026-12-21</td><td>正常</td><td><a data-action="demo">预览</a></td></tr>`))}`;
  }else{
    content=`<div class="head">基本信息　⌄</div><div class="fields order-fields">${field('委托单号',s.id)}${field('工作单',s.work)}${field('委托人','示例委托人')}${field('所属业务','铁运')}${field('业务性质',s.business)}${field('业务类型','自营')}${field('起运站/地/港','示例起运站')}${field('口岸','阿拉山口')}${field('目的站/地/港','示例目的站')}${field('实际委托箱量/车辆',`${(s.boxIds||[]).length} 箱 / ${(s.boxIds||[]).length} 车皮`)}${field('装箱方式','整箱')}${field('重量KGS','1200')}${field('体积CBM','8')}${field('过磅计费重','1200')}${field('ETD','2026-12-22')}${field('ETA','2026-12-30')}${field('航线','示例航线')}</div><div class="field spaced"><label><span class="required">* 服务</span></label><div>${readChecks(services,s.services||[])}</div></div><div class="head">公司信息　⌄</div><div class="fields order-fields">${orderCompanyField('接单团队','team',true,true)}${orderCompanyField('接单部门','department',false,true)}${orderCompanyField('业务员','sales',true)}${orderCompanyField('操作员','operator',true)}${orderCompanyField('操作公司','company',true)}${orderCompanyField('操作部门','operationDepartment',true)}${orderCompanyField('操作负责人','manager',true)}${orderCompanyField('结算公司','settlement',true)}${orderCompanyField('海外采购','purchase')}</div><div class="head">委托补充信息　⌄</div>${orderSupplement(s)}<div class="head">运单箱列表　⌄</div>${orderBoxTable(s.boxIds||[])}<div class="fields order-meta">${field('申请人','示例用户')}${field('申请时间','2026-12-21 19:28:32')}${field('审核人','')}${field('审核时间','')}</div>`;
  }
  app.innerHTML=`<div class="panel order-detail"><div class="bar"><div></div><b>${esc(s.type)}</b></div><div class="tabs">${['基本信息','附件'].map(t=>`<button data-detail="${t}" class="${detailTab===t?'active':''}">${t}</button>`).join('')}</div>${content}</div><div class="foot">${button('‹ 返回列表','back')}<div>${button('保存','demo')}${button('拒绝委托','demo','red')}${button('接收委托','accept-order')}</div></div>`;
}
function operationInfo(s){
  if(!s.operationInfo){const c=s.company||{};s.operationInfo={etd:'2026-12-22',eta:'2026-12-30',team:c.team||'',department:c.department||'',sales:c.sales||'',company:c.company||'',operationDepartment:c.operationDepartment||'',operator:c.operator||'',manager:c.manager||'',purchase:c.purchase||'',route:'示例航线',transfer:'',note:'',hsCode:'',otherNote:'',terminationTime:'',terminationReason:'',terminationDetail:'',terminationRemark:'',terminatedAt:'',channel:''}}
  return s.operationInfo;
}
function operationField(s,label,key,options={}){
  const value=operationInfo(s)[key]??'', req=options.required?'<span class="required">* </span>':'';
  const control=options.textarea?`<textarea data-operation="${key}" rows="2">${esc(value)}</textarea>`:`<input ${options.readonly?'readonly':`data-operation="${key}"`} ${options.type?`type="${options.type}"`:''} value="${esc(value)}">`;
  return `<div class="field"><label>${req}${label}</label><div>${control}</div></div>`;
}
function operationBoxTable(ids){
  const headers=['序号','最小单元号','箱型','柜号','箱子类型','提箱时间','班期到站日期','放箱号','提箱地点','提箱堆场','封签号一','封签号二','装箱方式','状态','件数','件数单位','毛重','箱皮重'];
  return table(headers,ids.map((id,i)=>{const b=boxes[id];if(!b)return '';return `<tr><td>${i+1}</td><td>${esc(b.id)}</td><td>${esc(b.size)}</td><td>${esc(b.no)}</td><td>${esc(b.kind)}</td><td></td><td></td><td>${esc(b.release)}</td><td>${esc(b.pickupPlace)}</td><td>${esc(b.pickupYard)}</td><td></td><td></td><td>整箱</td><td></td><td></td><td></td><td></td><td></td></tr>`}));
}
function renderOperationDetail(){
  const s=samples[current], nodes=nodeNames(s), stats=trackingSummary(s), count=(s.boxIds||[]).length, company=s.company||{};
  const serviceOptions=s.type==='仓储'?['仓储','装箱','掏箱','加固']:['提空','重柜进出'];
  let content='';
  if(detailTab==='基本信息'){
    content=`<div class="op-services"><div class="checks">${serviceOptions.map(service=>`<label><input type="checkbox" data-operation-service="1" value="${esc(service)}" ${(s.operationServices??s.services??[]).includes(service)?'checked':''}> ${esc(service)}</label>`).join('')}</div></div><div class="fields op-info-fields">${operationField(s,'ETD','etd',{required:true,type:'date'})}${operationField(s,'接单团队','team',{required:true})}${field('起运站','示例起运站')}${operationField(s,'ETA','eta',{required:true,type:'date'})}${operationField(s,'接单部门','department',{required:true})}${field('目的站','示例目的站')}${field('结算公司',company.settlement||'')}${operationField(s,'业务员','sales',{required:true})}${operationField(s,'航线','route')}${field('实际发车',stats.atd==='—'?'':stats.atd)}${operationField(s,'操作公司','company')}${operationField(s,'中转站','transfer')}${field('到站日期',stats.ata==='—'?'':stats.ata)}${field('预计订舱箱量',`${count} 箱 / ${count} 车皮`)}${field('实际订舱箱量',`${count} 箱 / ${count} 车皮`)}${operationField(s,'操作部门','operationDepartment',{required:true})}${operationField(s,'操作员','operator',{required:true})}${operationField(s,'操作负责人','manager',{required:true})}${operationField(s,'海外采购','purchase')}${operationField(s,'业务备注','note',{textarea:true})}${operationField(s,'海关编码（HSCode）','hsCode',{textarea:true})}${operationField(s,'其他备注','otherNote',{textarea:true})}</div><div class="head">运单箱列表　⌄</div><div class="toolbar"><div></div><div><button class="btn" disabled>加入</button><button class="btn red" disabled>移除</button></div></div>${operationBoxTable(s.boxIds||[])}`;
  }else if(detailTab==='跟踪信息')content=tracking(s);
  else if(detailTab==='委托补充信息')content=supplement(s);
  else if(detailTab==='附件')content=`<div class="toolbar"><div><input placeholder="文件名 / 文件归类"><input placeholder="柜号"></div><div>${button('上传','attachment')}${button('下载','demo')}${button('修改','demo')}${button('删除','demo','red')}</div></div>${table(['序号','文件名','文件归类','上传人','上传时间','文件状态','预览'],(s.files||[]).map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x)}</td><td>提箱单</td><td>演示用户</td><td>2026-12-21</td><td>正常</td><td><a data-action="demo">预览</a></td></tr>`))}`;
  else content=`<div class="toolbar"><div><input placeholder="变更申请单号">${button('查询','demo')}</div></div>${table(['序号','变更申请单号','状态','创建人','创建时间'],[])}`;
  const tabs=['基本信息','跟踪信息','委托补充信息','附件','变更记录'];
  app.innerHTML=`<div class="panel operation-detail"><div class="bar"><div></div><div>${button('已知悉','demo','orange')}${button('↻','refresh','green')}${button('订单终止','demo')}${button('订单取消','demo')}${button('费用','demo')}${button('完结单','demo')}${button('异常工单 ﹀','demo')}</div></div><div class="fields operation-top">${field('委托单号',s.id)}${field('工作号',s.work)}${field('业务大类','综合物流')}${field('业务类型',`自营 / ${s.business}`)}${field('委托人','示例委托人')}${field('业务日期','2026-12-21')}${field('业务状态','待接收')}${operationField(s,'订单终止时间','terminationTime',{type:'datetime-local'})}${operationField(s,'终止/取消原因','terminationReason')}${operationField(s,'原因明细','terminationDetail',{textarea:true})}${operationField(s,'终止/取消备注','terminationRemark',{textarea:true})}${field('终止创建时间','')}${field('实际账期','')}${field('境外服务类型',s.type)}${operationField(s,'订单渠道','channel')}${field('所属业务','铁运')}<div class="field"><label>ATD</label><div><input readonly data-stat="atd" value="${esc(stats.atd)}"></div></div><div class="field"><label>ATA</label><div><input readonly data-stat="ata" value="${esc(stats.ata)}"></div></div>${field('订单起运日期（财务）','')}${field('订单交付日期（财务）','')}${field('完成时间','')}${field('关联单号','DEMO20260001')}${field('完成关联日期','')}${field('关联单所属业务','铁运')}</div></div><div class="panel operation-content"><div class="tabs">${tabs.map(t=>`<button data-detail="${t}" class="${detailTab===t?'active':''}">${t}</button>`).join('')}</div>${content}</div><div class="foot">${button('‹ 返回列表','back')}<div>${button('保存','save-operation')}${button('放弃','back','red')}</div></div>`;
}
function renderDetail(isOrder){if(isOrder)renderOrderDetail();else renderOperationDetail()}

let historyIndex=0, historyTab='基本信息';
function readChecks(items,selected){return `<div class="checks">${items.map(x=>`<label><input type="checkbox" disabled ${selected.includes(x)?'checked':''}> ${esc(x)}</label>`).join('')}</div>`}
function openHistory(i){historyIndex=i;historyTab='基本信息';renderHistory()}
function renderHistory(){
  const s=samples[historyIndex];
  let content='';
  if(historyTab==='附件'){
    content=`<div class="toolbar"><b>附件</b></div>${table(['序号','文件名','文件归类'],(s.files||[]).map((name,i)=>`<tr><td>${i+1}</td><td>${esc(name)}</td><td>提箱单</td></tr>`))}`;
  }else{
    let details='';
    if(s.type==='堆场'){
      const y=s.services||[];
      details=`<div class="field"><label>堆场提供服务</label><div>${readChecks(['提空','重柜进出'],y)}</div></div><div class="fields">${field('实际委托箱量/车辆',`${(s.boxIds||[]).length} 箱 / ${(s.boxIds||[]).length} 车皮`)}${y.includes('提空')?field('提箱单号',s.pickup||'')+field('预计提箱时间',(s.pickupTime||'').replace('T',' ')):''}${field('其他要求',yardRequirement(s))}</div><div class="toolbar"><b>运单箱列表</b></div>${boxTable(s.boxIds||[])}`;
    }else{
      details=`<div class="field"><label>仓储提供服务</label><div>${readChecks(['仓储','装箱','掏箱','加固'],s.services||[])}</div></div><div class="fields">${field('仓库',s.warehouse||'')}${field('其他要求',s.req||'')}</div><div class="toolbar"><b>入仓计划表</b></div>${planReadOnly(s)}<div class="toolbar"><b>运单箱列表</b></div>${boxTable(s.boxIds||[])}`;
    }
    content=`<div class="fields">${field('委托号',s.id)}${field('工作单',s.work)}${field('委托人','示例委托人')}${field('所属业务','铁运')}${field('业务性质','自营')}${field('业务类型',s.business)}${field('起运站/地港','示例起运站')}${field('口岸','阿拉山口')}${field('目的站/地港','示例目的站')}${field('装箱方式','整箱')}${field('重量 KGS','1200')}${field('体积 CBM','8')}${field('过磅计费重','1200')}${field('ETD','2026-12-22')}${field('ETA','2026-12-30')}${field('航线','示例航线')}</div><div class="head"></div><div class="field"><label>委托类型</label><div>${readChecks(['堆场','仓储','段服务','端服务','境外清关'],[s.type])}</div></div><div class="tabs spaced"><button type="button" class="active">${esc(s.type)}</button></div><div class="panel">${details}</div>`;
  }
  dialog.innerHTML=`<div class="overlay"><div class="modal"><div class="modal-title">内部委托单详情<button data-action="close" aria-label="关闭">×</button></div><div class="modal-body"><div class="tabs">${['基本信息','附件'].map(x=>`<button type="button" data-history-tab="${x}" class="${historyTab===x?'active':''}">${x}</button>`).join('')}</div>${content}</div><div class="modal-footer">${button('关闭','close','light')}</div></div></div>`;
}
function newModal(){modalReturnPage=page;dialogTab='基本信息';serviceTab='堆场';chosen=new Set();warehouseChosen=new Set();activeBoxSelection=null;uploaded=[];plans=[{}];formData={types:[],yard:[],warehouseServices:['仓储'],warehouse:'',pickup:'',pickupTime:'',yardReq:'',heavyReq:'',warehouseReq:''};renderModal()}
function checks(items,key){return `<div class="checks">${items.map(x=>`<label><input type="checkbox" data-check="${key}" value="${x}" ${(formData[key]||[]).includes(x)?'checked':''}> ${x}</label>`).join('')}</div>`}
function inputField(label,key,required=false,type='text'){return `<div class="field"><label>${required?'<span class="required">*</span> ':''}${label}</label><div><input type="${type}" data-form="${key}" value="${esc(formData[key]||'')}"><div class="error" data-error="${key}"></div></div></div>`}
function plansEditor(){let headers=['入仓单号','委托人/发货人','品名','总毛重','总体积','件数','包装种类','预计入仓时间','操作'],keys=['bill','shipper','name','weight','volume','count','packing','time'];return `<div class="toolbar"><b>入仓计划表 <span class="required">*</span></b><div>${button('新增行','add-plan')}</div></div><div class="summary" id="planTotals">总毛重：<b>${sum(plans,'weight')} KGS</b>总体积：<b>${sum(plans,'volume')} CBM</b>件数：<b>${sum(plans,'count')}</b></div>`+table(headers,plans.map((p,i)=>`<tr>${keys.map(k=>`<td><input data-plan="${i}" data-key="${k}" type="${k==='time'?'datetime-local':['weight','volume','count'].includes(k)?'number':'text'}" value="${esc(p[k]||'')}"></td>`).join('')}<td><a data-delete-plan="${i}">删除</a></td></tr>`))+`<div class="error" data-error="plans"></div>`}
function renderModal(){let types=formData.types, content='';if(dialogTab==='附件'){content=`<div class="toolbar"><b>附件</b><label class="btn">上传文件<input type="file" id="fileInput" hidden multiple></label></div><p>支持 xlsx、xls、csv、doc、docx、jpg、jpeg、png、pdf、rtf、zip、rar、txt、eml，单文件不超过 100MB</p><div class="error" data-error="file"></div>${table(['序号','文件名','文件归类','操作'],uploaded.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x)}</td><td>提箱单</td><td><a data-delete-file="${i}">删除</a></td></tr>`))}`}
else {let service=types.includes(serviceTab)?serviceTab:types.find(x=>x==='堆场'||x==='仓储');if(service)serviceTab=service;let detail='';if(serviceTab==='堆场'&&types.includes('堆场')){let y=formData.yard;detail=`<div class="field"><label><span class="required">*</span> 堆场提供服务</label><div>${checks(['提空','重柜进出'],'yard')}<div class="error" data-error="yard"></div></div></div>${y.length?`<div class="fields">${field('实际委托箱量/车辆',`${chosen.size} 箱 / ${chosen.size} 车皮`)}${y.includes('提空')?inputField('提箱单号','pickup',true)+inputField('预计提箱时间','pickupTime',true,'datetime-local'):''}${inputField('其他要求','yardReq')}</div><div class="toolbar"><b>运单箱列表 <span class="required">*</span></b><div>${button('加入','select-box')}${button('移除','remove-box','red')}</div></div>${boxTable([...chosen])}<div class="error" data-error="boxes"></div>${y.includes('提空')?`<div class="spaced"><label class="btn">上传提箱单<input type="file" id="fileInput" hidden multiple></label>　${uploaded.map(esc).join('、')||'未上传'}</div><div class="error" data-error="file"></div>`:''}`:''}`}
else if(serviceTab==='仓储'&&types.includes('仓储'))detail=`<div class="field"><label><span class="required">*</span> 仓储提供服务</label><div>${checks(['仓储','装箱','掏箱','加固'],'warehouseServices')}<div class="error" data-error="warehouseServices"></div></div></div><div class="fields"><div class="field"><label><span class="required">*</span> 仓库</label><div><select data-form="warehouse"><option value="">请选择</option>${['阿拉山口仓库','四川大洋仓库','西安大洋仓库','郑州保税仓','霍尔果斯边境仓','喀什边境仓'].map(x=>`<option ${formData.warehouse===x?'selected':''}>${x}</option>`).join('')}</select><div class="error" data-error="warehouse"></div></div></div>${inputField('其他要求','warehouseReq')}</div>${plansEditor()}<div class="toolbar"><b>运单箱列表</b><div>${button('加入','select-warehouse-box')}${button('移除','remove-warehouse-box','red')}</div></div>${boxTable([...warehouseChosen])}`;
content=`<div class="fields">${field('委托号','提交后生成')}${field('工作单','RUNDEMO20260001')}${field('委托人','示例委托人')}${field('所属业务','铁运')}${field('业务性质','自营')}${field('业务类型','出口')}${field('起运站/地港','示例起运站')}${field('口岸','阿拉山口')}${field('目的站/地港','示例目的站')}${field('装箱方式','整箱')}${field('重量 KGS','1200')}${field('体积 CBM','8')}${field('过磅计费重','1200')}${field('ETD','2026-12-22')}${field('ETA','2026-12-30')}${field('航线','示例航线')}</div><div class="head"></div><div class="field"><label><span class="required">*</span> 委托类型</label><div>${checks(['堆场','仓储','段服务','端服务','境外清关'],'types')}<div class="error" data-error="types"></div></div></div>${types.some(x=>['堆场','仓储'].includes(x))?`<div class="tabs spaced">${types.filter(x=>['堆场','仓储'].includes(x)).map(x=>`<button data-service-tab="${x}" class="${serviceTab===x?'active':''}">${x}</button>`).join('')}</div><div class="panel">${detail}</div>`:''}`}
dialog.innerHTML=`<div class="overlay"><div class="modal"><div class="modal-title">新建内部委托单<button data-action="close">×</button></div><div class="modal-body"><div class="tabs"><button data-dialog-tab="基本信息" class="${dialogTab==='基本信息'?'active':''}">基本信息</button><button data-dialog-tab="附件" class="${dialogTab==='附件'?'active':''}">附件</button></div>${content}</div><div class="modal-footer">${button('放弃','close','orange')}${button('暂存','draft','red')}${button('提交委托','submit')}</div></div></div>`}
function renderBoxChooser(query=''){
  const nested=dialog.querySelector('.nested');
  nested.innerHTML=`<div class="modal small"><div class="modal-title">关联柜号<button data-action="close-nested">×</button></div><div class="modal-body"><div class="toolbar"><div><label for="box-yard-query">提箱堆场</label><input id="box-yard-query" placeholder="请输入提箱堆场" value="${esc(query)}">${button('查询','box-search')}${button('重置','box-reset','light')}</div></div>${boxTable([],true,activeBoxSelection,query)}</div><div class="modal-footer">${button('取消','close-nested','orange')}${button('保存','save-box')}</div></div>`;
}
function chooseBoxes(selection=chosen){activeBoxSelection=new Set(selection);const el=document.createElement('div');el.className='overlay nested';dialog.append(el);renderBoxChooser()}
function showErrors(errors){dialogTab='基本信息';if(errors.some(e=>['yard','pickup','pickupTime','boxes','file'].includes(e[0])))serviceTab='堆场';else if(errors.some(e=>['warehouse','warehouseServices','plans'].includes(e[0])))serviceTab='仓储';renderModal();errors.forEach(([k,msg])=>{let e=dialog.querySelector(`[data-error="${k}"]`);if(e)e.textContent=msg;let input=dialog.querySelector(`[data-form="${k}"]`);if(input)input.classList.add('invalid')});notify('请完善必填信息')}
function submit(){let e=[],t=formData.types;if(!t.length)e.push(['types','请选择委托类型']);if(t.some(x=>!['堆场','仓储'].includes(x)))e.push(['types','原型仅演示堆场与仓储服务']);if(t.includes('堆场')){if(!formData.yard.length)e.push(['yard','请选择堆场提供服务']);if(formData.yard.length&&!chosen.size)e.push(['boxes','请选择至少一条运单箱']);if(formData.yard.includes('提空')){if(!formData.pickup.trim())e.push(['pickup','请输入提箱单号']);if(!formData.pickupTime)e.push(['pickupTime','请选择预计提箱时间']);if(!uploaded.length)e.push(['file','请上传提箱单'])}}if(t.includes('仓储')){if(!formData.warehouseServices.length)e.push(['warehouseServices','请选择仓储提供服务']);if(!formData.warehouse)e.push(['warehouse','请选择仓库']);if(!plans.length||plans.some(p=>['bill','shipper','name','weight','volume','count','packing','time'].some(k=>String(p[k]??'').trim()==='')))e.push(['plans','请填写入仓计划全部必填项'])}if(e.length){showErrors(e);return}for(const type of t){samples.unshift({company:{...exampleCompany},id:'JWLDEMO'+Date.now().toString().slice(-8),work:'RUNDEMO20260001',type,business:'出口',services:[...(type==='堆场'?formData.yard:formData.warehouseServices)],warehouse:formData.warehouse,plans:plans.map(p=>({...p})),pickup:formData.pickup,pickupTime:formData.pickupTime,req:type==='堆场'?formData.yardReq:formData.warehouseReq,yardReq:formData.yardReq,heavyReq:formData.yardReq,boxIds:type==='堆场'?[...chosen]:[...warehouseChosen],files:[...uploaded]})}dialog.innerHTML='';current=0;notify('演示提交完成，未连接业务系统');navigate(modalReturnPage)}
document.addEventListener('click',e=>{let x=e.target.closest('button,a');if(!x)return;if(x.dataset.page){filter='全部';navigate(x.dataset.page);return}if(x.dataset.openHistory!==undefined){openHistory(Number(x.dataset.openHistory));return}if(x.dataset.historyTab){historyTab=x.dataset.historyTab;renderHistory();return}if(x.dataset.openOrder!==undefined){orderReturnPage=page;current=Number(x.dataset.openOrder);navigate('orderDetail');return}if(x.dataset.openOperation!==undefined){current=Number(x.dataset.openOperation);navigate('operationDetail');return}if(x.dataset.filter){filter=x.dataset.filter;render();return}if(x.dataset.detail){detailTab=x.dataset.detail;render();return}if(x.dataset.dialogTab){dialogTab=x.dataset.dialogTab;renderModal();return}if(x.dataset.serviceTab){serviceTab=x.dataset.serviceTab;renderModal();return}if(x.dataset.deletePlan!==undefined){plans.splice(Number(x.dataset.deletePlan),1);renderModal();return}if(x.dataset.deleteFile!==undefined){uploaded.splice(Number(x.dataset.deleteFile),1);renderModal();return}
 switch(x.dataset.action){
  case 'rule-new':openRule('new');break;
  case 'rule-copy':openRule('copy');break;
  case 'rule-edit':openRule('edit');break;
  case 'rule-disable':disableRule();break;
  case 'rule-search':searchStorageRules();break;
  case 'rule-reset':ruleQuery='';renderStorageRules();break;
  case 'new':newModal();break;case 'close':dialog.innerHTML='';break;case 'draft':notify('暂存为演示操作，未保存至系统');break;case 'submit':submit();break;case 'add-plan':plans.push({});renderModal();break;case 'select-box':chooseBoxes(chosen);break;case 'select-warehouse-box':chooseBoxes(warehouseChosen);break;case 'box-search':renderBoxChooser(dialog.querySelector('#box-yard-query').value);break;case 'box-reset':renderBoxChooser();break;case 'close-nested':dialog.querySelector('.nested')?.remove();break;case 'save-box':if(serviceTab==='仓储')warehouseChosen=new Set(activeBoxSelection);else chosen=new Set(activeBoxSelection);activeBoxSelection=null;dialog.querySelector('.nested')?.remove();renderModal();break;case 'remove-box':chosen.clear();renderModal();break;case 'remove-warehouse-box':warehouseChosen.clear();renderModal();break;case 'save-operation':notify('已在当前原型会话中保存，未连接业务系统');break;case 'accept-order':notify('接收委托为演示操作，未连接业务系统');navigate(orderReturnPage);break;case 'back':if(page==='orderDetail')navigate(orderReturnPage);else{filter='全部';navigate('operations')}break;case 'attachment':notify('演示页面未连接附件服务');break;case 'demo':notify('该操作仅作展示，未连接业务系统');break;case 'refresh':render();break;case 'search':{let q=(document.querySelector('#query')?.value||'').trim();document.querySelectorAll('[data-row]').forEach(r=>r.hidden=!r.textContent.includes(q));break}case 'reset-search':render();break
 }});
function searchStorageRules(){ruleQuery=app.querySelector('#rule-query').value.trim();renderStorageRules()}
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing)return;
 if(e.target.id==='box-yard-query'){e.preventDefault();renderBoxChooser(e.target.value)}
 if(e.target.id==='rule-query'){e.preventDefault();searchStorageRules();app.querySelector('#rule-query').focus()}
 if(e.target.id==='rule-size-name'){e.preventDefault();addRuleSize();dialog.querySelector('#rule-size-name').focus()}
});
document.addEventListener('input',e=>{let x=e.target;if(x.dataset.ruleField)ruleDraft[x.dataset.ruleField]=x.value;if(x.dataset.ruleTier){ruleDraft.sizes[ruleSize][x.dataset.ruleTier][Number(x.dataset.tier)][x.dataset.key]=x.value}if(x.dataset.operation){operationInfo(samples[current])[x.dataset.operation]=x.value}if(x.dataset.trackBox!==undefined){let data=trackingData(samples[current]);data[x.dataset.trackBox]??={};data[x.dataset.trackBox][x.dataset.trackNode]=x.value;let stats=trackingSummary(samples[current]);document.querySelectorAll('[data-stat]').forEach(el=>el.value=stats[el.dataset.stat])}if(x.dataset.company){samples[current].company??={};samples[current].company[x.dataset.company]=x.value}if(x.dataset.form)formData[x.dataset.form]=x.value;if(x.dataset.plan!==undefined){plans[Number(x.dataset.plan)][x.dataset.key]=x.value;let t=document.querySelector('#planTotals');if(t)t.innerHTML=`总毛重：<b>${sum(plans,'weight')} KGS</b>总体积：<b>${sum(plans,'volume')} CBM</b>件数：<b>${sum(plans,'count')}</b>`}});
document.addEventListener('change',e=>{let x=e.target;
 if(x.dataset.ruleField){
  ruleDraft[x.dataset.ruleField]=x.value;
  if(x.dataset.ruleField==='custom'){
   renderRuleDialog();
   dialog.querySelector('#rule-custom').focus();
  }
  return;
 }
 if(x.dataset.ruleEnabled){
  ruleDraft.sizes[ruleSize].enabled=x.checked;
  dialog.querySelectorAll('[data-rule-tier="tiers"],[data-rule-add-tier="tiers"],[data-rule-delete-tier="tiers"]').forEach(el=>el.disabled=!x.checked);
  return;
 }
 if(x.dataset.operationService){const s=samples[current],selected=s.operationServices??=[...(s.services||[])];if(x.checked&&!selected.includes(x.value))selected.push(x.value);if(!x.checked)s.operationServices=selected.filter(service=>service!==x.value);renderOperationDetail();return}if(x.dataset.check){let a=formData[x.dataset.check];if(x.checked&&!a.includes(x.value))a.push(x.value);if(!x.checked)formData[x.dataset.check]=a.filter(v=>v!==x.value);if(x.dataset.check==='types'&&x.checked&&['堆场','仓储'].includes(x.value))serviceTab=x.value;renderModal()}else if(x.classList.contains('box-check')){let i=Number(x.dataset.index);if(x.checked)activeBoxSelection.add(i);else activeBoxSelection.delete(i)}else if(x.id==='fileInput'){let failed=[];for(const f of x.files){let ext=f.name.split('.').pop().toLowerCase();if(!allowed.includes(ext))failed.push(`${f.name}：文件格式不支持`);else if(f.size>100*1024*1024)failed.push(`${f.name}：超过 100MB`);else uploaded.push(f.name)}renderModal();if(failed.length){let el=dialog.querySelector('[data-error="file"]');if(el)el.textContent=failed.join('；');notify('部分文件未通过校验')}}});
render();
