
import { leadContactMessage, normalizeLeadPhone } from './lead-contact.mjs';
import { LEAD_CSV_TEMPLATE, prepareLeadImport } from './lead-import.mjs';
import { calculateQuote, isProgramService, packageServiceText, programServiceCharges, quoteEditable, snapshotBundleQuote } from './quotation-pricing.mjs';
import { calculateIncentiveTranches, normalizedReleaseShares } from './incentives.mjs';
import { DATE_PRESETS, DIMENSIONS, FILTER_DIMENSIONS, GRADES, MEASURES, currentQuote, datePresetRange, describeFilters, emptyFilters, filterLeads, filterOptions, groupLeads, inDateRange, leadGrades, leadPrograms, measureValue, pivotLeads, quotedStudents, summarize } from './lead-report.mjs';
import { xlsxBytes } from './xlsx.mjs';
import { distanceSeries, movingAverage, periodKey, periodLabel, routeMapUrl, sessionMs, summarizeSessions, trend } from './field-tracker.mjs';
import { createTracker } from './tracker-client.js';
import { fitQuotation, quotationHtml } from './quotation-print.mjs';
import { ENQUIRY_FORMS, ENQUIRY_STATUSES, enquiryRows } from './enquiry-forms.mjs';
import { avatar, icon, pageHead, statTile } from './theme.mjs';
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const day=o=>{const d=new Date();d.setDate(d.getDate()+o);return ds(d)};
const today=day(0);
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
const ROUTES={dash:'/dashboard',leads:'/leads',fu:'/follow-ups',tracker:'/live-tracker',chat:'/chat',enq:'/enquiries',inv:'/invoices',quotes:'/quotations',earn:'/incentives',rep:'/reports',log:'/activity-log',cat:'/catalog',part:'/partners',team:'/team',pteam:'/my-sales-team',profile:'/profile'};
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
/* Enquiries from the public forms go to every Admin, whatever their other permissions are. */
const isAdmin=()=>isSuperAdmin()||me().role==='Admin';
/* Other staff see only the enquiries assigned to them. */
const seesEnquiries=()=>me().role!=='School';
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
 const t=[['dash','Dashboard'],['leads','Leads'],['fu','Follow-ups'],['tracker','Live Tracker'],['chat','Chat']];
 if(seesEnquiries())t.push(['enq','Enquiries']);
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
 window.crmUI.update({navItems:t.map(([key,label])=>[key,label,pagePath(key)]),activeView:view,pageKey:pagePath(view,open),userName:me().name,userRole:isSuperAdmin()?'Super Admin':roleLabel(me()),avatarUrl:profile.avatarDataUrl||'/icon.png',
  dueCount:action.dueCount,actionHtml:action.html,mainHtml:open?leadPage(L(open)):V[view]()});
 // Pages the user cannot open (or a lead they cannot see) settle on an allowed page; keep the address in step.
 const path=pagePath(view,open);if(location.pathname!==path)history.replaceState(null,'',path);
 const lead=open&&L(open),label=lead?lead.school:view==='profile'?'Profile':t.find(x=>x[0]===view)?.[1];
 document.title=label?`${label} · SPECTROPY CRM`:'SPECTROPY CRM';}

const kpi=statTile;
const head=(title,info,actions,className)=>pageHead(view,title,info,actions,className);
const meter=share=>`<i style="--w:${share}%"></i>`;
const bars=(rows,fmt=x=>x)=>{const m=Math.max(1,...rows.map(r=>r[1]));return rows.map(([k,v])=>`<div class="bar${stageColors[k]?` palette-${stageColors[k]}`:''}"><span>${esc(k)}</span>${meter(v/m*100)}<em>${fmt(v)}</em></div>`).join('')};
const stageColors={New:'a2',Contacted:'b1',Meeting:'b2',Demo:'b1',Proposal:'c1',Negotiation:'c1',Won:'a1',Lost:'c2'};
const stageTag=s=>`<span class="tag ${stageColors[s]||''}">${esc(s)}</span>`;
const myFu=()=>{const ids=new Set(myLeads().filter(isLeadActive).map(l=>l.id));return S.fu.filter(f=>ids.has(f.lead)&&(can('allLeads')||me().role==='School'||f.by===me().id||L(f.lead)?.to===me().id))};
/* An iPad reports itself as a Mac, but only an iPad has a touch screen. */
const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const isInstalled=()=>tracker.native||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
async function downloadGuide(format){
 const name=format==='training'?'training slides':'user guide';
 try{
  sync(`Preparing your ${name}…`);
  const r=await fetch(`/api/guide?format=${encodeURIComponent(format)}`),body=await r.json().catch(()=>({}));
  if(!r.ok||!body.url)throw new Error(body.error||'The server did not return the file.');
  const a=document.createElement('a');
  // The Android app cannot save files. An http address counts as an outside link there, so it opens
  // in the phone's browser, which switches to https and downloads the file.
  a.href=tracker.native?`http://${location.host}${body.url}`:body.url;
  // The Home Screen app on iPhone has no Back button, so the file opens over the CRM instead of replacing it.
  if(isIOS&&isInstalled())a.target='_blank';
  a.style.display='none';document.body.appendChild(a);a.click();a.remove();
  sync(tracker.native?`Your ${name} will open in your phone’s browser.`:`Your ${name} will download now.`);
 }catch(error){sync(`Could not download the ${name}: ${error instanceof Error?error.message:'Please try again.'}`)}}
function renderActionMenu(){const due=myFu().filter(f=>!f.done&&f.due<=today).sort((a,b)=>a.due.localeCompare(b.due)),earnTab=tabs().find(x=>x[0]==='earn'),earned=(can('team')&&can('allLeads'))||isPartnerManager()?S.users.flatMap(u=>earnings(u.id)):earnings(me().id),eligible=earned.filter(x=>x.ok&&!x.rel).reduce((sum,x)=>sum+x.amt,0);
 const notices=due.length?due.slice(0,5).map(f=>{const lead=L(f.lead);return `<a class="notification-item" href="${esc(pagePath('leads',f.lead))}" data-open="${esc(f.lead)}"><span class="tag ${f.due<today?'r':''}">${f.due<today?'Overdue':'Due today'}</span><strong>${esc(lead?.school||'Lead')}</strong><span>${esc(f.note||'Follow-up')}</span></a>`}).join(''):'<p class="muted">No follow-ups due today.</p>';
 const html=`<button type="button" class="action-menu-row" data-v="profile"><span>Profile</span><span class="muted">Account details and password</span></button><section class="action-section"><h3>User guide <span class="muted">PDF download</span></h3><div class="guide-links"><button type="button" class="ghost sm" data-guide="web" aria-label="Download the Web and Desktop user guide (PDF)">Web / Desktop</button><button type="button" class="ghost sm" data-guide="mobile" aria-label="Download the Mobile user guide (PDF)">Mobile</button></div></section><section class="action-section"><h3>Training slides <span class="muted">PowerPoint download</span></h3><div class="guide-links"><button type="button" class="ghost sm" data-guide="training" aria-label="Download the Mobile and Android training slides (PowerPoint)">Mobile / Android</button></div></section>${seesEnquiries()&&enqNew?`<button type="button" class="action-menu-row" data-v="enq"><span>New enquiries</span><span class="muted">${enqNew} waiting for a reply</span></button>`:''}${isInstalled()?'':'<a class="action-menu-row" href="/install"><span>Install the app</span><span class="muted">iPhone, iPad, Android and computer</span></a>'}<a class="action-menu-row" href="/enquiry" target="_blank" rel="noopener"><span>Enquiry forms</span><span class="muted">Sales, academic and sample books</span></a><section class="action-section"><h3>Notifications <span class="muted">${due.length} due</span></h3>${notices}${due.length>5?'<button type="button" class="ghost sm" data-v="fu">View all follow-ups</button>':''}</section>${earnTab?`<button type="button" class="action-menu-row" data-v="earn"><span>${esc(earnTab[1])}</span><span class="muted">${inr(eligible)} eligible</span></button>`:''}<div class="menu-divider" role="separator"></div><button type="button" class="action-logout" data-logout="true">Log out</button>`;
 return {html,dueCount:due.length+(seesEnquiries()?enqNew:0)}}

const V={};
V.dash=()=>{const u=me(),ls=myLeads().filter(l=>u.role==='School'||isLeadActive(l)),fu=myFu().filter(f=>!f.done);
 if(u.role==='School'){const l=ls[0],c=contract(l.id),col=collected(l.id);return `${head(`Welcome, ${esc(l.school)}`,'Your partnership with SPECTROPY at a glance.')}<div class="kpis">${kpi(l.stage==='Won'?'Partner':'In discussion','partnership status')}${kpi(inr(c),'agreed programme value')}${kpi(inr(c-col),'balance to pay',1)}${kpi(fu.length,'open follow-ups with SPECTROPY')}</div><div class="panel"><h3>Your SPECTROPY contact</h3><div class="person">${avatar(uName(l.to))}<div><b>${esc(uName(l.to))}</b><small>${esc(S.users.find(x=>x.id===l.to)?.phone)}</small></div></div></div>`}
 const due=fu.filter(f=>f.due<=today),od=fu.filter(f=>f.due<today),open_=ls.filter(l=>!['Won','Lost'].includes(l.stage));
 const won=ls.filter(l=>l.stage==='Won'),wonV=won.reduce((a,l)=>a+contract(l.id),0),col=won.reduce((a,l)=>a+collected(l.id),0);
 const e=earnings(u.id),earned=e.filter(x=>x.ok).reduce((a,b)=>a+b.amt,0);
 const todayLine=due.length?`${due.length} follow-up${due.length>1?'s':''} due today${od.length?`, ${od.length} overdue`:''}`:'No follow-ups due today';
 return `${head(`Hello, ${esc(u.name)}`,todayLine,`${can('addLeads')?'<button class="hot" data-add="lead">+ Add lead</button>':''}${trackerDashButton()}${isIOS?isInstalled()?'':'<a class="ghost" href="/install">Add to Home Screen</a>':isInstalled()?'':'<a class="ghost" href="/downloads/spectropy-crm.apk" download>Android app (APK)</a>'}`)}
 <div class="kpis">${kpi(open_.length,'open opportunities')}${kpi(won.length,'opportunities won')}${kpi(inr(wonV),'contract value won')}${kpi(inr(col),'fees collected')}${u.rate?kpi(inr(earned),isPartner(u)?'commission earned':'incentive earned',1):kpi(inr(wonV-col),'still to collect',1)}</div>
 <div class="row2 dash-grid">${attentionCard(ls,od.length)}<div class="panel"><h3>Today's follow-ups</h3>${fuList(due)}</div>
 <div class="panel"><h3>Leads by stage</h3>${bars(STAGES.map(s=>[s,ls.filter(l=>l.stage===s).length]))}</div></div>${teamView()&&tData?trackerMap():''}`};
/* What waits for this user: only counts from leads they can already see, with a link to the page that settles them. */
function attentionCard(ls,overdue){const ids=new Set(ls.map(l=>l.id)),planned=new Set(S.fu.filter(f=>!f.done).map(f=>f.lead));
 const rows=[[can('team')?S.users.filter(u=>u.pending&&!u.active).length:0,'New accounts to approve','Tick Active for people you know; delete the others','team'],
  [seesEnquiries()?enqNew:0,'New enquiries',isAdmin()?'Sent from the public enquiry forms':'Assigned to you','enq'],
  [overdue,'Overdue follow-ups','Their due date has passed','fu'],
  [can('approve')?S.quotes.filter(x=>ids.has(x.lead)&&x.status==='Pending approval').length:0,'Discounts to approve','Open the lead to approve its quotation','leads'],
  [tabs().some(([k])=>k==='inv')?S.inv.filter(i=>ids.has(i.lead)&&i.due<today&&invPaid(i)<i.amt).length:0,'Overdue invoices','Not fully paid by the due date','inv'],
  [ls.filter(l=>!['Won','Lost'].includes(l.stage)&&!planned.has(l.id)).length,'Open leads with no next step','Add a follow-up to keep them moving','leads']].filter(([n])=>n);
 return `<div class="panel"><h3>Needs attention</h3>${rows.length?`<ul class="work">${rows.map(([n,title,note,page])=>`<li><strong>${n}</strong><span><b>${title}</b><small>${note}</small></span><a class="ghost sm" href="${pagePath(page)}" data-v="${page}" aria-label="Open ${title.toLowerCase()}">Open</a></li>`).join('')}</ul>`:`<p class="all-clear">${icon('check')}<span>Nothing is waiting for you.</span></p>`}</div>`}
const trackerDashButton=()=>tracker.status==='tracking'?`<a class="ghost" href="${ROUTES.tracker}" data-v="tracker"><span class="tag g">● Tracking</span> ${kmText(tSessions().filter(s=>s.userId===currentUserId&&(s.day===today||!s.endedAt)).reduce((a,s)=>a+Number(s.distanceM||0),0))} today</a>`:online&&me().role!=='School'?'<button class="ghost" data-trk-in>Punch in</button>':'';
function trackerMap(){const rows=tUsers().map(u=>{const s=tSessions().filter(x=>x.userId===u.id&&(x.day===today||!x.endedAt)).sort((a,b)=>(b.lastSeenAt||'').localeCompare(a.lastSeenAt||''))[0];return {...u,s}}).filter(r=>Number.isFinite(Number(r.s?.lastLat))&&Number.isFinite(Number(r.s?.lastLon)));return `<div class="panel tracker-map-panel"><div class="bar2"><h3>Live team map</h3><span class="sub">${rows.length} user${rows.length===1?'':'s'} · click the map to open Google Maps with names</span></div><div id="teamLiveMap" class="team-live-map" data-points='${esc(JSON.stringify(rows.map(r=>({name:r.name,lat:r.s.lastLat,lon:r.s.lastLon,active:!r.s.endedAt,seen:r.s.lastSeenAt||r.s.lastTs}))))}'></div></div>`}
function renderTrackerMap(){const el=$('teamLiveMap');if(!el||!window.L)return;const points=JSON.parse(el.dataset.points||'[]');if(!points.length){el.innerHTML='<p class="empty">No GPS positions available yet.</p>';return}const map=window.L.map(el).setView([points[0].lat,points[0].lon],6);window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);const bounds=[];points.forEach(p=>{const marker=window.L.marker([p.lat,p.lon]).addTo(map);marker.bindPopup(`<b>${esc(p.name)}</b><br>${p.active?'● Tracking':'Last position'}<br>${esc(p.seen?ago(p.seen):'Unknown')}`);bounds.push([p.lat,p.lon])});const fit=()=>{if(bounds.length===1)map.setView(bounds[0],15,{animate:true});else map.fitBounds(bounds,{padding:[32,32],maxZoom:15,animate:true})};fit();map.on('click',()=>{const origin=points[0],waypoints=points.slice(1).map(p=>`${encodeURIComponent(p.name)}@${p.lat},${p.lon}`).join('|');window.open(`https://www.google.com/maps/dir/?api=1&destination=${origin.lat},${origin.lon}&waypoints=${waypoints}&travelmode=driving`,'_blank','noopener');});setTimeout(()=>{map.invalidateSize();fit()},250)}
V.chat=()=>{const people=S.users.filter(x=>x.id!==currentUserId&&x.active!==false&&x.role!=='School');
 return `${head('Chat','Message a user or call their saved phone number.')}${people.length?`<div class="cards">${people.map(x=>`<article class="tile-card"><div class="person">${avatar(x.name)}<div><b>${esc(x.name)}</b><small>${esc(roleLabel(x))}</small></div></div><div class="f"><button class="hot sm" data-chat-user="${esc(x.id)}" aria-label="Chat with ${esc(x.name)}">Chat</button>${x.phone?`<a class="ghost sm" href="tel:${esc(x.phone)}" aria-label="Call ${esc(x.name)}">Call</a>`:''}</div></article>`).join('')}</div>`:'<p class="empty">No other users available.</p>'}`};
/* ---- enquiries from the public forms (/enquiry); kept on the server apart from the CRM document ---- */
let enqData=null,enqNew=0,enqError='',enqUi={type:'',status:'open',person:'',q:''};
async function loadEnquiries(){if(!online||!S||!seesEnquiries())return;
 try{const r=await fetch('/api/enquiry'),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||`HTTP ${r.status}`);
  const changed=!!enqError||JSON.stringify(j)!==JSON.stringify(enqData);enqData=j;enqNew=j.newCount;enqError='';if(changed)render()
 }catch(error){const message=error instanceof Error?error.message:'Please try again.';if(message!==enqError){enqError=message;render()}}}
setInterval(()=>{if(document.visibilityState==='visible')loadEnquiries()},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')loadEnquiries()});
async function changeEnquiry(id,change,done){
 try{const r=await fetch('/api/enquiry',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,...change})}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||`HTTP ${r.status}`);
  sync(done)
 }catch(error){sync(`Could not change the enquiry: ${error instanceof Error?error.message:'Please try again.'}`);enqData=null}
 await loadEnquiries()}
/* Everyone active who can work on an enquiry, grouped by role. The present person stays listed even if switched off since. */
function assigneeOptions(x){const people=S.users.filter(u=>u.role!=='School'&&(u.active!==false||u.id===x.assignedTo)),roles=[...new Set([...Object.keys(ROLES),...people.map(u=>u.role)])];
 return `<option value="">Not assigned</option>${x.assignedTo&&!people.some(u=>u.id===x.assignedTo)?`<option value="${esc(x.assignedTo)}" selected>Another user</option>`:''}${roles.map(role=>{const list=people.filter(u=>u.role===role);return list.length?`<optgroup label="${esc(ROLES[role]||role)}">${list.map(u=>`<option value="${esc(u.id)}"${u.id===x.assignedTo?' selected':''}>${esc(u.name)}${u.id===currentUserId?' (me)':''}${u.active===false?' (inactive)':''}</option>`).join('')}</optgroup>`:''}).join('')}`}
function enquiryCard(x){const form=ENQUIRY_FORMS[x.type],d=x.details;
 return `<article class="panel enq-card" data-hue="${form.hue}"><div class="bar2"><div class="person">${avatar(d.person)}<div><b>${esc(d.school||d.person)}</b><small>${esc([d.school?d.person:'',d.role,d.area,d.city].filter(Boolean).join(' · '))}</small></div></div><div class="f enq-controls">${isAdmin()?`<label>Assigned to<select data-enq-assign="${esc(x.id)}">${assigneeOptions(x)}</select></label>`:''}<label>Status<select data-enq-status="${esc(x.id)}">${ENQUIRY_STATUSES.map(s=>`<option${s===x.status?' selected':''}>${s}</option>`).join('')}</select></label></div></div>
 <p class="sub"><b>${form.title}</b> · ${esc(x.id)} · ${esc(new Date(x.createdAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}))}${x.updatedBy?` · ${x.status} by ${esc(x.updatedBy)}`:''}</p>
 <dl>${enquiryRows(x.type,d).map(([label,value])=>`<div${value.length>70?' class="long"':''}><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
 <div class="f">${contactActions({person:d.person,school:d.school,phone:d.phone})}${d.email?`<div class="contact-actions"><a href="mailto:${esc(encodeURIComponent(d.email))}">Email</a></div>`:''}</div></article>`}
V.enq=()=>{const all=enqData?.enquiries||[],text=enqUi.q.trim().toLowerCase();
 const rows=all.filter(x=>(!enqUi.type||x.type===enqUi.type)&&(!enqUi.person||(enqUi.person==='none'?!x.assignedTo:x.assignedTo===currentUserId))&&(enqUi.status==='all'||(enqUi.status==='open'?x.status!=='Closed':x.status===enqUi.status))&&(!text||[x.id,...enquiryRows(x.type,x.details).map(r=>r[1])].join(' ').toLowerCase().includes(text)));
 return `${head('Enquiries',isAdmin()?'Requests sent from the public forms. Every Admin sees them here.':'Requests from the public forms that an Admin assigned to you.','<a class="ghost" href="/enquiry" target="_blank" rel="noopener">Open the forms</a>')}
 <div class="panel"><h3>Share a form</h3><div class="f">${Object.entries(ENQUIRY_FORMS).map(([key,form])=>`<button type="button" class="ghost sm" data-enq-link="${key}">Copy ${form.title} link</button>`).join('')}</div></div>
 <div class="panel filter-panel"><div class="filter-row"><label class="grow">Search<input id="enqSearch" type="search" value="${esc(enqUi.q)}" placeholder="Name, school, phone or reference"></label>
 <label>Form<select id="enqType"><option value="">All forms</option>${Object.entries(ENQUIRY_FORMS).map(([key,form])=>`<option value="${key}"${enqUi.type===key?' selected':''}>${form.title}</option>`).join('')}</select></label>
 <label>Status<select id="enqStatusFilter">${[['open','New and in progress'],...ENQUIRY_STATUSES.map(s=>[s,s]),['all','All']].map(([key,label])=>`<option value="${key}"${enqUi.status===key?' selected':''}>${label}</option>`).join('')}</select></label>${isAdmin()?`<label>Assigned to<select id="enqPerson">${[['','Anyone'],['none','Not assigned'],['me','Me']].map(([key,label])=>`<option value="${key}"${enqUi.person===key?' selected':''}>${label}</option>`).join('')}</select></label>`:''}</div></div>
 ${enqError?`<p class="empty">Could not load enquiries: ${esc(enqError)}</p>`:!enqData?'<p class="empty">Loading enquiries…</p>':`${enqData.total>all.length?`<p class="sub">Showing the latest ${all.length} of ${enqData.total} enquiries.</p>`:''}${rows.map(enquiryCard).join('')||`<p class="empty">${all.length?'No enquiries match these filters.':isAdmin()?'No enquiries yet. Share a form link to receive the first one.':'No enquiries are assigned to you yet.'}</p>`}`}`};
const fuList=l=>l.length?`<table class="stack"><tbody>${l.sort((a,b)=>a.due.localeCompare(b.due)).map(f=>`<tr><td><span class="tag ${f.done?'g':f.due<today?'r':f.due===today?'y':''}">${f.done?'Done':f.due<today?'Overdue':f.due===today?'Today':f.due}</span></td><td><b>${esc(f.type)}</b> · <a href="${esc(pagePath('leads',f.lead))}" data-open="${esc(f.lead)}">${esc(L(f.lead)?.school)}</a><br>${esc(f.note)}${f.out?`<br><span class="sub">Outcome: ${esc(f.out)}</span>`:''}${(f.photo||f.selfie)&&me().role!=='School'?`<br><button class="ghost sm" type="button" data-photo="${esc(f.id)}">View selfie</button>`:''}</td><td class="sub">${esc(uName(f.by))}</td><td>${f.done||me().role==='School'?'':`<button class="ghost sm" data-done="${f.id}">Mark done</button>`}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nothing here</p>';

/* ---- shared lead filters (Leads views and Reports) ---- */
const readPref=(name,fallback)=>{try{return {...fallback,...JSON.parse(localStorage.getItem('spectropy.'+name)||'{}')}}catch{return {...fallback}}};
const writePref=(name,value)=>{try{localStorage.setItem('spectropy.'+name,JSON.stringify(value))}catch{}};
const LEAD_GROUPS=['stage','owner','state','district','city','program','grade','source','type','addedBy','role','month'];
const KANBAN_LIMIT=150;
let leadUi=readPref('leadView',{mode:'table',group:'',sort:'created',dir:'desc'});
if(!['table','kanban'].includes(leadUi.mode))leadUi.mode='table';
if(leadUi.group&&!LEAD_GROUPS.includes(leadUi.group))leadUi.group='';
const FILTERS={leads:emptyFilters('all',today),rep:emptyFilters('30d',today)};
let openMs=null;
/* Money per lead is cached for one render: quotation totals are recalculated from the catalogue. */
function leadCtx(){const quoted=new Map();
 return {stages:STAGES,users:S.users,products:S.products,quotes:S.quotes,roleLabel:role=>(ROLES[role]||role||'').split(' (')[0],
  quotedValue:lead=>{if(!quoted.has(lead.id)){const quote=currentQuote(lead.id,S.quotes);let total=0;try{total=quote?calcQ(quote).total:0}catch{total=0}quoted.set(lead.id,total)}return quoted.get(lead.id)},
  wonValue:lead=>lead.stage==='Won'?contract(lead.id):0,collected:lead=>collected(lead.id)}}
const programNames=lead=>leadPrograms(lead,S.quotes).map(id=>S.products.find(p=>p.id===id)?.name||'Removed programme');
/* "6, 7, 8, 9, 10" → "Grades 6–10"; gaps stay listed. */
function gradeText(grades){if(!grades.length)return '';const parts=[];let start=null,prev=null;
 const flush=()=>{if(start!=null)parts.push(start===prev?String(start):`${start}–${prev}`)};
 for(const g of grades){const n=Number(g);if(Number.isInteger(n)&&prev!=null&&n===prev+1){prev=n;continue}flush();if(Number.isInteger(n)){start=n;prev=n}else{parts.push(g);start=null;prev=null}}
 flush();return `Grade${grades.length>1?'s':''} ${parts.join(', ')}`}
const nextFollowUp=id=>S.fu.filter(f=>f.lead===id&&!f.done).sort((a,b)=>a.due.localeCompare(b.due))[0];
const lastOutcome=id=>S.fu.filter(f=>f.lead===id&&f.done).sort((a,b)=>String(b.doneOn||'').localeCompare(String(a.doneOn||'')))[0];
const canChangeStage=l=>me().role!=='School'&&isLeadActive(l)&&(can('addLeads')||l.by===me().id||l.to===me().id);
const activeFilterCount=f=>FILTER_DIMENSIONS.reduce((n,d)=>n+f[d].length,0)+(f.preset!=='all'?1:0)+(f.status!=='active'?1:0)+(String(f.q||'').trim()?1:0);

function multiSelect(scope,dim,options,chosen){
 const id=`${scope}-${dim}`,label=DIMENSIONS[dim].label;
 const summary=!chosen.length?'All':chosen.length===1?(options.find(o=>o.key===chosen[0])?.label||'1 selected'):`${chosen.length} selected`;
 return `<details class="ms${chosen.length?' on':''}" data-ms="${id}"${openMs===id?' open':''}><summary><span>${esc(label)}</span><b>${esc(summary)}</b></summary><div class="ms-list" role="group" aria-label="${esc(label)}">${options.length?options.map(o=>`<label><input type="checkbox" data-mf="${scope}|${dim}" value="${esc(o.key)}"${chosen.includes(o.key)?' checked':''}><span>${esc(o.label)}</span><em>${o.count}</em></label>`).join(''):'<p class="sub">No values yet</p>'}${chosen.length?`<button type="button" class="ghost sm" data-mclear="${scope}|${dim}">Clear ${esc(label)}</button>`:''}</div></details>`}
function filterPanel(scope,base,{search=false}={}){
 const f=FILTERS[scope],ctx=leadCtx(),count=activeFilterCount(scope==='leads'?{...f,q}:f);
 return `<div class="panel filter-panel"><div class="filter-row">${search?`<label class="grow">Search<input id="q" placeholder="School, person, phone, area or location" value="${esc(q)}"></label>`:''}<label>Created<select data-fp="${scope}" aria-label="Created date range">${DATE_PRESETS.map(([k,l])=>`<option value="${k}"${f.preset===k?' selected':''}>${esc(l)}</option>`).join('')}</select></label><label>From<input type="date" data-fd="${scope}|from" value="${esc(f.from)}"></label><label>To<input type="date" data-fd="${scope}|to" value="${esc(f.to)}"></label><label>Lead status<select data-fs="${scope}"><option value="active"${f.status==='active'?' selected':''}>Active leads</option><option value="inactive"${f.status==='inactive'?' selected':''}>Inactive leads</option><option value="all"${f.status==='all'?' selected':''}>All leads</option></select></label></div>
 <div class="filter-row ms-row">${FILTER_DIMENSIONS.map(d=>multiSelect(scope,d,filterOptions(base,d,ctx),f[d])).join('')}${count?`<button type="button" class="ghost sm" data-fclear="${scope}">Clear all filters (${count})</button>`:''}</div></div>`}
const filterChips=(f,base)=>`<p class="filter-chips">${describeFilters(f,leadCtx(),base).map(([k,v])=>`<span><b>${esc(k)}:</b> ${esc(v)}</span>`).join('')}</p>`;

/* ---- leads: table and Kanban views ---- */
const LEAD_SORTS={school:l=>String(l.school||'').toLowerCase(),strength:l=>+l.strength||0,stage:l=>STAGES.indexOf(l.stage),created:l=>l.created||'',value:(l,ctx)=>l.stage==='Won'?contract(l.id):ctx.quotedValue(l),owner:l=>uName(l.to).toLowerCase()};
function sortLeads(ls,ctx){const key=LEAD_SORTS[leadUi.sort]||LEAD_SORTS.created,dir=leadUi.dir==='asc'?1:-1;
 return [...ls].sort((a,b)=>{const x=key(a,ctx),y=key(b,ctx);return (x<y?-1:x>y?1:0)*dir})}
const sortButton=(k,label)=>`<button type="button" class="th-sort" data-lsort="${k}" aria-label="Sort by ${label}${leadUi.sort===k?(leadUi.dir==='asc'?', ascending':', descending'):''}">${label}${leadUi.sort===k?(leadUi.dir==='asc'?' ▲':' ▼'):''}</button>`;
const sortHead=(k,label,n)=>`<th${n?' class="n"':''} aria-sort="${leadUi.sort===k?(leadUi.dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="th-sort" data-lsort="${k}">${label}${leadUi.sort===k?(leadUi.dir==='asc'?' ▲':' ▼'):''}</button></th>`;
function programCell(l){const names=programNames(l),grades=leadGrades(l,S.quotes),quoted=!!currentQuote(l.id,S.quotes)?.rows?.length;
 if(!names.length&&!grades.length)return '<span class="sub">—</span>';
 return `${names.length?esc(names.join(', ')):''}${grades.length?`<br><span class="sub">${esc(gradeText(grades))}</span>`:''}${names.length||grades.length?`<br><span class="sub">${quoted?'from quotation':'of interest'}</span>`:''}`}
function leadRow(l,ctx){const value=l.stage==='Won'?contract(l.id):ctx.quotedValue(l);
 return `<tr><td data-l="School"><a href="${esc(pagePath('leads',l.id))}" data-open="${esc(l.id)}"><b>${esc(l.school)}</b></a><br><span class="sub">${esc(leadLocation(l))}</span></td><td data-l="Type"><span class="tag ${leadType(l)==='Existing'?'y':''}">${leadType(l)}</span>${l.renewalPeriod?`<br><span class="sub">${esc(l.renewalPeriod)}</span>`:''}</td><td data-l="Contact">${esc(l.person)} (${esc(l.prole)})<br><span class="sub">${esc(l.phone)}</span>${contactActions(l)}</td><td class="n" data-l="Students">${(+l.strength||0).toLocaleString('en-IN')}</td><td data-l="Programmes">${programCell(l)}</td><td data-l="Source">${esc(l.source)}<br><span class="sub">added by ${esc(uName(l.by))} · ${esc(l.created||'')}</span></td><td data-l="Assigned to">${can('assign')?`<select data-as="${l.id}" aria-label="Assign ${esc(l.school)}">${userOpts(l.to)}</select>`:esc(uName(l.to))}</td><td data-l="Stage / value">${stageTag(l.stage)}${value?`<br><b class="lead-value">${inr(value)}</b><span class="sub"> ${l.stage==='Won'?'won':'quoted'}</span>`:''}</td><td data-l="Active">${canManageLead(l)?`<input type="checkbox" data-la="${esc(l.id)}" ${isLeadActive(l)?'checked':''} aria-label="${isLeadActive(l)?'Deactivate':'Activate'} ${esc(l.school)}">`:isLeadActive(l)?'Active':'Inactive'}</td><td data-l="Actions">${canManageLead(l)?`<div class="contact-actions"><button class="ghost sm" data-edit-lead="${esc(l.id)}">Edit</button><button class="ghost sm" data-delete-lead="${esc(l.id)}">Delete</button></div>`:'—'}</td></tr>`}
const groupLine=(leads,ctx)=>{const s=summarize(leads,ctx);return `${s.count} lead${s.count===1?'':'s'} · ${s.students.toLocaleString('en-IN')} students · ${inr(s.pipeline)} open pipeline${s.won?` · ${s.won} won (${inr(s.wonValue)})`:''}`};
function leadTable(ls,ctx,group){
 const head=`<thead><tr>${sortHead('school','School')}<th>Type / cycle</th><th>Decision maker</th>${sortHead('strength','Students',1)}<th>Programmes / grades</th><th>Source</th>${sortHead('owner','Assigned to')}<th class="th-pair">${sortButton('stage','Stage')} / ${sortButton('value','Value')}</th><th>Active</th><th>Actions</th></tr></thead>`;
 const sorted=sortLeads(ls,ctx);
 const body=!sorted.length?'<tbody><tr><td colspan="10" class="empty">No leads match these filters</td></tr></tbody>':group
  ?groupLeads(sorted,group,ctx).map(g=>`<tbody><tr class="group-row"><th colspan="10">${esc(g.label)} <span class="sub">${esc(groupLine(g.leads,ctx))}</span></th></tr>${g.leads.map(l=>leadRow(l,ctx)).join('')}</tbody>`).join('')
  :`<tbody>${sorted.map(l=>leadRow(l,ctx)).join('')}</tbody>`;
 return `<div class="scroll"><table class="stack lead-table">${head}${body}</table></div>`}
function kanbanCard(l,ctx,group){
 const movable=group==='stage'?canChangeStage(l):group==='owner'?can('assign')&&isLeadActive(l):false;
 const fu=nextFollowUp(l.id),names=programNames(l),grades=leadGrades(l,S.quotes),value=l.stage==='Won'?contract(l.id):ctx.quotedValue(l);
 const move=!movable?'':group==='stage'?`<select class="kmove" data-kmove="stage|${esc(l.id)}" aria-label="Move ${esc(l.school)} to stage">${STAGES.map(s=>`<option${s===l.stage?' selected':''}>${s}</option>`).join('')}</select>`:`<select class="kmove" data-kmove="owner|${esc(l.id)}" aria-label="Assign ${esc(l.school)}">${userOpts(l.to)}</select>`;
 return `<article class="kcard${isLeadActive(l)?'':' inactive'}"${movable?` draggable="true" data-kcard="${esc(l.id)}"`:''}><a class="kschool" draggable="false" href="${esc(pagePath('leads',l.id))}" data-open="${esc(l.id)}">${esc(l.school)}</a><span class="sub">${esc([l.district||l.city,l.state].filter(Boolean).join(', ')||'Location not set')}</span><div class="kmeta">${group!=='stage'?stageTag(l.stage):''}${leadType(l)==='Existing'?'<span class="tag y">Renewal</span>':''}${isLeadActive(l)?'':'<span class="tag">Inactive</span>'}</div>${names.length||grades.length?`<span class="kprog">${esc([names.join(', '),gradeText(grades)].filter(Boolean).join(' · '))}</span>`:''}<div class="kfoot"><span>${(+l.strength||0).toLocaleString('en-IN')} students</span><b>${value?inr(value):''}</b></div><div class="kfoot sub"><span>${esc(group==='owner'?(l.source||''):uName(l.to))}</span>${fu?`<span class="tag ${fu.due<today?'r':fu.due===today?'y':''}">${fu.due<today?'Overdue':fu.due===today?'Due today':'Next '+esc(fu.due)}</span>`:''}</div>${move}</article>`}
function leadKanban(ls,ctx,group){
 const dragStage=group==='stage',dragOwner=group==='owner'&&can('assign');
 const ensure=dragStage?STAGES:dragOwner?S.users.filter(u=>u.active&&u.role!=='School').map(u=>u.id):[];
 const groups=groupLeads(sortLeads(ls,ctx),group,ctx,{ensure});
 const hint=dragStage?'Drag a card to another column (or use its menu) to change the stage.':dragOwner?'Drag a card to another column (or use its menu) to reassign the lead.':group==='program'||group==='grade'?'A lead quoted for several programmes or grades appears in each of those columns.':'';
 return `${hint?`<p class="sub">${hint}</p>`:''}<div class="kanban">${groups.map(g=>{const s=summarize(g.leads,ctx),money=g.key==='Won'&&dragStage?s.wonValue:s.quoted;
  return `<section class="kcol"${dragStage||dragOwner?` data-kdrop="${group}|${esc(g.key)}"`:''} aria-label="${esc(g.label)}, ${g.leads.length} leads"><div class="khead${dragStage?` kst-${stageColors[g.key]||'none'}`:''}"><div><b>${esc(g.label)}</b><span class="kcount">${g.leads.length}</span></div><span class="sub">${inr(money)} · ${s.students.toLocaleString('en-IN')} students</span></div><div class="kcards">${g.leads.slice(0,KANBAN_LIMIT).map(l=>kanbanCard(l,ctx,group)).join('')||'<p class="kempty">No leads</p>'}${g.leads.length>KANBAN_LIMIT?`<p class="sub">+${g.leads.length-KANBAN_LIMIT} more. Narrow the filters or use the Table view.</p>`:''}</div></section>`}).join('')}</div>`}
const filteredLeads=ctx=>filterLeads(myLeads(),{...FILTERS.leads,q},ctx);
V.leads=()=>{const ctx=leadCtx(),base=myLeads(),ls=filteredLeads(ctx),mode=leadUi.mode,group=leadUi.group||(mode==='kanban'?'stage':'');
 const groupOpts=`${mode==='table'?`<option value=""${group?'':' selected'}>No grouping</option>`:''}${LEAD_GROUPS.map(d=>`<option value="${d}"${d===group?' selected':''}>${esc(DIMENSIONS[d].label)}</option>`).join('')}`;
 return `${head('School leads',`Showing ${ls.length} of ${base.length} · ${esc(groupLine(ls,ctx))}`,`${can('addLeads')?'<button class="hot" data-add="lead">+ Add lead</button><label class="lead-upload">Upload CSV<input id="leadCsv" type="file" accept=".csv,text/csv" aria-label="Upload leads CSV"></label><button type="button" class="ghost" id="leadTemplate">CSV template</button>':''}<button type="button" class="ghost" data-lexport="xlsx">Export Excel</button>`)}
 <div class="view-bar"><div class="seg" role="group" aria-label="Lead view"><button type="button" data-lview="table" aria-pressed="${mode==='table'}">Table</button><button type="button" data-lview="kanban" aria-pressed="${mode==='kanban'}">Kanban</button></div><label>Group by<select id="lgroup">${groupOpts}</select></label>${mode==='kanban'?`<label>Order cards by<select id="lsort">${[['created','Newest first'],['value','Highest value'],['strength','Most students'],['school','School name']].map(([k,l])=>`<option value="${k}"${leadUi.sort===k?' selected':''}>${l}</option>`).join('')}</select></label>`:''}</div>
 ${filterPanel('leads',base,{search:true})}
 ${mode==='kanban'?leadKanban(ls,ctx,group):leadTable(ls,ctx,group)}
 ${can('addLeads')?'<details class="sub csv-help"><summary>CSV upload and deletion rules</summary><p>Upload up to 500 leads per CSV. Type, School, and Student Strength are required. Existing schools do not need a prior CRM record; include a Renewal Cycle. Replace the template sample row with real lead data; the marked sample is skipped. Leads with follow-ups, quotes, invoices, payments, renewal links, incentives, or school logins cannot be deleted; deactivate them instead. Inactive leads stay available in reports and the Inactive leads filter.</p></details>':''}`};
/* Move a lead between Kanban columns: a stage change or a reassignment. */
function moveLead(id,dim,value){const l=L(id);if(!l)return;
 if(dim==='stage'){if(!canChangeStage(l)||!STAGES.includes(value)||l.stage===value)return render();
  if(value==='Won'&&!accepted(l.id)){sync('Accept a quotation before marking this lead Won.');return render()}
  l.stage=value;log(`Moved ${l.school} to ${value}`);if(value==='Won')makeInvoices(l.id);return render()}
 if(dim==='owner'){if(!can('assign')||l.to===value||!S.users.some(u=>u.id===value&&u.active&&u.role!=='School'))return render();
  l.to=value;log(`Assigned ${l.school} to ${uName(value)}`);render()}}
function exportLeadsXlsx(){const ctx=leadCtx(),ls=sortLeads(filteredLeads(ctx),ctx),f={...FILTERS.leads,q};
 downloadXlsx([sheetFromModel(leadListModel(ls,ctx),'Leads',describeFilters(f,ctx,myLeads()))],`spectropy-leads-${today}.xlsx`)}
const userOpts=sel=>S.users.filter(u=>u.active&&u.role!=='School').map(u=>`<option value="${u.id}"${u.id===sel?' selected':''}>${esc(u.name)} · ${esc((ROLES[u.role]||u.role).split(' (')[0])}</option>`).join('');

function leadPage(l){if(!l){open=null;return V[view]()}
 const qs=S.quotes.filter(x=>x.lead===l.id),fu=S.fu.filter(f=>f.lead===l.id),inv=S.inv.filter(i=>i.lead===l.id),school=me().role==='School',active=isLeadActive(l);
 return `<p class="back-row"><a class="sb-back" href="${pagePath(view)}" data-back>${icon('back')}Back to ${school?'overview':'leads'}</a></p>
 ${head(esc(l.school),`<p class="sub">${leadLocation(l)?`${esc(leadLocation(l))} · `:''}${(+l.strength).toLocaleString('en-IN')} students · ${esc(l.person)} (${esc(l.prole)}) · ${esc(l.phone)} · assigned to ${esc(uName(l.to))}</p><p class="sub">${leadType(l)==='Existing'?`Existing renewal · ${esc(l.renewalPeriod||'cycle not set')}${l.renewalOf&&L(l.renewalOf)?` · linked to ${esc(L(l.renewalOf).school)}`:''}`:'New lead'}</p>${programNames(l).length||leadGrades(l,S.quotes).length?`<p class="sub">${esc([programNames(l).join(', '),gradeText(leadGrades(l,S.quotes))].filter(Boolean).join(' · '))} · ${currentQuote(l.id,S.quotes)?.rows?.length?'from quotation':'of interest'}</p>`:''}${contactActions(l)}`,`${stageTag(l.stage)}<span class="tag">${isLeadActive(l)?'Active':'Inactive'}</span>${!school&&canManageLead(l)?`<button class="ghost sm" data-edit-lead="${esc(l.id)}">Edit</button><button class="ghost sm" data-delete-lead="${esc(l.id)}">Delete</button>`:''}`)}
 ${school?'':`<div class="panel"><h3>Stage</h3>${active?`<div class="stages">${STAGES.map(s=>`<button class="${s===l.stage?'hot':'ghost'}" data-stage="${s}">${s}</button>`).join('')}</div>`:'<p class="sub">This lead is inactive. Reactivate it to resume pipeline activity.</p>'}${canManageLead(l)?`<label class="f" style="margin-top:8px"><input type="checkbox" data-la="${esc(l.id)}" ${active?'checked':''}> Active lead</label>`:''}${active&&l.stage==='Won'&&can('allLeads')?`<label class="f" style="margin-top:8px"><input type="checkbox" id="deliv" ${l.delivered?'checked':''}> Programme delivered (unlocks the last incentive stage)</label>`:''}</div>`}
 <div class="row2"><div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Follow-ups</h3>${school||!active?'':'<button class="hot sm" data-add="fu">+ Follow-up</button>'}</div>${fuList(fu)}</div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Quotations</h3>${can('quotes')&&!school&&active?'<button class="hot sm" data-add="quote">+ New quotation</button>':''}</div>${qTable(qs)}</div></div>
 ${inv.length?`<div class="panel"><h3>Invoices & collections</h3>${invTable(inv)}</div>`:''}`}
const qStat=s=>`<span class="tag ${s==='Accepted'||s==='Approved'?'g':s==='Pending approval'?'y':''}">${s}</span>`;
const nextQuoteVer=leadId=>Math.max(0,...S.quotes.filter(x=>x.lead===leadId).map(x=>Number(x.ver)||0))+1;
function qTable(qs){if(!qs.length)return '<p class="empty">No quotation yet</p>';return qs.map((x,k)=>{const c=calcQ(x),leadActive=isLeadActive(L(x.lead));return `<details${k===qs.length-1?' open':''} class="panel" style="padding:10px;border:1px solid var(--line)"><summary><b>v${x.ver}</b> · ${x.date} · <b>${inr(c.total)}</b> · ${c.n} students · ${inr(c.per)}/student ${qStat(x.status)}</summary>
 <table style="margin-top:8px"><tbody>${c.lines.map(r=>`<tr><td>${esc(r[0])}</td><td class="sub">${esc(r[1])}</td><td class="n">${inr(r[2])}</td></tr>`).join('')}
 <tr><td colspan="2">Subtotal</td><td class="n">${inr(c.base)}</td></tr><tr><td colspan="2">Strength discount (${c.n} students → ${c.tier.pct}%)</td><td class="n">−${inr(c.d1)}</td></tr>${c.sp?`<tr><td colspan="2">${esc(c.sp.name)} (${c.sp.pct}%)</td><td class="n">−${inr(c.d2)}</td></tr>`:''} <tr><td colspan="2"><b>Total quotation</b></td><td class="n"><b>${inr(c.total)}</b></td></tr></tbody></table>
 <div class="f" style="margin-top:8px"><button class="ghost sm" data-quote-pdf="${esc(x.id)}">Print / Save PDF</button>${leadActive&&x.status==='Pending approval'&&can('approve')?`<button class="hot sm" data-qa="${x.id}">Approve discount</button>`:''}${leadActive&&['Draft','Approved'].includes(x.status)&&(me().role==='School'||can('quotes'))?`<button class="sm" data-qacc="${x.id}">Mark accepted by school</button>`:''}${me().role!=='School'&&can('quotes')?quoteEditable(x)?leadActive?`<button class="ghost sm" data-qedit="${esc(x.id)}">Edit</button><button class="ghost sm" data-qdel="${esc(x.id)}">Delete</button>`:'':`<span class="sub">${esc(x.status)} quotations cannot be edited or deleted.</span>`:''}</div></details>`}).join('')}
/* The person signed in is the contact on the page. A school printing its own quotation gets its SPECTROPY contact instead. */
function quoteContact(lead){const u=me(),owner=u.role==='School'?S.users.find(x=>x.id===lead.to):u;
 return {name:owner?.name||'SPECTROPY',role:owner?(isSuperAdmin()&&owner===u?'SPECTROPY':(ROLES[owner.role]||owner.role).split(' (')[0]):'',phone:owner?.phone||'',email:owner===u?profile.email||'':owner?.email||''}}
function openQuotation(quote,lead,preview=false){
 const win=window.open('','_blank');
 if(!win)return false;
 win.document.open();
 win.document.write(quotationHtml({quote,calc:calcQ(quote),lead:{school:lead.school,person:lead.person,role:lead.prole,phone:lead.phone,location:leadLocation(lead)},
  staff:quoteContact(lead),company:S.company||{},schedule:S.sched||[],logo:`${location.origin}/spectropy-logo.png`,preview}));
 win.document.close();
 fitQuotation(win.document);
 win.document.getElementById('closeQuote').addEventListener('click',()=>win.close());
 win.document.getElementById('printQuote')?.addEventListener('click',()=>win.print());
 win.focus();
 /* Print once the logo is there; a slow connection does not hold it back for long. */
 if(!preview)Promise.race([Promise.all([...win.document.images].map(image=>image.decode().catch(()=>{}))),new Promise(done=>setTimeout(done,3000))]).then(()=>{if(!win.closed)win.print()});
 return true;
}
function printQuotePdf(id){
 const quote=S.quotes.find(item=>item.id===id),lead=quote&&L(quote.lead);
 if(!quote||!lead){sync('Quotation details could not be found.');return}
 if(!openQuotation(quote,lead))sync('Allow pop-ups to print or save this quotation as a PDF.');
}
function deleteQuote(id){
 const quote=S.quotes.find(item=>item.id===id),lead=quote&&L(quote.lead);if(!lead||!can('quotes'))return;
 if(!quoteEditable(quote)){sync(`${quote.status} quotations cannot be deleted.`);return}
 if(!window.confirm(`Permanently delete quotation v${quote.ver} for ${lead.school} (${inr(calcQ(quote).total)})?`))return;
 S.quotes=S.quotes.filter(item=>item.id!==id);log(`Deleted quotation v${quote.ver} for ${lead.school}`);render();
}
function previewDraftQuote(){
 const error=$('formError');error.textContent='';
 try{const lead=L(open),snapshot=snapshotBundleQuote(qDraft,pricingCatalog());
  if(!openQuotation({id:qEdit?.id||'preview',lead:lead.id,ver:qEdit?.ver||nextQuoteVer(lead.id),date:today,...snapshot,status:'Draft'},lead,true))error.textContent='Allow pop-ups to preview this quotation.'}
 catch(problem){error.textContent=problem instanceof Error?problem.message:'Could not preview this quotation.'}
}
function invTable(inv){return `<div class="scroll"><table class="stack"><thead><tr><th>Invoice</th><th>School</th><th>Instalment</th><th class="n">Amount</th><th class="n">Paid</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>${inv.map(i=>{const p=invPaid(i),st=p>=i.amt?'Paid':i.due<today?'Overdue':'Due';return `<tr><td><b>${esc(i.no)}</b></td><td>${esc(L(i.lead)?.school)}</td><td>${esc(i.label)}</td><td class="n">${inr(i.amt)}</td><td class="n">${inr(p)}</td><td>${i.due}</td><td><span class="tag ${st==='Paid'?'g':st==='Overdue'?'r':'y'}">${st}</span></td><td>${p<i.amt&&can('invoices')?`<button class="ghost sm" data-pay="${i.id}">Record payment</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`}
V.quotes=()=>{const l=myLeads()[0];return `${head('Your quotations')}${qTable(S.quotes.filter(x=>x.lead===l.id))}`};
V.inv=()=>{const ids=new Set(myLeads().map(l=>l.id)),inv=S.inv.filter(i=>ids.has(i.lead)),tot=inv.reduce((a,b)=>a+b.amt,0),pd=inv.reduce((a,b)=>a+invPaid(b),0);
 return `${head('Invoices & collections','What schools have been invoiced, what is paid and what is still due.')}<div class="kpis">${kpi(inr(tot),'invoiced')}${kpi(inr(pd),'collected')}${kpi(inr(tot-pd),'outstanding',1)}</div>${inv.length?invTable(inv):'<p class="empty">Invoices appear when a school accepts a quotation</p>'}`};
V.fu=()=>{const f=myFu();return `${head('Follow-ups',`${f.filter(x=>!x.done).length} open · ${f.filter(x=>x.done).length} completed`)}<div class="row2"><div class="panel"><h3>Open (${f.filter(x=>!x.done).length})</h3>${fuList(f.filter(x=>!x.done))}</div><div class="panel"><h3>Completed</h3>${fuList(f.filter(x=>x.done))}</div></div>`};
V.profile=()=>`${head('Profile','Manage your sign-in and contact details.')}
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
 return `${head(isPartnerManager()?'Team commission & incentives':all?'Incentives & commission':isPartner(u)?'My commission':'My incentive',`Next release date: <b>${nextRelease()}</b> (monthly, day ${S.releaseDay})`)}
 ${alerts.length?`<div class="panel" role="status"><h3>Incentives need attention</h3><ul>${alerts.map(alert=>`<li>${esc(alert)}</li>`).join('')}</ul></div>`:''}
 <div class="kpis">${kpi(sum(()=>true),'total incentive')}${kpi(sum(row=>row.ok&&!row.rel),'queued for payout',1)}${kpi(sum(row=>row.rel),'paid')}${kpi(sum(row=>!row.ok),'locked')}</div>
 <div class="panel"><h3>Payout queue</h3><p class="sub">Each eligible tranche is scheduled for the next configured monthly release date.</p>${queueHtml}</div>
 <div class="panel"><h3>Incentive schedule</h3>${scheduleHtml}</div>
 <div class="panel"><h3>Release rules</h3><p class="sub">Total incentive = accepted quotation value × the attributed user's rate. Stage weights are normalized proportionally so the scheduled tranches total 100% of that incentive.</p>${totalWeight&&Math.abs(totalWeight-100)>.01?`<p class="sub">Configured weights total ${pct(totalWeight)}; effective payout shares below are normalized.</p>`:''}${S.rel.map((rule,index)=>`<div class="bar"><span>${esc(rule.name)}</span>${meter(effectiveShares[index])}<em>${pct(effectiveShares[index])}</em></div>`).join('')}</div>`;
};

/* ---- reports: one table model renders on screen, in the PDF print and as an Excel sheet ----
   model = { title, sheet?, note?, columns: [[label, format]], rows: [[cell]], total?: [cell] }
   format: text | int | inr | pct · cell: a value, or { v, html } to show richer HTML on screen. */
const REPORTS=[['overview','Overview'],['pipeline','Pipeline by stage'],['team','Sales team'],['geo','State & district'],['programs','Programmes & grades'],['sources','Sources & trends'],['followups','Follow-ups'],['collections','Collections'],['matrix','Matrix (custom)'],['list','Lead list']];
const MATRIX_DIMS=['owner','stage','state','district','city','program','grade','source','type','role','addedBy','month','status'];
let reportUi=readPref('reportView',{tab:'overview',row:'owner',col:'stage',measure:'count'}),printAll=false;
if(!REPORTS.some(([k])=>k===reportUi.tab))reportUi.tab='overview';
if(!MATRIX_DIMS.includes(reportUi.row))reportUi.row='owner';
if(!MATRIX_DIMS.includes(reportUi.col))reportUi.col='stage';
if(!MEASURES[reportUi.measure])reportUi.measure='count';
const cellValue=c=>c&&typeof c==='object'?c.v:c;
const fmtValue=(v,f)=>v==null||v===''?'':f==='km'?Number(v).toFixed(2)+' km':f==='inr'?inr(v):f==='pct'?(Number(v)*100).toFixed(1)+'%':f==='int'?Number(v).toLocaleString('en-IN'):esc(v);
const isNum=f=>f==='int'||f==='inr'||f==='pct'||f==='km';
function tableHtml(m){const cls=i=>{const [,f,o]=m.columns[i],c=[isNum(f)?'n':'',o?.print===false?'np':''].filter(Boolean).join(' ');return c?` class="${c}"`:''};
 const cell=(c,i,tag='td')=>{const [label,f]=m.columns[i];return `<${tag}${cls(i)}${tag==='td'?` data-l="${esc(label)}"`:''}>${c&&typeof c==='object'&&c.html!=null?c.html:fmtValue(cellValue(c),f)}</${tag}>`};
 return `<div class="panel report-block"><h3>${esc(m.title)}</h3>${m.note?`<p class="sub">${esc(m.note)}</p>`:''}<div class="scroll"><table class="stack report-table"><thead><tr>${m.columns.map(([l],i)=>`<th${cls(i)}>${esc(l)}</th>`).join('')}</tr></thead><tbody>${m.rows.length?m.rows.map(r=>`<tr>${r.map((c,i)=>cell(c,i)).join('')}</tr>`).join(''):`<tr><td colspan="${m.columns.length}" class="empty">${esc(m.empty||'No data for these filters')}</td></tr>`}</tbody>${m.total&&m.rows.length?`<tfoot><tr>${m.total.map((c,i)=>cell(c,i,'th')).join('')}</tr></tfoot>`:''}</table></div></div>`}
function sheetFromModel(m,name,filters=[]){
 const rows=[[{v:m.title,s:'title'}],['SPECTROPY CRM · generated '+nowTs()],...filters.map(([k,v])=>[k,v])];
 if(m.note)rows.push([m.note]);rows.push([]);const header=rows.length;
 rows.push(m.columns.map(([l])=>l),...m.rows.map(r=>r.map(c=>c&&typeof c==='object'&&c.f?{v:c.v,s:c.f==='text'?'default':c.f}:cellValue(c))));
 if(m.total&&m.rows.length)rows.push(m.total.map((c,i)=>{const v=cellValue(c),f=m.columns[i][1];return {v,s:typeof v!=='number'?'bold':f==='km'?'kmBold':f==='inr'?'inrBold':f==='pct'?'pct':'intBold'}}));
 return {name:name||m.sheet||m.title,header,rows,filterTo:header+m.rows.length,formats:m.columns.map(([,f])=>f)}}
function downloadXlsx(sheets,filename){
 try{const blob=new Blob([xlsxBytes(sheets)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);sync('Excel download started.')}
 catch(error){sync(error instanceof Error?`Could not create the Excel file: ${error.message}`:'Could not create the Excel file.')}}
const ageDays=date=>date?Math.max(0,Math.round((new Date(today+'T00:00:00')-new Date(date+'T00:00:00'))/864e5)):0;
const schoolLink=l=>({v:l.school,html:`<a href="${esc(pagePath('leads',l.id))}" data-open="${esc(l.id)}">${esc(l.school)}</a>`});

function leadListModel(ls,ctx){
 return {title:'Lead list',sheet:'Leads',columns:[['School','text'],['Status','text'],['Lead type','text'],['Renewal cycle','text',{print:false}],['Area','text',{print:false}],['City','text',{print:false}],['District','text'],['State','text'],['Decision maker','text'],['Role','text',{print:false}],['Phone','text',{print:false}],['Students','int'],['Source','text'],['Programmes','text'],['Grades','text'],['Stage','text'],['Assigned to','text'],['Added by','text',{print:false}],['Created','text'],['Days open','int',{print:false}],['Quotations','int',{print:false}],['Quoted value','inr'],['Won value','inr'],['Collected','inr'],['Next follow-up','text'],['Last outcome','text',{print:false}]],
  rows:ls.map(l=>{const fu=nextFollowUp(l.id),last=lastOutcome(l.id);return [schoolLink(l),isLeadActive(l)?'Active':'Inactive',leadType(l),l.renewalPeriod||'',l.area||'',l.city||'',l.district||'',l.state||'',l.person||'',l.prole||'',l.phone||'',+l.strength||0,l.source||'',programNames(l).join(', '),leadGrades(l,S.quotes).join(', '),l.stage,uName(l.to),uName(l.by),l.created||'',ageDays(l.created),S.quotes.filter(x=>x.lead===l.id).length,ctx.quotedValue(l),ctx.wonValue(l),ctx.collected(l),fu?`${fu.due} · ${fu.type}`:'',last?`${last.doneOn||''} · ${last.out||last.note||''}`:'']})}}

const SUMMARY_COLS=[['Leads','int'],['Open','int'],['Won','int'],['Lost','int'],['Win rate','pct'],['Students','int'],['Open pipeline','inr'],['Won value','inr'],['Collected','inr']];
const summaryCells=s=>[s.count,s.open,s.won,s.lost,s.winRate,s.students,s.pipeline,s.wonValue,s.collected];
/* One row per value of a dimension (state, programme, source…) with the standard metrics. */
function dimensionModel(leads,dim,ctx,{title,sheet,note}={}){
 const groups=groupLeads(leads,dim,ctx,{sort:['grade','month','stage','type','status'].includes(dim)?'natural':'count'}),multi=dim==='program'||dim==='grade',district=dim==='district';
 const quotedFor=g=>g.leads.reduce((n,l)=>{const q=quotedStudents(l,S.quotes);return n+((dim==='program'?q.byProgram:q.byGrade)[g.key]||0)},0);
 const allQuoted=multi?leads.reduce((n,l)=>n+Object.values(quotedStudents(l,S.quotes).byGrade).reduce((a,b)=>a+b,0),0):0;
 const stateOf=g=>{const counts={};g.leads.forEach(l=>{const s=String(l.state||'').trim();if(s)counts[s]=(counts[s]||0)+1});return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0]||''};
 return {title:title||`Leads by ${DIMENSIONS[dim].label.toLowerCase()}`,sheet,note:note||(multi?`A lead quoted for several ${dim==='program'?'programmes':'grades'} counts under each; the total counts each lead once. Students quoted come from the lead's current quotation.`:''),
  columns:[[DIMENSIONS[dim].label,'text'],...(district?[['State','text']]:[]),...SUMMARY_COLS,...(multi?[['Students quoted','int']]:[])],
  rows:groups.map(g=>[g.label,...(district?[stateOf(g)]:[]),...summaryCells(summarize(g.leads,ctx)),...(multi?[quotedFor(g)]:[])]),
  total:['Total',...(district?['']:[]),...summaryCells(summarize(leads,ctx)),...(multi?[allQuoted]:[])]}}
function pivotModel(leads,rowDim,colDim,measure,ctx,{title,sheet,ensureColumns=[]}={}){
 const p=pivotLeads(leads,rowDim,colDim,measure,ctx,{ensureColumns}),f=MEASURES[measure].format,max=Math.max(1,...p.rows.flatMap(r=>r.cells));
 const heat=v=>({v,html:v?`<span class="heat" style="--h:${(v/max).toFixed(2)}">${fmtValue(v,f)}</span>`:'<span class="sub">–</span>'});
 return {title:title||`${MEASURES[measure].label}: ${DIMENSIONS[rowDim].label} × ${DIMENSIONS[colDim].label}`,sheet,
  note:rowDim==='program'||rowDim==='grade'||colDim==='program'||colDim==='grade'?'Totals count each lead once, so they can be lower than the sum of a row or column.':'',
  columns:[[`${DIMENSIONS[rowDim].label} \\ ${DIMENSIONS[colDim].label}`,'text'],...p.columns.map(c=>[c.label,f]),['Total',f]],
  rows:p.rows.map(r=>[r.label,...r.cells.map(heat),r.total]),total:['Total',...p.columns.map(c=>c.total),p.total]}}

function reportData(){const ctx=leadCtx(),f=FILTERS.rep,base=S.leads,leads=filterLeads(base,f,ctx);
 const activity=filterLeads(base,f,ctx,{skipDates:true}),activityIds=new Set(activity.map(l=>l.id));
 return {ctx,f,base,leads,activity,activityIds,sum:summarize(leads,ctx),fu:S.fu.filter(x=>activityIds.has(x.lead)),filters:describeFilters(f,ctx,base),
  range:f.from||f.to?`${f.from||'start'} to ${f.to||'today'}`:'All dates'}}
const fuStats=(list,f)=>({planned:list.filter(x=>inDateRange(x.due,f)).length,done:list.filter(x=>x.done&&inDateRange(x.doneOn,f)).length,
 onTime:list.filter(x=>x.done&&inDateRange(x.doneOn,f)&&x.doneOn<=x.due).length,overdue:list.filter(x=>!x.done&&x.due<today&&isLeadActive(L(x.lead))).length,
 upcoming:list.filter(x=>!x.done&&x.due>=today&&x.due<=day(7)).length});
const invoiceStats=(inv,f)=>{const paid=inv.reduce((n,i)=>n+invPaid(i),0),amt=inv.reduce((n,i)=>n+i.amt,0);
 return {invoiced:amt,collected:paid,period:S.pays.filter(p=>inv.some(i=>i.id===p.inv)&&inDateRange(p.date,f)).reduce((n,p)=>n+p.amt,0),
  outstanding:amt-paid,overdue:inv.filter(i=>i.due<today).reduce((n,i)=>n+Math.max(0,i.amt-invPaid(i)),0),
  next:inv.filter(i=>invPaid(i)<i.amt).map(i=>i.due).sort()[0]||''}};

/* Each report returns blocks: { html } for KPIs/charts/controls, or { model } for a table. */
const REPORT_BUILDERS={
 overview:d=>{const s=d.sum,{ctx}=d,done=d.fu.filter(x=>x.done&&inDateRange(x.doneOn,d.f)).length,overdue=d.fu.filter(x=>!x.done&&x.due<today&&isLeadActive(L(x.lead))).length;
  const newL=d.leads.filter(l=>leadType(l)==='New'),existing=d.leads.filter(l=>leadType(l)==='Existing'),wonNew=newL.filter(l=>l.stage==='Won').length,wonEx=existing.filter(l=>l.stage==='Won').length;
  const top=(dim,measure,n=8)=>groupLeads(d.leads,dim,ctx).map(g=>[g.label,measureValue(g.leads,measure,ctx)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,n);
  const kpis=[[s.count,'int','leads in report'],[newL.length,'int','new opportunities'],[existing.length,'int','existing renewals'],[s.open,'int','active open pipeline'],[s.pipeline,'inr','open pipeline value'],[s.students,'int','students across leads'],[wonNew,'int','new business won'],[wonEx,'int','renewals won'],[s.winRate,'pct','win rate (won ÷ closed)'],[s.conversion,'pct','conversion (won ÷ all leads)'],[s.wonValue,'inr','won contract value'],[s.avgDeal,'inr','average deal size'],[s.collected,'inr','fees collected'],[s.wonValue-s.collected,'inr','still to collect'],[done,'int','follow-ups completed'],[overdue,'int','overdue follow-ups',overdue>0],[s.inactive,'int','inactive leads'],[s.lost,'int','lost leads']];
  const chart=(title,rows,fmt)=>`<div class="panel"><h3>${title}</h3><div class="report-chart">${rows.length?bars(rows,fmt):'<p class="empty">No data for these filters</p>'}</div></div>`;
  const months=groupLeads(d.leads,'month',ctx).map(g=>[g.label,g.leads.length]).slice(-12),num=v=>v.toLocaleString('en-IN');
  return [{html:`<div class="kpis">${kpis.map(([v,f,l,a])=>kpi(fmtValue(v,f),l,a)).join('')}</div>`},
   {html:`<div class="row2">${chart('Leads by stage',STAGES.map(st=>[st,d.leads.filter(l=>l.stage===st).length]),num)}${chart('Leads created by month',months,num)}</div>`},
   {html:`<div class="row2">${chart('Won value by sales staff',top('owner','wonValue'),inr)}${chart('Open pipeline by sales staff',top('owner','pipeline'),inr)}</div>`},
   {html:`<div class="row2">${chart('Leads by state',top('state','count'),num)}${chart('Leads by programme',top('program','count'),num)}</div>`},
   {model:{title:'Summary',sheet:'Summary',columns:[['Metric','text'],['Value','text']],rows:kpis.map(([v,f,l])=>[l.charAt(0).toUpperCase()+l.slice(1),{v,f}])},screen:false}]},
 pipeline:d=>{const {ctx}=d;
  const stageModel={title:'Pipeline by stage',sheet:'Pipeline',note:'Days open is counted from the lead creation date. Quoted value is the current quotation of each lead.',
   columns:[['Stage','text'],['Leads','int'],['% of leads','pct'],['Students','int'],['Quoted value','inr'],['Avg. quoted value','inr'],['Avg. days open','int'],['Open follow-ups','int'],['Overdue follow-ups','int']],
   rows:STAGES.map(st=>{const g=d.leads.filter(l=>l.stage===st),s=summarize(g,ctx),ids=new Set(g.map(l=>l.id)),fu=d.fu.filter(x=>ids.has(x.lead)&&!x.done);
    return [{v:st,html:stageTag(st)},g.length,d.leads.length?g.length/d.leads.length:0,s.students,s.quoted,g.length?s.quoted/g.length:0,g.length?Math.round(g.reduce((n,l)=>n+ageDays(l.created),0)/g.length):0,fu.length,fu.filter(x=>x.due<today).length]}),
   total:['Total',d.leads.length,d.leads.length?1:0,d.sum.students,d.sum.quoted,d.leads.length?d.sum.quoted/d.leads.length:0,d.leads.length?Math.round(d.leads.reduce((n,l)=>n+ageDays(l.created),0)/d.leads.length):0,d.fu.filter(x=>!x.done&&d.leads.some(l=>l.id===x.lead)).length,d.fu.filter(x=>!x.done&&x.due<today&&d.leads.some(l=>l.id===x.lead)).length]};
  return [{html:`<div class="panel"><h3>Stage funnel</h3><div class="report-chart">${bars(STAGES.map(st=>[st,d.leads.filter(l=>l.stage===st).length]),v=>v.toLocaleString('en-IN'))}</div></div>`},{model:stageModel},
   {model:pivotModel(d.leads,'owner','stage','count',ctx,{title:'Leads by sales staff and stage',sheet:'Staff x Stage',ensureColumns:STAGES})},
   {model:pivotModel(d.leads,'owner','stage','quoted',ctx,{title:'Quoted value by sales staff and stage',sheet:'Staff x Stage value',ensureColumns:STAGES})}]},
 team:d=>{const {ctx}=d,ids=new Set(d.leads.map(l=>l.to));
  const people=S.users.filter(u=>u.role!=='School'&&(u.active||ids.has(u.id)));
  const teamModel={title:'Sales team performance',sheet:'Sales team',note:'Lead figures use leads matching the filters. Follow-ups completed use the completion date within the date range.',
   columns:[['Team member','text'],['Role','text'],['Assigned','int'],['Added','int'],['Open','int'],['Won','int'],['Lost','int'],['Win rate','pct'],['Students','int'],['Open pipeline','inr'],['Won value','inr'],['Collected','inr'],['Follow-ups done','int'],['Overdue follow-ups','int']],
   rows:people.map(u=>{const own=d.leads.filter(l=>l.to===u.id),s=summarize(own,ctx),fu=d.fu.filter(x=>x.by===u.id);
    return [{v:u.name,html:`<b>${esc(u.name)}</b>`},(ROLES[u.role]||u.role||'').split(' (')[0],own.length,d.leads.filter(l=>l.by===u.id).length,s.open,s.won,s.lost,s.winRate,s.students,s.pipeline,s.wonValue,s.collected,fu.filter(x=>x.done&&inDateRange(x.doneOn,d.f)).length,d.fu.filter(x=>!x.done&&x.due<today&&L(x.lead)?.to===u.id&&isLeadActive(L(x.lead))).length]}),
   total:['Total','',d.leads.length,d.leads.length,d.sum.open,d.sum.won,d.sum.lost,d.sum.winRate,d.sum.students,d.sum.pipeline,d.sum.wonValue,d.sum.collected,d.fu.filter(x=>x.done&&inDateRange(x.doneOn,d.f)).length,d.fu.filter(x=>!x.done&&x.due<today&&isLeadActive(L(x.lead))).length]};
  const detailRows=people.flatMap(u=>d.leads.filter(l=>l.to===u.id||l.by===u.id).map(l=>({u,l})));
  const detailModel={title:'Lead detail by sales staff',sheet:'Staff detail',columns:[['Team member','text'],['School','text'],['Attribution','text'],['Status','text'],['Type','text'],['Stage','text'],['Source','text'],['District','text'],['State','text'],['Programmes','text'],['Students','int'],['Created','text'],['Quotations','int'],['Quoted value','inr'],['Won value','inr'],['Collected','inr']],
   rows:detailRows.map(({u,l})=>[u.name,l.school,[l.to===u.id?'Assigned':'',l.by===u.id?'Added':''].filter(Boolean).join(' / '),isLeadActive(l)?'Active':'Inactive',leadType(l),l.stage,l.source||'',l.district||'',l.state||'',programNames(l).join(', '),+l.strength||0,l.created||'',S.quotes.filter(x=>x.lead===l.id).length,ctx.quotedValue(l),ctx.wonValue(l),ctx.collected(l)])};
  const details=people.map(u=>{const rows=detailModel.rows.filter((_,i)=>detailRows[i].u===u);if(!rows.length)return '';const own=d.leads.filter(l=>l.to===u.id),s=summarize(own,ctx);
   return `<details class="panel staff-report-detail"><summary><b>${esc(u.name)}</b> · ${esc((ROLES[u.role]||'').split(' (')[0])} · ${own.length} assigned · ${s.won} won · ${inr(s.wonValue)} won value</summary>${tableHtml({...detailModel,title:`${u.name}: associated leads`,columns:detailModel.columns.slice(1),rows:rows.map(r=>r.slice(1))})}</details>`}).join('');
  return [{model:teamModel},{html:`<div class="panel"><h3>Detailed report by sales staff</h3><p class="sub">Expand a team member for lead-level stage, source, quotation, contract and collection details.</p>${details||'<p class="empty">No staff data for these filters</p>'}</div>`},{model:detailModel,screen:false}]},
 geo:d=>[{model:dimensionModel(d.leads,'state',d.ctx,{title:'State-wise report',sheet:'By state'})},{model:dimensionModel(d.leads,'district',d.ctx,{title:'District-wise report',sheet:'By district'})},
  {model:pivotModel(d.leads,'state','stage','count',d.ctx,{title:'Leads by state and stage',sheet:'State x Stage',ensureColumns:STAGES})},{model:dimensionModel(d.leads,'city',d.ctx,{title:'City-wise report',sheet:'By city'})}],
 programs:d=>{const grades=[...new Set(d.leads.flatMap(l=>Object.keys(quotedStudents(l,S.quotes).byGrade)))].sort((a,b)=>Number(a)-Number(b)),programs={};
  d.leads.forEach(l=>{const rows=currentQuote(l.id,S.quotes)?.rows||[];rows.forEach(r=>{if(!r.p)return;programs[r.p]||={};programs[r.p][String(r.grade)]=(programs[r.p][String(r.grade)]||0)+(Number(r.n)||0)})});
  const pids=Object.keys(programs),gradeTotals=grades.map(g=>pids.reduce((n,p)=>n+(programs[p][g]||0),0));
  const studentModel={title:'Students quoted by programme and grade',sheet:'Programme x Grade',note:'From each lead\'s current quotation (the accepted one, else the latest).',
   columns:[['Programme','text'],...grades.map(g=>[`Grade ${g}`,'int']),['Total','int']],
   rows:pids.map(p=>{const cells=grades.map(g=>programs[p][g]||0);return [S.products.find(x=>x.id===p)?.name||'Removed programme',...cells,cells.reduce((a,b)=>a+b,0)]}),
   total:['Total',...gradeTotals,gradeTotals.reduce((a,b)=>a+b,0)],empty:'No quotations for these filters'};
  return [{model:dimensionModel(d.leads,'program',d.ctx,{title:'Programme-wise report',sheet:'By programme'})},{model:dimensionModel(d.leads,'grade',d.ctx,{title:'Grade-wise report',sheet:'By grade'})},{model:studentModel},
   {model:pivotModel(d.leads,'program','stage','count',d.ctx,{title:'Leads by programme and stage',sheet:'Programme x Stage',ensureColumns:STAGES})}]},
 sources:d=>[{model:dimensionModel(d.leads,'source',d.ctx,{title:'Lead source performance',sheet:'By source'})},{model:dimensionModel(d.leads,'type',d.ctx,{title:'New business vs renewals',sheet:'By lead type'})},
  {model:dimensionModel(d.leads,'role',d.ctx,{title:'Performance by team type',sheet:'By team type'})},
  {model:{...dimensionModel(d.leads,'month',d.ctx,{title:'Monthly trend (by created month)',sheet:'By month'}),rows:groupLeads(d.leads,'month',d.ctx).map(g=>[g.label,...summaryCells(summarize(g.leads,d.ctx))])}}],
 followups:d=>{const people=S.users.filter(u=>u.role!=='School'&&(u.active||d.fu.some(x=>x.by===u.id)));
  const cols=[['Planned (due in range)','int'],['Completed in range','int'],['Completed on time','int'],['Overdue now','int'],['Due in next 7 days','int']],cells=s=>[s.planned,s.done,s.onTime,s.overdue,s.upcoming];
  const types=[...new Set(d.fu.map(x=>x.type||'Other'))].sort();
  return [{html:`<p class="sub">Follow-ups are counted for leads matching the filters (any creation date). Planned uses the due date and Completed the completion date within the date range.</p>`},
   {model:{title:'Follow-ups by team member',sheet:'Follow-ups by staff',columns:[['Team member','text'],...cols],rows:people.map(u=>[u.name,...cells(fuStats(d.fu.filter(x=>x.by===u.id),d.f))]),total:['Total',...cells(fuStats(d.fu,d.f))]}},
   {model:{title:'Follow-ups by type',sheet:'Follow-ups by type',columns:[['Type','text'],...cols],rows:types.map(t=>[t,...cells(fuStats(d.fu.filter(x=>(x.type||'Other')===t),d.f))]),total:['Total',...cells(fuStats(d.fu,d.f))]}},
   {model:{title:'Overdue follow-ups',sheet:'Overdue follow-ups',columns:[['School','text'],['Assigned to','text'],['Planned by','text'],['Type','text'],['Due','text'],['Days overdue','int'],['What to do','text']],
    rows:d.fu.filter(x=>!x.done&&x.due<today&&isLeadActive(L(x.lead))).sort((a,b)=>a.due.localeCompare(b.due)).map(x=>{const l=L(x.lead);return [schoolLink(l),uName(l.to),uName(x.by),x.type||'',x.due,ageDays(x.due),x.note||'']}),empty:'No overdue follow-ups'}},
   {model:{title:'Completed follow-ups in range',sheet:'Completed follow-ups',columns:[['Completed','text'],['School','text'],['By','text'],['Type','text'],['Outcome','text']],
    rows:d.fu.filter(x=>x.done&&inDateRange(x.doneOn,d.f)).sort((a,b)=>String(b.doneOn).localeCompare(String(a.doneOn))).map(x=>[x.doneOn,schoolLink(L(x.lead)),uName(x.by),x.type||'',x.out||'']),empty:'No follow-ups completed in this range'}}]},
 collections:d=>{const leads=d.activity.filter(l=>S.inv.some(i=>i.lead===l.id)),cols=[['Contract value','inr'],['Invoiced','inr'],['Collected (all time)','inr'],['Collected in range','inr'],['Outstanding','inr'],['Overdue','inr']];
  const statsFor=ls=>{const inv=S.inv.filter(i=>ls.some(l=>l.id===i.lead));return {...invoiceStats(inv,d.f),contract:ls.reduce((n,l)=>n+contract(l.id),0)}};
  const cells=s=>[s.contract,s.invoiced,s.collected,s.period,s.outstanding,s.overdue],all=statsFor(leads);
  const owners=[...new Set(leads.map(l=>l.to))];
  const pays=S.pays.filter(p=>inDateRange(p.date,d.f)).map(p=>({p,i:S.inv.find(x=>x.id===p.inv)})).filter(x=>x.i&&d.activityIds.has(x.i.lead)).sort((a,b)=>String(b.p.date).localeCompare(String(a.p.date)));
  return [{html:`<div class="kpis">${kpi(inr(all.invoiced),'invoiced')}${kpi(inr(all.collected),'collected (all time)')}${kpi(inr(all.period),'collected in date range')}${kpi(inr(all.outstanding),'outstanding')}${kpi(inr(all.overdue),'overdue',all.overdue>0)}</div><p class="sub">Schools with invoices that match the filters (any creation date). "Collected in range" uses the payment date.</p>`},
   {model:{title:'Collections by school',sheet:'Collections by school',columns:[['School','text'],['Assigned to','text'],['State','text'],...cols,['Next due','text']],rows:leads.map(l=>{const s=statsFor([l]);return [schoolLink(l),uName(l.to),l.state||'',...cells(s),s.next]}),total:['Total','','',...cells(all),''],empty:'No invoices for these filters'}},
   {model:{title:'Collections by sales staff',sheet:'Collections by staff',columns:[['Team member','text'],['Schools','int'],...cols],rows:owners.map(id=>{const ls=leads.filter(l=>l.to===id);return [uName(id),ls.length,...cells(statsFor(ls))]}),total:['Total',leads.length,...cells(all)],empty:'No invoices for these filters'}},
   {model:{title:'Payments received in range',sheet:'Payments',columns:[['Date','text'],['School','text'],['Invoice','text'],['Mode','text'],['Reference','text'],['Amount','inr']],rows:pays.map(({p,i})=>[p.date||'',L(i.lead)?.school||'',i.no||'',p.mode||'',p.ref||'',p.amt]),total:['Total','','','','',pays.reduce((n,x)=>n+x.p.amt,0)],empty:'No payments in this range'}}]},
 matrix:d=>{const sel=(id,list,value,label)=>`<label>${label}<select data-rm="${id}">${list.map(([k,l])=>`<option value="${k}"${k===value?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`,dims=MATRIX_DIMS.map(k=>[k,DIMENSIONS[k].label]);
  return [{html:`<div class="panel report-filters matrix-controls"><p class="sub full-row">Build your own report: choose what goes in the rows and columns, and what to measure. The filters above still apply.</p>${sel('row',dims,reportUi.row,'Rows')}${sel('col',dims,reportUi.col,'Columns')}${sel('measure',Object.entries(MEASURES).map(([k,m])=>[k,m.label]),reportUi.measure,'Measure')}<button type="button" class="ghost sm" data-rm-swap>Swap rows and columns</button></div>`,print:false},
   {model:pivotModel(d.leads,reportUi.row,reportUi.col,reportUi.measure,d.ctx,{sheet:'Matrix',ensureColumns:reportUi.col==='stage'?STAGES:[]})}]},
 list:d=>{const m=leadListModel(sortLeads(d.leads,d.ctx),d.ctx),cap=500;
  return [{model:m.rows.length>cap?{...m,rows:m.rows.slice(0,cap),note:`Showing the first ${cap} of ${m.rows.length} leads. Export to Excel for the full list.`}:m,sheetModel:m}]}};

V.rep=()=>{const d=reportData(),tabs=printAll?REPORTS:REPORTS.filter(([k])=>k===reportUi.tab);
 const sections=tabs.map(([k,label])=>`<section class="report-section"><h2 class="report-title">${esc(label)}</h2>${REPORT_BUILDERS[k](d).filter(b=>b.screen!==false).map(b=>b.html!=null?(b.print===false?`<div class="no-print">${b.html}</div>`:b.html):tableHtml(b.model)).join('')}</section>`).join('');
 return `${head('Reports',`${d.leads.length} of ${d.base.length} leads · created ${esc(d.range)}`,'<button class="hot" data-export="pdfall">PDF (all reports)</button><button class="ghost" data-export="pdf">PDF (this report)</button><button class="ghost" data-export="xlsx">Excel (all reports)</button>','report-head')}
 <div class="report-tabs" role="group" aria-label="Reports">${REPORTS.map(([k,l])=>`<button type="button" data-rtab="${k}" aria-pressed="${k===reportUi.tab}">${esc(l)}</button>`).join('')}</div>
 ${filterPanel('rep',d.base)}
 <div class="print-head"><h1>SPECTROPY CRM · Sales report</h1><p>Generated ${esc(nowTs())} by ${esc(me().name)}</p></div>${filterChips(d.f,d.base)}
 ${sections}`};
function exportReportXlsx(){const d=reportData(),sheets=[];
 for(const [k,label] of REPORTS)for(const b of REPORT_BUILDERS[k](d)){const m=b.sheetModel||b.model;if(m)sheets.push(sheetFromModel(m,m.sheet||`${label} ${sheets.length+1}`,d.filters))}
 downloadXlsx(sheets,`spectropy-sales-report-${d.f.from||'all'}-${d.f.to||today}.xlsx`)}
function printReport(all){printAll=all;render();
 const done=()=>{window.removeEventListener('afterprint',done);if(printAll){printAll=false;render()}};
 window.addEventListener('afterprint',done);window.print()}

V.log=()=>{const fu=$('flu')?.value||'';const l=S.log.filter(x=>!fu||x.u===fu);
 return `${head('Activity log','Every change anyone makes is recorded here.',`<select id="flu" aria-label="Filter by user"><option value="">Everyone</option>${S.users.map(u=>`<option value="${u.id}"${u.id===fu?' selected':''}>${esc(u.name)}</option>`).join('')}</select>`)}
 <div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>${l.map(x=>`<tr><td style="white-space:nowrap">${esc(x.ts)}</td><td>${esc(uName(x.u))}</td><td>${esc(x.a)}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">No activity yet.</td></tr>'}</tbody></table></div>`};

/* ---- Live Tracker: field staff Punch in → Punch out GPS distance, live status, route log and trend reports ---- */
const tracker=createTracker({onChange:()=>{if(S&&(view==='tracker'||view==='dash'))render()}});
if(tracker.native)document.querySelector('.apk-links')?.remove();
const TRACK_TABS=[['live','Live status'],['log','Route & GPS log'],['day','Day-wise'],['week','Weekly'],['month','Monthly']];
const TRACK_PERIOD={day:'day',week:'week',month:'month'},PERIOD_WORD={day:'day',week:'week',month:'month'};
const TRACK_PRESETS=DATE_PRESETS.filter(([k])=>k!=='all');
let trackUi=readPref('trackerView',{tab:'live',preset:'30d',from:'',to:'',user:'',logUser:'',logDay:''});
if(!TRACK_TABS.some(([k])=>k===trackUi.tab))trackUi.tab='live';
if(!TRACK_PRESETS.some(([k])=>k===trackUi.preset))trackUi.preset='30d';
let tData=null,tLoading=null,tError='',tPoints={};
const kmOf=m=>Number(m||0)/1000;
const kmText=m=>kmOf(m).toFixed(2)+' km';
const hm=ms=>{const m=Math.round((ms||0)/60000);return `${Math.floor(m/60)}h ${pad(m%60)}m`};
const tTime=iso=>iso?new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'—';
const tStamp=iso=>iso?`${ds(new Date(iso))} ${tTime(iso)}`:'';
const ago=iso=>{if(!iso)return 'no GPS fix yet';const s=Math.max(0,(Date.now()-Date.parse(iso))/1000);return s<90?'just now':s<3600?`${Math.round(s/60)} min ago`:s<86400?`${Math.round(s/3600)} h ago`:tStamp(iso)};
const mapLink=(lat,lon,label='Map')=>lat==null?'—':`<a href="https://www.google.com/maps/search/?api=1&query=${lat},${lon}" target="_blank" rel="noopener">${label}</a>`;
function trackRange(){const r=trackUi.preset==='custom'?{from:trackUi.from,to:trackUi.to}:datePresetRange(trackUi.preset,today);
 let from=r.from||day(-29),to=r.to&&r.to<today?r.to:today;if(from>to)from=to;if((Date.parse(to)-Date.parse(from))/864e5>399)from=ds(new Date(Date.parse(to)-399*864e5));return {from,to}}
/* Loads sessions for the report range (and the last week for live status); resumes this device's open session. */
function loadTracker(force){if(!online||!S||me().role==='School')return;
 const r=trackRange(),from=[r.from,day(-6),trackUi.logDay&&trackUi.logDay>=day(-399)?trackUi.logDay:today].sort()[0],key=`${from}|${today}`;
 if(tLoading||(!force&&tData?.key===key))return tLoading;
 tLoading=(async()=>{try{const res=await fetch(`/api/tracker?from=${from}&to=${today}`),j=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(j.error||`HTTP ${res.status}`);tData={...j,key};tError='';
   await tracker.resume(j.open.find(s=>s.userId===currentUserId)||null)}
  catch(error){tError=error instanceof Error?error.message:'Could not load tracking data'}
   finally{tLoading=null;if(view==='tracker'||view==='dash')render();if(view==='tracker'||view==='dash')setTimeout(renderTrackerMap,0)}})();
 return tLoading}
setInterval(()=>{if((view==='tracker'&&['live','log'].includes(trackUi.tab)||view==='dash')&&document.visibilityState==='visible'){loadTracker(true);for(const s of tSessions())if(!s.endedAt&&tPoints[s.id]&&tPoints[s.id]!=='loading')loadPoints(s.id,true)}},30000);
function loadPoints(id,force){if(tPoints[id]&&!force)return;if(!force)tPoints[id]='loading';
 fetch(`/api/tracker?session=${encodeURIComponent(id)}`).then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||`HTTP ${r.status}`);tPoints[id]=j})
  .catch(error=>{tPoints[id]={error:error instanceof Error?error.message:'Could not load GPS points',points:[]}}).finally(()=>{if(view==='tracker')render()})}
function tSessions(){if(!tData)return [];const m=new Map();for(const s of [...tData.sessions,...tData.open])m.set(s.id,s);
 const own=tracker.session;if(own&&tracker.status==='tracking')m.set(own.id,{...(m.get(own.id)||{}),...own});return [...m.values()]}
const tUsers=()=>tData?.users||[{id:me().id,name:me().name,role:me().role}];
const tName=id=>tUsers().find(u=>u.id===id)?.name||uName(id);
let chatUser='';async function openChat(){const user=S.users.find(x=>x.id===chatUser);if(!user)return;$('chatTitle').textContent=`Chat with ${user.name}`;$('chatDlg').showModal();const r=await fetch(`/api/chat?user=${encodeURIComponent(chatUser)}`),j=await r.json().catch(()=>({}));$('chatMessages').innerHTML=(j.messages||[]).map(m=>`<div class="chat-message ${m.senderId===currentUserId?'mine':''}"><b>${esc(m.senderId===currentUserId?'You':user.name)}</b><br>${esc(m.body)}<small>${esc(tStamp(m.createdAt))}</small></div>`).join('')||'<p class="empty">No messages yet.</p>'}
$('chatClose').addEventListener('click',()=>$('chatDlg').close());$('chatForm').addEventListener('submit',async e=>{e.preventDefault();const text=$('chatText').value.trim();if(!text)return;const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:chatUser,body:text})});if(r.ok){$('chatText').value='';await openChat()}});
const teamView=()=>tUsers().length>1;
const userSel=(id,value,label,everyone)=>`<label>${label}<select id="${id}">${everyone?`<option value="">Everyone</option>`:''}${tUsers().map(u=>`<option value="${esc(u.id)}"${u.id===value?' selected':''}>${esc(u.name)}</option>`).join('')}</select></label>`;

/* Route sketch: GPS points projected onto an SVG with start/end markers and a scale bar. */
function routeSvg(points,live){if(points.length<2)return '<p class="empty">Not enough GPS points to draw a route yet.</p>';
 const lat0=points.reduce((a,p)=>a+p.lat,0)/points.length,k=Math.cos(lat0*Math.PI/180),xs=points.map(p=>p.lon*k),ys=points.map(p=>-p.lat);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),W=720,H=340,P=28;
 const sc=Math.min((W-2*P)/Math.max(maxX-minX,1e-5),(H-2*P)/Math.max(maxY-minY,1e-5)),ox=(W-(maxX-minX)*sc)/2,oy=(H-(maxY-minY)*sc)/2;
 const X=i=>(ox+(xs[i]-minX)*sc).toFixed(1),Y=i=>(oy+(ys[i]-minY)*sc).toFixed(1),last=points.length-1;
 const mpp=111320/sc,nice=[50,100,200,500,1000,2000,5000,10000,20000,50000,100000].find(n=>n/mpp>=90)||100000,bar=nice/mpp;
 const step=Math.max(1,Math.ceil(points.length/250));
 const hits=points.map((p,i)=>i%step&&i!==last?'':`<circle cx="${X(i)}" cy="${Y(i)}" r="7" class="trk-hit"><title>${esc(tTime(p.ts))} · ${(kmOf(p.cumM)).toFixed(2)} km so far${p.accuracy!=null?` · ±${Math.round(p.accuracy)} m`:''}</title></circle>`).join('');
 return `<svg class="trk-route" viewBox="0 0 ${W} ${H}" role="img" aria-label="Route with ${points.length} GPS points"><rect width="${W}" height="${H}" rx="12" class="trk-route-bg"/>
 <polyline points="${points.map((_,i)=>`${X(i)},${Y(i)}`).join(' ')}" class="trk-path"/>${hits}
 <circle cx="${X(0)}" cy="${Y(0)}" r="7" class="trk-start"/><text x="${+X(0)+10}" y="${+Y(0)-8}" class="trk-label">Start ${esc(tTime(points[0].ts))}</text>
 <circle cx="${X(last)}" cy="${Y(last)}" r="7" class="trk-end${live?' live':''}"/><text x="${+X(last)+10}" y="${+Y(last)+18}" class="trk-label">${live?'Now':'End'} ${esc(tTime(points[last].ts))}</text>
 <g transform="translate(${W-P-bar},${H-16})"><path d="M0 -5V0H${bar.toFixed(1)}V-5" class="trk-scale"/><text x="${(bar/2).toFixed(1)}" y="-8" text-anchor="middle" class="trk-label">${nice>=1000?nice/1000+' km':nice+' m'}</text></g></svg>`}

/* Trend chart: distance per period (columns), moving average (line) and least-squares trend (dashed). */
function trendChart(series,period){if(!series.length)return '<p class="empty">No periods in this range.</p>';
 const vals=series.map(s=>s.km),win=period==='day'?7:3,ma=movingAverage(vals,win),tr=trend(vals),n=series.length;
 const W=720,H=260,L=44,R=12,T=14,B=30,pw=W-L-R,ph=H-T-B,top=Math.max(1,...vals,...ma,...tr.line);
 const mag=10**Math.floor(Math.log10(top/4)),stepY=[1,2,5,10].map(x=>x*mag).find(x=>x*4>=top)||mag*10,maxY=stepY*Math.ceil(top/stepY);
 const bw=pw/n,x=i=>L+i*bw,y=v=>T+ph-(Math.max(0,v)/maxY)*ph,colW=Math.max(1,bw-2);
 const grid=Array.from({length:Math.round(maxY/stepY)+1},(_,i)=>i*stepY).map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="trk-grid"/><text x="${L-6}" y="${(y(v)+4).toFixed(1)}" text-anchor="end" class="trk-axis">${+v.toFixed(1)}</text>`).join('');
 const every=Math.max(1,Math.ceil(n/8)),xl=series.map((s,i)=>i%every?'':`<text x="${(x(i)+bw/2).toFixed(1)}" y="${H-10}" text-anchor="middle" class="trk-axis">${esc(period==='month'?periodLabel(s.key,'month').replace(' 20',' ’'):periodLabel(s.key,'day').slice(0,-5))}</text>`).join('');
 const col=series.map((s,i)=>{const h=Math.max(0,T+ph-y(s.km)),r=Math.min(4,colW/2,h);return h?`<path d="M${(x(i)+1).toFixed(1)} ${T+ph}V${(y(s.km)+r).toFixed(1)}q0 -${r} ${r} -${r}h${(colW-2*r).toFixed(1)}q${r} 0 ${r} ${r}V${T+ph}Z" class="trk-col"/>`:''}).join('');
 const line=(v,cls)=>`<polyline points="${v.map((a,i)=>`${(x(i)+bw/2).toFixed(1)},${y(a).toFixed(1)}`).join(' ')}" class="${cls}"/>`;
 const hit=series.map((s,i)=>`<rect x="${x(i).toFixed(1)}" y="${T}" width="${bw.toFixed(1)}" height="${ph}" class="trk-hitcol"><title>${esc(periodLabel(s.key,period))}: ${s.km.toFixed(2)} km · ${win}-${PERIOD_WORD[period]} average ${ma[i].toFixed(2)} km</title></rect>`).join('');
 const legend=`<div class="trk-legend"><span><i class="sw col"></i>Distance (km)</span>${n>1?`<span><i class="sw ma"></i>${win}-${PERIOD_WORD[period]} moving average</span><span><i class="sw tr"></i>Trend line</span>`:''}</div>`;
 return `${legend}<svg class="trk-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distance per ${PERIOD_WORD[period]}">${grid}${col}${n>1?line(ma,'trk-ma')+line(tr.line,'trk-tr'):''}${xl}${hit}</svg>`}
function trendText(series,period){const t=trend(series.map(s=>s.km)),w=PERIOD_WORD[period],arrow=t.direction==='up'?'▲':t.direction==='down'?'▼':'▬';
 const partial=series.length&&periodKey(today,period)===series.at(-1).key;
 return `<p class="trk-trend ${t.direction}"><b>${arrow} Trend ${t.direction==='flat'?'steady':t.direction==='up'?'rising':'falling'}</b> · ${t.slope>=0?'+':''}${t.slope.toFixed(2)} km per ${w}${t.change!=null&&series.length>1?` · latest ${w} vs previous: ${t.change>=0?'+':''}${(t.change*100).toFixed(1)}%${partial?` (this ${w} is still in progress)`:''}`:''}</p>`}

function trackFiltered(){const r=trackRange(),uid=teamView()?trackUi.user:me().id;
 return {...r,sessions:tSessions().filter(s=>s.day>=r.from&&s.day<=r.to&&(!uid||s.userId===uid))}}
function periodModel(sessions,period){const rows=summarizeSessions(sessions,period),dayCols=period==='day',w=PERIOD_WORD[period];
 const columns=[[period==='day'?'Date':period==='week'?'Week (Mon–Sun)':'Month','text'],['Employee','text'],['Days worked','int'],['Sessions','int'],
  ...(dayCols?[['First punch in','text'],['Last punch out','text']]:[]),['Active time','text'],['Distance','km'],['Avg per day','km'],['GPS points','int']];
 const sum=k=>rows.reduce((a,r)=>a+r[k],0),days=sum('days');
 return {title:`${period==='day'?'Day-wise':period==='week'?'Weekly':'Monthly'} distance report`,sheet:period==='day'?'Day-wise':period==='week'?'Weekly':'Monthly',columns,
  rows:rows.map(r=>[periodLabel(r.key,period),tName(r.user),r.days,r.sessions,...(dayCols?[tTime(r.firstIn),r.open?'Active':tTime(r.lastOut)]:[]),hm(r.ms),kmOf(r.meters),r.days?kmOf(r.meters)/r.days:0,r.points]),
  total:['Total','',days,sum('sessions'),...(dayCols?['','']:[]),hm(sum('ms')),kmOf(sum('meters')),days?kmOf(sum('meters'))/days:0,sum('points')],
  empty:`No tracking in this range. Distance appears here after a Punch in.`,note:`One row per ${w} and employee. Distance counts GPS movement between Punch in and Punch out.`}}
function employeeModel(sessions,from,to){const by=new Map();for(const s of sessions){if(!by.has(s.userId))by.set(s.userId,[]);by.get(s.userId).push(s)}
 const rows=[...by].map(([uid,list])=>{const d=summarizeSessions(list,'day'),meters=d.reduce((a,r)=>a+r.meters,0),t=trend(distanceSeries(list,'day',from,to).map(s=>s.km));
  return [tName(uid),d.length,kmOf(meters),d.length?kmOf(meters)/d.length:0,hm(d.reduce((a,r)=>a+r.ms,0)),d[0]?.key||'',`${t.direction==='up'?'▲ rising':t.direction==='down'?'▼ falling':'▬ steady'} (${t.slope>=0?'+':''}${t.slope.toFixed(2)} km/day)`]}).sort((a,b)=>b[2]-a[2]);
 return {title:'Employee summary',sheet:'Employees',columns:[['Employee','text'],['Days worked','int'],['Distance','km'],['Avg per day','km'],['Active time','text'],['Last tracked day','text'],['Daily trend','text']],rows,empty:'No tracking in this range.'}}

function trackerMine(){const t=tracker,mine=tSessions().filter(s=>s.userId===currentUserId&&(s.day===today||!s.endedAt)),meters=mine.reduce((a,s)=>a+Number(s.distanceM||0),0);
 const first=mine.map(s=>s.startedAt).sort()[0],ms=mine.reduce((a,s)=>a+sessionMs(s),0),queued=t.queue.points.length,fix=t.lastFix;
 const btn=t.status==='tracking'?'<button class="hot" data-trk-out>Punch out</button>':t.status==='starting'?'<button class="hot" disabled>Starting…</button>':t.status==='stopping'?'<button class="hot" disabled>Punching out…</button>':t.status==='elsewhere'?'<button class="ghost" data-trk-elsewhere>Stop tracking on the other device</button>':'<button class="hot" data-trk-in>Punch in &amp; start tracking</button>';
 const state=t.status==='tracking'?'<span class="tag g">● Tracking</span>':t.status==='elsewhere'?'<span class="tag y">Tracking on another device</span>':'<span class="tag">Not tracking</span>';
 const how=t.native?'Tracking continues with the screen off or the app in the background. A “SPECTROPY Live Tracker” notification stays visible until you punch out.'
  :'In a web browser, GPS runs only while this page stays open with the screen on. For all-day tracking in your pocket, install the <a href="/downloads/spectropy-crm.apk" download>Android app</a>.';
 return `<div class="panel trk-me"><div class="trk-me-head"><div><h3>My field day ${state}</h3><p class="sub">${how}</p></div>${online?btn:'<button class="hot" disabled>Sign in to track</button>'}</div>
 <div class="kpis">${kpi(kmText(meters),'distance today',1)}${kpi(hm(ms),'active time today')}${kpi(first?tTime(first):'—','first punch in')}${kpi(fix?`±${Math.round(fix.accuracy||0)} m`:'—',fix?`GPS fix ${ago(fix.ts)}`:'GPS accuracy')}</div>
 ${queued?`<p class="sub">${queued} GPS point${queued===1?'':'s'} waiting to upload.</p>`:''}${t.message?`<p class="trk-msg" role="status">${esc(t.message)}</p>`:''}</div>`}
function trackerLive(){const all=tSessions(),rows=tUsers().map(u=>{const list=all.filter(s=>s.userId===u.id&&(s.day===today||!s.endedAt)).sort((a,b)=>a.startedAt.localeCompare(b.startedAt)),open=list.find(s=>!s.endedAt),lastS=list.at(-1);
  return {u,list,open,meters:list.reduce((a,s)=>a+Number(s.distanceM||0),0),ms:list.reduce((a,s)=>a+sessionMs(s),0),first:list[0]?.startedAt,lastOut:open?'':lastS?.endedAt,seen:lastS?.lastSeenAt||lastS?.lastTs,lat:lastS?.lastLat,lon:lastS?.lastLon}})
  .sort((a,b)=>(!!b.open-!!a.open)||b.meters-a.meters||a.u.name.localeCompare(b.u.name));
 const active=rows.filter(r=>r.open).length,total=rows.reduce((a,r)=>a+r.meters,0);
 const team=teamView()?`<div class="kpis">${kpi(active,'tracking now',1)}${kpi(rows.filter(r=>r.list.length).length,'punched in today')}${kpi(kmText(total),'team distance today')}${kpi(rows.filter(r=>r.u.active&&!r.list.length).length,'not punched in today')}</div>
 <div class="panel"><h3>Team today <span class="muted">· refreshes every 30 seconds</span></h3><div class="scroll"><table class="stack"><thead><tr><th>Employee</th><th>Status</th><th>Punch in</th><th>Punch out</th><th class="n">Active time</th><th class="n">Distance</th><th>Last location</th><th></th></tr></thead><tbody>
 ${rows.map(r=>`<tr><td>${esc(r.u.name)}</td><td>${r.open?`<span class="tag g">● Tracking</span> <span class="muted">${esc(ago(r.seen))}</span>`:r.list.length?'<span class="tag">Punched out</span>':'<span class="tag r">Not punched in</span>'}</td><td>${tTime(r.first)}</td><td>${r.open?'—':tTime(r.lastOut)}</td><td class="n">${r.list.length?hm(r.ms):'—'}</td><td class="n">${r.list.length?kmText(r.meters):'—'}</td><td>${mapLink(r.lat,r.lon,'Open map')}</td>
 <td class="act">${r.list.length?`<button class="ghost sm" data-trk-route="${esc(r.u.id)}|${today}">Route</button>`:''}${r.open&&tData?.canEndOthers&&r.u.id!==currentUserId?` <button class="ghost sm" data-trk-end="${esc(r.open.id)}">End session</button>`:''}</td></tr>`).join('')}</tbody></table></div></div>`:'';
 const mineToday=all.filter(s=>s.userId===currentUserId&&s.day===today);
 return `${teamView()&&tData?trackerMap():''}${trackerMine()}${team}${!teamView()&&mineToday.length?`<div class="panel"><h3>Today's sessions</h3>${sessionTable(mineToday)}<p><button class="ghost sm" data-trk-route="${esc(currentUserId)}|${today}">View today's route</button></p></div>`:''}`}
const sessionTable=list=>`<div class="scroll"><table class="stack"><thead><tr><th>Punch in</th><th>Punch out</th><th class="n">Active time</th><th class="n">Distance</th><th class="n">GPS points</th><th>Device</th><th>Note</th></tr></thead><tbody>${list.map(s=>`<tr><td>${tStamp(s.startedAt)}</td><td>${s.endedAt?tStamp(s.endedAt):'<span class="tag g">Active</span>'}</td><td class="n">${hm(sessionMs(s))}</td><td class="n">${kmText(s.distanceM)}</td><td class="n">${s.pointCount||0}</td><td>${s.source==='android'?'Android app':'Web browser'}</td><td>${esc(s.endReason||'')}</td></tr>`).join('')}</tbody></table></div>`;
function trackerLog(){const uid=teamView()?(trackUi.logUser||currentUserId):currentUserId,dayKey=trackUi.logDay||today,list=tSessions().filter(s=>s.userId===uid&&s.day===dayKey).sort((a,b)=>a.startedAt.localeCompare(b.startedAt));
 for(const s of list)loadPoints(s.id);
 const meters=list.reduce((a,s)=>a+Number(s.distanceM||0),0);
 const controls=`<div class="filter-row trk-controls">${teamView()?userSel('trkLogUser',uid,'Employee'):''}<label>Date<input type="date" id="trkLogDay" value="${esc(dayKey)}" max="${today}" min="${day(-399)}"></label>${list.length?'<button class="ghost" data-trk-export="log">Excel (this day’s GPS log)</button>':''}</div>`;
 if(!list.length)return `${controls}<div class="panel"><p class="empty">${esc(tName(uid))} has no tracking on ${esc(dayKey)}.</p></div>`;
 const blocks=list.map((s,i)=>{const pd=tPoints[s.id],pts=pd&&pd!=='loading'?pd.points:[];
  const table=pd==='loading'||!pd?'<p class="sub">Loading GPS points…</p>':pd.error?`<p class="trk-msg">${esc(pd.error)}</p>`:`<details class="trk-log"${list.length===1?' open':''}><summary>GPS distance log · ${pts.length} point${pts.length===1?'':'s'}${pd.truncated?' (first 6,000 shown)':''}</summary><div class="scroll trk-log-table"><table class="stack"><thead><tr><th>#</th><th>Time</th><th>Location</th><th class="n">Accuracy</th><th class="n">Speed</th><th class="n">Segment</th><th class="n">Cumulative</th></tr></thead><tbody>${pts.map((p,k)=>`<tr><td>${k+1}</td><td>${esc(tTime(p.ts))}:${pad(new Date(p.ts).getSeconds())}</td><td>${mapLink(p.lat,p.lon,`${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`)}</td><td class="n">${p.accuracy!=null?`±${Math.round(p.accuracy)} m`:'—'}</td><td class="n">${p.speed!=null?`${(p.speed*3.6).toFixed(1)} km/h`:'—'}</td><td class="n">${Math.round(p.segmentM)} m</td><td class="n">${kmText(p.cumM)}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">No GPS points recorded in this session.</td></tr>'}</tbody></table></div></details>`;
  const url=routeMapUrl(pts);
  return `<div class="panel"><div class="trk-me-head"><div><h3>Session ${i+1}: ${esc(tTime(s.startedAt))} – ${s.endedAt?esc(tTime(s.endedAt)):'now'} · ${kmText(s.distanceM)}</h3><p class="sub">${hm(sessionMs(s))} active · ${s.pointCount||0} GPS points · ${s.source==='android'?'Android app':'Web browser'}${s.endReason?` · ${esc(s.endReason)}`:''}</p></div>${url?`<a class="ghost" href="${esc(url)}" target="_blank" rel="noopener">Open route in Google Maps</a>`:''}</div>${pd&&pd!=='loading'&&!pd.error?routeSvg(pts,!s.endedAt):''}${table}</div>`}).join('');
 return `${controls}<div class="kpis">${kpi(kmText(meters),`${esc(tName(uid))} · ${esc(dayKey)}`,1)}${kpi(tTime(list[0].startedAt),'first punch in')}${kpi(list.some(s=>!s.endedAt)?'Active':tTime(list.at(-1).endedAt),'last punch out')}${kpi(hm(list.reduce((a,s)=>a+sessionMs(s),0)),'active time')}</div>${blocks}`}
function trackerReport(period){const f=trackFiltered(),series=distanceSeries(f.sessions,period,f.from,f.to),days=summarizeSessions(f.sessions,'day'),meters=days.reduce((a,r)=>a+r.meters,0),w=PERIOD_WORD[period];
 const controls=`<div class="filter-row trk-controls">${teamView()?userSel('trkUser',trackUi.user,'Employee',true):''}<label>Date range<select id="trkPreset">${TRACK_PRESETS.map(([k,l])=>`<option value="${k}"${k===trackUi.preset?' selected':''}>${esc(l)}</option>`).join('')}</select></label>${trackUi.preset==='custom'?`<label>From<input type="date" id="trkFrom" value="${esc(f.from)}" max="${today}"></label><label>To<input type="date" id="trkTo" value="${esc(f.to)}" max="${today}"></label>`:''}</div>`;
 const model=periodModel(f.sessions,period);
 return `${controls}<div class="print-head"><h1>SPECTROPY CRM · Field travel report</h1><p>${esc(f.from)} to ${esc(f.to)} · ${esc(trackUi.user?tName(trackUi.user):teamView()?'All employees':me().name)} · generated ${esc(nowTs())}</p></div>
 <div class="kpis">${kpi(kmText(meters),`distance ${f.from===f.to?'on '+f.from:`${f.from} to ${f.to}`}`,1)}${kpi(days.length?kmText(meters/days.length):'—','average per working day')}${kpi(days.length,'working days (per employee)')}${kpi(hm(days.reduce((a,r)=>a+r.ms,0)),'active time')}</div>
 <div class="panel"><h3>Distance per ${w} and trend</h3>${trendText(series,period)}${trendChart(series,period)}</div>
 ${tableHtml(model)}${teamView()&&!trackUi.user?tableHtml(employeeModel(f.sessions,f.from,f.to)):''}`}
V.tracker=()=>{const u=me();if(u.role==='School')return '<p class="empty">Live Tracker is for field staff.</p>';
 if(online&&!tData&&!tError)loadTracker();
 const body=!online?trackerMine()+'<div class="panel"><p class="empty">Tracking data is stored online. Sign in to the live CRM to use Live Tracker.</p></div>':tError&&!tData?`<div class="panel"><p class="trk-msg">Could not load Live Tracker: ${esc(tError)}</p><button class="ghost" data-trk-reload>Try again</button></div>`:!tData?trackerMine()+'<p class="sub">Loading tracking data…</p>':
  trackUi.tab==='live'?trackerLive():trackUi.tab==='log'?trackerLog():trackerReport(TRACK_PERIOD[trackUi.tab]);
 const reportTab=!!TRACK_PERIOD[trackUi.tab];
 return `${head('Live Tracker','Field travel from the first Punch in of the day to the last Punch out: live position, GPS distance log, and day-wise, weekly and monthly trends.',reportTab&&tData?'<button class="ghost" data-trk-export="xlsx">Excel (day, week, month)</button><button class="ghost" data-trk-print>PDF / print</button>':'','report-head')}
 <div class="report-tabs" role="group" aria-label="Live Tracker views">${TRACK_TABS.map(([k,l])=>`<button type="button" data-trk-tab="${k}" aria-pressed="${k===trackUi.tab}">${esc(l)}</button>`).join('')}</div>${tError&&tData?`<p class="trk-msg">Latest refresh failed: ${esc(tError)}</p>`:''}<div class="trk">${body}</div>`};
function exportTrackerXlsx(){const f=trackFiltered(),filters=[['Date range',`${f.from} to ${f.to}`],['Employee',trackUi.user?tName(trackUi.user):teamView()?'All employees':me().name]];
 const sheets=['day','week','month'].map(p=>sheetFromModel(periodModel(f.sessions,p),null,filters));
 const trendModel=p=>{const s=distanceSeries(f.sessions,p,f.from,f.to),ma=movingAverage(s.map(x=>x.km),p==='day'?7:3),t=trend(s.map(x=>x.km));
  return {title:`Distance trend per ${PERIOD_WORD[p]}`,sheet:`Trend by ${PERIOD_WORD[p]}`,columns:[['Period','text'],['Distance','km'],['Moving average','km'],['Trend line','km']],rows:s.map((x,i)=>[periodLabel(x.key,p),x.km,ma[i],t.line[i]]),note:`Trend: ${t.slope>=0?'+':''}${t.slope.toFixed(2)} km per ${PERIOD_WORD[p]}`}};
 sheets.push(...['day','week','month'].map(p=>sheetFromModel(trendModel(p),null,filters)));
 if(teamView())sheets.push(sheetFromModel(employeeModel(f.sessions,f.from,f.to),null,filters));
 downloadXlsx(sheets,`spectropy-field-travel-${f.from}-${f.to}.xlsx`)}
function exportTrackerLog(){const uid=teamView()?(trackUi.logUser||currentUserId):currentUserId,dayKey=trackUi.logDay||today,list=tSessions().filter(s=>s.userId===uid&&s.day===dayKey).sort((a,b)=>a.startedAt.localeCompare(b.startedAt));
 const rows=[];list.forEach((s,i)=>{const pd=tPoints[s.id];for(const p of pd&&pd!=='loading'?pd.points:[])rows.push([i+1,tStamp(p.ts)+':'+pad(new Date(p.ts).getSeconds()),p.lat,p.lon,p.accuracy??'',p.speed!=null?Math.round(p.speed*36)/10:'',Math.round(p.segmentM),kmOf(p.cumM)])});
 const model={title:`GPS distance log · ${tName(uid)} · ${dayKey}`,sheet:'GPS log',columns:[['Session','int'],['Time','text'],['Latitude','text'],['Longitude','text'],['Accuracy (m)','int'],['Speed (km/h)','text'],['Segment (m)','int'],['Cumulative','km']],rows};
 const sessions={title:'Sessions',sheet:'Sessions',columns:[['Session','int'],['Punch in','text'],['Punch out','text'],['Active time','text'],['Distance','km'],['GPS points','int'],['Note','text']],rows:list.map((s,i)=>[i+1,tStamp(s.startedAt),s.endedAt?tStamp(s.endedAt):'Active',hm(sessionMs(s)),kmOf(s.distanceM),s.pointCount||0,s.endReason||''])};
 downloadXlsx([sheetFromModel(sessions),sheetFromModel(model)],`spectropy-gps-log-${tName(uid).replace(/[^\w-]+/g,'-')}-${dayKey}.xlsx`)}

V.cat=()=>{const subjects=S.subjects||DEFAULT_SUBJECTS,root=isSuperAdmin();
 const productRows=S.products.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.grades||'—')}</td>${subjects.map((subject,index)=>`<td class="n">${root?`<input type="number" min="0" step="0.01" style="width:105px" data-pr="${esc(p.id)}|${index}" value="${p.subjectPrices?.[subject]??''}" aria-label="${esc(subject)} price per student">`:p.subjectPrices?.[subject]==null?'Not configured':inr(p.subjectPrices[subject])}</td>`).join('')}<td><input type="checkbox" data-pa="${esc(p.id)}" ${p.active?'checked':''} aria-label="Active ${esc(p.name)}"></td><td><div class="contact-actions"><button class="ghost sm" data-edit-prod="${esc(p.id)}">Edit</button><button class="ghost sm" data-delete-prod="${esc(p.id)}">Delete</button></div></td></tr>`).join('');
 const groupSummary=(S.subjectGroups||[]).map(group=>`${esc(group.name)} (${group.subjects.map(esc).join(' + ')})`).join(' · ');
 return `${head('Catalog & pricing','Programmes, subjects, services, packages and discounts used in quotations.')}<p class="sub">Referenced programmes and services cannot be deleted. Deactivate them to remove them from new quotations; existing quotations retain their history.</p>
 ${root?`<div class="panel"><div class="bar2"><div><h3>Super Admin settings · Subjects & bundles</h3><p class="sub">${groupSummary||'No subject groups configured'}</p></div><button class="ghost sm" data-add="subjectConfig">Configure</button></div><p class="sub">Current subjects: ${(S.subjects||[]).map(esc).join(', ')||'Not configured'}</p></div><div class="panel"><div class="bar2" style="margin:0"><div><h3>Company details on quotations</h3><p class="sub">${S.company?esc([S.company.address,S.company.phone,S.company.email,S.company.gstin&&`GSTIN ${S.company.gstin}`,S.company.validDays&&`valid for ${S.company.validDays} days`].filter(Boolean).join(' · '))||'No details added yet':'Add the office address, phone, email, GSTIN, validity and terms printed on every quotation.'}</p></div><button class="ghost sm" data-add="company">${S.company?'Edit':'Add details'}</button></div></div>`:''}
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><div><h3>Programmes</h3>${root?'<p class="sub">Set each programme’s price per student for every subject. Quote bundle prices are summed from the selected subject group.</p>':''}</div>${root?'<button class="hot sm" data-add="prod">+ Programme</button>':''}</div><div class="scroll"><table class="stack"><thead><tr><th>Programme</th><th>Grades</th>${subjects.map(subject=>`<th class="n">${esc(subject)} / student</th>`).join('')}<th>Active</th><th>Actions</th></tr></thead><tbody>${productRows||`<tr><td colspan="${subjects.length+4}" class="empty">No programmes configured</td></tr>`}</tbody></table></div></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><div><h3>Services</h3><p class="sub">Per-visit services are charged per school for the visits chosen in the quotation.${root?' Programme-priced services (for example Video Lectures or Digital Teaching Content) use a separate price for each programme, charged per student or per grade.':''}</p></div><button class="hot sm" data-add="svc">+ Service</button></div><div class="scroll"><table class="stack"><thead><tr><th>Service</th><th>Charged</th><th>Price</th><th>Active</th><th>Actions</th></tr></thead><tbody>${S.services.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td>${esc(SERVICE_BASIS[s.basis]||SERVICE_BASIS.visit)}</td><td>${isProgramService(s)?serviceRateSummary(s):`<input type="number" min="0" step="0.01" style="width:110px" data-sc="${esc(s.id)}" value="${s.cost}" aria-label="Cost per visit for ${esc(s.name)}">`}</td><td><input type="checkbox" data-sa="${esc(s.id)}" ${s.on!==false?'checked':''} aria-label="${s.on===false?'Activate':'Deactivate'} ${esc(s.name)}"></td><td><div class="contact-actions"><button class="ghost sm" data-edit-svc="${esc(s.id)}">${isProgramService(s)&&root?'Edit / set prices':'Edit'}</button><button class="ghost sm" data-delete-svc="${esc(s.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div></div>
 ${packagePanel(root)}
 <div class="row2"><div class="panel"><h3>Strength discount slabs</h3><table><thead><tr><th>From students</th><th class="n">Discount %</th></tr></thead><tbody>${S.tiers.map((t,k)=>`<tr><td><input type="number" min="0" step="1" data-tm="${k}" value="${t.min}" aria-label="Min students"></td><td class="n"><input type="number" min="0" max="100" step="0.01" data-tp="${k}" value="${t.pct}" aria-label="Percent"></td></tr>`).join('')}</tbody></table><button class="ghost sm" style="margin-top:8px" data-add="tier">+ Slab</button></div>
 <div class="panel"><div class="bar2" style="margin:0 0 8px"><h3>Special discounts</h3><button class="hot sm" data-add="spec">+ Discount</button></div><table class="stack"><thead><tr><th>Name</th><th class="n">%</th><th>Needs admin approval</th></tr></thead><tbody>${S.specials.map(s=>`<tr><td>${esc(s.name)}</td><td class="n">${s.pct}%</td><td>${s.approval?'<span class="tag y">Yes</span>':'No'}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="row2"><div class="panel"><h3>Collection schedule (invoices)</h3>${S.sched.map(s=>`<div class="bar"><span>${esc(s.label)}</span>${meter(s.pct)}<em>${s.pct}% · +${s.days}d</em></div>`).join('')}</div>
 <div class="panel"><h3>Incentive / commission release</h3>${S.rel.map((r,k)=>`<div class="bar"><span>${esc(r.name)}</span>${meter(r.share)}<em><input type="number" style="width:70px;min-height:32px;padding:2px 6px" data-rs="${k}" value="${r.share}" aria-label="Share">%</em></div>`).join('')}<label class="f" style="margin-top:8px">Release payouts every month on day <input type="number" min="1" max="28" id="rday" value="${S.releaseDay}" style="width:80px"></label></div></div>`;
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
const peopleTable=(list,showVisibility=false)=>`<div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Login type</th><th>Phone</th><th>Account / invite</th>${showVisibility?'<th>Admin visibility</th>':''}<th class="n">Rate %</th><th>Active</th><th>Actions</th></tr></thead><tbody>${list.map(u=>`<tr><td><div class="person">${avatar(u.name)}<div><b>${esc(u.name)}</b>${u.pending&&!u.active?'<span class="tag y">Waiting for approval</span>':''}</div></div></td><td>${esc(roleLabel(u))}</td><td>${esc(u.phone)}</td><td>${accountCell(u)}</td>${showVisibility?`<td>${esc(partnerVisibilityLabel(u))}</td>`:''}<td class="n">${u.role==='Admin'||u.role==='School'?'—':`<input type="number" step="0.5" style="width:80px" data-ur="${u.id}" value="${u.rate}" aria-label="Rate">`}</td><td>${u.id==='u1'?'':`<input type="checkbox" data-ua="${u.id}" ${u.active?'checked':''} aria-label="Active">`}</td><td>${u.id==='u1'?'—':`<div class="contact-actions"><button class="ghost sm" data-edit-user="${esc(u.id)}">Edit</button><button class="ghost sm" data-delete-user="${esc(u.id)}">Delete</button></div>`}</td></tr>`).join('')}</tbody></table></div>`;
V.part=()=>`${head('Channel partners, distributors & freelancers','The people who bring schools to SPECTROPY.',isSuperAdmin()?'<button class="hot" data-add="partner">+ Add partner</button>':'')}<p class="sub">Only the Super Admin can add Channel partners and Distributors. Choose whether each partner is visible to all admins or selected admins; the Super Admin always retains access. Rate % is their commission on the contract value of schools they or their sales staff bring in, paid by the release rules. Users with linked history cannot be deleted; deactivate them instead.</p>${peopleTable(S.users.filter(isPartner),true)}${S.users.some(isPartnerStaff)?`<div class="panel" style="margin-top:16px"><h3>Partner sales staff</h3><p class="sub">Sales staff added by Channel partners and Distributors. Only the Super Admin and Admins allowed to see the partner can view them.</p>${peopleTable(S.users.filter(isPartnerStaff))}</div>`:''}`;
V.team=()=>{const staff=S.users.filter(u=>!isPartner(u)&&!isPartnerStaff(u));
 return `${head('Team & permissions','Who can sign in, and what each person can do.','<button class="hot" data-add="staff">+ Add user</button>')}<p class="sub">Rate % for staff is their incentive on schools they close. Users with assigned/created leads, follow-ups, incentives, or activity history cannot be deleted; deactivate them instead. New accounts from the sign-in page wait here: tick Active to approve.</p>${peopleTable([...staff].sort((a,b)=>(b.pending&&!b.active?1:0)-(a.pending&&!a.active?1:0)))}
 <div class="panel" style="margin-top:16px"><h3>Permissions (turn on or off per person)</h3><div class="scroll"><table class="perm"><thead><tr><th>User</th>${PERMS.map(p=>`<th>${p[1]}</th>`).join('')}</tr></thead><tbody>${S.users.filter(u=>u.role!=='School'&&u.id!=='u1').map(u=>`<tr><td><b>${esc(u.name)}</b><br><span class="sub">${esc(roleLabel(u))}</span></td>${PERMS.map(([k])=>`<td><input type="checkbox" data-pm="${u.id}|${k}" ${u.perms[k]?'checked':''} aria-label="${k}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`};

V.pteam=()=>{const staff=S.users.filter(u=>u.partnerId===me().id);
 const stats=staff.map(u=>{const owned=S.leads.filter(l=>l.to===u.id),added=S.leads.filter(l=>l.by===u.id),won=owned.filter(l=>l.stage==='Won');
  return `<tr><td><b>${esc(u.name)}</b>${u.active?'':' <span class="tag">Inactive</span>'}</td><td class="n">${owned.length}</td><td class="n">${added.length}</td><td class="n">${owned.filter(l=>isLeadActive(l)&&!['Won','Lost'].includes(l.stage)).length}</td><td class="n">${won.length}</td><td class="n">${inr(won.reduce((n,l)=>n+contract(l.id),0))}</td><td class="n">${inr(won.reduce((n,l)=>n+collected(l.id),0))}</td></tr>`}).join('');
 return `${head('My sales team','Your sales staff and their results.','<button class="hot" data-add="partnerStaff">+ Add sales staff</button>')}<p class="sub">Add your own sales staff and track their leads, follow-ups, quotations, invoices and incentives across the CRM. Staff see only their own leads. Rate % is the incentive you set for each staff member. Staff with linked history cannot be deleted; deactivate them instead.</p>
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
let qDraft=null,qEdit=null; // qEdit: the saved quotation being changed, if any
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
function visitCaptureFields(){
 return `<fieldset class="full lead-form-grid" id="visitCapture" hidden><legend>Visit authentication</legend><p class="full sub">A Visit must include a live selfie and your device's current location. Location cannot be typed or selected manually.</p><label>Live selfie<input name="selfie" type="file" accept="image/*" capture="user" required disabled></label><div class="full"><button type="button" class="ghost sm" id="getVisitLocation">Use current location</button><span class="sub" id="visitLocationStatus" aria-live="polite">Location not captured</span><input name="latitude" type="hidden" disabled><input name="longitude" type="hidden" disabled><input name="accuracy" type="hidden" disabled></div></fieldset>`;
}
function setVisitFields(){
 const visit=$('frm')?.querySelector('select[name="type"]')?.value==='Visit';
 const section=$('visitCapture');if(!section)return;
 section.hidden=!visit;section.querySelectorAll('input').forEach(input=>{input.disabled=!visit;input.required=visit&&input.name==='selfie'});
}
/* Makes a camera photo small enough to upload quickly: at most 1024 px, saved as JPEG. */
async function smallPhoto(file){
 if(!file||!file.size)throw new Error('Take a live selfie before saving the Visit.');
 if(!file.type.startsWith('image/'))throw new Error('The selfie must be an image.');
 const url=URL.createObjectURL(file),image=new Image();
 try{
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Could not read this photo. Take it again with the camera.'));image.src=url});
  const scale=Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const pen=canvas.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);pen.drawImage(image,0,0,canvas.width,canvas.height);
  let photo='';for(const quality of [.8,.6,.4]){photo=canvas.toDataURL('image/jpeg',quality);if(photo.length<600000)break}
  return photo;
 }finally{URL.revokeObjectURL(url)}
}
async function uploadSelfie(file){
 const photo=await smallPhoto(file);let r;
 try{r=await fetch('/api/photo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({photo})})}
 catch{throw new Error('The photo could not be sent. Check your internet connection, then select Save again.')}
 const body=await r.json().catch(()=>({}));
 if(!r.ok||!body.id)throw new Error(body.error||'The photo could not be saved. Please try again.');
 return body.id;
}
function showVisitPhoto(id){
 const item=S.fu.find(f=>f.id===id);if(!item)return;
 const box=document.createElement('dialog');box.className='photo-dlg';box.setAttribute('aria-label','Visit selfie');
 box.innerHTML=`<img alt="Selfie for the visit to ${esc(L(item.lead)?.school||'the school')}" src="${esc(item.photo?`/api/photo?id=${encodeURIComponent(item.photo)}`:item.selfie)}"><p class="sub">${esc(uName(item.by))} · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.latitude},${item.longitude}`)}" target="_blank" rel="noopener">Open location</a></p><button type="button" class="ghost">Close</button>`;
 box.querySelector('img').onerror=event=>event.target.replaceWith(Object.assign(document.createElement('p'),{textContent:'The photo could not be loaded.'}));
 box.querySelector('button').onclick=()=>box.close();box.onclose=()=>box.remove();document.body.append(box);box.showModal();
}
function selectedPartnerAdmins(form){
 if(form.adminVisibilityMode==='all')return {mode:'all',adminIds:[]};
 const adminIds=S.users.filter(admin=>admin.role==='Admin'&&admin.id!=='u1')
  .filter(admin=>form[`visibleAdmin_${admin.id}`]==='on').map(admin=>admin.id);
 if(!adminIds.length)throw new Error('Select at least one Admin, or choose All admins.');
 return {mode:'selected',adminIds};
}
/* Programmes and grades a school is interested in; used by the Programme and Grade views until it has a quotation. */
function interestFields(lead){const chosen=new Set(lead?.programs||[]),grades=new Set(lead?.grades||[]),products=S.products.filter(p=>p.active||chosen.has(p.id));
 return `<fieldset class="full lead-form-grid"><legend>Programmes and grades of interest (optional)</legend><p class="full sub">Used for the Programme and Grade views and reports until the school has a quotation; after that, the quotation's programmes and grades are used.</p><div class="full check-grid" role="group" aria-label="Programmes of interest">${products.map(p=>`<label class="check"><input type="checkbox" name="programs" value="${esc(p.id)}"${chosen.has(p.id)?' checked':''}> ${esc(p.name)}</label>`).join('')||'<span class="sub">No programmes configured yet</span>'}</div><div class="full check-grid grades" role="group" aria-label="Grades of interest"><span class="sub">Grades</span>${GRADES.map(g=>`<label class="check"><input type="checkbox" name="grades" value="${g}"${grades.has(g)?' checked':''}> ${g}</label>`).join('')}</div></fieldset>`}
const readInterest=()=>({programs:[...document.querySelectorAll('#frm input[name=programs]:checked')].map(x=>x.value),grades:[...document.querySelectorAll('#frm input[name=grades]:checked')].map(x=>x.value)});
const FORMS={
 lead:()=>{
  const newFields=`<fieldset class="full lead-form-grid" data-lead-section="new"><legend>New school opportunity</legend>${fld('school','School name')}${fld('area','Area')}${fld('city','City')}${fld('district','District')}${fld('state','State')}${fld('person','Decision maker')}${fld('prole','Role',opts(['Principal','Owner','Correspondent','Director','Academic head']))}${fld('phone','Phone')}${fld('strength','Student strength','count')}${fld('source','Lead source',opts(['Cold call','Principals\' meet','Referral','Website','Exhibition','Channel partner','Distributor','Freelancer']))}</fieldset>`;
  const existingFields=`<fieldset class="full lead-form-grid" data-lead-section="existing" hidden><legend>Existing school renewal</legend><p class="full sub">This school may be new to the CRM. Enter its details and renewal cycle; it follows the same stages as a New lead.</p>${fld('school','School name')}${fld('period','Renewal cycle / academic year','text')}${fld('area','Area')}${fld('city','City')}${fld('district','District')}${fld('state','State')}${fld('person','Decision maker')}${fld('prole','Role')}${fld('phone','Phone')}${fld('strength','Student strength','count')}</fieldset>`;
  const assign=can('assign')?fld('to','Assign to','<select>'+userOpts(me().id)+'</select>'):'';
  return ['Add school opportunity',`<label>Lead type<select id="leadType" name="type"><option value="New">New</option><option value="Existing">Existing</option></select></label>${newFields}${existingFields}${interestFields()}${assign}`,
   f=>{
    if(f.type==='Existing'){
     const school=String(f.school||'').trim();
     const period=String(f.period||'').trim();
     if(!school)throw new Error('Enter the existing school name.');
     if(!period||period.length>40)throw new Error('Enter a renewal cycle or academic year (up to 40 characters).');
     const key=normalizeRenewalPeriod(period);
     if(S.leads.some(l=>l.type==='Existing'&&normalizeRenewalPeriod(l.school)===normalizeRenewalPeriod(school)&&normalizeRenewalPeriod(l.renewalPeriod)===key))
      throw new Error('A renewal opportunity already exists for this school and cycle.');
     const l={id:'l'+Date.now(),type:'Existing',renewalPeriod:period,school,area:String(f.area||'').trim(),city:String(f.city||'').trim(),district:String(f.district||'').trim(),state:String(f.state||'').trim(),person:String(f.person||'').trim(),prole:String(f.prole||'').trim(),phone:String(f.phone||'').trim(),strength:+f.strength||0,source:'Existing customer renewal',...readInterest(),stage:'New',to:f.to||me().id,by:me().id,created:today};
     S.leads.push(l);log(`Added ${period} renewal opportunity for ${l.school}${l.to!==me().id?' and assigned to '+uName(l.to):''}`);return;
    }
    if(f.type!=='New')throw new Error('Choose New or Existing as the lead type.');
    const l={id:'l'+Date.now(),...f,...readInterest(),type:'New',strength:+f.strength||0,stage:'New',to:f.to||me().id,by:me().id,created:today};S.leads.push(l);log(`Added lead ${l.school}${l.to!==me().id?' and assigned to '+uName(l.to):''}`);
   }];
  },
 leadEdit:id=>{const lead=L(id),assign=can('assign')?fld('to','Assign to','<select>'+userOpts(lead.to)+'</select>'):'';
  return [`Edit ${lead.school}`,`${fld('school','School name','text',lead.school)}${lead.type==='Existing'?`<p class="full sub">Renewal cycle is fixed after creation to preserve renewal history.</p>`:''}${fld('area','Area','text',lead.area)}${fld('city','City','text',lead.city)}${fld('district','District','text',lead.district)}${fld('state','State','text',lead.state)}${fld('person','Decision maker','text',lead.person)}${fld('prole','Role','text',lead.prole)}${fld('phone','Phone','text',lead.phone)}${fld('strength','Student strength','count',lead.strength)}${lead.type==='New'?fld('source','Lead source','text',lead.source):''}${interestFields(lead)}${assign}`,
   f=>{if(!String(f.school||'').trim())throw new Error('Enter the school name.');
    Object.assign(lead,{school:String(f.school).trim(),area:String(f.area||'').trim(),city:String(f.city||'').trim(),district:String(f.district||'').trim(),state:String(f.state||'').trim(),person:String(f.person||'').trim(),prole:String(f.prole||'').trim(),phone:String(f.phone||'').trim(),strength:Math.max(0,+f.strength||0),...readInterest()});
    if(lead.type==='New')lead.source=String(f.source||'').trim();
    if(can('assign')&&f.to)lead.to=f.to;
    log(`Updated lead details for ${lead.school}`);
   }];
 },
 fu:()=>['Add follow-up',fld('type','Type',opts(['Call','Visit','Meeting','WhatsApp','Email','Demo']))+fld('due','Due date','date',today)+fld('note','What to do','textarea')+visitCaptureFields(),async f=>{const item={id:'f'+Date.now(),lead:open,by:me().id,...f,done:false,out:''};if(f.type==='Visit'){if(!Number.isFinite(Number(f.latitude))||!Number.isFinite(Number(f.longitude)))throw new Error('Capture your current location before saving the Visit.');item.photo=await uploadSelfie(f.selfie);item.latitude=Number(f.latitude);item.longitude=Number(f.longitude);item.accuracy=Number(f.accuracy)}delete item.selfie;S.fu.push(item);log(`Planned ${f.type} for ${L(open).school} on ${f.due}`)}],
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
 company:()=>{const c=S.company||{},text=(name,label,max,type='text')=>`<label>${label}<input name="${name}" type="${type}" maxlength="${max}" value="${esc(c[name]||'')}"></label>`;
  return['Company details on quotations',`<p class="full sub">Printed on every quotation. Empty fields are left out.</p><label class="full">Office address<textarea name="address" rows="2" maxlength="240">${esc(c.address||'')}</textarea></label>${text('phone','Phone',60)}${text('email','Email',120,'email')}${text('gstin','GSTIN',20)}<label>Valid for (days)<input name="validDays" type="number" min="0" max="365" step="1" value="${c.validDays||''}" placeholder="No validity date"></label><label class="full">Terms, one on each line<textarea name="terms" rows="6" maxlength="1500">${esc(c.terms||'')}</textarea></label>`,f=>{
   if(!isSuperAdmin())throw new Error('Only the Super Admin can change company details.');
   S.company={address:f.address.trim().replace(/\s*\n\s*/g,', '),phone:f.phone.trim(),email:f.email.trim(),gstin:f.gstin.trim().toUpperCase(),validDays:Number(f.validDays)||0,terms:f.terms.trim()};
   log('Updated company details on quotations')}]},
 quote:id=>{qEdit=id?S.quotes.find(x=>x.id===id):null;const l=L(open),prev=qEdit||S.quotes.filter(x=>x.lead===l.id).pop(),groups=S.subjectGroups||[],reuse=!!qEdit||prev?.pricingVersion===2;
  const firstProduct=S.products.find(product=>product.active&&Object.values(product.subjectPrices||{}).some(price=>price!=null));
  const fallbackRow={p:firstProduct?.id||'',group:groups[0]?.id||'',grade:'11',n:0};
  const activePackage=id=>(S.packages||[]).some(pkg=>pkg.id===id&&pkg.on!==false);
  qDraft={pricingVersion:2,rows:reuse?prev.rows.map(row=>row.pkg&&activePackage(row.pkg)?{pkg:row.pkg,p:'',group:'',grade:row.grade,n:row.n}:({p:row.p,group:groups.some(group=>group.id===row.group)?row.group:groups[0]?.id||'',grade:row.grade,n:row.n})): [{...fallbackRow}],
   svc:reuse?prev.svc.map(item=>typeof item==='string'?{id:item,visits:1}:item).filter(item=>S.services.some(service=>service.id===item.id&&service.on!==false)).map(item=>({id:item.id,visits:item.visits})):[],
   special:prev?.special||''};
  return[`${qEdit?`Edit quotation v${qEdit.ver}`:'New quotation'} · ${esc(l.school)}`,'<div class="full" id="qb"></div>',()=>{
   const snapshot=snapshotBundleQuote(qDraft,pricingCatalog());
   const at=qEdit?S.quotes.findIndex(x=>x.id===qEdit.id):-1;
   if(qEdit&&!quoteEditable(S.quotes[at]))throw new Error('This quotation has been approved, accepted or deleted, so it can no longer be edited.');
   const qt={id:qEdit?.id||'q'+crypto.randomUUID().replace(/-/g,''),lead:l.id,ver:qEdit?.ver||nextQuoteVer(l.id),date:today,...snapshot,status:snapshot.discountSnapshot.special?.approval?'Pending approval':'Draft'};
   const calculated=calcQ(qt),lead=L(l.id);lead.strength=calculated.n;if(qEdit)S.quotes[at]=qt;else S.quotes.push(qt);
   if(['New','Contacted','Meeting','Demo'].includes(lead.stage))lead.stage='Proposal';
   log(`${qEdit?'Edited':'Created'} quotation v${qt.ver} for ${l.school}: ${inr(calculated.total)}; student strength updated to ${calculated.n}${qt.status==='Pending approval'?' (discount needs approval)':''}`);
  }] }};
/* Rebuilding HTML replaces the focused field: put focus (and the caret) back on its replacement. */
function focusKey(el){if(!el||el===document.body)return null;if(el.id)return '#'+CSS.escape(el.id);
 const a=[...el.attributes].find(x=>x.name==='name'||x.name.startsWith('data-'));if(!a)return null;
 const key=`${el.tagName}[${a.name}="${CSS.escape(a.value)}"]`;return el.type==='checkbox'&&el.getAttribute('value')!=null?`${key}[value="${CSS.escape(el.value)}"]`:key}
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
   return `<div class="qitem"><div class="qrow"><select data-qr="${index}|p" aria-label="Programme or bundle package">${itemSelect(row)}</select><span class="sub qpkg">All-inclusive package</span>${gradeSelect(row,index)}${countInput(row,index)}</div><p class="sub qline"><span>${pkg?`${esc(pkg.name)} package · ${packageIncludes(pkg)} · <b>${inr(pkg.price)} per student</b>`:'This package is no longer active. Choose another.'}</span><b data-qline="${index}">${quoteLineAmount(index)}</b></p></div>`;
  }
  const product=products.find(item=>item.id===row.p),group=groups.find(item=>item.id===row.group);
  const prices=group?.subjects.map(subject=>product?.subjectPrices?.[subject]);
  const configured=!!prices?.length&&prices.every(price=>price!=null&&Number.isFinite(Number(price)));
  const unit=configured?prices.reduce((sum,price)=>sum+Number(price),0):0;
  return `<div class="qitem"><div class="qrow"><select data-qr="${index}|p" aria-label="Programme or bundle package">${itemSelect(row)}</select><select data-qr="${index}|group" aria-label="Subject group"><option value="">Choose group</option>${groups.map(item=>`<option value="${esc(item.id)}"${item.id===row.group?' selected':''}>${esc(item.name)} · ${esc(item.subjects.join('+'))}</option>`).join('')}</select>${gradeSelect(row,index)}${countInput(row,index)}</div><p class="sub qline"><span>${group?`${esc(group.name)} bundle · ${esc(group.subjects.join(' + '))} · ${configured?`${inr(unit)} per student`:'Set all subject prices in Super Admin settings'}`:'Choose a subject group.'}</span><b data-qline="${index}">${quoteLineAmount(index)}</b></p></div>`;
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
function quoteSummaryHtml(){const c=calcQ(qDraft),row=(label,value,type='')=>`<p${type?` class="${type}"`:''}><span>${label}</span><b>${value}</b></p>`,programmes=c.programBase-c.packageBase;
 return `<div class="qb-total"><span>Total quotation</span><strong>${inr(c.total)}</strong><span>${inr(c.per)} per student · ${c.n.toLocaleString('en-IN')} students</span></div>${row('Programmes',inr(programmes))}${c.packageBase?row('Packages',inr(c.packageBase)):''}${row('Services',inr(c.serviceBase))}${row(`Strength discount (${c.tier.pct}%)`,`−${inr(c.d1)}`,'less')}${c.sp?row(`${esc(c.sp.name)} (${c.sp.pct}%)`,`−${inr(c.d2)}`,'less'):''}${c.sp?.approval?'<p class="qb-note">This discount needs approval before the school can accept the quotation.</p>':''}`}
/* Amount of each grade line, refreshed while the student count is typed. */
const quoteLineAmount=index=>inr(calcQ(qDraft).items[index]?.value);
/* Refresh only the parts that depend on numbers being typed, so the field being edited is never replaced. */
function qbTotals({services=true}={}){if(services&&$('qbSvc'))$('qbSvc').innerHTML=quoteServicesHtml();if($('qbSum'))$('qbSum').innerHTML=quoteSummaryHtml();document.querySelectorAll('#qb [data-qline]').forEach(el=>{el.textContent=quoteLineAmount(+el.dataset.qline)})}
function qb(){const l=L(open),contact=quoteContact(l);keepFocus($('qb'),()=>{
 $('qb').innerHTML=`<div class="qb"><div class="qb-main">
 <div class="qb-parties"><div class="person">${avatar(l.school)}<div><small>Prepared for</small><b>${esc(l.school)}</b><small>${esc([l.person,l.prole].filter(Boolean).join(', ')||'No contact person yet')}${l.phone?` · ${esc(l.phone)}`:''}</small></div></div><div class="person">${avatar(contact.name)}<div><small>SPECTROPY contact</small><b>${esc(contact.name)}</b><small>${esc([contact.phone,contact.email].filter(Boolean).join(' · ')||'Add your phone in Profile')}</small></div></div></div>
 <section class="qb-step"><h4>Programmes by grade</h4><p class="sub">Enter the students in each grade. Their total becomes the student strength of the lead.</p>${quoteRowsHtml()}<button type="button" class="ghost sm" id="qadd">+ Add grade</button></section>
 <section class="qb-step"><h4>Services</h4><div id="qbSvc">${quoteServicesHtml()}</div></section>
 <section class="qb-step"><h4>Special discount</h4><select id="qsp" aria-label="Special discount"><option value="">None</option>${S.specials.map(s=>`<option value="${esc(s.id)}"${s.id===qDraft.special?' selected':''}>${esc(s.name)} · ${s.pct}%${s.approval?' (needs approval)':''}</option>`).join('')}</select></section>
 </div><aside class="qb-side"><div id="qbSum" class="qb-sum" aria-live="polite">${quoteSummaryHtml()}</div><button type="button" class="ghost" id="qpreview">Preview quotation</button></aside></div>`;
})}
let cur;
function toggleLeadFormSections(type=$('leadType')?.value){const existing=type==='Existing';document.querySelectorAll('#frm [data-lead-section]').forEach(section=>{const active=(section.dataset.leadSection==='existing')===existing;section.hidden=!active;section.querySelectorAll('input,select,textarea').forEach(field=>field.disabled=!active)})}
function openForm(k,arg){const[t,h,fn]=FORMS[k](arg);cur=fn;$('dlg').classList.toggle('wide',k==='quote');$('frm').innerHTML=`<h3 class="full" style="font-size:22px">${t}</h3>${h}<p class="full sub" id="formError" role="status" aria-live="polite"></p><div class="act"><button type="button" class="ghost" id="cx">Cancel</button><button class="hot">Save</button></div>`;$('dlg').showModal();if(k==='lead')toggleLeadFormSections();if(k==='fu')setVisitFields();if(k==='partner'||k==='userEdit')setPartnerVisibilityFields();if(k==='quote')qb();if(k==='svc')setServiceBasisFields();if(k==='pkg'||k==='pkgEdit')updatePackageReference()}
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
$('dlg').addEventListener('close',()=>$('dlg').classList.remove('wide'));
$('credentialDlg').addEventListener('close',()=>{$('credentialContent').replaceChildren()});
$('frm').addEventListener('submit',async e=>{e.preventDefault();const saveButton=e.submitter;if(saveButton?.disabled)return;if(saveButton)saveButton.disabled=true;$('formError').textContent='';try{const result=await cur(Object.fromEntries(new FormData(e.target)));$('dlg').close();render();if(result?.temporaryPassword)showTemporaryPassword(result)}catch(error){$('formError').textContent=error instanceof Error?error.message:'Could not save this change.'}finally{if(saveButton)saveButton.disabled=false}});
$('frm').addEventListener('change',e=>{const t=e.target;if(t.id==='leadType')toggleLeadFormSections(t.value);if(t.name==='type')setVisitFields();if(t.id==='svcBasis')setServiceBasisFields();if(t.id==='partnerRole'||t.id==='partnerVisibilityMode')setPartnerVisibilityFields();if(t.dataset.qv){const selection=qDraft?.svc.find(item=>item.id===t.dataset.qv);if(selection){selection.visits=Math.min(1000,Number(t.value)||1);qbTotals({services:false})}}});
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
 if(openMs&&!e.target.closest('details.ms')){openMs=null;document.querySelectorAll('details.ms[open]').forEach(x=>{x.open=false})}
 const a=e.target.closest('a[data-open],a[data-back],a[data-v]');if(a){
  if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return; // let the browser open a new tab or window
  e.preventDefault();if(a.dataset.v)go(a.dataset.v);else go(view,a.dataset.open||null);return}
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.photo){showVisitPhoto(d.photo);return}
 if(d.guide){b.disabled=true;await downloadGuide(d.guide);b.disabled=false;return}
 if(d.enqLink){const link=`${location.origin}${ENQUIRY_FORMS[d.enqLink].path}`;try{await navigator.clipboard.writeText(link);sync(`Link copied: ${link}`)}catch{prompt('Copy this link',link)}return}
 if(d.chatUser){chatUser=d.chatUser;await openChat();return}
 if(d.logout){try{const r=await fetch('/api/login',{method:'DELETE'});if(!r.ok){sync('Could not log out. Please try again.');return}location.reload()}catch(error){sync(error instanceof Error?`Could not log out: ${error.message}`:'Could not log out. Please try again.')}return}
 if('trkIn' in d){tracker.punchIn().then(()=>loadTracker(true));return}if('trkOut' in d){tracker.punchOut().then(()=>loadTracker(true));return}
 if('trkElsewhere' in d){if(confirm('Stop the tracking session that is running on your other device?'))tracker.endElsewhere().then(()=>loadTracker(true));return}
 if(d.trkEnd){if(confirm('End this employee’s tracking session at their last GPS fix?'))fetch('/api/tracker',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'stop',session:d.trkEnd})}).then(async r=>{if(!r.ok)sync((await r.json().catch(()=>({}))).error||'Could not end the session.');loadTracker(true)});return}
 if(d.trkTab){trackUi.tab=d.trkTab;writePref('trackerView',trackUi);loadTracker();return render()}
 if(d.trkRoute){const[uid,dk]=d.trkRoute.split('|');Object.assign(trackUi,{tab:'log',logUser:uid,logDay:dk});writePref('trackerView',trackUi);loadTracker();return render()}
 if(d.trkExport==='xlsx'){exportTrackerXlsx();return}if(d.trkExport==='log'){exportTrackerLog();return}
 if('trkPrint' in d){window.print();return}if('trkReload' in d){tError='';loadTracker(true);return render()}
 if(b.id==='getVisitLocation'){const status=$('visitLocationStatus');status.textContent='Requesting current location…';if(!navigator.geolocation){status.textContent='Location is not available on this device.';return}navigator.geolocation.getCurrentPosition(position=>{const form=$('frm');form.elements.latitude.value=position.coords.latitude;form.elements.longitude.value=position.coords.longitude;form.elements.accuracy.value=position.coords.accuracy;status.textContent=`Location captured (accuracy ±${Math.round(position.coords.accuracy)} m)`},()=>{status.textContent='Could not capture current location. Allow location access and try again.'},{enableHighAccuracy:true,maximumAge:0,timeout:15000});return}
 if(b.id==='credentialClose')return $('credentialDlg').close();
 if(d.copyTemp){try{await navigator.clipboard.writeText($('oneTimePassword').value);sync('Temporary password copied. Share it through a secure channel only.')}catch(error){sync(error instanceof Error?`Could not copy password: ${error.message}`:'Could not copy password. Select and copy it manually.')}return}
 if(b.id==='cx')return $('dlg').close();
 if(d.account){openForm('account',d.account);return}
 if(d.resetAccount){try{const result=await accountRequest({action:'reset',userId:d.resetAccount});const user=S.users.find(item=>item.id===result.userId);render();showTemporaryPassword({...result,user})}catch(error){sync(error instanceof Error?error.message:'Could not reset this password.')}return}
 if(d.export==='xlsx'){exportReportXlsx();return}
 if(d.export==='pdf'){printReport(false);return}
 if(d.export==='pdfall'){printReport(true);return}
 if(d.lexport){exportLeadsXlsx();return}
 if(d.lview){leadUi.mode=d.lview==='kanban'?'kanban':'table';writePref('leadView',leadUi);return render()}
 if(d.lsort){leadUi.dir=leadUi.sort===d.lsort&&leadUi.dir==='desc'?'asc':'desc';leadUi.sort=d.lsort;writePref('leadView',leadUi);return render()}
 if(d.rtab){reportUi.tab=d.rtab;printAll=false;writePref('reportView',reportUi);return render()}
 if('rmSwap' in d){[reportUi.row,reportUi.col]=[reportUi.col,reportUi.row];writePref('reportView',reportUi);return render()}
 if(d.fclear){FILTERS[d.fclear]=emptyFilters('all',today);if(d.fclear==='leads')q='';openMs=null;return render()}
 if(d.mclear){const[scope,dim]=d.mclear.split('|');FILTERS[scope][dim]=[];return render()}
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
 if(b.id==='qpreview'){previewDraftQuote();return}
 if(b.id==='qadd'){const last=qDraft.rows.at(-1)||{},grade=last.grade?Math.min(12,+last.grade+1):6;qDraft.rows.push({...(last.pkg?{pkg:last.pkg}:{}),p:last.pkg?'':last.p||S.products.find(product=>product.active)?.id||'',group:last.group||(last.pkg?'':(S.subjectGroups||[])[0]?.id||''),grade:String(grade),n:0});return qb()}
 if(d.qd!=null){qDraft.rows.splice(+d.qd,1);return qb()}
 if(d.v){go(d.v);return}
 if(d.add){if(d.add==='partner'&&!isSuperAdmin()){sync('Only the Super Admin can add Channel partners and Distributors.');return}if(d.add==='tier'){S.tiers.push({min:(S.tiers.at(-1)?.min||0)+500,pct:(S.tiers.at(-1)?.pct||0)+2});log('Added a strength discount slab');return render()}return openForm(d.add)}
 if(d.done)return openForm('done',d.done);
 if(d.pay)return openForm('pay',d.pay);
 if(d.stage){const l=L(open);if(d.stage==='Won'&&!accepted(l.id)){sync('Accept a quotation before marking this lead Won.');return}l.stage=d.stage;log(`Moved ${l.school} to ${d.stage}`);if(d.stage==='Won')makeInvoices(l.id);render()}
 if(d.qedit)return openForm('quote',d.qedit);
 if(d.qdel)return deleteQuote(d.qdel);
 if(d.qa){const x=S.quotes.find(y=>y.id===d.qa);x.status='Approved';log(`Approved discount on ${L(x.lead).school} quotation v${x.ver}`);render()}
 if(d.qacc){const x=S.quotes.find(y=>y.id===d.qacc),l=L(x.lead);S.quotes.filter(y=>y.lead===x.lead&&y.status==='Accepted').forEach(y=>y.status='Superseded');x.status='Accepted';l.stage='Won';makeInvoices(l.id);log(`${l.school} accepted quotation v${x.ver} (${inr(calcQ(x).total)}); invoices created`);render()}
 if(d.rel){S.released[d.rel]=today;log('Released payout '+d.rel.split('|').map((v,i)=>i===0?uName(v):i===1?L(v)?.school:S.rel[v]?.name).join(' · '));render()}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
 if(d.enqStatus){changeEnquiry(d.enqStatus,{status:t.value},`Enquiry ${d.enqStatus} is now ${t.value}`);return}
 if(d.enqAssign){changeEnquiry(d.enqAssign,{assignedTo:t.value},t.value?`Enquiry ${d.enqAssign} is assigned to ${uName(t.value)}`:`Enquiry ${d.enqAssign} is no longer assigned`);return}
 if(['enqType','enqStatusFilter','enqPerson'].includes(t.id)){enqUi[{enqType:'type',enqStatusFilter:'status',enqPerson:'person'}[t.id]]=t.value;return render()}
 if(t.id==='leadCsv'){handleLeadCsv(t);return}
 if(t.id==='flu')render();
 if(['trkUser','trkPreset','trkFrom','trkTo','trkLogUser','trkLogDay'].includes(t.id)){const k={trkUser:'user',trkPreset:'preset',trkFrom:'from',trkTo:'to',trkLogUser:'logUser',trkLogDay:'logDay'}[t.id];trackUi[k]=t.value;if(t.id==='trkPreset'&&t.value==='custom'){trackUi.from||=day(-29);trackUi.to||=today}if((t.id==='trkFrom'||t.id==='trkTo')&&trackUi.from>trackUi.to)[trackUi.from,trackUi.to]=[trackUi.to,trackUi.from];writePref('trackerView',trackUi);loadTracker();return render()}
 if(d.mf){const[scope,dim]=d.mf.split('|'),list=FILTERS[scope][dim];FILTERS[scope][dim]=t.checked?[...new Set([...list,t.value])]:list.filter(v=>v!==t.value);return render()}
 if(d.fp){const f=FILTERS[d.fp];f.preset=t.value;if(t.value!=='custom')Object.assign(f,datePresetRange(t.value,today));return render()}
 if(d.fd){const[scope,k]=d.fd.split('|');FILTERS[scope][k]=t.value;FILTERS[scope].preset='custom';return render()}
 if(d.fs){FILTERS[d.fs].status=t.value;return render()}
 if(t.id==='lgroup'){leadUi.group=t.value;writePref('leadView',leadUi);return render()}
 if(t.id==='lsort'){leadUi.sort=t.value;leadUi.dir=t.value==='school'?'asc':'desc';writePref('leadView',leadUi);return render()}
 if(d.kmove){const i=d.kmove.indexOf('|');moveLead(d.kmove.slice(i+1),d.kmove.slice(0,i),t.value);return}
 if(d.rm){reportUi[d.rm]=t.value;writePref('reportView',reportUi);return render()}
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
 if(d.ua){const u=S.users.find(x=>x.id===d.ua);const approved=u.pending&&t.checked;u.active=t.checked;if(t.checked)delete u.pending;log(`${u.name} ${approved?'approved':t.checked?'enabled':'disabled'}`);fillMe();if(approved)render()}
 if(d.pm){const[u,k]=d.pm.split('|'),x=S.users.find(y=>y.id===u);x.perms[k]=t.checked;log(`${x.name}: "${PERMS.find(p=>p[0]===k)[1]}" ${t.checked?'enabled':'disabled'}`)}});
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;render()}if(e.target.id==='enqSearch'){enqUi.q=e.target.value;render()}});
/* Filter menus stay open across re-renders while their checkboxes are being ticked. */
document.addEventListener('toggle',e=>{const x=e.target;if(!x.matches?.('details.ms'))return;
 if(x.open){openMs=x.dataset.ms;document.querySelectorAll('details.ms[open]').forEach(y=>{if(y!==x)y.open=false})}else if(openMs===x.dataset.ms)openMs=null},true);
/* Kanban: drag a card to another column to change its stage or owner. */
const clearDrop=()=>document.querySelectorAll('.kcol.over').forEach(x=>x.classList.remove('over'));
document.addEventListener('dragstart',e=>{const card=e.target.closest?.('[data-kcard]');if(!card)return;
 e.dataTransfer.setData('text/plain',card.dataset.kcard);e.dataTransfer.effectAllowed='move';card.classList.add('dragging')});
document.addEventListener('dragend',e=>{e.target.closest?.('[data-kcard]')?.classList.remove('dragging');clearDrop()});
document.addEventListener('dragover',e=>{const col=e.target.closest?.('[data-kdrop]');if(!col)return;e.preventDefault();e.dataTransfer.dropEffect='move';
 if(!col.classList.contains('over')){clearDrop();col.classList.add('over')}});
document.addEventListener('drop',e=>{const col=e.target.closest?.('[data-kdrop]');if(!col)return;e.preventDefault();clearDrop();
 const id=e.dataTransfer.getData('text/plain'),spec=col.dataset.kdrop,i=spec.indexOf('|');if(id)moveLead(id,spec.slice(0,i),spec.slice(i+1))});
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
let rev=0,timer=null,last='',online=false,saving=null,saveAgain=false,retryTimer=null,retryDelay=2000,serverFailures=0,locationReady=false,locationCheck=null;
async function requireLocationPermission(){
 if(locationReady)return true;if(!navigator.geolocation){$('locationGateError').textContent='This device or browser does not provide location access.';$('locationGate').showModal();return false}
 if(locationCheck)return locationCheck;
 locationCheck=new Promise(resolve=>{const fail=()=>{$('locationGateError').textContent='Location permission is required. Enable it in your browser or device settings, then try again.';$('locationGate').showModal();resolve(false)};navigator.geolocation.getCurrentPosition(position=>{locationReady=true;window.crmLocation={lat:position.coords.latitude,lon:position.coords.longitude,accuracy:position.coords.accuracy};$('locationGate').close();resolve(true)},fail,{enableHighAccuracy:true,maximumAge:0,timeout:15000})}).finally(()=>{locationCheck=null});return locationCheck;
}
async function locationGateRetry(){locationReady=false;if(await requireLocationPermission())await load()}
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
 if(!(await requireLocationPermission()))return;
 const profileUser=S.users.find(x=>x.id===profile.userId);if(profileUser){profileUser.name=profile.name;profileUser.phone=profile.phone;profileUser.email=profile.email}
 if(profile.userId==='u1'||profile.permissions?.team||ADMIN_SCOPED_PARTNER.includes(profile.role)){
  const ar=await fetch('/api/accounts');if(!ar.ok)throw new Error(`Could not load team accounts (${ar.status})`);const accountInfo=await ar.json();accounts=accountInfo.accounts||[];teamSchools=accountInfo.schools||[];
 }else{accounts=[];teamSchools=[]}
 fillMe();render();sync(notice||'Saved · all changes are stored online');loadTracker(true);loadEnquiries()}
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
$('lf').addEventListener('submit',async e=>{e.preventDefault();$('lerr').textContent='';$('lerr').classList.remove('done');try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('loginUser').value,password:$('pw').value})}),body=await r.json().catch(()=>({}));
 if(!r.ok){$('lerr').textContent=body.error||'Unable to sign in.';return}
 $('login').close();$('pw').value='';if(body.mustChangePassword){$('forceCurrent').value='';$('forceNew').value='';$('forceConfirm').value='';$('forceError').textContent='';$('forcePassword').showModal();$('forceCurrent').focus();return}await load();
 }catch(error){$('lerr').textContent=error instanceof Error?error.message:'Unable to sign in.'}});
$('forceForm').addEventListener('submit',async e=>{e.preventDefault();$('forceError').textContent='';try{const r=await fetch('/api/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword:$('forceCurrent').value,newPassword:$('forceNew').value,confirmPassword:$('forceConfirm').value})}),body=await r.json().catch(()=>({}));
 if(!r.ok){$('forceError').textContent=body.error||'Password could not be changed.';return}
 $('forcePassword').close();location.reload();
 }catch(error){$('forceError').textContent=error instanceof Error?error.message:'Password could not be changed.'}});
$('locationGateForm').addEventListener('submit',async e=>{e.preventDefault();await locationGateRetry()});
$('locationLogout').addEventListener('click',async()=>{await fetch('/api/login',{method:'DELETE'});$('locationGate').close();location.reload()});
$('showSignup').addEventListener('click',()=>{$('login').close();$('signupDlg').showModal()});
$('closeSignup').addEventListener('click',()=>{$('signupDlg').close();$('login').showModal()});
$('showReset').addEventListener('click',()=>{$('login').close();$('resetDlg').showModal()});
$('closeReset').addEventListener('click',()=>{$('resetDlg').close();$('login').showModal()});
$('signupForm').addEventListener('submit',async e=>{e.preventDefault();$('signupError').textContent='';try{const r=await fetch('/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:$('signupName').value,email:$('signupEmail').value,password:$('signupPassword').value})}),body=await r.json().catch(()=>({}));if(!r.ok){$('signupError').textContent=body.error||'Could not create account.';return}$('signupForm').reset();$('signupDlg').close();$('login').showModal();$('lerr').classList.add('done');$('lerr').textContent='Account created. You can sign in after an administrator approves it.'}catch(error){$('signupError').textContent=error instanceof Error?error.message:'Could not create account.'}});
if(location.protocol==='file:'||location.hostname.endsWith('claude.ai')||location.hostname.endsWith('claudeusercontent.com')){start(null);sync('Offline demo: changes are not saved')}
else{
 /* Until the first data arrives there is nothing to save, so a failed start only needs another try. */
 const begin=()=>load().catch(error=>{console.warn('CRM start failed',error);if(S)return;sync('Could not connect. Trying again…');setTimeout(()=>{if(!S)begin()},5000)});
 begin();
}
}
