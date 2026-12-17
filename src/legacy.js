
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const day=o=>{const d=new Date();d.setDate(d.getDate()+o);return ds(d)};
const today=day(0);
let reportFrom=day(-29),reportTo=today;
const inr=n=>'₹'+Math.round(Number(n)||0).toLocaleString('en-IN');
const nowTs=()=>{const d=new Date();return ds(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const STAGES=['New','Contacted','Meeting','Demo','Proposal','Negotiation','Won','Lost'];
const ROLES={Admin:'Admin',Sales:'Sales staff',Telecaller:'Telecaller',Channel:'Channel partner (reseller)',Distributor:'Distributor',Freelancer:'Freelancer',School:'School login'};
const PARTNER=['Channel','Distributor','Freelancer'];
const PERMS=[['addLeads','Add leads'],['allLeads','See all leads'],['assign','Assign leads'],['quotes','Make quotations'],['approve','Approve discounts'],['invoices','Invoices & payments'],['reports','Reports & log'],['catalog','Catalog & pricing'],['team','Team & partners']];
const P=(...k)=>Object.fromEntries(PERMS.map(([x])=>[x,k.includes(x)]));
const SEED=()=>({v:3,
 products:[
  {id:'p1',name:'CATALYST – IIT/NEET Foundation',grades:'6-10',price:2400,active:true},
  {id:'p2',name:'IGNITE – Olympiad Foundation',grades:'3-8',price:1500,active:true},
  {id:'p3',name:'APEX – JEE/NEET Integrated',grades:'9-10',price:3600,active:true}],
 services:[
  {id:'s1',name:'Printed books & workbooks',basis:'student',cost:900,on:true},
  {id:'s2',name:'Recorded video lessons',basis:'student',cost:400,on:true},
  {id:'s3',name:'Teacher training camp',basis:'school',cost:25000,on:true},
  {id:'s4',name:'Academic audit (2 visits)',basis:'school',cost:18000,on:true}],
 tiers:[{min:0,pct:0},{min:300,pct:5},{min:600,pct:8},{min:1000,pct:12}],
 specials:[{id:'d1',name:'Early-bird (before March)',pct:5,approval:false},{id:'d2',name:'Referral from partner school',pct:3,approval:false},{id:'d3',name:'Special management discount',pct:10,approval:true}],
 sched:[{label:'On MoU signing',pct:40,days:0},{label:'Second instalment',pct:30,days:60},{label:'Final instalment',pct:30,days:120}],
 rel:[{name:'MoU signed',cond:'won',share:25},{name:'50% fee collected',cond:'c50',share:25},{name:'100% fee collected',cond:'c100',share:30},{name:'Programme delivered',cond:'delivered',share:20}],
 releaseDay:10,
 users:[
  {id:'u1',name:'Krishna Sir',role:'Admin',phone:'',rate:0,active:true,perms:P(...PERMS.map(p=>p[0]))},
  {id:'u2',name:'Ravi Kumar',role:'Sales',phone:'98480 10001',rate:3,active:true,perms:P('addLeads','quotes','invoices')},
  {id:'u3',name:'Sneha Rao',role:'Sales',phone:'98480 10002',rate:3,active:true,perms:P('addLeads','quotes','invoices','reports')},
  {id:'u4',name:'Priya (calling)',role:'Telecaller',phone:'98480 10003',rate:0.5,active:true,perms:P('addLeads')},
  {id:'u5',name:'EduReach Resellers',role:'Channel',phone:'90000 20001',rate:10,active:true,perms:P('addLeads','quotes')},
  {id:'u6',name:'Deccan Edu Distributors',role:'Distributor',phone:'90000 20002',rate:15,active:true,perms:P('addLeads','quotes')},
  {id:'u7',name:'Vijay (freelancer)',role:'Freelancer',phone:'90000 20003',rate:7,active:true,perms:P('addLeads')},
  {id:'u8',name:'Sri Vidya School',role:'School',phone:'',rate:0,active:true,lead:'l1',perms:P()}],
 leads:[
  {id:'l1',school:'Sri Vidya School',city:'Hyderabad',person:'Mrs. Lakshmi',prole:'Principal',phone:'98480 11223',strength:820,source:'Principals\' meet',stage:'Won',to:'u2',by:'u1',created:day(-70),delivered:false},
  {id:'l2',school:'Greenfield High',city:'Warangal',person:'Mr. Prasad',prole:'Owner',phone:'99890 44556',strength:640,source:'Channel partner',stage:'Negotiation',to:'u5',by:'u5',created:day(-30)},
  {id:'l3',school:'Little Scholars',city:'Vijayawada',person:'Ms. Anitha',prole:'Correspondent',phone:'90000 77881',strength:450,source:'Cold call',stage:'Proposal',to:'u3',by:'u4',created:day(-21)},
  {id:'l4',school:'Bharathi Vidyalaya',city:'Guntur',person:'Mr. Rao',prole:'Director',phone:'94400 33221',strength:1100,source:'Distributor',stage:'Demo',to:'u6',by:'u6',created:day(-14)},
  {id:'l5',school:'Oakridge Junior',city:'Karimnagar',person:'Mrs. Reddy',prole:'Principal',phone:'97010 66554',strength:380,source:'Freelancer',stage:'Meeting',to:'u7',by:'u7',created:day(-9)},
  {id:'l6',school:'Vignan Public School',city:'Khammam',person:'Mr. Srinivas',prole:'Owner',phone:'98481 23456',strength:1250,source:'Cold call',stage:'Contacted',to:'u2',by:'u4',created:day(-5)},
  {id:'l7',school:'Sunrise Model School',city:'Nalgonda',person:'Mrs. Padma',prole:'Principal',phone:'99482 34567',strength:600,source:'Website',stage:'New',to:'u4',by:'u4',created:day(-1)},
  {id:'l8',school:'Harvest International',city:'Hyderabad',person:'Mr. Kumar',prole:'Director',phone:'96184 67890',strength:2100,source:'Exhibition',stage:'Lost',to:'u3',by:'u1',created:day(-40)}],
 fu:[
  {id:'f1',lead:'l1',by:'u2',type:'Visit',due:day(0),note:'Term-2 academic audit visit',done:false,out:''},
  {id:'f2',lead:'l3',by:'u3',type:'Call',due:day(-2),note:'Chase decision on proposal v1',done:false,out:''},
  {id:'f3',lead:'l2',by:'u5',type:'Meeting',due:day(1),note:'Final pricing meeting with owner',done:false,out:''},
  {id:'f4',lead:'l6',by:'u2',type:'Visit',due:day(0),note:'Demo class for Grade 8',done:false,out:''},
  {id:'f5',lead:'l7',by:'u4',type:'Call',due:day(0),note:'First intro call',done:false,out:''},
  {id:'f6',lead:'l4',by:'u6',type:'WhatsApp',due:day(-1),note:'Send demo recording',done:true,out:'Sent; principal liked it',doneOn:day(-1)},
  {id:'f7',lead:'l5',by:'u7',type:'Call',due:day(-3),note:'Fix meeting date',done:true,out:'Meeting on Friday',doneOn:day(-3)}],
 quotes:[{id:'q1',lead:'l1',ver:1,date:day(-60),rows:[{p:'p1',grade:'6',n:160},{p:'p1',grade:'7',n:170},{p:'p1',grade:'8',n:170},{p:'p3',grade:'9',n:160},{p:'p3',grade:'10',n:160}],svc:['s1','s3'],special:'d1',status:'Accepted'}],
 inv:[],pays:[],released:{},
 log:[]});
let S,view='dash',open=null,q='',currentUserId='u1',accounts=[],teamSchools=[],profile={email:'',name:'',phone:'',avatarDataUrl:''},profileMessage='';
const hot=window.claude?.hot;
const me=()=>S.users.find(u=>u.id===currentUserId)||S.users[0];
const can=k=>!!me().perms[k];
const uName=id=>S.users.find(u=>u.id===id)?.name||'—';
const phoneDigits=phone=>String(phone||'').replace(/\D/g,'');
function contactActions(phone){
 const digits=phoneDigits(phone);if(!digits)return '';
 const wa=digits.length===10?'91'+digits:digits;
 const message=encodeURIComponent('Hello, following up from SPECTROPY regarding your school programme.');
 return `<div class="contact-actions" aria-label="Contact actions"><a href="tel:${digits}" aria-label="Call ${esc(phone)}">Call</a><a href="https://wa.me/${wa}?text=${message}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp ${esc(phone)}">WhatsApp</a><a href="sms:${digits}?body=${message}" aria-label="Send SMS to ${esc(phone)}">SMS</a></div>`;
}
const L=id=>S.leads.find(l=>l.id===id);
const log=(a)=>S.log.unshift({ts:nowTs(),u:me().id,a});
const isPartner=u=>PARTNER.includes(u.role);

/* ---- pricing ---- */
function calcQ(qt){let n=0,base=0;const lines=[];
 for(const r of qt.rows){const p=S.products.find(x=>x.id===r.p);if(!p)continue;const v=p.price*(+r.n||0);n+=+r.n||0;base+=v;lines.push([`${p.name} · Grade ${r.grade}`,`${r.n} × ${inr(p.price)}`,v])}
 for(const id of qt.svc){const s=S.services.find(x=>x.id===id);if(!s)continue;const v=s.basis==='student'?s.cost*n:s.cost;base+=v;lines.push([s.name,s.basis==='student'?`${n} × ${inr(s.cost)}`:'per school',v])}
 const tier=[...S.tiers].sort((a,b)=>b.min-a.min).find(t=>n>=t.min)||{pct:0};
 const sp=S.specials.find(x=>x.id===qt.special);
 const d1=base*tier.pct/100,d2=sp?(base-d1)*sp.pct/100:0,total=base-d1-d2;
 return {n,base,tier,sp,d1,d2,total,lines,per:n?total/n:0}}
const accepted=lid=>S.quotes.filter(x=>x.lead===lid&&x.status==='Accepted').pop();
const contract=lid=>{const a=accepted(lid);return a?calcQ(a).total:0};
const collected=lid=>S.pays.filter(p=>S.inv.find(i=>i.id===p.inv)?.lead===lid).reduce((a,b)=>a+b.amt,0);
const invPaid=i=>S.pays.filter(p=>p.inv===i.id).reduce((a,b)=>a+b.amt,0);
function makeInvoices(lid){const t=contract(lid);if(!t||S.inv.some(i=>i.lead===lid))return;
 S.sched.forEach((s,k)=>S.inv.push({id:'i'+Date.now()+k,lead:lid,no:'SP-INV-'+(101+S.inv.length),label:s.label,amt:Math.round(t*s.pct/100),due:day(s.days)}))}

/* ---- earnings (incentive / commission) ---- */
function earnings(uid){const u=S.users.find(x=>x.id===uid);const out=[];if(!u||!u.rate)return out;
 for(const l of S.leads.filter(l=>l.to===uid&&l.stage==='Won')){const c=contract(l.id),col=collected(l.id),pot=c*u.rate/100,frac=c?col/c:0;
  const met={won:true,c50:frac>=.5,c100:frac>=.999,delivered:!!l.delivered};
  S.rel.forEach((r,k)=>{const key=uid+'|'+l.id+'|'+k;out.push({key,lead:l,stage:r.name,amt:pot*r.share/100,ok:met[r.cond],rel:S.released[key]})})}
 return out}
const nextRelease=()=>{const d=new Date();if(d.getDate()>S.releaseDay)d.setMonth(d.getMonth()+1);d.setDate(S.releaseDay);return ds(d)};

/* ---- visibility ---- */
function myLeads(){const u=me();if(u.role==='School')return S.leads.filter(l=>l.id===u.lead);if(can('allLeads'))return S.leads;return S.leads.filter(l=>l.to===u.id||l.by===u.id)}
function tabs(){const u=me();if(u.role==='School')return[['dash','Overview'],['quotes','Quotations'],['inv','Invoices'],['fu','Follow-ups']];
 const t=[['dash','Dashboard'],['leads','Leads'],['fu','Follow-ups']];
 if(can('invoices')||can('allLeads'))t.push(['inv','Invoices']);
 if(u.rate||(can('team')&&can('allLeads')))t.push(['earn',isPartner(u)?'My commission':can('team')?'Incentives & commission':'My incentive']);
 if(can('reports'))t.push(['rep','Reports'],['log','Activity log']);
 if(can('catalog'))t.push(['cat','Catalog & pricing']);
 if(can('team'))t.push(['part','Partners'],['team','Team & permissions']);
 return t}

function fillMe(){const sel=$('me'),u=S.users.find(x=>x.id===currentUserId)||S.users.find(x=>x.id==='u1');currentUserId=u.id;sel.innerHTML=`<option value="${esc(u.id)}">${esc(u.name)}</option>`;sel.value=u.id}
let render=function(){const t=tabs();if(!t.some(x=>x[0]===view)&&view!=='profile')view='dash';
 const action=renderActionMenu();
 window.crmUI.update({navItems:t,activeView:view,userName:me().name,avatarUrl:profile.avatarDataUrl||'/icon.png',
  dueCount:action.dueCount,actionHtml:action.html,mainHtml:open?leadPage(L(open)):V[view]()});}

const kpi=(v,l,a)=>`<div class="kpi${a?' a':''}"><b>${v}</b><span>${l}</span></div>`;
const chartColors=['a1','a2','b1','b2','c1','c2'];
const bars=(rows,fmt=x=>x)=>{const m=Math.max(1,...rows.map(r=>r[1]));return rows.map(([k,v],i)=>`<div class="bar palette-${chartColors[i%chartColors.length]}"><span>${esc(k)}</span><i style="width:${v/m*100}%"></i><em>${fmt(v)}</em></div>`).join('')};
const stageColors={New:'a2',Contacted:'b1',Meeting:'b2',Demo:'b1',Proposal:'c1',Negotiation:'c1',Won:'a1',Lost:'c2'};
const stageTag=s=>`<span class="tag ${stageColors[s]||''}">${esc(s)}</span>`;
const myFu=()=>{const ids=new Set(myLeads().map(l=>l.id));return S.fu.filter(f=>ids.has(f.lead)&&(can('allLeads')||me().role==='School'||f.by===me().id||L(f.lead)?.to===me().id))};
function renderActionMenu(){const due=myFu().filter(f=>!f.done&&f.due<=today).sort((a,b)=>a.due.localeCompare(b.due)),earnTab=tabs().find(x=>x[0]==='earn'),earned=can('team')&&can('allLeads')?S.users.flatMap(u=>earnings(u.id)):earnings(me().id),eligible=earned.filter(x=>x.ok&&!x.rel).reduce((sum,x)=>sum+x.amt,0);
 const notices=due.length?due.slice(0,5).map(f=>{const lead=L(f.lead);return `<a class="notification-item" href="#" data-open="${esc(f.lead)}"><span class="tag ${f.due<today?'r':''}">${f.due<today?'Overdue':'Due today'}</span><strong>${esc(lead?.school||'Lead')}</strong><span>${esc(f.note||'Follow-up')}</span></a>`}).join(''):'<p class="muted">No follow-ups due today.</p>';
 const html=`<button type="button" class="action-menu-row" data-v="profile"><span>Profile</span><span class="muted">Account details and password</span></button><section class="action-section"><h3>Notifications <span class="muted">${due.length} due</span></h3>${notices}${due.length>5?'<button type="button" class="ghost sm" data-v="fu">View all follow-ups</button>':''}</section>${earnTab?`<button type="button" class="action-menu-row" data-v="earn"><span>${esc(earnTab[1])}</span><span class="muted">${inr(eligible)} eligible</span></button>`:''}<div class="menu-divider" role="separator"></div><button type="button" class="action-logout" data-logout="true">Log out</button>`;
 return {html,dueCount:due.length}}

const V={};
V.dash=()=>{const u=me(),ls=myLeads(),fu=myFu().filter(f=>!f.done);
 if(u.role==='School'){const l=ls[0],c=contract(l.id),col=collected(l.id);return `<div class="bar2"><h2>Welcome, ${esc(l.school)}</h2></div><div class="kpis">${kpi(l.stage==='Won'?'Partner':'In discussion','partnership status')}${kpi(inr(c),'agreed programme value')}${kpi(inr(c-col),'balance to pay',1)}${kpi(fu.length,'open follow-ups with SPECTROPY')}</div><div class="panel"><h3>Your SPECTROPY contact</h3><p>${esc(uName(l.to))} · ${esc(S.users.find(x=>x.id===l.to)?.phone)}</p></div>`}
 const due=fu.filter(f=>f.due<=today),od=fu.filter(f=>f.due<today),open_=ls.filter(l=>!['Won','Lost'].includes(l.stage));
 const won=ls.filter(l=>l.stage==='Won'),wonV=won.reduce((a,l)=>a+contract(l.id),0),col=won.reduce((a,l)=>a+collected(l.id),0);
 const e=earnings(u.id),earned=e.filter(x=>x.ok).reduce((a,b)=>a+b.amt,0);
 return `<div class="bar2"><h2>${due.length?`${due.length} follow-up${due.length>1?'s':''} due today${od.length?`, ${od.length} overdue`:''}`:'No follow-ups due today'}</h2>${can('addLeads')?'<button class="hot" data-add="lead">+ Add lead</button>':''}</div>
 <div class="kpis">${kpi(open_.length,'open leads')}${kpi(won.length,'schools won')}${kpi(inr(wonV),'contract value won')}${kpi(inr(col),'fees collected')}${u.rate?kpi(inr(earned),isPartner(u)?'commission earned':'incentive earned',1):kpi(inr(wonV-col),'still to collect',1)}</div>
 <div class="row2"><div class="panel"><h3>Today's follow-ups</h3>${fuList(due)}</div>
 <div class="panel"><h3>Leads by stage</h3>${bars(STAGES.map(s=>[s,ls.filter(l=>l.stage===s).length]))}</div></div>`};
const fuList=l=>l.length?`<table class="stack"><tbody>${l.sort((a,b)=>a.due.localeCompare(b.due)).map(f=>`<tr><td><span class="tag ${f.done?'g':f.due<today?'r':f.due===today?'y':''}">${f.done?'Done':f.due<today?'Overdue':f.due===today?'Today':f.due}</span></td><td><b>${esc(f.type)}</b> · <a href="#" data-open="${f.lead}">${esc(L(f.lead)?.school)}</a><br>${esc(f.note)}${f.out?`<br><span class="sub">Outcome: ${esc(f.out)}</span>`:''}</td><td class="sub">${esc(uName(f.by))}</td><td>${f.done||me().role==='School'?'':`<button class="ghost sm" data-done="${f.id}">Mark done</button>`}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nothing here</p>';

V.leads=()=>{let ls=myLeads();const st=$('fst')?.value||'';if(st)ls=ls.filter(l=>l.stage===st);if(q)ls=ls.filter(l=>(l.school+l.person+l.city+l.phone).toLowerCase().includes(q.toLowerCase()));
 return `<div class="bar2"><h2>School leads</h2><div class="f"><input id="q" placeholder="Search school, person, city" value="${esc(q)}" aria-label="Search"><select id="fst" aria-label="Stage"><option value="">All stages</option>${STAGES.map(s=>`<option${s===st?' selected':''}>${s}</option>`).join('')}</select>${can('addLeads')?'<button class="hot" data-add="lead">+ Add lead</button>':''}</div></div>
 <div class="scroll"><table class="stack"><thead><tr><th>School</th><th>Decision maker</th><th class="n">Strength</th><th>Source</th><th>Assigned to</th><th>Stage</th></tr></thead><tbody>
 ${ls.map(l=>`<tr><td><a href="#" data-open="${l.id}"><b>${esc(l.school)}</b></a><br><span class="sub">${esc(l.city)}</span></td><td>${esc(l.person)} (${esc(l.prole)})<br><span class="sub">${esc(l.phone)}</span>${contactActions(l.phone)}</td><td class="n">${(+l.strength).toLocaleString('en-IN')}</td><td>${esc(l.source)}<br><span class="sub">added by ${esc(uName(l.by))}</span></td><td>${can('assign')?`<select data-as="${l.id}" aria-label="Assign">${userOpts(l.to)}</select>`:esc(uName(l.to))}</td><td>${stageTag(l.stage)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No leads</td></tr>'}</tbody></table></div>`};
const userOpts=sel=>S.users.filter(u=>u.active&&u.role!=='School').map(u=>`<option value="${u.id}"${u.id===sel?' selected':''}>${esc(u.name)} · ${ROLES[u.role].split(' (')[0]}</option>`).join('');

function leadPage(l){if(!l){open=null;return V[view]()}
 const qs=S.quotes.filter(x=>x.lead===l.id),fu=S.fu.filter(f=>f.lead===l.id),inv=S.inv.filter(i=>i.lead===l.id),school=me().role==='School';
 return `<p><a href="#" data-back>← Back to ${school?'overview':'leads'}</a></p>
 <div class="bar2"><div><h2>${esc(l.school)}</h2><p class="sub">${esc(l.city)} · ${(+l.strength).toLocaleString('en-IN')} students · ${esc(l.person)} (${esc(l.prole)}) · ${esc(l.phone)} · assigned to ${esc(uName(l.to))}</p>${contactActions(l.phone)}</div>${stageTag(l.stage)}</div>
 ${school?'':`<div class="panel"><h3>Stage</h3><div class="stages">${STAGES.map(s=>`<button class="${s===l.stage?'hot':'ghost'}" data-stage="${s}">${s}</button>`).join('')}</div>${l.stage==='Won'&&can('allLeads')?`<label class="f" style="margin-top:8px"><input type="checkbox" id="deliv" ${l.delivered?'checked':''}> Programme delivered (unlocks the last incentive stage)</label>`:''}</div>`}
 <div class="row2"><div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Follow-ups</h3>${school?'':'<button class="hot sm" data-add="fu">+ Follow-up</button>'}</div>${fuList(fu)}</div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Quotations</h3>${can('quotes')&&!school?'<button class="hot sm" data-add="quote">+ New quotation</button>':''}</div>${qTable(qs)}</div></div>
 ${inv.length?`<div class="panel"><h3>Invoices & collections</h3>${invTable(inv)}</div>`:''}`}
const qStat=s=>`<span class="tag ${s==='Accepted'||s==='Approved'?'g':s==='Pending approval'?'y':''}">${s}</span>`;
function qTable(qs){if(!qs.length)return '<p class="empty">No quotation yet</p>';return qs.map((x,k)=>{const c=calcQ(x);return `<details${k===qs.length-1?' open':''} class="panel" style="padding:10px;border:1px solid var(--line)"><summary><b>v${x.ver}</b> · ${x.date} · <b>${inr(c.total)}</b> · ${c.n} students · ${inr(c.per)}/student ${qStat(x.status)}</summary>
 <table style="margin-top:8px"><tbody>${c.lines.map(r=>`<tr><td>${esc(r[0])}</td><td class="sub">${esc(r[1])}</td><td class="n">${inr(r[2])}</td></tr>`).join('')}
 <tr><td colspan="2">Subtotal</td><td class="n">${inr(c.base)}</td></tr><tr><td colspan="2">Strength discount (${c.n} students → ${c.tier.pct}%)</td><td class="n">−${inr(c.d1)}</td></tr>${c.sp?`<tr><td colspan="2">${esc(c.sp.name)} (${c.sp.pct}%)</td><td class="n">−${inr(c.d2)}</td></tr>`:''}<tr><td colspan="2"><b>Total (GST inclusive)</b></td><td class="n"><b>${inr(c.total)}</b></td></tr></tbody></table>
 <div class="f" style="margin-top:8px">${x.status==='Pending approval'&&can('approve')?`<button class="hot sm" data-qa="${x.id}">Approve discount</button>`:''}${['Draft','Approved'].includes(x.status)&&(me().role==='School'||can('quotes'))?`<button class="sm" data-qacc="${x.id}">Mark accepted by school</button>`:''}</div></details>`}).join('')}
function invTable(inv){return `<div class="scroll"><table class="stack"><thead><tr><th>Invoice</th><th>School</th><th>Instalment</th><th class="n">Amount</th><th class="n">Paid</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>${inv.map(i=>{const p=invPaid(i),st=p>=i.amt?'Paid':i.due<today?'Overdue':'Due';return `<tr><td><b>${esc(i.no)}</b></td><td>${esc(L(i.lead)?.school)}</td><td>${esc(i.label)}</td><td class="n">${inr(i.amt)}</td><td class="n">${inr(p)}</td><td>${i.due}</td><td><span class="tag ${st==='Paid'?'g':st==='Overdue'?'r':'y'}">${st}</span></td><td>${p<i.amt&&can('invoices')?`<button class="ghost sm" data-pay="${i.id}">Record payment</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`}
V.quotes=()=>{const l=myLeads()[0];return `<div class="bar2"><h2>Your quotations</h2></div>${qTable(S.quotes.filter(x=>x.lead===l.id))}`};
V.inv=()=>{const ids=new Set(myLeads().map(l=>l.id)),inv=S.inv.filter(i=>ids.has(i.lead)),tot=inv.reduce((a,b)=>a+b.amt,0),pd=inv.reduce((a,b)=>a+invPaid(b),0);
 return `<div class="bar2"><h2>Invoices & collections</h2></div><div class="kpis">${kpi(inr(tot),'invoiced')}${kpi(inr(pd),'collected')}${kpi(inr(tot-pd),'outstanding',1)}</div>${inv.length?invTable(inv):'<p class="empty">Invoices appear when a school accepts a quotation</p>'}`};
V.fu=()=>{const f=myFu();return `<div class="bar2"><h2>Follow-ups</h2></div><div class="row2"><div class="panel"><h3>Open (${f.filter(x=>!x.done).length})</h3>${fuList(f.filter(x=>!x.done))}</div><div class="panel"><h3>Completed</h3>${fuList(f.filter(x=>x.done))}</div></div>`};
V.profile=()=>`<div class="bar2"><div><h2>Profile</h2><p class="sub">Manage your sign-in and contact details.</p></div></div>
 <div class="panel"><form id="profileForm" class="profile-form">
 <div><img class="profile-avatar" src="${esc(profile.avatarDataUrl||'/icon.png')}" alt="Profile picture"><p class="profile-hint">Choose a picture; it will be resized before saving.</p><input type="file" id="avatarFile" accept="image/png,image/jpeg,image/webp" aria-label="Profile picture"></div>
 <label>Name<input name="name" value="${esc(profile.name)}" maxlength="100" required autocomplete="name"></label>
 <label>Email<input name="email" type="email" value="${esc(profile.email)}" maxlength="254" required autocomplete="username"></label>
 <label>Contact<input name="phone" type="tel" value="${esc(profile.phone)}" maxlength="40" autocomplete="tel"></label>
 <label>Current password<input name="currentPassword" type="password" autocomplete="current-password"></label>
 <label>New password<input name="newPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password"><span class="profile-hint">Leave blank to keep your current password. New passwords must be at least 12 characters.</span></label>
 <label>Confirm new password<input name="confirmPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password"></label>
 <p id="profileMessage" class="sub" role="status" aria-live="polite">${esc(profileMessage)}</p><button class="hot" type="submit">Save profile</button></form></div>`;

V.earn=()=>{const u=me(),all=can('team');const us=all?S.users.filter(x=>x.rate&&x.active):[u];
 const rows=us.flatMap(x=>earnings(x.id).map(e=>({...e,u:x})));const sum=f=>inr(rows.filter(f).reduce((a,b)=>a+b.amt,0));
 return `<div class="bar2"><h2>${all?'Incentives & commission':isPartner(u)?'My commission':'My incentive'}</h2><span class="sub">Next release date: <b>${nextRelease()}</b> (every month on day ${S.releaseDay})</span></div>
 <div class="kpis">${kpi(sum(()=>1),'total potential')}${kpi(sum(r=>r.ok&&!r.rel),'earned, awaiting release',1)}${kpi(sum(r=>r.rel),'released')}${kpi(sum(r=>!r.ok),'locked, conditions not met')}</div>
 <div class="panel"><h3>Release rules</h3><p class="sub">Incentive or commission = contract value × the person's rate, paid out in stages:</p>${S.rel.map(r=>`<div class="bar"><span>${esc(r.name)}</span><i style="width:${r.share}%"></i><em>${r.share}%</em></div>`).join('')}</div>
 <div class="scroll"><table class="stack"><thead><tr>${all?'<th>Person</th>':''}<th>School</th><th>Stage</th><th class="n">Amount</th><th>Status</th>${all?'<th></th>':''}</tr></thead><tbody>${rows.map(r=>`<tr>${all?`<td>${esc(r.u.name)}<br><span class="sub">${ROLES[r.u.role]} · ${r.u.rate}%</span></td>`:''}<td>${esc(r.lead.school)}</td><td>${esc(r.stage)}</td><td class="n">${inr(r.amt)}</td><td>${r.rel?`<span class="tag g">Released ${r.rel}</span>`:r.ok?'<span class="tag y">Earned</span>':'<span class="tag">Locked</span>'}</td>${all?`<td>${r.ok&&!r.rel?`<button class="ghost sm" data-rel="${r.key}">Release</button>`:''}</td>`:''}</tr>`).join('')||`<tr><td colspan="6" class="empty">No won schools yet</td></tr>`}</tbody></table></div>`};

function reportData(){
 const leads=S.leads.filter(l=>(!reportFrom||l.created>=reportFrom)&&(!reportTo||l.created<=reportTo));
 const ids=new Set(leads.map(l=>l.id)),won=leads.filter(l=>l.stage==='Won');
 const openLeads=leads.filter(l=>!['Won','Lost'].includes(l.stage));
 const followups=S.fu.filter(f=>f.done&&f.doneOn&&(!reportFrom||f.doneOn>=reportFrom)&&(!reportTo||f.doneOn<=reportTo)&&ids.has(f.lead));
 const overdue=S.fu.filter(f=>!f.done&&f.due<today&&ids.has(f.lead));
 const value=won.reduce((n,l)=>n+contract(l.id),0),collectedTotal=won.reduce((n,l)=>n+collected(l.id),0);
 const team=S.users.filter(u=>u.active&&u.role!=='School').map(u=>{
  const owned=leads.filter(l=>l.to===u.id),wins=owned.filter(l=>l.stage==='Won');
  return {name:u.name,role:ROLES[u.role],owned:owned.length,added:leads.filter(l=>l.by===u.id).length,
   completed:followups.filter(f=>f.by===u.id).length,overdue:overdue.filter(f=>L(f.lead)?.to===u.id).length,
   won:wins.length,rate:owned.length?wins.length/owned.length:0,value:wins.reduce((n,l)=>n+contract(l.id),0),
   collected:wins.reduce((n,l)=>n+collected(l.id),0)};
 });
 const sourceMap=Object.create(null);leads.forEach(l=>{const key=l.source||'Unspecified';if(!sourceMap[key])sourceMap[key]={source:key,total:0,won:0,value:0};sourceMap[key].total++;if(l.stage==='Won'){sourceMap[key].won++;sourceMap[key].value+=contract(l.id)}});
 const sources=Object.values(sourceMap).sort((a,b)=>b.total-a.total);
 const stages=STAGES.map(stage=>{const group=leads.filter(l=>l.stage===stage);return {stage,count:group.length,strength:group.reduce((n,l)=>n+(+l.strength||0),0)}});
 return {leads,won,openLeads,followups,overdue,team,sources,stages,value,collectedTotal,
  winRate:leads.length?won.length/leads.length:0,range:`${reportFrom||'All dates'} to ${reportTo||'Present'}`};
}

V.rep=()=>{const d=reportData();
 const sourceTable=d.sources.map(s=>`<tr><td>${esc(s.source)}</td><td class="n">${s.total}</td><td class="n">${s.won}</td><td class="n">${(s.total?s.won/s.total*100:0).toFixed(1)}%</td><td class="n">${inr(s.value)}</td></tr>`).join('');
 const teamTable=d.team.map(x=>`<tr><td><b>${esc(x.name)}</b><br><span class="sub">${esc(x.role)}</span></td><td class="n">${x.owned}</td><td class="n">${x.added}</td><td class="n">${x.completed}</td><td class="n">${x.overdue?`<span class="tag r">${x.overdue}</span>`:0}</td><td class="n">${x.won}</td><td class="n">${(x.rate*100).toFixed(1)}%</td><td class="n">${inr(x.value)}</td><td class="n">${inr(x.collected)}</td></tr>`).join('');
 const stageBars=bars(d.stages.map(x=>[x.stage,x.count]));
 const strengthBars=bars(d.stages.map(x=>[x.stage,x.strength]),v=>v.toLocaleString('en-IN'));
 return `<div class="bar2"><div><h2>Sales analytics</h2><p class="sub">Lead cohort and team activity · ${esc(d.range)}</p></div><div class="report-actions"><button class="ghost" data-export="xlsx">Export Excel</button><button class="hot" data-export="pdf">Export PDF</button></div></div>
 <div class="panel report-filters"><label>Leads created from<input type="date" id="reportFrom" value="${esc(reportFrom)}"></label><label>Through<input type="date" id="reportTo" value="${esc(reportTo)}"></label><button class="ghost sm" data-export="reset">Last 30 days</button></div>
 <div class="kpis">${kpi(d.leads.length,'new leads in period')}${kpi(d.openLeads.length,'open pipeline')}${kpi(d.won.length,'schools won')}${kpi((d.winRate*100).toFixed(1)+'%','lead win rate')}${kpi(inr(d.value),'won contract value')}${kpi(inr(d.collectedTotal),'fees collected')}${kpi(d.followups.length,'follow-ups completed')}${kpi(d.overdue.length,'overdue follow-ups',d.overdue.length>0)}</div>
 <div class="row2"><div class="panel"><h3>Pipeline by stage</h3><div class="report-chart">${stageBars}</div></div><div class="panel"><h3>Student strength by stage</h3><div class="report-chart">${strengthBars}</div></div></div>
 <div class="panel"><h3>Team performance</h3><p class="sub">Lead cohort is based on creation date. Follow-up activity uses completion date.</p><div class="scroll"><table class="stack report-table"><thead><tr><th>Team member</th><th class="n">Owned</th><th class="n">Added</th><th class="n">Follow-ups done</th><th class="n">Overdue</th><th class="n">Won</th><th class="n">Win rate</th><th class="n">Won value</th><th class="n">Collected</th></tr></thead><tbody>${teamTable||'<tr><td colspan="9" class="empty">No team performance for this period</td></tr>'}</tbody></table></div></div>
 <div class="panel"><h3>Lead source performance</h3><div class="scroll"><table class="stack report-table"><thead><tr><th>Source</th><th class="n">Leads</th><th class="n">Won</th><th class="n">Win rate</th><th class="n">Won value</th></tr></thead><tbody>${sourceTable||'<tr><td colspan="5" class="empty">No leads in this period</td></tr>'}</tbody></table></div></div>
 <div class="panel"><h3>Pipeline detail by stage</h3><div class="scroll"><table class="stack report-table"><thead><tr><th>Stage</th><th class="n">Leads</th><th class="n">Students</th></tr></thead><tbody>${d.stages.map(x=>`<tr><td>${esc(x.stage)}</td><td class="n">${x.count}</td><td class="n">${x.strength.toLocaleString('en-IN')}</td></tr>`).join('')}</tbody></table></div></div>`};

function xlsxBytes(sheets){
 const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const col=n=>{let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
 const enc=new TextEncoder();
 const sheetXml=rows=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((row,r)=>`<row r="${r+1}">${row.map((v,c)=>{const ref=col(c)+(r+1);return typeof v==='number'&&Number.isFinite(v)?`<c r="${ref}"><v>${v}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`}).join('')}</row>`).join('')}</sheetData></worksheet>`;
 const files=[
  {name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
  {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
  {name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
  {name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}</Relationships>`},
  ...sheets.map((s,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,data:sheetXml(s.rows)}))
 ];
 const crc32=bytes=>{let crc=-1;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^(0xedb88320&-(crc&1))}return (crc^-1)>>>0};
 const locals=[],centrals=[];let offset=0;
 for(const f of files){
  const name=enc.encode(f.name),body=enc.encode(f.data),crc=crc32(body);
  const local=new Uint8Array(30+name.length+body.length),lv=new DataView(local.buffer);
  lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(8,0,true);lv.setUint16(10,0,true);lv.setUint16(12,0x21,true);
  lv.setUint32(14,crc,true);lv.setUint32(18,body.length,true);lv.setUint32(22,body.length,true);lv.setUint16(26,name.length,true);
  local.set(name,30);local.set(body,30+name.length);locals.push(local);
  const central=new Uint8Array(46+name.length),cv=new DataView(central.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(10,0,true);cv.setUint16(12,0,true);cv.setUint16(14,0x21,true);
  cv.setUint32(16,crc,true);cv.setUint32(20,body.length,true);cv.setUint32(24,body.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);
  central.set(name,46);centrals.push(central);offset+=local.length;
 }
 const centralSize=centrals.reduce((n,x)=>n+x.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
 ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
 const parts=[...locals,...centrals,end],result=new Uint8Array(parts.reduce((n,x)=>n+x.length,0));let at=0;
 for(const part of parts){result.set(part,at);at+=part.length}
 return result;
}
function exportReportXlsx(){
 const d=reportData(),summary=[['SPECTROPY CRM - Sales Analytics'],['Report period',d.range],['Generated',today],['New leads',d.leads.length],['Open pipeline',d.openLeads.length],['Schools won',d.won.length],['Win rate',d.winRate],['Won contract value (INR)',d.value],['Fees collected (INR)',d.collectedTotal],['Follow-ups completed',d.followups.length],['Overdue follow-ups',d.overdue.length]];
 const team=[['Team member','Role','Leads owned','Leads added','Follow-ups completed','Overdue follow-ups','Won','Win rate','Won value (INR)','Collected (INR)'],...d.team.map(x=>[x.name,x.role,x.owned,x.added,x.completed,x.overdue,x.won,x.rate,x.value,x.collected])];
 const sources=[['Lead source','Leads','Won','Win rate','Won value (INR)'],...d.sources.map(x=>[x.source,x.total,x.won,x.total?x.won/x.total:0,x.value])];
 const leads=[['School','City','Decision maker','Phone','Student strength','Source','Stage','Assigned to','Created','Contract value (INR)','Collected (INR)'],...d.leads.map(l=>[l.school,l.city,l.person,l.phone,+l.strength||0,l.source,l.stage,uName(l.to),l.created,l.stage==='Won'?contract(l.id):0,collected(l.id)])];
 const blob=new Blob([xlsxBytes([{name:'Summary',rows:summary},{name:'Team',rows:team},{name:'Sources',rows:sources},{name:'Leads',rows:leads}])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`spectropy-sales-report-${reportFrom||'all'}-${reportTo||'present'}.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

V.log=()=>{const fu=$('flu')?.value||'';const l=S.log.filter(x=>!fu||x.u===fu);
 return `<div class="bar2"><h2>Activity log</h2><select id="flu" style="width:auto" aria-label="Filter by user"><option value="">Everyone</option>${S.users.map(u=>`<option value="${u.id}"${u.id===fu?' selected':''}>${esc(u.name)}</option>`).join('')}</select></div>
 <div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>${l.map(x=>`<tr><td style="white-space:nowrap">${esc(x.ts)}</td><td>${esc(uName(x.u))}</td><td>${esc(x.a)}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">No activity yet. Every change anyone makes is recorded here.</td></tr>'}</tbody></table></div>`};

V.cat=()=>`<div class="bar2"><h2>Catalog & pricing</h2></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Programmes / products</h3><button class="hot sm" data-add="prod">+ Programme</button></div><table class="stack"><thead><tr><th>Programme</th><th>Grades</th><th class="n">Price per student</th><th>Active</th></tr></thead><tbody>${S.products.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.grades)}</td><td class="n"><input type="number" style="width:110px" data-pp="${p.id}" value="${p.price}" aria-label="Price"></td><td><input type="checkbox" data-pa="${p.id}" ${p.active?'checked':''} aria-label="Active"></td></tr>`).join('')}</tbody></table></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Services</h3><button class="hot sm" data-add="svc">+ Service</button></div><table class="stack"><thead><tr><th>Service</th><th>Charged</th><th class="n">Cost</th></tr></thead><tbody>${S.services.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td>${s.basis==='student'?'per student':'per school'}</td><td class="n"><input type="number" style="width:110px" data-sc="${s.id}" value="${s.cost}" aria-label="Cost"></td></tr>`).join('')}</tbody></table></div>
 <div class="row2"><div class="panel"><h3>Strength discount slabs</h3><table><thead><tr><th>From students</th><th class="n">Discount %</th></tr></thead><tbody>${S.tiers.map((t,k)=>`<tr><td><input type="number" data-tm="${k}" value="${t.min}" aria-label="Min students"></td><td class="n"><input type="number" data-tp="${k}" value="${t.pct}" aria-label="Percent"></td></tr>`).join('')}</tbody></table><button class="ghost sm" style="margin-top:8px" data-add="tier">+ Slab</button></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Special discounts</h3><button class="hot sm" data-add="spec">+ Discount</button></div><table class="stack"><thead><tr><th>Name</th><th class="n">%</th><th>Needs admin approval</th></tr></thead><tbody>${S.specials.map(s=>`<tr><td>${esc(s.name)}</td><td class="n">${s.pct}%</td><td>${s.approval?'<span class="tag y">Yes</span>':'No'}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="row2"><div class="panel"><h3>Collection schedule (invoices)</h3>${S.sched.map(s=>`<div class="bar"><span>${esc(s.label)}</span><i style="width:${s.pct}%"></i><em>${s.pct}% · +${s.days}d</em></div>`).join('')}</div>
 <div class="panel"><h3>Incentive / commission release</h3>${S.rel.map((r,k)=>`<div class="bar"><span>${esc(r.name)}</span><i style="width:${r.share}%"></i><em><input type="number" style="width:70px;min-height:32px;padding:2px 6px" data-rs="${k}" value="${r.share}" aria-label="Share">%</em></div>`).join('')}<label class="f" style="margin-top:8px">Release payouts every month on day <input type="number" min="1" max="28" id="rday" value="${S.releaseDay}" style="width:80px"></label></div></div>`;

const accountCell=u=>{
 const account=accounts.find(item=>item.userId===u.id);
 if(!account)return `<button class="ghost sm" type="button" data-account="${esc(u.id)}">Set up login</button>`;
 const invite=encodeURIComponent(`You are invited to SPECTROPY CRM. Sign in with ${account.email} at ${location.origin}`);
 const reset=account.mustChangePassword?'<span class="tag y">Password change required</span>':'';
 const actions=u.id==='u1'?'':`<div class="contact-actions"><button class="ghost sm" type="button" data-reset-account="${esc(u.id)}">Reset password</button><a href="https://wa.me/?text=${invite}" target="_blank" rel="noopener noreferrer">WhatsApp invite</a><a href="sms:?body=${invite}">SMS invite</a></div>`;
 return `<b>${esc(account.email)}</b> ${reset}${actions}`;
};
const peopleTable=list=>`<div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Login type</th><th>Phone</th><th>Account / invite</th><th class="n">Rate %</th><th>Active</th></tr></thead><tbody>${list.map(u=>`<tr><td><b>${esc(u.name)}</b></td><td>${ROLES[u.role]}</td><td>${esc(u.phone)}</td><td>${accountCell(u)}</td><td class="n">${u.role==='Admin'||u.role==='School'?'—':`<input type="number" step="0.5" style="width:80px" data-ur="${u.id}" value="${u.rate}" aria-label="Rate">`}</td><td>${u.id==='u1'?'':`<input type="checkbox" data-ua="${u.id}" ${u.active?'checked':''} aria-label="Active">`}</td></tr>`).join('')}</tbody></table></div>`;
V.part=()=>`<div class="bar2"><h2>Channel partners, distributors & freelancers</h2><button class="hot" data-add="partner">+ Add partner</button></div><p class="sub">Rate % is their commission on the contract value of schools they bring in, paid by the release rules.</p>${peopleTable(S.users.filter(isPartner))}`;
V.team=()=>{const staff=S.users.filter(u=>!isPartner(u));
 return `<div class="bar2"><h2>Team & permissions</h2><button class="hot" data-add="staff">+ Add user</button></div><p class="sub">Rate % for staff is their incentive on schools they close.</p>${peopleTable(staff)}
 <div class="panel" style="margin-top:16px"><h3>Permissions (turn on or off per person)</h3><div class="scroll"><table class="perm"><thead><tr><th>User</th>${PERMS.map(p=>`<th>${p[1]}</th>`).join('')}</tr></thead><tbody>${S.users.filter(u=>u.role!=='School'&&u.id!=='u1').map(u=>`<tr><td><b>${esc(u.name)}</b><br><span class="sub">${ROLES[u.role]}</span></td>${PERMS.map(([k])=>`<td><input type="checkbox" data-pm="${u.id}|${k}" ${u.perms[k]?'checked':''} aria-label="${k}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`};

/* ---- forms ---- */
const fld=(n,l,t='text',x='')=>`<label${t==='textarea'?' class="full"':''}>${l}${t==='textarea'?`<textarea name="${n}" rows="2">${x}</textarea>`:t.startsWith('<')?t.replace('<select','<select name="'+n+'"'):`<input name="${n}" type="${t}" value="${esc(x)}"${t==='email'||(t==='text'&&['school','name','title','person'].includes(n))?' required':''}>`}</label>`;
const opts=a=>'<select>'+a.map(o=>Array.isArray(o)?`<option value="${o[0]}">${esc(o[1])}</option>`:`<option>${esc(o)}</option>`).join('')+'</select>';
let qDraft=null;
const FORMS={
 lead:()=>['Add school lead',fld('school','School name')+fld('city','City')+fld('person','Decision maker')+fld('prole','Role',opts(['Principal','Owner','Correspondent','Director','Academic head']))+fld('phone','Phone')+fld('strength','Student strength','number')+fld('source','Lead source',opts(['Cold call','Principals\' meet','Referral','Website','Exhibition','Channel partner','Distributor','Freelancer']))+(can('assign')?fld('to','Assign to','<select>'+userOpts(me().id)+'</select>'):''),
  f=>{const l={id:'l'+Date.now(),...f,strength:+f.strength||0,stage:'New',to:f.to||me().id,by:me().id,created:today};S.leads.push(l);log(`Added lead ${l.school}${l.to!==me().id?' and assigned to '+uName(l.to):''}`)}],
 fu:()=>['Add follow-up',fld('type','Type',opts(['Call','Visit','Meeting','WhatsApp','Email','Demo']))+fld('due','Due date','date',today)+fld('note','What to do','textarea'),f=>{S.fu.push({id:'f'+Date.now(),lead:open,by:me().id,...f,done:false,out:''});log(`Planned ${f.type} for ${L(open).school} on ${f.due}`)}],
 done:id=>['Follow-up outcome',fld('out','What happened?','textarea')+fld('next','Next follow-up date (optional)','date'),f=>{const x=S.fu.find(y=>y.id===id);x.done=true;x.out=f.out;x.doneOn=today;log(`Completed ${x.type} with ${L(x.lead).school}: ${f.out||'no notes'}`);if(f.next)S.fu.push({id:'f'+Date.now(),lead:x.lead,by:me().id,type:x.type,due:f.next,note:'Follow-up after: '+(f.out||x.note),done:false,out:''})}],
 pay:id=>{const i=S.inv.find(x=>x.id===id);return['Record payment · '+i.no,fld('amt','Amount received (₹)','number',i.amt-invPaid(i))+fld('mode','Mode',opts(['Bank transfer','UPI','Cheque','Cash']))+fld('ref','Reference no.'),f=>{S.pays.push({inv:id,amt:+f.amt||0,date:today,mode:f.mode,ref:f.ref});log(`Recorded ${inr(f.amt)} from ${L(i.lead).school} (${f.mode})`)}]},
 prod:()=>['Add programme',fld('name','Programme name')+fld('grades','Grades (e.g. 6-10)')+fld('price','Price per student (₹)','number'),f=>{S.products.push({id:'p'+Date.now(),...f,price:+f.price||0,active:true});log('Added programme '+f.name)}],
 svc:()=>['Add service',fld('name','Service name')+fld('basis','Charged',opts([['student','Per student'],['school','Per school']]))+fld('cost','Cost (₹)','number'),f=>{S.services.push({id:'s'+Date.now(),...f,cost:+f.cost||0,on:true});log('Added service '+f.name)}],
 spec:()=>['Add special discount',fld('name','Discount name')+fld('pct','Discount %','number')+fld('approval','Needs admin approval?',opts([['0','No'],['1','Yes']])),f=>{S.specials.push({id:'d'+Date.now(),name:f.name,pct:+f.pct||0,approval:f.approval==='1'});log('Added special discount '+f.name)}],
 partner:()=>['Add partner',fld('name','Partner / firm name')+fld('email','Login email','email')+fld('role','Type',opts([['Channel','Channel partner (reseller)'],['Distributor','Distributor'],['Freelancer','Freelancer']]))+fld('phone','Phone')+fld('rate','Commission %','number',10),async f=>createAccount({email:f.email,user:{name:f.name,role:f.role,phone:f.phone,rate:+f.rate||0}})],
 staff:()=>['Add user',fld('name','Name')+fld('email','Login email','email')+fld('role','Login type',opts([['Sales','Sales staff'],['Telecaller','Telecaller'],...(currentUserId==='u1'?[['Admin','Admin']]:[]),['School','School login']]))+fld('phone','Phone')+fld('rate','Incentive %','number',2)+fld('lead','School (for school login)','<select><option value="">—</option>'+teamSchools.map(l=>`<option value="${esc(l.id)}">${esc(l.school)}</option>`).join('')+'</select>'),async f=>createAccount({email:f.email,user:{name:f.name,role:f.role,phone:f.phone,rate:+f.rate||0,lead:f.lead}})],
 account:id=>{const user=S.users.find(item=>item.id===id);return[`Set up login for ${user.name}`,fld('email','Login email','email'),async f=>createAccount({email:f.email,userId:id})]},
 quote:()=>{const l=L(open),prev=S.quotes.filter(x=>x.lead===l.id).pop();qDraft=prev?JSON.parse(JSON.stringify({rows:prev.rows,svc:prev.svc,special:prev.special})):{rows:[{p:S.products[0].id,grade:'6',n:Math.round(l.strength/5)}],svc:S.services.slice(0,1).map(s=>s.id),special:''};
  return['New quotation · '+l.school,'<div class="full" id="qb"></div>',()=>{const sp=S.specials.find(x=>x.id===qDraft.special);const qt={id:'q'+Date.now(),lead:l.id,ver:S.quotes.filter(x=>x.lead===l.id).length+1,date:today,...qDraft,status:sp?.approval?'Pending approval':'Draft'};S.quotes.push(qt);if(['New','Contacted','Meeting','Demo'].includes(l.stage))l.stage='Proposal';log(`Created quotation v${qt.ver} for ${l.school}: ${inr(calcQ(qt).total)}${qt.status==='Pending approval'?' (discount needs approval)':''}`)}]}};
function qb(){const c=calcQ(qDraft);$('qb').innerHTML=`<h4 style="margin:4px 0">Grades & programmes</h4>${qDraft.rows.map((r,k)=>`<div class="qrow"><select data-qr="${k}|p" aria-label="Programme">${S.products.filter(p=>p.active).map(p=>`<option value="${p.id}"${p.id===r.p?' selected':''}>${esc(p.name)}</option>`).join('')}</select><select data-qr="${k}|grade" aria-label="Grade">${[3,4,5,6,7,8,9,10].map(g=>`<option${String(g)===String(r.grade)?' selected':''}>${g}</option>`).join('')}</select><input type="number" min="0" data-qr="${k}|n" value="${r.n}" aria-label="Students"><button type="button" class="ghost sm" data-qd="${k}" aria-label="Remove">✕</button></div>`).join('')}
 <button type="button" class="ghost sm" id="qadd">+ Grade row</button>
 <h4 style="margin:12px 0 4px">Services</h4>${S.services.map(s=>`<label class="f" style="font-weight:400"><input type="checkbox" data-qs="${s.id}" ${qDraft.svc.includes(s.id)?'checked':''}> ${esc(s.name)} <span class="sub">${inr(s.cost)} ${s.basis==='student'?'per student':'per school'}</span></label>`).join('')}
 <h4 style="margin:12px 0 4px">Special discount</h4><select id="qsp"><option value="">None</option>${S.specials.map(s=>`<option value="${s.id}"${s.id===qDraft.special?' selected':''}>${esc(s.name)} · ${s.pct}%${s.approval?' (needs approval)':''}</option>`).join('')}</select>
 <div class="panel" style="margin-top:12px;border:1px solid var(--line)">Subtotal ${inr(c.base)} · Strength discount ${c.tier.pct}% (${c.n} students) −${inr(c.d1)}${c.sp?` · ${esc(c.sp.name)} −${inr(c.d2)}`:''}<br><b style="font-size:22px">Total ${inr(c.total)}</b> · <b>${inr(c.per)}</b> per student</div>`}
let cur;
function openForm(k,arg){const[t,h,fn]=FORMS[k](arg);cur=fn;$('frm').innerHTML=`<h3 class="full" style="font-size:22px">${t}</h3>${h}<p class="full sub" id="formError" role="status" aria-live="polite"></p><div class="act"><button type="button" class="ghost" id="cx">Cancel</button><button class="hot">Save</button></div>`;$('dlg').showModal();if(k==='quote')qb()}
async function accountRequest(payload){
 const response=await fetch('/api/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,rev})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||'Account request failed.');
 if(result.user){const index=S.users.findIndex(user=>user.id===result.user.id);if(index<0)S.users.push(result.user);else S.users[index]=result.user;
  const indexAccount=accounts.findIndex(account=>account.userId===result.user.id),account={userId:result.user.id,email:result.user.email,mustChangePassword:true};
  if(indexAccount<0)accounts.push(account);else accounts[indexAccount]=account;
  if(result.logEntry)S.log.unshift(result.logEntry);
  rev=result.rev;last=JSON.stringify(S);fillMe();
 }else if(result.userId){const account=accounts.find(item=>item.userId===result.userId);if(account)account.mustChangePassword=true}
 return result;
}
async function createAccount(payload){clearTimeout(timer);await save();if(JSON.stringify(S)!==last)throw new Error('Save pending CRM changes before creating this login.');return accountRequest({action:'create',...payload})}
function showTemporaryPassword(result){
 const invite=encodeURIComponent(`You are invited to SPECTROPY CRM. Sign in with ${result.user.email} at ${location.origin}`);
 $('credentialContent').innerHTML=`<h3>Login created</h3><p>${esc(result.user.name)} can sign in with <b>${esc(result.user.email)}</b> at <a href="${esc(location.origin)}">${esc(location.origin)}</a>.</p><label>Temporary password<input id="oneTimePassword" class="temporary-password" type="text" readonly value="${esc(result.temporaryPassword)}"></label><p class="sub">This password is shown only once. Give it to the user through a secure channel, not SMS or WhatsApp. They must change it when they first sign in.</p><div class="credential-actions"><button class="ghost" type="button" data-copy-temp="true">Copy temporary password</button><a href="https://wa.me/?text=${invite}" target="_blank" rel="noopener noreferrer">Share email + sign-in link on WhatsApp</a><a href="sms:?body=${invite}">Share email + sign-in link by SMS</a></div>`;
 $('credentialDlg').showModal();
}
$('credentialDlg').addEventListener('close',()=>{$('credentialContent').replaceChildren()});
$('frm').addEventListener('submit',async e=>{e.preventDefault();$('formError').textContent='';try{const result=await cur(Object.fromEntries(new FormData(e.target)));$('dlg').close();render();if(result?.temporaryPassword)showTemporaryPassword(result)}catch(error){$('formError').textContent=error instanceof Error?error.message:'Could not save this change.'}});
$('frm').addEventListener('input',e=>{const t=e.target;if(!qDraft||!$('qb'))return;
 if(t.dataset.qr){const[k,f]=t.dataset.qr.split('|');qDraft.rows[k][f]=f==='n'?+t.value:t.value;qb()}
 if(t.dataset.qs){qDraft.svc=t.checked?[...qDraft.svc,t.dataset.qs]:qDraft.svc.filter(x=>x!==t.dataset.qs);qb()}
 if(t.id==='qsp'){qDraft.special=t.value;qb()}});

/* ---- events ---- */
document.addEventListener('click',async e=>{
 const a=e.target.closest('a[data-open],a[data-back]');if(a){e.preventDefault();open=a.dataset.open||null;window.crmUI.closeMenus();render();scrollTo(0,0);return}
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.logout){try{const r=await fetch('/api/login',{method:'DELETE'});if(!r.ok){sync('Could not log out. Please try again.');return}location.reload()}catch(error){sync(error instanceof Error?`Could not log out: ${error.message}`:'Could not log out. Please try again.')}return}
 if(b.id==='credentialClose')return $('credentialDlg').close();
 if(d.copyTemp){try{await navigator.clipboard.writeText($('oneTimePassword').value);sync('Temporary password copied. Share it through a secure channel only.')}catch(error){sync(error instanceof Error?`Could not copy password: ${error.message}`:'Could not copy password. Select and copy it manually.')}return}
 if(b.id==='cx')return $('dlg').close();
 if(d.account){openForm('account',d.account);return}
 if(d.resetAccount){try{const result=await accountRequest({action:'reset',userId:d.resetAccount});const user=S.users.find(item=>item.id===result.userId);render();showTemporaryPassword({...result,user})}catch(error){sync(error instanceof Error?error.message:'Could not reset this password.')}return}
 if(d.export==='xlsx'){exportReportXlsx();return}
 if(d.export==='pdf'){window.print();return}
 if(d.export==='reset'){reportFrom=day(-29);reportTo=today;return render()}
 if(b.id==='qadd'){const last=qDraft.rows.at(-1)||{p:S.products[0].id,grade:5,n:40};qDraft.rows.push({...last,grade:String(Math.min(10,+last.grade+1))});return qb()}
 if(d.qd!=null){qDraft.rows.splice(+d.qd,1);return qb()}
 if(d.v){view=d.v;open=null;q='';window.crmUI.closeMenus();render();scrollTo(0,0);return}
 if(d.add){if(d.add==='tier'){S.tiers.push({min:(S.tiers.at(-1)?.min||0)+500,pct:(S.tiers.at(-1)?.pct||0)+2});log('Added a strength discount slab');return render()}return openForm(d.add)}
 if(d.done)return openForm('done',d.done);
 if(d.pay)return openForm('pay',d.pay);
 if(d.stage){const l=L(open);l.stage=d.stage;log(`Moved ${l.school} to ${d.stage}`);if(d.stage==='Won')makeInvoices(l.id);render()}
 if(d.qa){const x=S.quotes.find(y=>y.id===d.qa);x.status='Approved';log(`Approved discount on ${L(x.lead).school} quotation v${x.ver}`);render()}
 if(d.qacc){const x=S.quotes.find(y=>y.id===d.qacc),l=L(x.lead);S.quotes.filter(y=>y.lead===x.lead&&y.status==='Accepted').forEach(y=>y.status='Superseded');x.status='Accepted';l.stage='Won';makeInvoices(l.id);log(`${l.school} accepted quotation v${x.ver} (${inr(calcQ(x).total)}); invoices created`);render()}
 if(d.rel){S.released[d.rel]=today;log('Released payout '+d.rel.split('|').map((v,i)=>i===0?uName(v):i===1?L(v)?.school:S.rel[v]?.name).join(' · '));render()}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
 if(t.id==='fst'||t.id==='flu')render();
 if(t.id==='reportFrom'){reportFrom=t.value;render()}
 if(t.id==='reportTo'){reportTo=t.value;render()}
 if(d.as){const l=L(d.as);l.to=t.value;log(`Assigned ${l.school} to ${uName(t.value)}`)}
 if(t.id==='deliv'){L(open).delivered=t.checked;log(`${L(open).school}: programme delivered = ${t.checked?'yes':'no'}`)}
 if(d.pp){const p=S.products.find(x=>x.id===d.pp);p.price=+t.value;log(`Changed ${p.name} price to ${inr(p.price)}`)}
 if(d.pa){const p=S.products.find(x=>x.id===d.pa);p.active=t.checked;log(`${p.name} ${t.checked?'activated':'deactivated'}`)}
 if(d.sc){const s=S.services.find(x=>x.id===d.sc);s.cost=+t.value;log(`Changed ${s.name} cost to ${inr(s.cost)}`)}
 if(d.tm!=null){S.tiers[d.tm].min=+t.value;log('Edited strength slab')}
 if(d.tp!=null){S.tiers[d.tp].pct=+t.value;log('Edited strength slab')}
 if(d.rs!=null){S.rel[d.rs].share=+t.value;log(`Release stage "${S.rel[d.rs].name}" set to ${t.value}%`);render()}
 if(t.id==='rday'){S.releaseDay=Math.min(28,Math.max(1,+t.value||10));log('Release day set to '+S.releaseDay);render()}
 if(d.ur){const u=S.users.find(x=>x.id===d.ur);u.rate=+t.value;log(`${u.name} rate set to ${u.rate}%`)}
 if(d.ua){const u=S.users.find(x=>x.id===d.ua);u.active=t.checked;log(`${u.name} ${t.checked?'enabled':'disabled'}`);fillMe()}
 if(d.pm){const[u,k]=d.pm.split('|'),x=S.users.find(y=>y.id===u);x.perms[k]=t.checked;log(`${x.name}: "${PERMS.find(p=>p[0]===k)[1]}" ${t.checked?'enabled':'disabled'}`)}});
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;const p=e.target.selectionStart;render();const n=$('q');n.focus();n.setSelectionRange(p,p)}});
$('main').addEventListener('submit',async e=>{
 if(e.target.id!=='profileForm')return;
 e.preventDefault();const form=e.target,fields=Object.fromEntries(new FormData(form));
 const message=$('profileMessage'),newPassword=fields.newPassword||'';
 if(newPassword!==fields.confirmPassword){message.textContent='The new passwords do not match.';return}
 try{
  const file=$('avatarFile').files[0],avatarDataUrl=file?await imageDataUrl(file):profile.avatarDataUrl;
  const r=await fetch('/api/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({
   name:fields.name,email:fields.email,phone:fields.phone,avatarDataUrl,currentPassword:fields.currentPassword,newPassword
  })});
  const result=await r.json().catch(()=>({}));
  if(!r.ok){message.textContent=result.error||'Profile could not be saved.';return}
  profile=result;await load();profileMessage='Profile saved successfully.';render();
 }catch(error){message.textContent=error instanceof Error?error.message:'Profile could not be saved.'}
});
async function imageDataUrl(file){
 if(file.size>5*1024*1024)throw new Error('Choose an image smaller than 5 MB.');
 const bitmap=await createImageBitmap(file),scale=Math.min(1,256/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));
 if(!blob||blob.size>160*1024)throw new Error('The resized image is too large. Choose a simpler picture.');
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read the selected picture.'));reader.readAsDataURL(blob)});
}

function start(d){S=d&&d.v===3?d:SEED();
 if(!(d&&d.v===3)){makeInvoices('l1');const i=S.inv.find(x=>x.lead==='l1');if(i)S.pays.push({inv:i.id,amt:i.amt,date:day(-55),mode:'Bank transfer',ref:'UTR8812'});S.released['u2|l1|0']=day(-45);S.log=[{ts:day(-1)+' 17:40',u:'u6',a:'Completed WhatsApp with Bharathi Vidyalaya: Sent; principal liked it'},{ts:day(-1)+' 11:05',u:'u4',a:'Added lead Sunrise Model School'},{ts:day(-5)+' 10:20',u:'u4',a:'Added lead Vignan Public School and assigned to Ravi Kumar'},{ts:day(-45)+' 12:00',u:'u1',a:'Released payout Ravi Kumar · Sri Vidya School · MoU signed'}]}
 fillMe();if(d?.me)$('me').value=d.me;if(d?.view)view=d.view;render()}
/* ---- server sync (Cloudflare D1) ---- */
let rev=0,timer=null,last='',online=false;
const sync=t=>window.crmUI.update({syncText:t});
async function load(){online=true;const r=await fetch('/api/state');if(r.status===401){$('login').showModal();return}
 if(r.status===403){$('login').showModal();$('lerr').textContent='This account is inactive or unavailable. Contact your administrator.';return}
 if(r.status===428){$('forcePassword').showModal();return}
 const j=await r.json();rev=j.rev;currentUserId=j.userId||'u1';if(j.data){S=j.data;S.v=3}else{start(null);await save()}
 last=JSON.stringify(S);
 const pr=await fetch('/api/profile');if(pr.status===401){$('login').showModal();return}
 if(pr.status===403){$('login').showModal();$('lerr').textContent='This account is inactive or unavailable. Contact your administrator.';return}
 if(!pr.ok)throw new Error(`Could not load profile (${pr.status})`);
 profile=await pr.json();profileMessage='';
 const profileUser=S.users.find(x=>x.id===profile.userId);if(profileUser){profileUser.name=profile.name;profileUser.phone=profile.phone;profileUser.email=profile.email}
 if(profile.userId==='u1'||profile.permissions?.team){
  const ar=await fetch('/api/accounts');if(!ar.ok)throw new Error(`Could not load team accounts (${ar.status})`);const accountInfo=await ar.json();accounts=accountInfo.accounts||[];teamSchools=accountInfo.schools||[];
 }else{accounts=[];teamSchools=[]}
 fillMe();render();sync('Saved · all changes are stored online')}
async function save(){const body=JSON.stringify(S);if(body===last&&rev)return;sync('Saving…');
 const r=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev,data:S,by:me().name})});
 if(r.status===409){sync('Someone else saved a change. Reloading the latest data… please redo your last change.');return load()}
 if(r.status===401){$('login').showModal();return}
 if(r.status===428||r.status===403){location.reload();return}
 if(!r.ok){sync('Could not save. Check your internet and try again.');return}
 rev=(await r.json()).rev;last=body;sync('Saved · all changes are stored online')}
const _render=render;render=function(){_render();if(online&&S){clearTimeout(timer);timer=setTimeout(save,600)}};
$('lf').addEventListener('submit',async e=>{e.preventDefault();$('lerr').textContent='';try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('loginUser').value,password:$('pw').value})}),body=await r.json().catch(()=>({}));
 if(!r.ok){$('lerr').textContent=body.error||'Unable to sign in.';return}
 $('login').close();$('pw').value='';if(body.mustChangePassword){$('forceCurrent').value='';$('forceNew').value='';$('forceConfirm').value='';$('forceError').textContent='';$('forcePassword').showModal();$('forceCurrent').focus();return}await load();
 }catch(error){$('lerr').textContent=error instanceof Error?error.message:'Unable to sign in.'}});
$('forceForm').addEventListener('submit',async e=>{e.preventDefault();$('forceError').textContent='';try{const r=await fetch('/api/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword:$('forceCurrent').value,newPassword:$('forceNew').value,confirmPassword:$('forceConfirm').value})}),body=await r.json().catch(()=>({}));
 if(!r.ok){$('forceError').textContent=body.error||'Password could not be changed.';return}
 $('forcePassword').close();location.reload();
 }catch(error){$('forceError').textContent=error instanceof Error?error.message:'Password could not be changed.'}});
if(location.protocol==='file:'||location.hostname.endsWith('claude.ai')||location.hostname.endsWith('claudeusercontent.com')){start(null);sync('Offline demo: changes are not saved')}
else load();
}
