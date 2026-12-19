
import { leadContactMessage, normalizeLeadPhone } from './lead-contact.mjs';
import { LEAD_CSV_TEMPLATE, prepareLeadImport } from './lead-import.mjs';
import { calculateQuote, isProgramService, packageServiceText, programServiceCharges, snapshotBundleQuote } from './quotation-pricing.mjs';
import { calculateIncentiveTranches, normalizedReleaseShares } from './incentives.mjs';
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
const ROLES={Admin:'Admin',Sales:'Sales staff',Telecaller:'Telecaller',Channel:'Channel partner (reseller)',Distributor:'Distributor',Freelancer:'Freelancer',School:'School login',PartnerSales:'Partner sales staff'};
const PARTNER=['Channel','Distributor','Freelancer'];
const ADMIN_SCOPED_PARTNER=['Channel','Distributor'];
const PERMS=[['addLeads','Add leads'],['allLeads','See all leads'],['assign','Assign leads'],['quotes','Make quotations'],['approve','Approve discounts'],['invoices','Invoices & payments'],['reports','Reports & log'],['catalog','Catalog & pricing'],['team','Team & partners']];
const DEFAULT_SUBJECTS=['Physics','Chemistry','Mathematics','Biology'];
const SERVICE_BASIS={visit:'Per visit per school',programStudent:'Per programme per student',programGrade:'Per programme per grade',student:'Per student',school:'Per school'};
const DEFAULT_SUBJECT_GROUPS=[
 {id:'PCM',name:'PCM',subjects:['Physics','Chemistry','Mathematics']},
 {id:'PCB',name:'PCB',subjects:['Physics','Chemistry','Biology']},
 {id:'PCMB',name:'PCMB',subjects:['Physics','Chemistry','Mathematics','Biology']}
];
const DEFAULT_PROGRAMS=['SPARK','CATALYST','FUTURE FOUNDATION','MAESTRO-CORE','MAESTRO-PLUS','Customized'];
function ensurePricingSetup(state){
 let changed=false;
 if(!Array.isArray(state.subjects)){state.subjects=[...DEFAULT_SUBJECTS];changed=true}
 if(!Array.isArray(state.subjectGroups)){state.subjectGroups=DEFAULT_SUBJECT_GROUPS.map(group=>({...group,subjects:[...group.subjects]}));changed=true}
 if(!Array.isArray(state.packages)){state.packages=[];changed=true}
 for(const product of state.products||[]){
  if(!product.subjectPrices||typeof product.subjectPrices!=='object'||Array.isArray(product.subjectPrices)){
   product.subjectPrices={};changed=true;
  }
  for(const subject of state.subjects)if(!(subject in product.subjectPrices)){
   product.subjectPrices[subject]=null;changed=true;
  }
 }
 for(const name of DEFAULT_PROGRAMS){
  if(state.products.some(product=>(product.name||'').trim().toLowerCase()===name.toLowerCase()))continue;
  const stem='pg-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  let id=stem,index=1;while(state.products.some(product=>product.id===id))id=`${stem}-${index++}`;
  state.products.push({
   id,name,grades:'',price:0,subjectPrices:Object.fromEntries(state.subjects.map(subject=>[subject,null])),
   active:true
  });
  changed=true;
 }
 return changed;
}
const P=(...k)=>Object.fromEntries(PERMS.map(([x])=>[x,k.includes(x)]));
const SEED=()=>({v:3,
 subjects:[...DEFAULT_SUBJECTS],
 subjectGroups:DEFAULT_SUBJECT_GROUPS.map(group=>({...group,subjects:[...group.subjects]})),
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
/* ---- pages: every menu item has its own address; navigation renders in place without reloading ---- */
const ROUTES={dash:'/dashboard',leads:'/leads',fu:'/follow-ups',inv:'/invoices',quotes:'/quotations',earn:'/incentives',rep:'/reports',log:'/activity-log',cat:'/catalog',part:'/partners',team:'/team',pteam:'/my-sales-team',profile:'/profile'};
const pagePath=(v,o)=>o?`/leads/${encodeURIComponent(o)}`:ROUTES[v]||ROUTES.dash;
function readRoute(){
 const path=location.pathname.replace(/\/+$/,'')||'/',lead=path.match(/^\/leads\/([^/]+)$/);
 if(lead){view='leads';try{open=decodeURIComponent(lead[1])}catch{open=null}return}
 open=null;view=Object.keys(ROUTES).find(key=>ROUTES[key]===path)||'dash';
}
/* Show another page: records it in the browser history so Back/Forward and refresh keep the page. */
function go(nextView,nextOpen=null){
 view=nextView;open=nextOpen;q='';window.crmUI.closeMenus();
 const path=pagePath(view,open);if(location.pathname!==path)history.pushState(null,'',path);
 render();scrollTo(0,0);
}
readRoute();
window.addEventListener('popstate',()=>{readRoute();q='';if(S)render()});
const hot=window.claude?.hot;
const me=()=>S.users.find(u=>u.id===currentUserId)||S.users[0];
const SCOPED_PARTNER_PERMS=['allLeads','assign','invoices','reports'];
const can=k=>!!me().perms[k]||(ADMIN_SCOPED_PARTNER.includes(me().role)&&SCOPED_PARTNER_PERMS.includes(k));
const isSuperAdmin=()=>currentUserId==='u1';
const isAdminScopedPartner=user=>ADMIN_SCOPED_PARTNER.includes(user?.role);
const uName=id=>S.users.find(u=>u.id===id)?.name||'—';
const leadType=lead=>lead?.type==='Existing'?'Existing':'New';
const isLeadActive=lead=>lead?.active!==false;
const normalizeRenewalPeriod=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
const leadLocation=lead=>[lead?.area,lead?.city,lead?.district,lead?.state].map(value=>String(value||'').trim()).filter(Boolean).join(', ');
function contactActions(lead){
 const phone=String(lead?.phone||'').trim();if(!phone)return '';
 const targets=normalizeLeadPhone(phone);
 if(!targets)return '<span class="sub contact-error">Enter a valid phone number to enable contact links.</span>';
 const message=encodeURIComponent(leadContactMessage(lead));
 const label=esc(lead.person||lead.school||phone);
 return `<div class="contact-actions" role="group" aria-label="Contact ${label}"><a href="tel:${targets.tel}" aria-label="Call ${label}">Call</a><a href="https://wa.me/${targets.whatsapp}?text=${message}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp ${label}">WhatsApp</a><a href="sms:${targets.tel}?body=${message}" aria-label="Send SMS to ${label}">SMS</a></div>`;
}
const L=id=>S.leads.find(l=>l.id===id);
const log=(a)=>S.log.unshift({ts:nowTs(),u:me().id,a});
const isPartner=u=>PARTNER.includes(u.role);
const isPartnerStaff=u=>u?.role==='PartnerSales';
const isPartnerManager=()=>isAdminScopedPartner(me());
const managesEarnings=()=>can('team')||isPartnerManager();
/* Channel/Distributor commission covers schools brought in by the partner or its sales staff. */
const attributedTo=(user,lead)=>isAdminScopedPartner(user)
 ?lead.by===user.id||S.users.find(item=>item.id===lead.by)?.partnerId===user.id
 :isPartner(user)?lead.by===user.id:lead.to===user.id;
const roleLabel=u=>isPartnerStaff(u)?`${ROLES.PartnerSales}${S.users.some(x=>x.id===u.partnerId)&&u.partnerId!==me().id?' · '+uName(u.partnerId):''}`:ROLES[u.role]||u.role;
const leadHasHistory=id=>{
 const invoiceIds=new Set(S.inv.filter(item=>item.lead===id).map(item=>item.id));
 return S.leads.some(item=>item.renewalOf===id)||S.fu.some(item=>item.lead===id)||
  S.quotes.some(item=>item.lead===id)||invoiceIds.size>0||
  S.pays.some(item=>invoiceIds.has(item.inv))||
  Object.keys(S.released||{}).some(key=>key.split('|')[1]===id)||
  S.users.some(user=>user.role==='School'&&user.lead===id);
};
const userHasHistory=id=>S.leads.some(item=>item.to===id||item.by===id)||
 S.fu.some(item=>item.by===id)||S.log.some(item=>item.u===id)||
 Object.keys(S.released||{}).some(key=>key.startsWith(`${id}|`))||
 S.users.some(item=>item.partnerId===id);
const productHasQuotes=id=>S.quotes.some(quote=>quote.rows?.some(row=>row.p===id));
const packageHasQuotes=id=>S.quotes.some(quote=>quote.rows?.some(row=>row.pkg===id));
const packagesUsing=test=>(S.packages||[]).filter(test).map(pkg=>pkg.name);
const serviceHasQuotes=id=>S.quotes.some(quote=>quote.svc?.some(selection=>
 (typeof selection==='string'?selection:selection.id)===id));
const canManageLead=lead=>can('addLeads')&&
 (can('allLeads')||lead.by===me().id||lead.to===me().id);

/* ---- pricing ---- */
const calcQ=qt=>calculateQuote(qt,{
 products:S.products,services:S.services,tiers:S.tiers,specials:S.specials,
 subjectGroups:S.subjectGroups||[],packages:S.packages||[]
});
const pricingCatalog=()=>({products:S.products,services:S.services,subjectGroups:S.subjectGroups||[],packages:S.packages||[],tiers:S.tiers,specials:S.specials});
const accepted=lid=>S.quotes.filter(x=>x.lead===lid&&x.status==='Accepted').pop();
const contract=lid=>{const a=accepted(lid);return a?calcQ(a).total:0};
const collected=lid=>S.pays.filter(p=>S.inv.find(i=>i.id===p.inv)?.lead===lid).reduce((a,b)=>a+b.amt,0);
const invPaid=i=>S.pays.filter(p=>p.inv===i.id).reduce((a,b)=>a+b.amt,0);
function makeInvoices(lid){const t=contract(lid);if(!t||S.inv.some(i=>i.lead===lid))return;
 S.sched.forEach((s,k)=>S.inv.push({id:'i'+Date.now()+k,lead:lid,no:'SP-INV-'+(101+S.inv.length),label:s.label,amt:Math.round(t*s.pct/100),due:day(s.days)}))}

/* ---- earnings (incentive / commission) ---- */
function earnings(uid){const u=S.users.find(x=>x.id===uid);const out=[];if(!u||!u.rate)return out;
 const wonLeads=S.leads.filter(lead=>lead.stage==='Won'&&
  attributedTo(u,lead));
 for(const lead of wonLeads){const quote=accepted(lead.id);if(!quote)continue;
  const tranches=calculateIncentiveTranches({
   contractValue:calcQ(quote).total,rate:u.rate,collected:collected(lead.id),delivered:lead.delivered,
   userId:uid,leadId:lead.id,rules:S.rel,released:S.released,releaseDate:nextRelease()
  });
  out.push(...tranches.map(tranche=>({...tranche,lead})));
 }
 return out}
const nextRelease=()=>{const d=new Date();if(d.getDate()>S.releaseDay)d.setMonth(d.getMonth()+1);d.setDate(S.releaseDay);return ds(d)};

/* ---- visibility ---- */
function myLeads(){const u=me();if(u.role==='School')return S.leads.filter(l=>l.id===u.lead);if(can('allLeads'))return S.leads;return S.leads.filter(l=>l.to===u.id||l.by===u.id)}
function tabs(){const u=me();if(u.role==='School')return[['dash','Overview'],['quotes','Quotations'],['inv','Invoices'],['fu','Follow-ups']];
 const t=[['dash','Dashboard'],['leads','Leads'],['fu','Follow-ups']];
 if(can('invoices')||can('allLeads'))t.push(['inv','Invoices']);
 if(u.rate||(can('team')&&can('allLeads'))||isPartnerManager())t.push(['earn',isPartnerManager()?'Team commission & incentives':isPartner(u)?'My commission':can('team')?'Incentives & commission':'My incentive']);
 if(can('reports'))t.push(['rep','Reports'],['log','Activity log']);
 if(can('catalog'))t.push(['cat','Catalog & pricing']);
 if(can('team'))t.push(['part','Partners'],['team','Team & permissions']);
 if(isPartnerManager())t.push(['pteam','My sales team']);
 return t}

function fillMe(){const sel=$('me'),u=S.users.find(x=>x.id===currentUserId)||S.users.find(x=>x.id==='u1');currentUserId=u.id;sel.innerHTML=`<option value="${esc(u.id)}">${esc(u.name)}</option>`;sel.value=u.id}
let render=function(){const t=tabs();if(!t.some(x=>x[0]===view)&&view!=='profile')view='dash';
 const action=renderActionMenu();
 window.crmUI.update({navItems:t.map(([key,label])=>[key,label,pagePath(key)]),activeView:view,userName:me().name,avatarUrl:profile.avatarDataUrl||'/icon.png',
  dueCount:action.dueCount,actionHtml:action.html,mainHtml:open?leadPage(L(open)):V[view]()});
 // Pages the user cannot open (or a lead they cannot see) settle on an allowed page; keep the address in step.
 const path=pagePath(view,open);if(location.pathname!==path)history.replaceState(null,'',path);
 const lead=open&&L(open),label=lead?lead.school:view==='profile'?'Profile':t.find(x=>x[0]===view)?.[1];
 document.title=label?`${label} · SPECTROPY CRM`:'SPECTROPY CRM';}

const kpi=(v,l,a)=>`<div class="kpi${a?' a':''}"><b>${v}</b><span>${l}</span></div>`;
const chartColors=['a1','a2','b1','b2','c1','c2'];
const bars=(rows,fmt=x=>x)=>{const m=Math.max(1,...rows.map(r=>r[1]));return rows.map(([k,v],i)=>`<div class="bar palette-${chartColors[i%chartColors.length]}"><span>${esc(k)}</span><i style="width:${v/m*100}%"></i><em>${fmt(v)}</em></div>`).join('')};
const stageColors={New:'a2',Contacted:'b1',Meeting:'b2',Demo:'b1',Proposal:'c1',Negotiation:'c1',Won:'a1',Lost:'c2'};
const stageTag=s=>`<span class="tag ${stageColors[s]||''}">${esc(s)}</span>`;
const myFu=()=>{const ids=new Set(myLeads().filter(isLeadActive).map(l=>l.id));return S.fu.filter(f=>ids.has(f.lead)&&(can('allLeads')||me().role==='School'||f.by===me().id||L(f.lead)?.to===me().id))};
function renderActionMenu(){const due=myFu().filter(f=>!f.done&&f.due<=today).sort((a,b)=>a.due.localeCompare(b.due)),earnTab=tabs().find(x=>x[0]==='earn'),earned=(can('team')&&can('allLeads'))||isPartnerManager()?S.users.flatMap(u=>earnings(u.id)):earnings(me().id),eligible=earned.filter(x=>x.ok&&!x.rel).reduce((sum,x)=>sum+x.amt,0);
 const notices=due.length?due.slice(0,5).map(f=>{const lead=L(f.lead);return `<a class="notification-item" href="${esc(pagePath('leads',f.lead))}" data-open="${esc(f.lead)}"><span class="tag ${f.due<today?'r':''}">${f.due<today?'Overdue':'Due today'}</span><strong>${esc(lead?.school||'Lead')}</strong><span>${esc(f.note||'Follow-up')}</span></a>`}).join(''):'<p class="muted">No follow-ups due today.</p>';
 const html=`<button type="button" class="action-menu-row" data-v="profile"><span>Profile</span><span class="muted">Account details and password</span></button><section class="action-section"><h3>Notifications <span class="muted">${due.length} due</span></h3>${notices}${due.length>5?'<button type="button" class="ghost sm" data-v="fu">View all follow-ups</button>':''}</section>${earnTab?`<button type="button" class="action-menu-row" data-v="earn"><span>${esc(earnTab[1])}</span><span class="muted">${inr(eligible)} eligible</span></button>`:''}<div class="menu-divider" role="separator"></div><button type="button" class="action-logout" data-logout="true">Log out</button>`;
 return {html,dueCount:due.length}}

const V={};
V.dash=()=>{const u=me(),ls=myLeads().filter(l=>u.role==='School'||isLeadActive(l)),fu=myFu().filter(f=>!f.done);
 if(u.role==='School'){const l=ls[0],c=contract(l.id),col=collected(l.id);return `<div class="bar2"><h2>Welcome, ${esc(l.school)}</h2></div><div class="kpis">${kpi(l.stage==='Won'?'Partner':'In discussion','partnership status')}${kpi(inr(c),'agreed programme value')}${kpi(inr(c-col),'balance to pay',1)}${kpi(fu.length,'open follow-ups with SPECTROPY')}</div><div class="panel"><h3>Your SPECTROPY contact</h3><p>${esc(uName(l.to))} · ${esc(S.users.find(x=>x.id===l.to)?.phone)}</p></div>`}
 const due=fu.filter(f=>f.due<=today),od=fu.filter(f=>f.due<today),open_=ls.filter(l=>!['Won','Lost'].includes(l.stage));
 const won=ls.filter(l=>l.stage==='Won'),wonV=won.reduce((a,l)=>a+contract(l.id),0),col=won.reduce((a,l)=>a+collected(l.id),0);
 const e=earnings(u.id),earned=e.filter(x=>x.ok).reduce((a,b)=>a+b.amt,0);
 return `<div class="bar2"><h2>${due.length?`${due.length} follow-up${due.length>1?'s':''} due today${od.length?`, ${od.length} overdue`:''}`:'No follow-ups due today'}</h2>${can('addLeads')?'<button class="hot" data-add="lead">+ Add lead</button>':''}</div>
 <div class="kpis">${kpi(open_.length,'open opportunities')}${kpi(won.length,'opportunities won')}${kpi(inr(wonV),'contract value won')}${kpi(inr(col),'fees collected')}${u.rate?kpi(inr(earned),isPartner(u)?'commission earned':'incentive earned',1):kpi(inr(wonV-col),'still to collect',1)}</div>
 <div class="row2"><div class="panel"><h3>Today's follow-ups</h3>${fuList(due)}</div>
 <div class="panel"><h3>Leads by stage</h3>${bars(STAGES.map(s=>[s,ls.filter(l=>l.stage===s).length]))}</div></div>`};
const fuList=l=>l.length?`<table class="stack"><tbody>${l.sort((a,b)=>a.due.localeCompare(b.due)).map(f=>`<tr><td><span class="tag ${f.done?'g':f.due<today?'r':f.due===today?'y':''}">${f.done?'Done':f.due<today?'Overdue':f.due===today?'Today':f.due}</span></td><td><b>${esc(f.type)}</b> · <a href="${esc(pagePath('leads',f.lead))}" data-open="${esc(f.lead)}">${esc(L(f.lead)?.school)}</a><br>${esc(f.note)}${f.out?`<br><span class="sub">Outcome: ${esc(f.out)}</span>`:''}</td><td class="sub">${esc(uName(f.by))}</td><td>${f.done||me().role==='School'?'':`<button class="ghost sm" data-done="${f.id}">Mark done</button>`}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nothing here</p>';

V.leads=()=>{let ls=myLeads();const st=$('fst')?.value||'',type=$('ftype')?.value||'',active=$('factive')?.value||'active';if(active==='active')ls=ls.filter(isLeadActive);if(active==='inactive')ls=ls.filter(l=>!isLeadActive(l));if(st)ls=ls.filter(l=>l.stage===st);if(type)ls=ls.filter(l=>leadType(l)===type);if(q)ls=ls.filter(l=>(l.school+l.person+leadLocation(l)+l.phone+leadType(l)+(l.renewalPeriod||'')).toLowerCase().includes(q.toLowerCase()));
 return `<div class="bar2"><h2>School leads</h2><div class="f"><input id="q" placeholder="Search school, person, area or location" value="${esc(q)}" aria-label="Search"><select id="factive" aria-label="Lead status"><option value="active"${active==='active'?' selected':''}>Active leads</option><option value="inactive"${active==='inactive'?' selected':''}>Inactive leads</option><option value="all"${active==='all'?' selected':''}>All leads</option></select><select id="ftype" aria-label="Lead type"><option value="">All types</option><option value="New"${type==='New'?' selected':''}>New</option><option value="Existing"${type==='Existing'?' selected':''}>Existing</option></select><select id="fst" aria-label="Stage"><option value="">All stages</option>${STAGES.map(s=>`<option${s===st?' selected':''}>${s}</option>`).join('')}</select>${can('addLeads')?'<button type="button" class="ghost" id="leadTemplate">CSV template</button><label class="lead-upload">Upload CSV<input id="leadCsv" type="file" accept=".csv,text/csv" aria-label="Upload leads CSV"></label><button class="hot" data-add="lead">+ Add lead</button>':''}</div></div><p class="sub">Upload up to 500 leads per CSV. Type, School, and Student Strength are required. Existing schools do not need a prior CRM record; include a Renewal Cycle. Replace the template sample row with real lead data; the marked sample is skipped. Leads with follow-ups, quotes, invoices, payments, renewal links, incentives, or school logins cannot be deleted; deactivate them instead. Inactive leads stay available in reports and the Inactive leads filter.</p>
 <div class="scroll"><table class="stack"><thead><tr><th>School</th><th>Type / cycle</th><th>Decision maker</th><th class="n">Strength</th><th>Source</th><th>Assigned to</th><th>Stage</th><th>Active</th><th>Actions</th></tr></thead><tbody>
 ${ls.map(l=>`<tr><td><a href="${esc(pagePath('leads',l.id))}" data-open="${esc(l.id)}"><b>${esc(l.school)}</b></a><br><span class="sub">${esc(leadLocation(l))}</span></td><td><span class="tag ${leadType(l)==='Existing'?'y':''}">${leadType(l)}</span>${l.renewalPeriod?`<br><span class="sub">${esc(l.renewalPeriod)}</span>`:''}</td><td>${esc(l.person)} (${esc(l.prole)})<br><span class="sub">${esc(l.phone)}</span>${contactActions(l)}</td><td class="n">${(+l.strength).toLocaleString('en-IN')}</td><td>${esc(l.source)}<br><span class="sub">added by ${esc(uName(l.by))}</span></td><td>${can('assign')?`<select data-as="${l.id}" aria-label="Assign">${userOpts(l.to)}</select>`:esc(uName(l.to))}</td><td>${stageTag(l.stage)}</td><td>${canManageLead(l)?`<input type="checkbox" data-la="${esc(l.id)}" ${isLeadActive(l)?'checked':''} aria-label="${isLeadActive(l)?'Deactivate':'Activate'} ${esc(l.school)}">`:isLeadActive(l)?'Active':'Inactive'}</td><td>${canManageLead(l)?`<div class="contact-actions"><button class="ghost sm" data-edit-lead="${esc(l.id)}">Edit</button><button class="ghost sm" data-delete-lead="${esc(l.id)}">Delete</button></div>`:'—'}</td></tr>`).join('')||'<tr><td colspan="9" class="empty">No leads</td></tr>'}</tbody></table></div>`};
const userOpts=sel=>S.users.filter(u=>u.active&&u.role!=='School').map(u=>`<option value="${u.id}"${u.id===sel?' selected':''}>${esc(u.name)} · ${esc((ROLES[u.role]||u.role).split(' (')[0])}</option>`).join('');

function leadPage(l){if(!l){open=null;return V[view]()}
 const qs=S.quotes.filter(x=>x.lead===l.id),fu=S.fu.filter(f=>f.lead===l.id),inv=S.inv.filter(i=>i.lead===l.id),school=me().role==='School',active=isLeadActive(l);
 return `<p><a href="${pagePath(view)}" data-back>← Back to ${school?'overview':'leads'}</a></p>
 <div class="bar2"><div><h2>${esc(l.school)}</h2><p class="sub">${leadLocation(l)?`${esc(leadLocation(l))} · `:''}${(+l.strength).toLocaleString('en-IN')} students · ${esc(l.person)} (${esc(l.prole)}) · ${esc(l.phone)} · assigned to ${esc(uName(l.to))}</p><p class="sub">${leadType(l)==='Existing'?`Existing renewal · ${esc(l.renewalPeriod||'cycle not set')}${l.renewalOf&&L(l.renewalOf)?` · linked to ${esc(L(l.renewalOf).school)}`:''}`:'New lead'}</p>${contactActions(l)}</div><div>${stageTag(l.stage)}<p class="sub">${isLeadActive(l)?'Active':'Inactive'}</p>${!school&&canManageLead(l)?`<div class="contact-actions"><button class="ghost sm" data-edit-lead="${esc(l.id)}">Edit</button><button class="ghost sm" data-delete-lead="${esc(l.id)}">Delete</button></div>`:''}</div></div>
 ${school?'':`<div class="panel"><h3>Stage</h3>${active?`<div class="stages">${STAGES.map(s=>`<button class="${s===l.stage?'hot':'ghost'}" data-stage="${s}">${s}</button>`).join('')}</div>`:'<p class="sub">This lead is inactive. Reactivate it to resume pipeline activity.</p>'}${canManageLead(l)?`<label class="f" style="margin-top:8px"><input type="checkbox" data-la="${esc(l.id)}" ${active?'checked':''}> Active lead</label>`:''}${active&&l.stage==='Won'&&can('allLeads')?`<label class="f" style="margin-top:8px"><input type="checkbox" id="deliv" ${l.delivered?'checked':''}> Programme delivered (unlocks the last incentive stage)</label>`:''}</div>`}
 <div class="row2"><div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Follow-ups</h3>${school||!active?'':'<button class="hot sm" data-add="fu">+ Follow-up</button>'}</div>${fuList(fu)}</div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Quotations</h3>${can('quotes')&&!school&&active?'<button class="hot sm" data-add="quote">+ New quotation</button>':''}</div>${qTable(qs)}</div></div>
 ${inv.length?`<div class="panel"><h3>Invoices & collections</h3>${invTable(inv)}</div>`:''}`}
const qStat=s=>`<span class="tag ${s==='Accepted'||s==='Approved'?'g':s==='Pending approval'?'y':''}">${s}</span>`;
function qTable(qs){if(!qs.length)return '<p class="empty">No quotation yet</p>';return qs.map((x,k)=>{const c=calcQ(x),leadActive=isLeadActive(L(x.lead));return `<details${k===qs.length-1?' open':''} class="panel" style="padding:10px;border:1px solid var(--line)"><summary><b>v${x.ver}</b> · ${x.date} · <b>${inr(c.total)}</b> · ${c.n} students · ${inr(c.per)}/student ${qStat(x.status)}</summary>
 <table style="margin-top:8px"><tbody>${c.lines.map(r=>`<tr><td>${esc(r[0])}</td><td class="sub">${esc(r[1])}</td><td class="n">${inr(r[2])}</td></tr>`).join('')}
 <tr><td colspan="2">Subtotal</td><td class="n">${inr(c.base)}</td></tr><tr><td colspan="2">Strength discount (${c.n} students → ${c.tier.pct}%)</td><td class="n">−${inr(c.d1)}</td></tr>${c.sp?`<tr><td colspan="2">${esc(c.sp.name)} (${c.sp.pct}%)</td><td class="n">−${inr(c.d2)}</td></tr>`:''} <tr><td colspan="2"><b>Total quotation</b></td><td class="n"><b>${inr(c.total)}</b></td></tr></tbody></table>
 <div class="f" style="margin-top:8px"><button class="ghost sm" data-quote-pdf="${esc(x.id)}">Print / Save PDF</button>${leadActive&&x.status==='Pending approval'&&can('approve')?`<button class="hot sm" data-qa="${x.id}">Approve discount</button>`:''}${leadActive&&['Draft','Approved'].includes(x.status)&&(me().role==='School'||can('quotes'))?`<button class="sm" data-qacc="${x.id}">Mark accepted by school</button>`:''}</div></details>`}).join('')}
function printQuotePdf(id){
 const quote=S.quotes.find(item=>item.id===id),lead=quote&&L(quote.lead);
 if(!quote||!lead){sync('Quotation details could not be found.');return}
 const c=calcQ(quote),lineRows=c.lines.map(line=>`<tr><td>${esc(line[0])}</td><td>${esc(line[1])}</td><td class="amount">${inr(line[2])}</td></tr>`).join('');
 const win=window.open('','_blank');
 if(!win){sync('Allow pop-ups to print or save this quotation as a PDF.');return}
 win.document.open();
 win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>SPECTROPY Quotation · ${esc(lead.school)}</title><style>
 body{font:14px/1.5 Arial,sans-serif;color:#142b50;margin:36px}header{display:flex;justify-content:space-between;align-items:start;border-bottom:3px solid #0878be;padding-bottom:16px;margin-bottom:24px}h1{font-size:23px;margin:0;color:#142b63}h2{font-size:20px;margin:24px 0 8px}p{margin:4px 0}.muted{color:#62748a}.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;padding:14px;background:#f3f6fb;border-radius:10px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #dce5ef}.amount{text-align:right;white-space:nowrap}.totals{margin:20px 0 0 auto;width:min(420px,100%)}.totals p{display:flex;justify-content:space-between;gap:20px;padding:4px 0}.grand{border-top:2px solid #142b63;margin-top:8px;padding-top:12px!important;font-weight:bold;font-size:18px}.offer{margin:22px 0;padding:16px;background:#eaf3fc;border-left:5px solid #0878be;border-radius:8px}.offer strong{display:block;font-size:25px;color:#0878be}.footer{margin-top:36px;padding-top:12px;border-top:1px solid #dce5ef;color:#62748a;font-size:12px}@media print{body{margin:16mm}header,.offer,.meta,table{break-inside:avoid}}
 </style></head><body><header><div><h1>SPECTROPY · PROGRAMME QUOTATION</h1><p class="muted">Bundle offer for ${esc(lead.school)}</p></div><div><b>Quotation v${quote.ver}</b><br>${esc(quote.date)}<br>Status: ${esc(quote.status)}</div></header>
 <section class="meta"><p><b>School</b><br>${esc(lead.school)}</p><p><b>Lead type</b><br>${esc(leadType(lead))}</p><p><b>Location</b><br>${esc(leadLocation(lead)||'—')}</p><p><b>Contact</b><br>${esc(lead.person||'—')} · ${esc(lead.phone||'—')}</p><p><b>Students in quotation</b><br>${c.n.toLocaleString('en-IN')}</p><p><b>Student strength</b><br>Updated from per-grade counts</p></section>
 <h2>Programme bundles and services</h2><table><thead><tr><th>Item</th><th>Calculation</th><th class="amount">Amount</th></tr></thead><tbody>${lineRows||'<tr><td colspan="3">No quotation items</td></tr>'}</tbody></table>
 <div class="totals"><p><span>Programme bundle subtotal</span><b>${inr(c.programBase-(c.packageBase||0))}</b></p>${c.packageBase?`<p><span>Bundle packages subtotal (all-inclusive)</span><b>${inr(c.packageBase)}</b></p>`:''}<p><span>Service visits subtotal</span><b>${inr(c.serviceBase)}</b></p><p><span>Strength discount · ${Number(c.tier.pct)||0}%</span><b>−${inr(c.d1)}</b></p>${c.sp?`<p><span>${esc(c.sp.name)} · ${Number(c.sp.pct)||0}%</span><b>−${inr(c.d2)}</b></p>`:''}<p class="grand"><span>Total quotation</span><span>${inr(c.total)}</span></p></div>
 <section class="offer"><p>FINAL BUNDLE OFFER · PER STUDENT</p><strong>${inr(c.per)} / student</strong><p class="muted">Includes selected subject groups and bundle packages, grade-wise student counts, selected service visits, and applicable discounts.</p></section>
 <p class="footer">This quotation is prepared for ${esc(lead.school)} by SPECTROPY. Student strength is the sum of the grade counts shown above. Prices are in Indian Rupees.</p></body></html>`);
 win.document.close();win.focus();setTimeout(()=>win.print(),250);
}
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

V.earn=()=>{
 const u=me(),all=managesEarnings(),us=all?S.users.filter(user=>user.rate&&user.active):[u];
 const rows=us.flatMap(user=>earnings(user.id).map(row=>({...row,u:user})));
 const queued=rows.filter(row=>row.ok&&!row.rel).sort((a,b)=>
  a.scheduleDate.localeCompare(b.scheduleDate)||a.lead.school.localeCompare(b.lead.school));
 const sum=filter=>inr(rows.filter(filter).reduce((total,row)=>total+row.amt,0));
 const totalWeight=S.rel.reduce((total,rule)=>total+(Number(rule.share)||0),0);
 const effectiveShares=normalizedReleaseShares(S.rel);
 const pct=value=>`${Number(value).toFixed(2).replace(/\.?0+$/,'')}%`;
 const relevantLeads=S.leads.filter(lead=>lead.stage==='Won'&&
  (all||attributedTo(u,lead)));
 const withoutQuote=relevantLeads.filter(lead=>!accepted(lead.id)).length;
 const withoutRate=relevantLeads.filter(lead=>accepted(lead.id)&&!S.users.some(user=>
  user.active&&user.rate>0&&attributedTo(user,lead))).length;
 const alerts=[
  withoutQuote?`${withoutQuote} Won lead${withoutQuote===1?' has':'s have'} no accepted quotation; no contract amount can be calculated.`:'',
  withoutRate?`${withoutRate} Won lead${withoutRate===1?' has':'s have'} no active attributed user with a non-zero rate.`:''
 ].filter(Boolean);
 const personCell=row=>all?`<td>${esc(row.u.name)}<br><span class="sub">${esc(roleLabel(row.u))} · ${row.u.rate}%</span></td>`:'';
 const queueHtml=queued.length?`<div class="scroll"><table class="stack"><thead><tr>${all?'<th>Person</th>':''}<th>School</th><th>Stage</th><th class="n">Amount</th><th>Scheduled release</th>${all?'<th></th>':''}</tr></thead><tbody>${queued.map(row=>`<tr>${personCell(row)}<td>${esc(row.lead.school)}</td><td>${esc(row.stage)}</td><td class="n">${inr(row.amt)}</td><td>${esc(row.scheduleDate)}</td>${all?`<td>${isPartnerManager()&&row.u.id===me().id?'<span class="sub">Paid by SPECTROPY</span>':`<button class="ghost sm" data-rel="${esc(row.key)}">Mark paid</button>`}</td>`:''}</tr>`).join('')}</tbody></table></div>`:'<p class="empty">No eligible payouts are currently queued. Won leads need an accepted quotation, an active attributed user with a non-zero rate, and the relevant release condition.</p>';
 const scheduleHtml=rows.length?`<div class="scroll"><table class="stack"><thead><tr>${all?'<th>Person</th>':''}<th>School</th><th>Stage</th><th class="n">Incentive amount</th><th>Schedule / status</th></tr></thead><tbody>${rows.map(row=>`<tr>${personCell(row)}<td>${esc(row.lead.school)}</td><td>${esc(row.stage)}</td><td class="n">${inr(row.amt)}</td><td>${row.rel?`<span class="tag g">Paid ${esc(row.rel)}</span>`:row.scheduleDate?`<span class="tag y">Queued · ${esc(row.scheduleDate)}</span>`:'<span class="tag">Locked</span>'}</td></tr>`).join('')}</tbody></table></div>`:`<p class="empty">No Won lead has an accepted quotation and an attributed non-zero rate yet.</p>`;
 return `<div class="bar2"><h2>${isPartnerManager()?'Team commission & incentives':all?'Incentives & commission':isPartner(u)?'My commission':'My incentive'}</h2><span class="sub">Next release date: <b>${nextRelease()}</b> (monthly, day ${S.releaseDay})</span></div>
 ${alerts.length?`<div class="panel" role="status"><h3>Incentives need attention</h3><ul>${alerts.map(alert=>`<li>${esc(alert)}</li>`).join('')}</ul></div>`:''}
 <div class="kpis">${kpi(sum(()=>true),'total incentive')}${kpi(sum(row=>row.ok&&!row.rel),'queued for payout',1)}${kpi(sum(row=>row.rel),'paid')}${kpi(sum(row=>!row.ok),'locked')}</div>
 <div class="panel"><h3>Payout queue</h3><p class="sub">Each eligible tranche is scheduled for the next configured monthly release date.</p>${queueHtml}</div>
 <div class="panel"><h3>Incentive schedule</h3>${scheduleHtml}</div>
 <div class="panel"><h3>Release rules</h3><p class="sub">Total incentive = accepted quotation value × the attributed user's rate. Stage weights are normalized proportionally so the scheduled tranches total 100% of that incentive.</p>${totalWeight&&Math.abs(totalWeight-100)>.01?`<p class="sub">Configured weights total ${pct(totalWeight)}; effective payout shares below are normalized.</p>`:''}${S.rel.map((rule,index)=>`<div class="bar"><span>${esc(rule.name)}</span><i style="width:${effectiveShares[index]}%"></i><em>${pct(effectiveShares[index])}</em></div>`).join('')}</div>`;
};

function reportData(){
 const leads=S.leads.filter(l=>(!reportFrom||l.created>=reportFrom)&&(!reportTo||l.created<=reportTo));
 const ids=new Set(leads.map(l=>l.id)),newLeads=leads.filter(l=>leadType(l)==='New'),existingLeads=leads.filter(l=>leadType(l)==='Existing'),inactiveLeads=leads.filter(l=>!isLeadActive(l)),won=leads.filter(l=>l.stage==='Won');
 const wonNew=newLeads.filter(l=>l.stage==='Won'),wonExisting=existingLeads.filter(l=>l.stage==='Won');
 const openLeads=leads.filter(l=>isLeadActive(l)&&!['Won','Lost'].includes(l.stage));
 const followups=S.fu.filter(f=>f.done&&f.doneOn&&(!reportFrom||f.doneOn>=reportFrom)&&(!reportTo||f.doneOn<=reportTo)&&ids.has(f.lead));
 const overdue=S.fu.filter(f=>!f.done&&f.due<today&&ids.has(f.lead));
 const value=won.reduce((n,l)=>n+contract(l.id),0),collectedTotal=won.reduce((n,l)=>n+collected(l.id),0);
 const team=S.users.filter(u=>u.active&&u.role!=='School').map(u=>{
  const owned=leads.filter(l=>l.to===u.id),wins=owned.filter(l=>l.stage==='Won');
  const staffLeads=leads.filter(lead=>lead.to===u.id||lead.by===u.id).map(lead=>({
   school:lead.school,type:leadType(lead),stage:lead.stage,source:lead.source||'Unspecified',
   assigned:lead.to===u.id,added:lead.by===u.id,active:isLeadActive(lead),
   strength:+lead.strength||0,created:lead.created,quotes:S.quotes.filter(quote=>quote.lead===lead.id).length,
   followups:S.fu.filter(item=>item.lead===lead.id&&item.done&&item.doneOn&&
    (!reportFrom||item.doneOn>=reportFrom)&&(!reportTo||item.doneOn<=reportTo)).length,
   value:lead.stage==='Won'?contract(lead.id):0,collected:collected(lead.id)
  }));
  return {id:u.id,name:u.name,role:ROLES[u.role],owned:owned.length,added:leads.filter(l=>l.by===u.id).length,
   completed:followups.filter(f=>f.by===u.id).length,overdue:overdue.filter(f=>L(f.lead)?.to===u.id).length,
   won:wins.length,rate:owned.length?wins.length/owned.length:0,value:wins.reduce((n,l)=>n+contract(l.id),0),
   collected:wins.reduce((n,l)=>n+collected(l.id),0),leads:staffLeads};
 });
 const sourceMap=Object.create(null);leads.forEach(l=>{const key=l.source||'Unspecified';if(!sourceMap[key])sourceMap[key]={source:key,total:0,won:0,value:0};sourceMap[key].total++;if(l.stage==='Won'){sourceMap[key].won++;sourceMap[key].value+=contract(l.id)}});
 const sources=Object.values(sourceMap).sort((a,b)=>b.total-a.total);
 const stages=STAGES.map(stage=>{const group=leads.filter(l=>l.stage===stage);return {stage,count:group.length,strength:group.reduce((n,l)=>n+(+l.strength||0),0)}});
 return {leads,newLeads,existingLeads,inactiveLeads,won,wonNew,wonExisting,openLeads,followups,overdue,team,sources,stages,value,collectedTotal,
  winRate:leads.length?won.length/leads.length:0,range:`${reportFrom||'All dates'} to ${reportTo||'Present'}`};
}

V.rep=()=>{const d=reportData();
 const sourceTable=d.sources.map(s=>`<tr><td>${esc(s.source)}</td><td class="n">${s.total}</td><td class="n">${s.won}</td><td class="n">${(s.total?s.won/s.total*100:0).toFixed(1)}%</td><td class="n">${inr(s.value)}</td></tr>`).join('');
 const teamTable=d.team.map(x=>`<tr><td><b>${esc(x.name)}</b><br><span class="sub">${esc(x.role)}</span></td><td class="n">${x.owned}</td><td class="n">${x.added}</td><td class="n">${x.completed}</td><td class="n">${x.overdue?`<span class="tag r">${x.overdue}</span>`:0}</td><td class="n">${x.won}</td><td class="n">${(x.rate*100).toFixed(1)}%</td><td class="n">${inr(x.value)}</td><td class="n">${inr(x.collected)}</td></tr>`).join('');
 const teamDetails=d.team.map(x=>`<details class="panel staff-report-detail"><summary><b>${esc(x.name)}</b> · ${esc(x.role)} · ${x.owned} owned · ${x.won} won · ${inr(x.value)} won value</summary><div class="scroll"><table class="stack report-table"><thead><tr><th>School</th><th>Attribution</th><th>Lead status</th><th>Type</th><th>Stage</th><th>Source</th><th class="n">Students</th><th>Created</th><th class="n">Quotes</th><th class="n">Follow-ups</th><th class="n">Won value</th><th class="n">Collected</th></tr></thead><tbody>${x.leads.map(l=>`<tr><td>${esc(l.school)}</td><td>${l.assigned?'Assigned':''}${l.assigned&&l.added?' · ':''}${l.added?'Added':''}</td><td>${l.active?'Active':'Inactive'}</td><td>${esc(l.type)}</td><td>${esc(l.stage)}</td><td>${esc(l.source)}</td><td class="n">${l.strength.toLocaleString('en-IN')}</td><td>${esc(l.created)}</td><td class="n">${l.quotes}</td><td class="n">${l.followups}</td><td class="n">${inr(l.value)}</td><td class="n">${inr(l.collected)}</td></tr>`).join('')||'<tr><td colspan="12" class="empty">No associated leads in this period</td></tr>'}</tbody></table></div></details>`).join('');
 const stageBars=bars(d.stages.map(x=>[x.stage,x.count]));
 const strengthBars=bars(d.stages.map(x=>[x.stage,x.strength]),v=>v.toLocaleString('en-IN'));
 return `<div class="bar2"><div><h2>Sales analytics</h2><p class="sub">Lead cohort and team activity · ${esc(d.range)}</p></div><div class="report-actions"><button class="ghost" data-export="xlsx">Export Excel</button><button class="hot" data-export="pdf">Export PDF</button></div></div>
 <div class="panel report-filters"><label>Leads created from<input type="date" id="reportFrom" value="${esc(reportFrom)}"></label><label>Through<input type="date" id="reportTo" value="${esc(reportTo)}"></label><button class="ghost sm" data-export="reset">Last 30 days</button></div>
 <div class="kpis">${kpi(d.newLeads.length,'new opportunities')}${kpi(d.existingLeads.length,'existing renewals')}${kpi(d.openLeads.length,'active open pipeline')}${kpi(d.inactiveLeads.length,'inactive leads')}${kpi(d.wonNew.length,'new business won')}${kpi(d.wonExisting.length,'renewals won')}${kpi((d.winRate*100).toFixed(1)+'%','opportunity win rate')}${kpi(inr(d.value),'won contract value')}${kpi(inr(d.collectedTotal),'fees collected')}${kpi(d.followups.length,'follow-ups completed')}${kpi(d.overdue.length,'overdue follow-ups',d.overdue.length>0)}</div>
 <div class="row2"><div class="panel"><h3>Pipeline by stage</h3><div class="report-chart">${stageBars}</div></div><div class="panel"><h3>Student strength by stage</h3><div class="report-chart">${strengthBars}</div></div></div>
 <div class="panel"><h3>Team performance</h3><p class="sub">Lead cohort is based on creation date. Follow-up activity uses completion date.</p><div class="scroll"><table class="stack report-table"><thead><tr><th>Team member</th><th class="n">Owned</th><th class="n">Added</th><th class="n">Follow-ups done</th><th class="n">Overdue</th><th class="n">Won</th><th class="n">Win rate</th><th class="n">Won value</th><th class="n">Collected</th></tr></thead><tbody>${teamTable||'<tr><td colspan="9" class="empty">No team performance for this period</td></tr>'}</tbody></table></div></div>
 <div class="panel"><h3>Detailed report by sales staff</h3><p class="sub">Expand a team member for lead-level stage, source, quote, follow-up, contract, and collection details.</p>${teamDetails||'<p class="empty">No staff data for this period</p>'}</div>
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
 const d=reportData(),summary=[['SPECTROPY CRM - Sales Analytics'],['Report period',d.range],['Generated',today],['Opportunities created',d.leads.length],['New opportunities',d.newLeads.length],['Existing renewals',d.existingLeads.length],['Inactive leads',d.inactiveLeads.length],['Active open pipeline',d.openLeads.length],['New business won',d.wonNew.length],['Renewals won',d.wonExisting.length],['Opportunity win rate',d.winRate],['Won contract value (INR)',d.value],['Fees collected (INR)',d.collectedTotal],['Follow-ups completed',d.followups.length],['Overdue follow-ups',d.overdue.length]];
 const team=[['Team member','Role','Opportunities owned','Opportunities added','Follow-ups completed','Overdue follow-ups','Won','Win rate','Won value (INR)','Collected (INR)'],...d.team.map(x=>[x.name,x.role,x.owned,x.added,x.completed,x.overdue,x.won,x.rate,x.value,x.collected])];
 const staffDetails=[['Team member','Role','School','Attribution','Lead status','Type','Stage','Source','Students','Created','Quotes','Follow-ups completed','Won value (INR)','Collected (INR)'],...d.team.flatMap(x=>x.leads.map(l=>[x.name,x.role,l.school,`${l.assigned?'Assigned':''}${l.assigned&&l.added?' / ':''}${l.added?'Added':''}`,l.active?'Active':'Inactive',l.type,l.stage,l.source,l.strength,l.created,l.quotes,l.followups,l.value,l.collected]))];
 const sources=[['Lead source','Leads','Won','Win rate','Won value (INR)'],...d.sources.map(x=>[x.source,x.total,x.won,x.total?x.won/x.total:0,x.value])];
 const leads=[['School','Lead status','Lead type','Renewal cycle','Area','City','District','State','Decision maker','Phone','Student strength','Source','Stage','Assigned to','Created','Contract value (INR)','Collected (INR)'],...d.leads.map(l=>[l.school,isLeadActive(l)?'Active':'Inactive',leadType(l),l.renewalPeriod||'',l.area||'',l.city||'',l.district||'',l.state||'',l.person,l.phone,+l.strength||0,l.source,l.stage,uName(l.to),l.created,l.stage==='Won'?contract(l.id):0,collected(l.id)])];
 const blob=new Blob([xlsxBytes([{name:'Summary',rows:summary},{name:'Team',rows:team},{name:'Staff Detail',rows:staffDetails},{name:'Sources',rows:sources},{name:'Leads',rows:leads}])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`spectropy-sales-report-${reportFrom||'all'}-${reportTo||'present'}.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

V.log=()=>{const fu=$('flu')?.value||'';const l=S.log.filter(x=>!fu||x.u===fu);
 return `<div class="bar2"><h2>Activity log</h2><select id="flu" style="width:auto" aria-label="Filter by user"><option value="">Everyone</option>${S.users.map(u=>`<option value="${u.id}"${u.id===fu?' selected':''}>${esc(u.name)}</option>`).join('')}</select></div>
 <div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>${l.map(x=>`<tr><td style="white-space:nowrap">${esc(x.ts)}</td><td>${esc(uName(x.u))}</td><td>${esc(x.a)}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">No activity yet. Every change anyone makes is recorded here.</td></tr>'}</tbody></table></div>`};

V.cat=()=>{const subjects=S.subjects||DEFAULT_SUBJECTS,root=isSuperAdmin();
 const productRows=S.products.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.grades||'—')}</td>${subjects.map((subject,index)=>`<td class="n">${root?`<input type="number" min="0" step="0.01" style="width:105px" data-pr="${esc(p.id)}|${index}" value="${p.subjectPrices?.[subject]??''}" aria-label="${esc(subject)} price per student">`:p.subjectPrices?.[subject]==null?'Not configured':inr(p.subjectPrices[subject])}</td>`).join('')}<td><input type="checkbox" data-pa="${esc(p.id)}" ${p.active?'checked':''} aria-label="Active ${esc(p.name)}"></td><td><div class="contact-actions"><button class="ghost sm" data-edit-prod="${esc(p.id)}">Edit</button><button class="ghost sm" data-delete-prod="${esc(p.id)}">Delete</button></div></td></tr>`).join('');
 const groupSummary=(S.subjectGroups||[]).map(group=>`${esc(group.name)} (${group.subjects.map(esc).join(' + ')})`).join(' · ');
 return `<div class="bar2"><h2>Catalog & pricing</h2></div><p class="sub">Referenced programmes and services cannot be deleted. Deactivate them to remove them from new quotations; existing quotations retain their history.</p>
 ${root?`<div class="panel"><div class="bar2"><div><h3>Super Admin settings · Subjects & bundles</h3><p class="sub">${groupSummary||'No subject groups configured'}</p></div><button class="ghost sm" data-add="subjectConfig">Configure</button></div><p class="sub">Current subjects: ${(S.subjects||[]).map(esc).join(', ')||'Not configured'}</p></div>`:''}
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><div><h3>Programmes</h3>${root?'<p class="sub">Set each programme’s price per student for every subject. Quote bundle prices are summed from the selected subject group.</p>':''}</div>${root?'<button class="hot sm" data-add="prod">+ Programme</button>':''}</div><div class="scroll"><table class="stack"><thead><tr><th>Programme</th><th>Grades</th>${subjects.map(subject=>`<th class="n">${esc(subject)} / student</th>`).join('')}<th>Active</th><th>Actions</th></tr></thead><tbody>${productRows||`<tr><td colspan="${subjects.length+4}" class="empty">No programmes configured</td></tr>`}</tbody></table></div></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><div><h3>Services</h3><p class="sub">Per-visit services are charged per school for the visits chosen in the quotation.${root?' Programme-priced services (for example Video Lectures or Digital Teaching Content) use a separate price for each programme, charged per student or per grade.':''}</p></div><button class="hot sm" data-add="svc">+ Service</button></div><div class="scroll"><table class="stack"><thead><tr><th>Service</th><th>Charged</th><th>Price</th><th>Active</th><th>Actions</th></tr></thead><tbody>${S.services.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td>${esc(SERVICE_BASIS[s.basis]||SERVICE_BASIS.visit)}</td><td>${isProgramService(s)?serviceRateSummary(s):`<input type="number" min="0" step="0.01" style="width:110px" data-sc="${esc(s.id)}" value="${s.cost}" aria-label="Cost per visit for ${esc(s.name)}">`}</td><td><input type="checkbox" data-sa="${esc(s.id)}" ${s.on!==false?'checked':''} aria-label="${s.on===false?'Activate':'Deactivate'} ${esc(s.name)}"></td><td><div class="contact-actions"><button class="ghost sm" data-edit-svc="${esc(s.id)}">${isProgramService(s)&&root?'Edit / set prices':'Edit'}</button><button class="ghost sm" data-delete-svc="${esc(s.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div></div>
 ${packagePanel(root)}
 <div class="row2"><div class="panel"><h3>Strength discount slabs</h3><table><thead><tr><th>From students</th><th class="n">Discount %</th></tr></thead><tbody>${S.tiers.map((t,k)=>`<tr><td><input type="number" min="0" step="1" data-tm="${k}" value="${t.min}" aria-label="Min students"></td><td class="n"><input type="number" min="0" max="100" step="0.01" data-tp="${k}" value="${t.pct}" aria-label="Percent"></td></tr>`).join('')}</tbody></table><button class="ghost sm" style="margin-top:8px" data-add="tier">+ Slab</button></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Special discounts</h3><button class="hot sm" data-add="spec">+ Discount</button></div><table class="stack"><thead><tr><th>Name</th><th class="n">%</th><th>Needs admin approval</th></tr></thead><tbody>${S.specials.map(s=>`<tr><td>${esc(s.name)}</td><td class="n">${s.pct}%</td><td>${s.approval?'<span class="tag y">Yes</span>':'No'}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="row2"><div class="panel"><h3>Collection schedule (invoices)</h3>${S.sched.map(s=>`<div class="bar"><span>${esc(s.label)}</span><i style="width:${s.pct}%"></i><em>${s.pct}% · +${s.days}d</em></div>`).join('')}</div>
 <div class="panel"><h3>Incentive / commission release</h3>${S.rel.map((r,k)=>`<div class="bar"><span>${esc(r.name)}</span><i style="width:${r.share}%"></i><em><input type="number" style="width:70px;min-height:32px;padding:2px 6px" data-rs="${k}" value="${r.share}" aria-label="Share">%</em></div>`).join('')}<label class="f" style="margin-top:8px">Release payouts every month on day <input type="number" min="1" max="28" id="rday" value="${S.releaseDay}" style="width:80px"></label></div></div>`;
};

const accountCell=u=>{
 const account=accounts.find(item=>item.userId===u.id);
 if(!account)return `<button class="ghost sm" type="button" data-account="${esc(u.id)}">Set up login</button>`;
 const invite=encodeURIComponent(`You are invited to SPECTROPY CRM. Sign in with ${account.email} at ${location.origin}`);
 const reset=account.mustChangePassword?'<span class="tag y">Password change required</span>':'';
 const actions=u.id==='u1'?'':`<div class="contact-actions"><button class="ghost sm" type="button" data-reset-account="${esc(u.id)}">Reset password</button><a href="https://wa.me/?text=${invite}" target="_blank" rel="noopener noreferrer">WhatsApp invite</a><a href="sms:?body=${invite}">SMS invite</a></div>`;
 return `<b>${esc(account.email)}</b> ${reset}${actions}`;
};
const partnerVisibilityLabel=user=>{
 if(!isAdminScopedPartner(user)||user.adminVisibility?.mode!=='selected')return 'All admins';
 const adminIds=Array.isArray(user.adminVisibility.adminIds)?user.adminVisibility.adminIds:[];
 const names=S.users.filter(admin=>adminIds.includes(admin.id))
  .map(admin=>admin.name);
 return names.length?`Selected: ${names.join(', ')}`:'Selected admins';
};
const peopleTable=(list,showVisibility=false)=>`<div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Login type</th><th>Phone</th><th>Account / invite</th>${showVisibility?'<th>Admin visibility</th>':''}<th class="n">Rate %</th><th>Active</th><th>Actions</th></tr></thead><tbody>${list.map(u=>`<tr><td><b>${esc(u.name)}</b></td><td>${esc(roleLabel(u))}</td><td>${esc(u.phone)}</td><td>${accountCell(u)}</td>${showVisibility?`<td>${esc(partnerVisibilityLabel(u))}</td>`:''}<td class="n">${u.role==='Admin'||u.role==='School'?'—':`<input type="number" step="0.5" style="width:80px" data-ur="${u.id}" value="${u.rate}" aria-label="Rate">`}</td><td>${u.id==='u1'?'':`<input type="checkbox" data-ua="${u.id}" ${u.active?'checked':''} aria-label="Active">`}</td><td>${u.id==='u1'?'—':`<div class="contact-actions"><button class="ghost sm" data-edit-user="${esc(u.id)}">Edit</button><button class="ghost sm" data-delete-user="${esc(u.id)}">Delete</button></div>`}</td></tr>`).join('')}</tbody></table></div>`;
V.part=()=>`<div class="bar2"><h2>Channel partners, distributors & freelancers</h2>${isSuperAdmin()?'<button class="hot" data-add="partner">+ Add partner</button>':''}</div><p class="sub">Only the Super Admin can add Channel partners and Distributors. Choose whether each partner is visible to all admins or selected admins; the Super Admin always retains access. Rate % is their commission on the contract value of schools they or their sales staff bring in, paid by the release rules. Users with linked history cannot be deleted; deactivate them instead.</p>${peopleTable(S.users.filter(isPartner),true)}${S.users.some(isPartnerStaff)?`<div class="panel" style="margin-top:16px"><h3>Partner sales staff</h3><p class="sub">Sales staff added by Channel partners and Distributors. Only the Super Admin and Admins allowed to see the partner can view them.</p>${peopleTable(S.users.filter(isPartnerStaff))}</div>`:''}`;
V.team=()=>{const staff=S.users.filter(u=>!isPartner(u)&&!isPartnerStaff(u));
 return `<div class="bar2"><h2>Team & permissions</h2><button class="hot" data-add="staff">+ Add user</button></div><p class="sub">Rate % for staff is their incentive on schools they close. Users with assigned/created leads, follow-ups, incentives, or activity history cannot be deleted; deactivate them instead.</p>${peopleTable(staff)}
 <div class="panel" style="margin-top:16px"><h3>Permissions (turn on or off per person)</h3><div class="scroll"><table class="perm"><thead><tr><th>User</th>${PERMS.map(p=>`<th>${p[1]}</th>`).join('')}</tr></thead><tbody>${S.users.filter(u=>u.role!=='School'&&u.id!=='u1').map(u=>`<tr><td><b>${esc(u.name)}</b><br><span class="sub">${esc(roleLabel(u))}</span></td>${PERMS.map(([k])=>`<td><input type="checkbox" data-pm="${u.id}|${k}" ${u.perms[k]?'checked':''} aria-label="${k}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`};

V.pteam=()=>{const staff=S.users.filter(u=>u.partnerId===me().id);
 const stats=staff.map(u=>{const owned=S.leads.filter(l=>l.to===u.id),added=S.leads.filter(l=>l.by===u.id),won=owned.filter(l=>l.stage==='Won');
  return `<tr><td><b>${esc(u.name)}</b>${u.active?'':' <span class="tag">Inactive</span>'}</td><td class="n">${owned.length}</td><td class="n">${added.length}</td><td class="n">${owned.filter(l=>isLeadActive(l)&&!['Won','Lost'].includes(l.stage)).length}</td><td class="n">${won.length}</td><td class="n">${inr(won.reduce((n,l)=>n+contract(l.id),0))}</td><td class="n">${inr(won.reduce((n,l)=>n+collected(l.id),0))}</td></tr>`}).join('');
 return `<div class="bar2"><h2>My sales team</h2><button class="hot" data-add="partnerStaff">+ Add sales staff</button></div><p class="sub">Add your own sales staff and track their leads, follow-ups, quotations, invoices and incentives across the CRM. Staff see only their own leads. Rate % is the incentive you set for each staff member. Staff with linked history cannot be deleted; deactivate them instead.</p>
 ${staff.length?peopleTable(staff):'<p class="empty">No sales staff yet. Add your first team member to give them a login.</p>'}
 ${staff.length?`<div class="panel" style="margin-top:16px"><h3>Team performance</h3><div class="scroll"><table class="stack report-table"><thead><tr><th>Staff</th><th class="n">Assigned</th><th class="n">Added</th><th class="n">Open</th><th class="n">Won</th><th class="n">Won value</th><th class="n">Collected</th></tr></thead><tbody>${stats}</tbody></table></div></div>`:''}`};

/* ---- bundle packages: programme + subject group + services at one combined price per student ---- */
function packageListPrice(pkg){
 const product=S.products.find(item=>item.id===pkg.p),group=(S.subjectGroups||[]).find(item=>item.id===pkg.group);
 const prices=group?.subjects.map(subject=>product?.subjectPrices?.[subject]);
 return prices?.length&&prices.every(price=>price!=null&&price!==''&&Number.isFinite(Number(price)))?prices.reduce((sum,price)=>sum+Number(price),0):null;
}
function packageIncludes(pkg){
 const product=S.products.find(item=>item.id===pkg.p),group=(S.subjectGroups||[]).find(item=>item.id===pkg.group);
 const services=(pkg.services||[]).map(entry=>({...entry,name:S.services.find(service=>service.id===entry.id)?.name||'Removed service'}));
 return `${esc(product?.name||'Missing programme')} · ${esc(group?`${group.name} (${group.subjects.join(' + ')})`:'Missing subject group')}${services.length?`<br><span class="sub">Services: ${esc(packageServiceText(services))}</span>`:''}`;
}
function packagePanel(root){
 const list=S.packages||[];
 const rows=list.map(pkg=>{const listPrice=packageListPrice(pkg);
  return `<tr><td><b>${esc(pkg.name)}</b>${pkg.description?`<br><span class="sub">${esc(pkg.description)}</span>`:''}</td><td>${packageIncludes(pkg)}</td><td class="n">${listPrice==null?'<span class="sub">Not configured</span>':inr(listPrice)}</td><td class="n"><b>${inr(pkg.price)}</b></td><td>${root?`<input type="checkbox" data-pka="${esc(pkg.id)}" ${pkg.on!==false?'checked':''} aria-label="${pkg.on===false?'Activate':'Deactivate'} ${esc(pkg.name)}">`:pkg.on===false?'No':'Yes'}</td><td>${root?`<div class="contact-actions"><button class="ghost sm" data-edit-pkg="${esc(pkg.id)}">Edit</button><button class="ghost sm" data-delete-pkg="${esc(pkg.id)}">Delete</button></div>`:''}</td></tr>`}).join('');
 return `<div class="panel"><div class="bar2" style="margin:0 0 8px"><div><h3>Bundle packages</h3><p class="sub">A package combines a programme, a subject group and services under one all-inclusive price per student. Packages can be chosen for any grade in a quotation.${root?'':' Packages are set up by the Super Admin.'}</p></div>${root?'<button class="hot sm" data-add="pkg">+ Package</button>':''}</div><div class="scroll"><table class="stack"><thead><tr><th>Package</th><th>Includes</th><th class="n">Subjects at list price / student</th><th class="n">Package price / student</th><th>Active</th><th>Actions</th></tr></thead><tbody>${rows||'<tr><td colspan="6" class="empty">No bundle packages yet</td></tr>'}</tbody></table></div></div>`;
}
function packageFormHtml(pkg){
 const groups=S.subjectGroups||[],products=S.products.filter(product=>product.active||product.id===pkg?.p);
  const option=(value,label,selected)=>`<option value="${esc(value)}"${selected?' selected':''}>${esc(label)}</option>`;
 pkgServices=(pkg?.services||[]).map(entry=>({...entry}));
 return `<div class="full lead-form-grid" id="pkgForm">
 <label>Package name<input name="name" value="${esc(pkg?.name||'')}" maxlength="160" required></label>
 <label>Price per student, all-inclusive (₹)<input name="price" type="number" min="0" step="0.01" value="${pkg?.price??''}" required></label>
 <label class="full">Description (optional)<textarea name="description" rows="2" maxlength="500">${esc(pkg?.description||'')}</textarea></label>
 <label>Programme<select name="p" required><option value="">Choose programme</option>${products.map(product=>option(product.id,product.name,product.id===pkg?.p)).join('')}</select></label>
 <label>Subject group<select name="group" required><option value="">Choose subject group</option>${groups.map(group=>option(group.id,`${group.name} · ${group.subjects.join(' + ')}`,group.id===pkg?.group)).join('')}</select></label>
 <p class="full sub" id="pkgRef" aria-live="polite"></p>
 <fieldset class="full"><legend>Services included in the package</legend><div id="pkgSvc">${packageServicesHtml()}</div></fieldset></div>`;
}
/* Services start empty: the Super Admin adds each one to the package and can remove it again. */
let pkgServices=[];
const visitBasedService=service=>!isProgramService(service)&&(service.basis||'visit')==='visit';
function packageServicesHtml(){
 const added=pkgServices.map(entry=>{const service=S.services.find(item=>item.id===entry.id);if(!service)return '';
  return `<div class="f quote-service"><span><input type="hidden" name="svc_${esc(service.id)}" value="1"><b>${esc(service.name)}</b><br><span class="sub">${esc(SERVICE_BASIS[service.basis]||SERVICE_BASIS.visit)}</span></span><div class="contact-actions">${visitBasedService(service)?`<label>Visits<input name="visits_${esc(service.id)}" data-pkg-visits="${esc(service.id)}" ${COUNT_ATTRS} value="${entry.visits||1}" aria-label="Visits included for ${esc(service.name)}"></label>`:''}<button type="button" class="ghost sm" data-pkg-rm="${esc(service.id)}" aria-label="Remove ${esc(service.name)} from the package">✕ Remove</button></div></div>`}).join('');
 const available=S.services.filter(service=>service.on!==false&&!pkgServices.some(entry=>entry.id===service.id));
 return `${added||'<p class="sub">No services added. The package covers the programme and subjects only.</p>'}${available.length?`<div class="f quote-service"><select id="pkgSvcPick" aria-label="Service to add"><option value="">Choose a service to add</option>${available.map(service=>`<option value="${esc(service.id)}">${esc(service.name)} · ${esc(SERVICE_BASIS[service.basis]||SERVICE_BASIS.visit)}</option>`).join('')}</select><button type="button" class="ghost sm" id="pkgSvcAdd">+ Add service</button></div>`:''}`;
}
function refreshPackageServices(){keepFocus($('pkgSvc'),()=>{$('pkgSvc').innerHTML=packageServicesHtml()})}
function updatePackageReference(){
 const form=$('frm'),ref=$('pkgRef');if(!ref)return;
 const listPrice=packageListPrice({p:form.elements.p?.value,group:form.elements.group?.value}),price=Number(form.elements.price?.value);
 ref.textContent=listPrice==null?'Choose a programme and subject group to see the list price of its subjects.':
  `Subjects at list price: ${inr(listPrice)} per student${form.elements.price?.value!==''&&Number.isFinite(price)?` · package price: ${inr(price)} per student${price<listPrice?` (saves ${inr(listPrice-price)} on subjects alone)`:''}`:''}. Included services are covered by the package price.`;
}
function readPackageForm(f){
 const name=String(f.name||'').trim();if(!name)throw new Error('Enter a package name.');
 if(name.length>160)throw new Error('Keep the package name under 160 characters.');
 if(String(f.price??'')===''||!Number.isFinite(Number(f.price))||Number(f.price)<0)throw new Error('Enter a valid all-inclusive price per student.');
 if(!S.products.some(product=>product.id===f.p))throw new Error('Choose the programme included in the package.');
 if(!(S.subjectGroups||[]).some(group=>group.id===f.group))throw new Error('Choose the subject group included in the package.');
 const services=S.services.filter(service=>f[`svc_${service.id}`]).map(service=>{
  if(f[`visits_${service.id}`]==null)return{id:service.id};
  const visits=Number(f[`visits_${service.id}`]);
  if(!Number.isInteger(visits)||visits<1||visits>1000)throw new Error(`Enter between 1 and 1,000 visits for ${service.name}.`);
  return{id:service.id,visits};
 });
 const description=String(f.description||'').trim().slice(0,500);
 return{name,description,p:f.p,group:f.group,services,price:Number(f.price)};
}
function deletePackage(id){
 const pkg=(S.packages||[]).find(item=>item.id===id);if(!pkg)return;
 if(packageHasQuotes(id)){sync('This package is used in a quotation and cannot be deleted. Deactivate it instead.');return}
 if(!window.confirm(`Permanently delete the unused package "${pkg.name}"?`))return;
 S.packages=S.packages.filter(item=>item.id!==id);log(`Deleted unused bundle package ${pkg.name}`);render();
}
function serviceRateSummary(service){
 const unit=service.basis==='programGrade'?'grade':'student';
 const priced=S.products.filter(product=>{const rate=service.programRates?.[product.id];return rate!=null&&rate!==''});
 if(!priced.length)return '<span class="tag y">No programme prices set</span>';
 return priced.map(product=>`<span class="sub">${esc(product.name)}: <b>${inr(service.programRates[product.id])}</b> / ${unit}</span>`).join('<br>');
}
function programRateFields(service){
 const unit=service?.basis==='programGrade'?'grade':'student';
 return S.products.map(product=>{const rate=service?.programRates?.[product.id];
  return `<label>${esc(product.name)}${product.active?'':' (inactive)'} · ₹ per <span data-rate-unit>${unit}</span><input name="rate_${esc(product.id)}" type="number" min="0" step="0.01" value="${rate==null?'':esc(rate)}" placeholder="Not offered"></label>`}).join('')||'<p class="full sub">Add programmes first.</p>';
}
function readProgramRates(form){
 return Object.fromEntries(S.products.map(product=>{const raw=form[`rate_${product.id}`];
  if(raw==null||raw==='')return[product.id,null];
  const value=Number(raw);if(!Number.isFinite(value)||value<0)throw new Error(`Enter a valid price for ${product.name}, or leave it blank if not offered.`);
  return[product.id,value]}));
}
function setServiceBasisFields(){
 const basis=$('svcBasis')?.value;if(!basis)return;const program=basis!=='visit';
 document.querySelectorAll('#frm [data-svc-section]').forEach(section=>{const active=(section.dataset.svcSection==='program')===program;section.hidden=!active;section.querySelectorAll('input').forEach(input=>input.disabled=!active)});
 document.querySelectorAll('#frm [data-rate-unit]').forEach(node=>node.textContent=basis==='programGrade'?'grade':'student');
}

/* ---- forms ---- */
/* Whole-number fields: a text input with inputmode=numeric shows the large digit keypad on phones (type=number does not on iOS). */
const COUNT_ATTRS='type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-digits';
const fld=(n,l,t='text',x='')=>`<label${t==='textarea'?' class="full"':''}>${l}${t==='textarea'?`<textarea name="${n}" rows="2">${x}</textarea>`:t.startsWith('<')?t.replace('<select','<select name="'+n+'"'):t==='count'?`<input name="${n}" ${COUNT_ATTRS} value="${esc(x)}" placeholder="e.g. 450">`:`<input name="${n}" type="${t}" value="${esc(x)}"${t==='email'||(t==='text'&&['school','name','title','person','period'].includes(n))?' required':''}>`}</label>`;
const opts=a=>'<select>'+a.map(o=>Array.isArray(o)?`<option value="${o[0]}">${esc(o[1])}</option>`:`<option>${esc(o)}</option>`).join('')+'</select>';
let qDraft=null;
function partnerVisibilityFields(user){
 const visibility=user?.adminVisibility?.mode==='selected'
  ?user.adminVisibility:{mode:'all',adminIds:[]};
 const selectedIds=Array.isArray(visibility.adminIds)?visibility.adminIds:[];
 const admins=S.users.filter(admin=>admin.role==='Admin'&&admin.id!=='u1');
 const choices=admins.map(admin=>`<label class="f"><input type="checkbox" name="visibleAdmin_${esc(admin.id)}" ${selectedIds.includes(admin.id)?'checked':''}> ${esc(admin.name)}${admin.email?` · ${esc(admin.email)}`:''}</label>`).join('')||'<p class="sub">No other Admin accounts are available.</p>';
 return `${user?`<input type="hidden" id="partnerRoleValue" value="${esc(user.role)}">`:''}<div class="full" id="partnerAdminVisibility" ${user&&!isAdminScopedPartner(user)?'hidden':''}><label>Visibility to Admins<select id="partnerVisibilityMode" name="adminVisibilityMode"><option value="all"${visibility.mode==='all'?' selected':''}>All admins</option><option value="selected"${visibility.mode==='selected'?' selected':''}>Selected admins only</option></select></label><div id="partnerAdminSelection" ${visibility.mode!=='selected'?'hidden':''}><p class="sub">Choose which Admin accounts can view this partner and its leads. The Super Admin always retains access.</p>${choices}</div></div>`;
}
function setPartnerVisibilityFields(){
 const role=$('partnerRole')?.value||$('partnerRoleValue')?.value;
 const container=$('partnerAdminVisibility');
 if(!container)return;
 const scoped=ADMIN_SCOPED_PARTNER.includes(role);
 container.hidden=!scoped;
 const mode=$('partnerVisibilityMode');
 if(mode)mode.disabled=!scoped;
 const selection=$('partnerAdminSelection');
 if(selection){
  const selected=scoped&&mode?.value==='selected';
  selection.hidden=!selected;
  selection.querySelectorAll('input').forEach(input=>input.disabled=!selected);
 }
}
function selectedPartnerAdmins(form){
 if(form.adminVisibilityMode==='all')return {mode:'all',adminIds:[]};
 const adminIds=S.users.filter(admin=>admin.role==='Admin'&&admin.id!=='u1')
  .filter(admin=>form[`visibleAdmin_${admin.id}`]==='on').map(admin=>admin.id);
 if(!adminIds.length)throw new Error('Select at least one Admin, or choose All admins.');
 return {mode:'selected',adminIds};
}
const FORMS={
 lead:()=>{
  const newFields=`<fieldset class="full lead-form-grid" data-lead-section="new"><legend>New school opportunity</legend>${fld('school','School name')}${fld('area','Area')}${fld('city','City')}${fld('district','District')}${fld('state','State')}${fld('person','Decision maker')}${fld('prole','Role',opts(['Principal','Owner','Correspondent','Director','Academic head']))}${fld('phone','Phone')}${fld('strength','Student strength','count')}${fld('source','Lead source',opts(['Cold call','Principals\' meet','Referral','Website','Exhibition','Channel partner','Distributor','Freelancer']))}</fieldset>`;
  const existingFields=`<fieldset class="full lead-form-grid" data-lead-section="existing" hidden><legend>Existing school renewal</legend><p class="full sub">This school may be new to the CRM. Enter its details and renewal cycle; it follows the same stages as a New lead.</p>${fld('school','School name')}${fld('period','Renewal cycle / academic year','text')}${fld('area','Area')}${fld('city','City')}${fld('district','District')}${fld('state','State')}${fld('person','Decision maker')}${fld('prole','Role')}${fld('phone','Phone')}${fld('strength','Student strength','count')}</fieldset>`;
  const assign=can('assign')?fld('to','Assign to','<select>'+userOpts(me().id)+'</select>'):'';
  return ['Add school opportunity',`<label>Lead type<select id="leadType" name="type"><option value="New">New</option><option value="Existing">Existing</option></select></label>${newFields}${existingFields}${assign}`,
   f=>{
    if(f.type==='Existing'){
     const school=String(f.school||'').trim();
     const period=String(f.period||'').trim();
     if(!school)throw new Error('Enter the existing school name.');
     if(!period||period.length>40)throw new Error('Enter a renewal cycle or academic year (up to 40 characters).');
     const key=normalizeRenewalPeriod(period);
     if(S.leads.some(l=>l.type==='Existing'&&normalizeRenewalPeriod(l.school)===normalizeRenewalPeriod(school)&&normalizeRenewalPeriod(l.renewalPeriod)===key))
      throw new Error('A renewal opportunity already exists for this school and cycle.');
     const l={id:'l'+Date.now(),type:'Existing',renewalPeriod:period,school,area:String(f.area||'').trim(),city:String(f.city||'').trim(),district:String(f.district||'').trim(),state:String(f.state||'').trim(),person:String(f.person||'').trim(),prole:String(f.prole||'').trim(),phone:String(f.phone||'').trim(),strength:+f.strength||0,source:'Existing customer renewal',stage:'New',to:f.to||me().id,by:me().id,created:today};
     S.leads.push(l);log(`Added ${period} renewal opportunity for ${l.school}${l.to!==me().id?' and assigned to '+uName(l.to):''}`);return;
    }
    if(f.type!=='New')throw new Error('Choose New or Existing as the lead type.');
    const l={id:'l'+Date.now(),...f,type:'New',strength:+f.strength||0,stage:'New',to:f.to||me().id,by:me().id,created:today};S.leads.push(l);log(`Added lead ${l.school}${l.to!==me().id?' and assigned to '+uName(l.to):''}`);
   }];
  },
 leadEdit:id=>{const lead=L(id),assign=can('assign')?fld('to','Assign to','<select>'+userOpts(lead.to)+'</select>'):'';
  return [`Edit ${lead.school}`,`${fld('school','School name','text',lead.school)}${lead.type==='Existing'?`<p class="full sub">Renewal cycle is fixed after creation to preserve renewal history.</p>`:''}${fld('area','Area','text',lead.area)}${fld('city','City','text',lead.city)}${fld('district','District','text',lead.district)}${fld('state','State','text',lead.state)}${fld('person','Decision maker','text',lead.person)}${fld('prole','Role','text',lead.prole)}${fld('phone','Phone','text',lead.phone)}${fld('strength','Student strength','count',lead.strength)}${lead.type==='New'?fld('source','Lead source','text',lead.source):''}${assign}`,
   f=>{if(!String(f.school||'').trim())throw new Error('Enter the school name.');
    Object.assign(lead,{school:String(f.school).trim(),area:String(f.area||'').trim(),city:String(f.city||'').trim(),district:String(f.district||'').trim(),state:String(f.state||'').trim(),person:String(f.person||'').trim(),prole:String(f.prole||'').trim(),phone:String(f.phone||'').trim(),strength:Math.max(0,+f.strength||0)});
    if(lead.type==='New')lead.source=String(f.source||'').trim();
    if(can('assign')&&f.to)lead.to=f.to;
    log(`Updated lead details for ${lead.school}`);
   }];
 },
 fu:()=>['Add follow-up',fld('type','Type',opts(['Call','Visit','Meeting','WhatsApp','Email','Demo']))+fld('due','Due date','date',today)+fld('note','What to do','textarea'),f=>{S.fu.push({id:'f'+Date.now(),lead:open,by:me().id,...f,done:false,out:''});log(`Planned ${f.type} for ${L(open).school} on ${f.due}`)}],
 done:id=>['Follow-up outcome',fld('out','What happened?','textarea')+fld('next','Next follow-up date (optional)','date'),f=>{const x=S.fu.find(y=>y.id===id);x.done=true;x.out=f.out;x.doneOn=today;log(`Completed ${x.type} with ${L(x.lead).school}: ${f.out||'no notes'}`);if(f.next)S.fu.push({id:'f'+Date.now(),lead:x.lead,by:me().id,type:x.type,due:f.next,note:'Follow-up after: '+(f.out||x.note),done:false,out:''})}],
 pay:id=>{const i=S.inv.find(x=>x.id===id);return['Record payment · '+i.no,fld('amt','Amount received (₹)','number',i.amt-invPaid(i))+fld('mode','Mode',opts(['Bank transfer','UPI','Cheque','Cash']))+fld('ref','Reference no.'),f=>{S.pays.push({inv:id,amt:+f.amt||0,date:today,mode:f.mode,ref:f.ref});log(`Recorded ${inr(f.amt)} from ${L(i.lead).school} (${f.mode})`)}]},
 prod:()=>{const subjects=S.subjects||DEFAULT_SUBJECTS;return['Add programme',fld('name','Programme name')+fld('grades','Grades (optional)','text','')+subjects.map((subject,index)=>`<label>${esc(subject)} per student (₹)<input name="price${index}" type="number" min="0" step="0.01" value=""></label>`).join(''),f=>{
  const subjectPrices=Object.fromEntries(subjects.map((subject,index)=>{const raw=f[`price${index}`];if(raw!==''&&(!Number.isFinite(Number(raw))||Number(raw)<0))throw new Error(`Enter a valid ${subject} price.`);return[subject,raw===''?null:Number(raw)]}));
  const name=String(f.name||'').trim();if(!name)throw new Error('Enter a programme name.');
  S.products.push({id:'p'+crypto.randomUUID().replace(/-/g,''),name,grades:String(f.grades||'').trim(),price:0,subjectPrices,active:true});log('Added programme '+name);
 }]},
 prodEdit:id=>{const product=S.products.find(item=>item.id===id);return[`Edit ${product.name}`,fld('name','Programme name','text',product.name)+fld('grades','Grades','text',product.grades),f=>{Object.assign(product,{name:f.name.trim(),grades:f.grades.trim()});log('Updated programme '+product.name)}]},
 svc:()=>{const root=isSuperAdmin();
  const basis=root?fld('basis','How is it charged?',`<select id="svcBasis">${['visit','programStudent','programGrade'].map(key=>`<option value="${key}">${SERVICE_BASIS[key]}</option>`).join('')}</select>`):'';
  return['Add service',fld('name','Service name')+basis+`<div class="full" data-svc-section="visit">${fld('cost','Cost per visit per school (₹)','number')}</div>`+(root?`<fieldset class="full lead-form-grid" data-svc-section="program" hidden><legend>Price for each programme</legend><p class="full sub">Leave a programme blank if this service is not offered with it. Per student: price × students of that programme. Per grade: price charged once for each grade quoted under that programme.</p>${programRateFields()}</fieldset>`:''),f=>{
   const name=String(f.name||'').trim();if(!name)throw new Error('Enter a service name.');
   const kind=root&&f.basis?f.basis:'visit';
   if(kind==='visit'){S.services.push({id:'s'+crypto.randomUUID().replace(/-/g,''),name,basis:'visit',cost:Math.max(0,+f.cost||0),on:true});log('Added service '+name);return}
   if(!isSuperAdmin())throw new Error('Only the Super Admin can add programme-priced services.');
   const programRates=readProgramRates(f);
   S.services.push({id:'s'+crypto.randomUUID().replace(/-/g,''),name,basis:kind,cost:0,programRates,on:true});
   log(`Added service ${name} (${SERVICE_BASIS[kind].toLowerCase()})`);
  }]},
 svcEdit:id=>{const service=S.services.find(item=>item.id===id),program=isProgramService(service),root=isSuperAdmin();
  const pricing=program
   ?(root?`<fieldset class="full lead-form-grid"><legend>${esc(SERVICE_BASIS[service.basis])} · price for each programme</legend><p class="full sub">Leave a programme blank if this service is not offered with it. Changes apply to new quotations only.</p>${programRateFields(service)}</fieldset>`:'<p class="full sub">Programme prices for this service are set by the Super Admin.</p>')
   :fld('cost','Cost per visit per school (₹)','number',service.cost);
  return[`Edit ${service.name}`,fld('name','Service name','text',service.name)+pricing,f=>{
   const name=String(f.name||'').trim();if(!name)throw new Error('Enter a service name.');
   if(program){if(root)service.programRates=readProgramRates(f)}else service.cost=Math.max(0,+f.cost||0);
   service.name=name;log('Updated service '+name);
  }]},
 pkg:()=>['Add bundle package',packageFormHtml(),f=>{
  if(!isSuperAdmin())throw new Error('Only the Super Admin can set up bundle packages.');
  const pkg={id:'k'+crypto.randomUUID().replace(/-/g,''),...readPackageForm(f),on:true};
  S.packages=[...(S.packages||[]),pkg];log(`Added bundle package ${pkg.name} at ${inr(pkg.price)} per student`);
 }],
 pkgEdit:id=>{const pkg=(S.packages||[]).find(item=>item.id===id);return[`Edit ${pkg.name}`,`<p class="full sub">Changes apply to new quotations only; saved quotations keep the package as it was quoted.</p>`+packageFormHtml(pkg),f=>{
  if(!isSuperAdmin())throw new Error('Only the Super Admin can change bundle packages.');
  Object.assign(pkg,readPackageForm(f));log(`Updated bundle package ${pkg.name} (${inr(pkg.price)} per student)`);
 }]},
 subjectConfig:()=>{const subjects=S.subjects||DEFAULT_SUBJECTS,groups=S.subjectGroups||DEFAULT_SUBJECT_GROUPS;
  const groupText=groups.map(group=>`${group.name} = ${group.subjects.join(', ')}`).join('\n');
  return['Configure subjects & bundles',`<p class="full sub">One subject per comma-separated value. Define one subject group per line as <b>Group name = Subject, Subject</b>.</p><label class="full">Subjects<textarea name="subjects" rows="3" required>${esc(subjects.join(', '))}</textarea></label><label class="full">Subject groups<textarea name="groups" rows="6" required>${esc(groupText)}</textarea></label>`,f=>{
   const nextSubjects=String(f.subjects||'').split(/[,\n]/).map(value=>value.trim()).filter(Boolean);
   const subjectKeys=nextSubjects.map(value=>value.toLowerCase());
   if(!nextSubjects.length||new Set(subjectKeys).size!==subjectKeys.length||nextSubjects.some(value=>value.length>60))
    throw new Error('Enter unique subject names (up to 60 characters each).');
   const subjectByKey=new Map(nextSubjects.map(subject=>[subject.toLowerCase(),subject]));
   const oldGroups=S.subjectGroups||[];
   const nextGroups=String(f.groups||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
    const split=line.indexOf('=');
    if(split<1)throw new Error('Each subject group must use the format: PCM = Physics, Chemistry, Mathematics.');
    const name=line.slice(0,split).trim(),entries=line.slice(split+1).split(',').map(value=>value.trim()).filter(Boolean);
    if(!name||name.length>60||!entries.length)throw new Error('Each group needs a name and at least one subject.');
    const canonical=entries.map(value=>subjectByKey.get(value.toLowerCase()));
    if(canonical.some(value=>!value)||new Set(canonical.map(value=>value.toLowerCase())).size!==canonical.length)
     throw new Error(`Group "${name}" contains an unknown or duplicate subject.`);
    const previous=oldGroups.find(group=>group.name.toLowerCase()===name.toLowerCase());
    const id=previous?.id||`g-${name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}`;
    return{id,name,subjects:canonical};
   });
   if(!nextGroups.length||new Set(nextGroups.map(group=>group.name.toLowerCase())).size!==nextGroups.length||
      new Set(nextGroups.map(group=>group.id)).size!==nextGroups.length)
    throw new Error('Enter at least one uniquely named subject group.');
   const orphaned=packagesUsing(pkg=>!nextGroups.some(group=>group.id===pkg.group));
   if(orphaned.length)throw new Error(`Keep the subject groups used by bundle packages: ${orphaned.join(', ')}.`);
   S.subjects=nextSubjects;S.subjectGroups=nextGroups;
   for(const product of S.products){if(!product.subjectPrices||typeof product.subjectPrices!=='object')product.subjectPrices={};for(const subject of nextSubjects)if(!(subject in product.subjectPrices))product.subjectPrices[subject]=null}
   log('Updated quotation subjects and subject groups');
  }]},
 userEdit:id=>{const user=S.users.find(item=>item.id===id),visibility=isSuperAdmin()&&isAdminScopedPartner(user)?partnerVisibilityFields(user):'';
  return[`Edit ${user.name}`,fld('name','Name','text',user.name)+fld('phone','Phone','text',user.phone)+fld('rate','Incentive / commission %','number',user.rate)+visibility,f=>{
    const adminVisibility=isSuperAdmin()&&isAdminScopedPartner(user)?selectedPartnerAdmins(f):undefined;
   Object.assign(user,{name:f.name.trim(),phone:f.phone.trim(),rate:Math.min(100,Math.max(0,+f.rate||0))});
    if(adminVisibility)user.adminVisibility=adminVisibility;
   log('Updated team member '+user.name)
  }]},
 spec:()=>['Add special discount',fld('name','Discount name')+`<label>Discount %<input name="pct" type="number" min="0" max="100" step="0.01" required></label>`+fld('approval','Needs admin approval?',opts([['0','No'],['1','Yes']])),f=>{const pct=Number(f.pct);if(!Number.isFinite(pct)||pct<0||pct>100)throw new Error('Enter a discount percentage from 0 to 100.');S.specials.push({id:'d'+Date.now(),name:f.name.trim(),pct,approval:f.approval==='1'});log('Added special discount '+f.name)}],
 partner:()=>['Add partner',fld('name','Partner / firm name')+fld('email','Login email','email')+fld('role','Type','<select id="partnerRole"><option value="Channel">Channel partner (reseller)</option><option value="Distributor">Distributor</option><option value="Freelancer">Freelancer</option></select>')+fld('phone','Phone')+fld('rate','Commission %','number',10)+partnerVisibilityFields(),async f=>{
  if(!isSuperAdmin())throw new Error('Only the Super Admin can add Channel partners and Distributors.');
  const adminVisibility=isAdminScopedPartner({role:f.role})?selectedPartnerAdmins(f):undefined;
  return createAccount({email:f.email,user:{name:f.name,role:f.role,phone:f.phone,rate:+f.rate||0,...(adminVisibility?{adminVisibility}:{})}})
 }],
 staff:()=>['Add user',fld('name','Name')+fld('email','Login email','email')+fld('role','Login type',opts([['Sales','Sales staff'],['Telecaller','Telecaller'],...(currentUserId==='u1'?[['Admin','Admin']]:[]),['School','School login']]))+fld('phone','Phone')+fld('rate','Incentive %','number',2)+fld('lead','School (for school login)','<select><option value="">—</option>'+teamSchools.map(l=>`<option value="${esc(l.id)}">${esc(l.school)}</option>`).join('')+'</select>'),async f=>createAccount({email:f.email,user:{name:f.name,role:f.role,phone:f.phone,rate:+f.rate||0,lead:f.lead}})],
 partnerStaff:()=>['Add sales staff',fld('name','Name')+fld('email','Login email','email')+fld('phone','Phone')+fld('rate','Incentive %','number',2),async f=>{
  if(!isPartnerManager())throw new Error('Only Channel partners and Distributors can add their own sales staff.');
  return createAccount({email:f.email,user:{name:f.name,role:'PartnerSales',phone:f.phone,rate:+f.rate||0}})
 }],
 account:id=>{const user=S.users.find(item=>item.id===id);return[`Set up login for ${user.name}`,fld('email','Login email','email'),async f=>createAccount({email:f.email,userId:id})]},
 quote:()=>{const l=L(open),prev=S.quotes.filter(x=>x.lead===l.id).pop(),groups=S.subjectGroups||[];
  const firstProduct=S.products.find(product=>product.active&&Object.values(product.subjectPrices||{}).some(price=>price!=null));
  const fallbackRow={p:firstProduct?.id||'',group:groups[0]?.id||'',grade:'11',n:0};
  const activePackage=id=>(S.packages||[]).some(pkg=>pkg.id===id&&pkg.on!==false);
  qDraft={pricingVersion:2,rows:prev?.pricingVersion===2?prev.rows.map(row=>row.pkg&&activePackage(row.pkg)?{pkg:row.pkg,p:'',group:'',grade:row.grade,n:row.n}:({p:row.p,group:groups.some(group=>group.id===row.group)?row.group:groups[0]?.id||'',grade:row.grade,n:row.n})): [{...fallbackRow}],
   svc:prev?.pricingVersion===2?prev.svc.filter(item=>S.services.some(service=>service.id===item.id&&service.on!==false)).map(item=>({id:item.id,visits:item.visits})):[],
   special:prev?.special||''};
  return['New quotation · '+l.school,'<div class="full" id="qb"></div>',()=>{
   const snapshot=snapshotBundleQuote(qDraft,pricingCatalog());
   const qt={id:'q'+crypto.randomUUID().replace(/-/g,''),lead:l.id,ver:S.quotes.filter(x=>x.lead===l.id).length+1,date:today,...snapshot,status:snapshot.discountSnapshot.special?.approval?'Pending approval':'Draft'};
   const calculated=calcQ(qt);l.strength=calculated.n;S.quotes.push(qt);
   if(['New','Contacted','Meeting','Demo'].includes(l.stage))l.stage='Proposal';
   log(`Created quotation v${qt.ver} for ${l.school}: ${inr(calculated.total)}; student strength updated to ${calculated.n}${qt.status==='Pending approval'?' (discount needs approval)':''}`);
  }] }};
/* Rebuilding HTML replaces the focused field: put focus (and the caret) back on its replacement. */
function focusKey(el){if(!el||el===document.body)return null;if(el.id)return '#'+CSS.escape(el.id);
 const a=[...el.attributes].find(x=>x.name==='name'||x.name.startsWith('data-'));return a?`${el.tagName}[${a.name}="${CSS.escape(a.value)}"]`:null}
function keepFocus(container,rebuild){const a=document.activeElement,key=container&&a&&container.contains(a)?focusKey(a):null;
 let start=null,end=null;try{start=a.selectionStart;end=a.selectionEnd}catch{}
 rebuild();if(!key||a.isConnected)return;
 const n=container.querySelector(key);if(!n)return;n.focus({preventScroll:true});try{if(start!=null)n.setSelectionRange(start,end)}catch{}}
function quoteRowsHtml(){
 const groups=S.subjectGroups||[],products=S.products.filter(product=>product.active),packages=(S.packages||[]).filter(pkg=>pkg.on!==false);
 const gradeSelect=(row,index)=>`<select data-qr="${index}|grade" aria-label="Grade">${Array.from({length:12},(_,i)=>i+1).map(grade=>`<option value="${grade}"${String(grade)===String(row.grade)?' selected':''}>Grade ${grade}</option>`).join('')}</select>`;
 const countInput=(row,index)=>`<input class="qn" ${COUNT_ATTRS} data-qr="${index}|n" value="${Number(row.n)||''}" placeholder="Students" enterkeyhint="${index<qDraft.rows.length-1?'next':'done'}" aria-label="Students in grade ${esc(row.grade)}"><button type="button" class="ghost sm qdel" data-qd="${index}" aria-label="Remove grade ${esc(row.grade)}">✕</button>`;
 const itemSelect=row=>`<option value="">Choose programme or package</option><optgroup label="Programmes">${products.map(item=>`<option value="${esc(item.id)}"${!row.pkg&&item.id===row.p?' selected':''}>${esc(item.name)}</option>`).join('')}</optgroup>${packages.length?`<optgroup label="Bundle packages">${packages.map(pkg=>`<option value="pkg:${esc(pkg.id)}"${pkg.id===row.pkg?' selected':''}>${esc(pkg.name)} · ${inr(pkg.price)}/student</option>`).join('')}</optgroup>`:''}`;
 return qDraft.rows.map((row,index)=>{
  if(row.pkg){const pkg=packages.find(item=>item.id===row.pkg);
   return `<div class="qrow"><select data-qr="${index}|p" aria-label="Programme or bundle package">${itemSelect(row)}</select><span class="sub qpkg">All-inclusive package</span>${gradeSelect(row,index)}${countInput(row,index)}</div><p class="sub">${pkg?`${esc(pkg.name)} package · ${packageIncludes(pkg)} · <b>${inr(pkg.price)} per student</b>`:'This package is no longer active. Choose another.'}</p>`;
  }
  const product=products.find(item=>item.id===row.p),group=groups.find(item=>item.id===row.group);
  const prices=group?.subjects.map(subject=>product?.subjectPrices?.[subject]);
  const configured=!!prices?.length&&prices.every(price=>price!=null&&Number.isFinite(Number(price)));
  const unit=configured?prices.reduce((sum,price)=>sum+Number(price),0):0;
  return `<div class="qrow"><select data-qr="${index}|p" aria-label="Programme or bundle package">${itemSelect(row)}</select><select data-qr="${index}|group" aria-label="Subject group"><option value="">Choose group</option>${groups.map(item=>`<option value="${esc(item.id)}"${item.id===row.group?' selected':''}>${esc(item.name)} · ${esc(item.subjects.join('+'))}</option>`).join('')}</select>${gradeSelect(row,index)}${countInput(row,index)}</div><p class="sub">${group?`${esc(group.name)} bundle · ${esc(group.subjects.join(' + '))} · ${configured?`${inr(unit)} per student`:'Set all subject prices in Super Admin settings'}`:'Choose a subject group.'}</p>`;
 }).join('')}
function quoteServicesHtml(){
 return S.services.filter(service=>service.on!==false).map(service=>{
  const selection=qDraft.svc.find(item=>item.id===service.id),visits=selection?.visits||1;
  if(isProgramService(service)){
   const charges=programServiceCharges(service,qDraft.rows,S.products),total=charges.reduce((sum,charge)=>sum+charge.units*charge.rate,0);
   const quoted=[...new Set(qDraft.rows.filter(row=>!row.pkg).map(row=>row.p).filter(Boolean))],missing=quoted.filter(id=>!charges.some(charge=>charge.p===id)).map(id=>S.products.find(product=>product.id===id)?.name).filter(Boolean);
   const detail=charges.length?`${inr(total)} · ${service.basis==='programGrade'?`${charges.length} grade${charges.length===1?'':'s'}`:`${charges.reduce((sum,charge)=>sum+charge.units,0)} students`}${missing.length?` · not offered for ${esc(missing.join(', '))}`:''}`:'No price set for the programmes in this quotation';
   return `<div class="f quote-service"><label><input type="checkbox" data-qs="${esc(service.id)}" ${selection?'checked':''}> ${esc(service.name)} · ${esc(SERVICE_BASIS[service.basis].toLowerCase())}</label><span class="sub">${detail}</span></div>`;
  }
  return `<div class="f quote-service"><label><input type="checkbox" data-qs="${esc(service.id)}" ${selection?'checked':''}> ${esc(service.name)} · ${inr(service.cost)} / visit / school</label><label>Visits<input ${COUNT_ATTRS} enterkeyhint="done" data-qv="${esc(service.id)}" value="${visits}" ${selection?'':'disabled'} aria-label="Visits for ${esc(service.name)}"></label></div>`;
 }).join('')||'<p class="sub">No active services are available.</p>';
}
function quoteSummaryHtml(){const c=calcQ(qDraft);
 return `Program bundle: ${inr(c.programBase-c.packageBase)}${c.packageBase?` · Bundle packages: ${inr(c.packageBase)}`:''} · Services: ${inr(c.serviceBase)}<br>Strength discount (${c.tier.pct}% at ${c.n} students): −${inr(c.d1)}${c.sp?` · ${esc(c.sp.name)} (${c.sp.pct}%): −${inr(c.d2)}`:''}<br><b class="quote-per-student">Bundle offer per student: ${inr(c.per)}</b><br><b>Total quotation: ${inr(c.total)}</b>`}
/* Refresh only the parts that depend on numbers being typed, so the field being edited is never replaced. */
function qbTotals({services=true}={}){if(services&&$('qbSvc'))$('qbSvc').innerHTML=quoteServicesHtml();if($('qbSum'))$('qbSum').innerHTML=quoteSummaryHtml()}
function qb(){keepFocus($('qb'),()=>{
 $('qb').innerHTML=`<p class="full sub">Enter the number of students for each grade. The quotation total becomes the lead's updated student strength. Each program bundle price is the sum of its configured subject prices; a bundle package uses its one all-inclusive price per student.</p><h4 style="margin:4px 0">Program and subject group, or bundle package, by grade</h4>${quoteRowsHtml()}
 <button type="button" class="ghost sm" id="qadd">+ Add grade</button>
 <h4 style="margin:12px 0 4px">Services</h4><div id="qbSvc">${quoteServicesHtml()}</div>
 <h4 style="margin:12px 0 4px">Special discount</h4><select id="qsp"><option value="">None</option>${S.specials.map(s=>`<option value="${esc(s.id)}"${s.id===qDraft.special?' selected':''}>${esc(s.name)} · ${s.pct}%${s.approval?' (needs approval)':''}</option>`).join('')}</select>
 <div id="qbSum" class="panel quote-summary" style="margin-top:12px;border:1px solid var(--line)" aria-live="polite">${quoteSummaryHtml()}</div>`;
})}
let cur;
function toggleLeadFormSections(type=$('leadType')?.value){const existing=type==='Existing';document.querySelectorAll('#frm [data-lead-section]').forEach(section=>{const active=(section.dataset.leadSection==='existing')===existing;section.hidden=!active;section.querySelectorAll('input,select,textarea').forEach(field=>field.disabled=!active)})}
function openForm(k,arg){const[t,h,fn]=FORMS[k](arg);cur=fn;$('frm').innerHTML=`<h3 class="full" style="font-size:22px">${t}</h3>${h}<p class="full sub" id="formError" role="status" aria-live="polite"></p><div class="act"><button type="button" class="ghost" id="cx">Cancel</button><button class="hot">Save</button></div>`;$('dlg').showModal();if(k==='lead')toggleLeadFormSections();if(k==='partner'||k==='userEdit')setPartnerVisibilityFields();if(k==='quote')qb();if(k==='svc')setServiceBasisFields();if(k==='pkg'||k==='pkgEdit')updatePackageReference()}
function downloadLeadTemplate(){
 let url;
 try{
  url=URL.createObjectURL(new Blob([LEAD_CSV_TEMPLATE],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='spectropy-leads-template.csv';a.style.display='none';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  sync('CSV template download started.');
 }catch(error){
  if(url)URL.revokeObjectURL(url);
  sync(error instanceof Error?`Could not download the CSV template: ${error.message}`:'Could not download the CSV template.');
 }
}
function openLeadImportPreview(filename,result){
 const rows=result.rows||[],errors=result.errors||[],skippedSampleRows=result.skippedSampleRows||0,valid=errors.length===0&&rows.length>0;
 const newCount=rows.filter(row=>row.type==='New').length,existingCount=rows.length-newCount;
 const preview=rows.slice(0,12).map(row=>`<tr><td>${row.line}</td><td>${esc(row.school)}</td><td>${row.type==='Existing'?`Existing · ${esc(row.renewalPeriod)}`:'New'}</td><td>${esc(leadLocation(row))}</td><td class="n">${row.strength.toLocaleString('en-IN')}</td></tr>`).join('');
 const ready=rows.map(({line,...lead})=>({...lead,id:'l'+crypto.randomUUID().replace(/-/g,''),stage:'New',to:me().id,by:me().id,created:today}));
 cur=()=>{
  if(!valid)throw new Error('Correct the CSV errors and upload the file again.');
  const entry={ts:nowTs(),u:me().id,a:`Bulk imported ${ready.length} leads from ${filename}`};
  if(JSON.stringify({...S,leads:S.leads.concat(ready),log:[entry,...S.log]}).length>900000)
   throw new Error('This upload would exceed the CRM storage limit. Split it into smaller CSV files.');
  S.leads.push(...ready);S.log.unshift(entry);
 };
 $('frm').innerHTML=`<h3 class="full" style="font-size:22px">Review lead upload</h3><p class="full sub">File: ${esc(filename)} · ${rows.length} valid rows (${newCount} New, ${existingCount} Existing). Imported opportunities start in the New stage and are assigned to you.</p>${skippedSampleRows?`<p class="full sub">Skipped ${skippedSampleRows} template sample row${skippedSampleRows===1?'':'s'}; replace the sample row with real lead data to import it.</p>`:''}${errors.length?`<div class="full import-errors" role="alert"><b>Fix these issues before importing:</b><ul>${errors.map(error=>`<li>${esc(error)}</li>`).join('')}</ul></div>`:''}<div class="full scroll"><table class="stack"><thead><tr><th>CSV row</th><th>School</th><th>Type / cycle</th><th>Area / city / district / state</th><th class="n">Strength</th></tr></thead><tbody>${preview||'<tr><td colspan="5" class="empty">No valid lead rows to preview</td></tr>'}</tbody></table></div>${rows.length>12?`<p class="full sub">Showing 12 of ${rows.length} rows.</p>`:''}<p class="full sub" id="formError" role="status" aria-live="polite"></p><div class="act"><button type="button" class="ghost" id="cx">Cancel</button><button class="hot" ${valid?'':'disabled'}>Import ${rows.length} leads</button></div>`;
 $('dlg').showModal();
}
async function handleLeadCsv(input){
 const file=input.files?.[0];input.value='';if(!file)return;
 try{
  if(!file.name.toLowerCase().endsWith('.csv'))throw new Error('Choose a CSV file. Download the template for the required columns.');
  if(file.size>2*1024*1024)throw new Error('The CSV must be smaller than 2 MB.');
  const csv=await file.text(),result=prepareLeadImport(csv,S.leads);
  openLeadImportPreview(file.name,result);
 }catch(error){
  openLeadImportPreview(file.name,{rows:[],errors:[error instanceof Error?error.message:'Could not read the selected CSV.']});
 }
}
function deleteLead(id){
 const lead=L(id);if(!lead)return;
 if(leadHasHistory(id)){sync('This lead has linked CRM history and cannot be deleted.');return}
 if(!window.confirm(`Permanently delete the unlinked lead "${lead.school}"?`))return;
 S.leads=S.leads.filter(item=>item.id!==id);log(`Deleted unlinked lead ${lead.school}`);
 if(open===id)go(view);else render();
}
function deleteProduct(id){
 const product=S.products.find(item=>item.id===id);if(!product)return;
 if(productHasQuotes(id)){sync('This programme is used in a quotation and cannot be deleted. Deactivate it instead.');return}
 const inPackages=packagesUsing(pkg=>pkg.p===id);if(inPackages.length){sync(`This programme is part of the bundle package${inPackages.length===1?'':'s'} ${inPackages.join(', ')} and cannot be deleted.`);return}
 if(!window.confirm(`Permanently delete the unused programme "${product.name}"?`))return;
 S.products=S.products.filter(item=>item.id!==id);log(`Deleted unused programme ${product.name}`);render();
}
function deleteService(id){
 const service=S.services.find(item=>item.id===id);if(!service)return;
 if(serviceHasQuotes(id)){sync('This service is used in a quotation and cannot be deleted.');return}
 const inPackages=packagesUsing(pkg=>pkg.services?.some(entry=>entry.id===id));if(inPackages.length){sync(`This service is part of the bundle package${inPackages.length===1?'':'s'} ${inPackages.join(', ')} and cannot be deleted. Remove it from the package first.`);return}
 if(!window.confirm(`Permanently delete the unused service "${service.name}"?`))return;
 S.services=S.services.filter(item=>item.id!==id);log(`Deleted unused service ${service.name}`);render();
}
function deleteUser(id){
 const user=S.users.find(item=>item.id===id);if(!user)return;
 if(id==='u1'||id===me().id||user.role==='Admin'){sync('The Super Admin, your own account, and administrator accounts cannot be deleted.');return}
 if(userHasHistory(id)){sync('This user has linked CRM history and cannot be deleted. Deactivate the user instead.');return}
 if(!window.confirm(`Permanently delete ${user.name} and remove their login?`))return;
 S.users=S.users.filter(item=>item.id!==id);accounts=accounts.filter(item=>item.userId!==id);
 log(`Deleted unlinked user ${user.name}`);render();
}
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
async function flushSaves(){await save();while(saving)await saving}
async function createAccount(payload){await flushSaves();if(JSON.stringify(S)!==last)throw new Error('Save pending CRM changes before creating this login.');return accountRequest({action:'create',...payload})}
function showTemporaryPassword(result){
 const invite=encodeURIComponent(`You are invited to SPECTROPY CRM. Sign in with ${result.user.email} at ${location.origin}`);
 $('credentialContent').innerHTML=`<h3>Login created</h3><p>${esc(result.user.name)} can sign in with <b>${esc(result.user.email)}</b> at <a href="${esc(location.origin)}">${esc(location.origin)}</a>.</p><label>Temporary password<input id="oneTimePassword" class="temporary-password" type="text" readonly value="${esc(result.temporaryPassword)}"></label><p class="sub">This password is shown only once. Give it to the user through a secure channel, not SMS or WhatsApp. They must change it when they first sign in.</p><div class="credential-actions"><button class="ghost" type="button" data-copy-temp="true">Copy temporary password</button><a href="https://wa.me/?text=${invite}" target="_blank" rel="noopener noreferrer">Share email + sign-in link on WhatsApp</a><a href="sms:?body=${invite}">Share email + sign-in link by SMS</a></div>`;
 $('credentialDlg').showModal();
}
$('credentialDlg').addEventListener('close',()=>{$('credentialContent').replaceChildren()});
$('frm').addEventListener('submit',async e=>{e.preventDefault();$('formError').textContent='';try{const result=await cur(Object.fromEntries(new FormData(e.target)));$('dlg').close();render();if(result?.temporaryPassword)showTemporaryPassword(result)}catch(error){$('formError').textContent=error instanceof Error?error.message:'Could not save this change.'}});
$('frm').addEventListener('change',e=>{const t=e.target;if(t.id==='leadType')toggleLeadFormSections(t.value);if(t.id==='svcBasis')setServiceBasisFields();if(t.id==='partnerRole'||t.id==='partnerVisibilityMode')setPartnerVisibilityFields();if(t.dataset.qv){const selection=qDraft?.svc.find(item=>item.id===t.dataset.qv);if(selection){selection.visits=Math.min(1000,Number(t.value)||1);qbTotals({services:false})}}});
$('frm').addEventListener('input',e=>{const t=e.target;if($('pkgForm')&&['p','group','price'].includes(t.name)){updatePackageReference();return}
 if(t.dataset.pkgVisits){const entry=pkgServices.find(item=>item.id===t.dataset.pkgVisits);if(entry)entry.visits=Number(t.value)||1;return}if(!qDraft||!$('qb'))return;
 if(t.dataset.qr){const[k,f]=t.dataset.qr.split('|'),row=qDraft.rows[k];
  if(f==='p'){if(t.value.startsWith('pkg:')){row.pkg=t.value.slice(4);row.p=''}else{delete row.pkg;row.p=t.value;row.group||=(S.subjectGroups||[])[0]?.id||''}}
  else row[f]=f==='n'?+t.value:t.value;
  f==='n'?qbTotals():qb()}
 if(t.dataset.qv){const selection=qDraft.svc.find(item=>item.id===t.dataset.qv);if(selection){selection.visits=Math.min(1000,Number(t.value)||1);qbTotals({services:false})}}
 if(t.dataset.qs){qDraft.svc=t.checked?[...qDraft.svc,{id:t.dataset.qs,visits:1}]:qDraft.svc.filter(item=>item.id!==t.dataset.qs);qb()}
 if(t.id==='qsp'){qDraft.special=t.value;qbTotals({services:false})}});

/* ---- events ---- */
/* Keep whole-number fields to digits (pasted "1,200" or "450 students" becomes the number) without moving the caret. */
document.addEventListener('input',e=>{const t=e.target;if(!t.matches?.('input[data-digits]'))return;
 const clean=t.value.replace(/\D/g,'').slice(0,6);if(clean===t.value)return;
 const caret=t.value.slice(0,t.selectionStart??t.value.length).replace(/\D/g,'').length;t.value=clean;try{t.setSelectionRange(caret,caret)}catch{}},true);
/* On a phone keyboard, Enter/Go in a quotation number field moves to the next grade (or closes the keypad) instead of saving the quotation. */
$('frm').addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter'||!t.matches?.('#qb input[data-digits]'))return;e.preventDefault();
 const fields=[...document.querySelectorAll('#qb input.qn')],next=fields[fields.indexOf(t)+1];if(next)next.focus();else t.blur()});
document.addEventListener('click',async e=>{
 const a=e.target.closest('a[data-open],a[data-back],a[data-v]');if(a){
  if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return; // let the browser open a new tab or window
  e.preventDefault();if(a.dataset.v)go(a.dataset.v);else go(view,a.dataset.open||null);return}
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
 if(d.quotePdf){printQuotePdf(d.quotePdf);return}
 if(b.id==='leadTemplate'){downloadLeadTemplate();return}
 if(d.editLead){openForm('leadEdit',d.editLead);return}
 if(d.deleteLead){deleteLead(d.deleteLead);return}
 if(d.editProd){openForm('prodEdit',d.editProd);return}
 if(d.deleteProd){deleteProduct(d.deleteProd);return}
 if(d.editSvc){openForm('svcEdit',d.editSvc);return}
 if(d.editPkg){openForm('pkgEdit',d.editPkg);return}
 if(d.deletePkg){deletePackage(d.deletePkg);return}
 if(b.id==='pkgSvcAdd'){const id=$('pkgSvcPick')?.value,service=S.services.find(item=>item.id===id);if(!service){$('formError').textContent='Choose a service to add.';return}
  $('formError').textContent='';pkgServices.push(visitBasedService(service)?{id,visits:1}:{id});refreshPackageServices();return}
 if(d.pkgRm){pkgServices=pkgServices.filter(item=>item.id!==d.pkgRm);refreshPackageServices();return}
 if(d.deleteSvc){deleteService(d.deleteSvc);return}
 if(d.editUser){openForm('userEdit',d.editUser);return}
 if(d.deleteUser){deleteUser(d.deleteUser);return}
 if(b.id==='qadd'){const last=qDraft.rows.at(-1)||{},grade=last.grade?Math.min(12,+last.grade+1):6;qDraft.rows.push({...(last.pkg?{pkg:last.pkg}:{}),p:last.pkg?'':last.p||S.products.find(product=>product.active)?.id||'',group:last.group||(last.pkg?'':(S.subjectGroups||[])[0]?.id||''),grade:String(grade),n:0});return qb()}
 if(d.qd!=null){qDraft.rows.splice(+d.qd,1);return qb()}
 if(d.v){go(d.v);return}
 if(d.add){if(d.add==='partner'&&!isSuperAdmin()){sync('Only the Super Admin can add Channel partners and Distributors.');return}if(d.add==='tier'){S.tiers.push({min:(S.tiers.at(-1)?.min||0)+500,pct:(S.tiers.at(-1)?.pct||0)+2});log('Added a strength discount slab');return render()}return openForm(d.add)}
 if(d.done)return openForm('done',d.done);
 if(d.pay)return openForm('pay',d.pay);
 if(d.stage){const l=L(open);if(d.stage==='Won'&&!accepted(l.id)){sync('Accept a quotation before marking this lead Won.');return}l.stage=d.stage;log(`Moved ${l.school} to ${d.stage}`);if(d.stage==='Won')makeInvoices(l.id);render()}
 if(d.qa){const x=S.quotes.find(y=>y.id===d.qa);x.status='Approved';log(`Approved discount on ${L(x.lead).school} quotation v${x.ver}`);render()}
 if(d.qacc){const x=S.quotes.find(y=>y.id===d.qacc),l=L(x.lead);S.quotes.filter(y=>y.lead===x.lead&&y.status==='Accepted').forEach(y=>y.status='Superseded');x.status='Accepted';l.stage='Won';makeInvoices(l.id);log(`${l.school} accepted quotation v${x.ver} (${inr(calcQ(x).total)}); invoices created`);render()}
 if(d.rel){S.released[d.rel]=today;log('Released payout '+d.rel.split('|').map((v,i)=>i===0?uName(v):i===1?L(v)?.school:S.rel[v]?.name).join(' · '));render()}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
 if(t.id==='leadCsv'){handleLeadCsv(t);return}
 if(t.id==='fst'||t.id==='ftype'||t.id==='factive'||t.id==='flu')render();
 if(t.id==='reportFrom'){reportFrom=t.value;render()}
 if(t.id==='reportTo'){reportTo=t.value;render()}
 if(d.as){const l=L(d.as);l.to=t.value;log(`Assigned ${l.school} to ${uName(t.value)}`)}
 if(d.la){const l=L(d.la);l.active=t.checked;log(`${l.school} ${t.checked?'activated':'deactivated'}`);render()}
 if(t.id==='deliv'){L(open).delivered=t.checked;log(`${L(open).school}: programme delivered = ${t.checked?'yes':'no'}`)}
 if(d.pr){const[id,index]=d.pr.split('|'),p=S.products.find(x=>x.id===id),subject=(S.subjects||[])[Number(index)];if(p&&subject){p.subjectPrices||={};p.subjectPrices[subject]=t.value===''?null:Number(t.value);log(`Changed ${p.name} ${subject} price to ${p.subjectPrices[subject]==null?'Not configured':inr(p.subjectPrices[subject])}`)}}
 if(d.pa){const p=S.products.find(x=>x.id===d.pa);p.active=t.checked;log(`${p.name} ${t.checked?'activated':'deactivated'}`)}
 if(d.sc){const s=S.services.find(x=>x.id===d.sc);s.cost=+t.value;log(`Changed ${s.name} cost to ${inr(s.cost)}`)}
 if(d.pka){const pkg=(S.packages||[]).find(x=>x.id===d.pka);if(pkg){pkg.on=t.checked;log(`Bundle package ${pkg.name} ${t.checked?'activated':'deactivated'}`);render()}}
 if(d.sa){const s=S.services.find(x=>x.id===d.sa);s.on=t.checked;log(`${s.name} ${t.checked?'activated':'deactivated'}`);render()}
 if(d.tm!=null){S.tiers[d.tm].min=+t.value;log('Edited strength slab')}
 if(d.tp!=null){S.tiers[d.tp].pct=+t.value;log('Edited strength slab')}
 if(d.rs!=null){S.rel[d.rs].share=+t.value;log(`Release stage "${S.rel[d.rs].name}" set to ${t.value}%`);render()}
 if(t.id==='rday'){S.releaseDay=Math.min(28,Math.max(1,+t.value||10));log('Release day set to '+S.releaseDay);render()}
 if(d.ur){const u=S.users.find(x=>x.id===d.ur);u.rate=+t.value;log(`${u.name} rate set to ${u.rate}%`)}
 if(d.ua){const u=S.users.find(x=>x.id===d.ua);u.active=t.checked;log(`${u.name} ${t.checked?'enabled':'disabled'}`);fillMe()}
 if(d.pm){const[u,k]=d.pm.split('|'),x=S.users.find(y=>y.id===u);x.perms[k]=t.checked;log(`${x.name}: "${PERMS.find(p=>p[0]===k)[1]}" ${t.checked?'enabled':'disabled'}`)}});
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;render()}});
$('main').addEventListener('submit',async e=>{
 if(e.target.id!=='profileForm')return;
 e.preventDefault();const form=e.target,fields=Object.fromEntries(new FormData(form));
 const message=$('profileMessage'),newPassword=fields.newPassword||'';
 if(newPassword!==fields.confirmPassword){message.textContent='The new passwords do not match.';return}
 try{
  await flushSaves();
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
 if(!(d&&d.v===3)){S.users=S.users.filter(u=>u.id==='u1');S.leads=[];S.fu=[];S.quotes=[];S.inv=[];S.pays=[];S.released={};S.log=[]}
 if(isSuperAdmin())ensurePricingSetup(S);
 fillMe();if(d?.me)$('me').value=d.me;if(d?.view)view=d.view;render()}
/* ---- server sync (Cloudflare D1) ---- */
let rev=0,timer=null,last='',online=false,saving=null,saveAgain=false,retryTimer=null,retryDelay=2000,serverFailures=0;
const sync=t=>window.crmUI.update({syncText:t});
async function load(notice){online=true;const r=await fetch('/api/state');if(r.status===401){$('login').showModal();return}
 if(r.status===403){$('login').showModal();$('lerr').textContent='This account is inactive or unavailable. Contact your administrator.';return}
 if(r.status===428){$('forcePassword').showModal();return}
 const j=await r.json();rev=j.rev;currentUserId=j.userId||'u1';let pricingSetupChanged=false;
 if(j.data){S=j.data;S.v=3;if(isSuperAdmin())pricingSetupChanged=ensurePricingSetup(S)}else{start(null);await pushState()}
 last=pricingSetupChanged?'':JSON.stringify(S);
 const pr=await fetch('/api/profile');if(pr.status===401){$('login').showModal();return}
 if(pr.status===403){$('login').showModal();$('lerr').textContent='This account is inactive or unavailable. Contact your administrator.';return}
 if(!pr.ok)throw new Error(`Could not load profile (${pr.status})`);
 profile=await pr.json();profileMessage='';
 const profileUser=S.users.find(x=>x.id===profile.userId);if(profileUser){profileUser.name=profile.name;profileUser.phone=profile.phone;profileUser.email=profile.email}
 if(profile.userId==='u1'||profile.permissions?.team||ADMIN_SCOPED_PARTNER.includes(profile.role)){
  const ar=await fetch('/api/accounts');if(!ar.ok)throw new Error(`Could not load team accounts (${ar.status})`);const accountInfo=await ar.json();accounts=accountInfo.accounts||[];teamSchools=accountInfo.schools||[];
 }else{accounts=[];teamSchools=[]}
 fillMe();render();sync(notice||'Saved · all changes are stored online')}
const hasUnsavedChanges=()=>online&&!!S&&JSON.stringify(S)!==last;
/* Saves run one at a time: overlapping PUTs with the same rev would conflict with each other. */
function save(){clearTimeout(timer);
 if(saving){saveAgain=true;return saving}
 saving=pushState().finally(()=>{saving=null;if(saveAgain){saveAgain=false;save()}});
 return saving}
function retrySave(message){sync(message);clearTimeout(retryTimer);
 retryTimer=setTimeout(()=>{retryTimer=null;save()},retryDelay);retryDelay=Math.min(retryDelay*2,30000)}
async function pushState(){const body=JSON.stringify(S);if(body===last&&rev)return;sync('Saving…');
 let r;try{r=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev,data:S,by:me().name})})}
 catch(error){retrySave('Offline · unsaved changes will be saved automatically when the connection returns…');return}
 if(r.status===409)return load('Someone else saved a change at the same time. The latest saved data is shown; please redo your last change.');
 if(r.status===401){$('login').showModal();return}
 if(r.status===428){location.reload();return}
 if(r.status>=500){const error=await r.json().catch(()=>({}));serverFailures++;
  /* A repeatable server error would fail forever: stop after 3 tries but keep the edits on screen. */
  if(serverFailures>=3){sync(`Not saved: ${error.error||`server error (HTTP ${r.status})`} Your changes are kept on this page; the next edit will try again, or reload to discard them.`);serverFailures=0;return}
  retrySave(`Server error (HTTP ${r.status}) · retrying save automatically…`);return}
 if(!r.ok){const error=await r.json().catch(()=>({}));
  if(r.status===403&&error.error==='This account is inactive or unavailable'){location.reload();return}
  const reason=error.error||`Could not save (HTTP ${r.status}).`;
  /* 413 (too large) keeps local edits so nothing is lost; rejected changes are replaced by the saved data so the screen matches the database. */
  if(r.status===413){sync(reason);return}
  return load(`Not saved: ${reason} The last saved data is shown.`)
 }
 rev=(await r.json()).rev;last=body;retryDelay=2000;serverFailures=0;
 sync(JSON.stringify(S)===body?'Saved · all changes are stored online':'Saving…')}
const queueSave=()=>{if(online&&S){clearTimeout(timer);timer=setTimeout(save,600)}};
const _render=render;render=function(){keepFocus($('main'),_render);queueSave()};
/* Any edit made through a control (including ones that do not re-render) is saved automatically. */
['change','click'].forEach(type=>document.addEventListener(type,()=>setTimeout(queueSave),true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&hasUnsavedChanges())save()});
window.addEventListener('online',()=>{if(hasUnsavedChanges())save()});
window.addEventListener('beforeunload',e=>{if(hasUnsavedChanges()||saving){save();e.preventDefault();e.returnValue=''}});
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
