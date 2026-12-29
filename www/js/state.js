/* ProVia - state.js */
"use strict";
const DAYS=["Lun","Mar","Mer","Jeu","Ven","Sa","Di"];
const MONTHS=["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const WD=["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
const IC={
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
 play:'<polygon points="6 3 20 12 6 21 6 3"/>',
 pause:'<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
 left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',
 target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
 edit:'<path d="M12 20h9"/><path d="M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.86.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.86z"/>',
 trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0z"/>',
 check:'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
 shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
 bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
 x:'<path d="M18 6 6 18M6 6l12 12"/>',
 gear:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
 clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
 flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
 half:'<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
 sparkles:'<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/><path d="M20 3v4M22 5h-4M4 17v2M5 18H3"/>',
 alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
 dots:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
 trend:'<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
 cloud:'<path d="M12 13v8l-4-4"/><path d="m12 21 4-4"/><path d="M4.39 15.27A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.44 8.28"/>',
 info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',
 minus:'<path d="M5 12h14"/>',
 download:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
 upload:'<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
 user:'<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
 refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>',
 logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
 send:'<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
 folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
 github:'<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>'
};
const svg=(k,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]||""}</svg>`;
document.querySelectorAll("[data-ic]").forEach(e=>e.innerHTML=svg(e.dataset.ic,+e.dataset.s||18));
const $=id=>document.getElementById(id);
const prefersReduced=()=>!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ================= Configuration =================
   Sauvegarde : bot Telegram personnel (API Bot) et dossier local choisi (SAF Android).
   Planification automatique quotidienne native indépendante des modes actifs. */
const APP_VERSION = "1.10.0";
const BACKUP_FILE = "provia-backup.json";

/* ================= État ================= */
const DEF_NOTIF={enabled:true,milestones:true,records:true,reminder:true,reminderTime:"19:00",smartAdjust:true,nightly:true,weekly:true,nightlyTime:"22:45",weeklyTime:"20:30",quietEnabled:false,quietStart:"23:00",quietEnd:"07:00",permDismissed:false,chSound:{reminders:true,progress:true,summaries:true},chVib:{reminders:true,progress:true,summaries:true}};
const DEF_TELEGRAM={enabled:false,token:"",chatId:"",lastFileId:"",lastMessageId:0,lastError:""};
const DEF_FOLDER={enabled:false,uri:"",name:"",lastWrite:0,lastError:""};
const DEF_SCHEDULE={enabled:false,mode:"midnight",time:"00:00",armedAt:0};
const DEF_BACKUP={telegram:{},folder:{},schedule:{},lastBackup:0,lastRestore:0,lastDaily:"",lastAutoDay:"",nativeStatus:"",lastNativeStatusTs:0};
let S={data:{},since:null,flags:{},goal:6,name:"",onboarded:false,entryDone:undefined,entryStage:undefined,guideSeen:undefined,backup:{}};
let _hadStored=false;
try{const r=localStorage.getItem("prod_v1");if(r){_hadStored=true;const parsed=JSON.parse(r);if(parsed&&typeof parsed==="object")S=Object.assign(S,parsed)}}catch(e){}
S.data=S.data||{};S.flags=S.flags||{};
const _preName=typeof S.name==="string"?S.name.replace(/\s+/g," ").trim().slice(0,30):"";
S.name=_preName;
const _hasOldData=_hadStored&&(S.onboarded===true||!!_preName||Object.keys(S.data).some(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&Number(S.data[k])>0));
if(typeof S.entryDone!=="boolean")S.entryDone=_hasOldData;
if(typeof S.entryStage!=="string"||!S.entryStage)S.entryStage=S.entryDone?"done":"choice";
if(S.entryDone)S.entryStage="done";
S.onboarded=S.onboarded===true||S.entryDone;
if(typeof S.guideSeen!=="boolean")S.guideSeen=!!S.entryDone;
if(typeof S.goal!=="number"||!isFinite(S.goal)||S.goal<=0)S.goal=6;
S.goal=Math.min(16,Math.max(.5,S.goal));
S.backup=Object.assign({},DEF_BACKUP,S.backup&&typeof S.backup==="object"?S.backup:{});
delete S.backup.account;delete S.backup.autoDaily;
const _tg=S.backup.telegram&&typeof S.backup.telegram==="object"?S.backup.telegram:{};
S.backup.telegram=Object.assign({},DEF_TELEGRAM,_tg);
S.backup.telegram.enabled=S.backup.telegram.enabled===true;
S.backup.telegram.token=String(S.backup.telegram.token||"").trim();
S.backup.telegram.chatId=String(S.backup.telegram.chatId||"").trim();
S.backup.telegram.lastFileId=String(S.backup.telegram.lastFileId||"");
S.backup.telegram.lastError=String(S.backup.telegram.lastError||"");
const _fd=S.backup.folder&&typeof S.backup.folder==="object"?S.backup.folder:{};
S.backup.folder=Object.assign({},DEF_FOLDER,_fd);
S.backup.folder.enabled=S.backup.folder.enabled===true;
S.backup.folder.uri=String(S.backup.folder.uri||"").trim();
S.backup.folder.name=String(S.backup.folder.name||"").trim();
S.backup.folder.lastError=String(S.backup.folder.lastError||"");
const _sc=S.backup.schedule&&typeof S.backup.schedule==="object"?S.backup.schedule:{};
S.backup.schedule=Object.assign({},DEF_SCHEDULE,_sc);
S.backup.schedule.enabled=S.backup.schedule.enabled===true;
S.backup.schedule.mode=S.backup.schedule.mode==="custom"?"custom":"midnight";
S.backup.schedule.time=/^\d{2}:\d{2}$/.test(S.backup.schedule.time||"")?S.backup.schedule.time:"00:00";
S.backup.schedule.armedAt=Number(S.backup.schedule.armedAt)||0;
if(!((S.backup.telegram.enabled&&S.backup.telegram.token&&S.backup.telegram.chatId)||(S.backup.folder.enabled&&S.backup.folder.uri)))S.backup.schedule.enabled=false;
S.notif=Object.assign({},DEF_NOTIF,S.notif||{});
S.notif.chSound=Object.assign({},DEF_NOTIF.chSound,S.notif.chSound||{});
S.notif.chVib=Object.assign({},DEF_NOTIF.chVib,S.notif.chVib||{});
["reminderTime","nightlyTime","weeklyTime","quietStart","quietEnd"].forEach(k=>{if(!/^\d{2}:\d{2}$/.test(S.notif[k]||""))S.notif[k]=DEF_NOTIF[k]});
["quietEnabled","permDismissed"].forEach(k=>{S.notif[k]=S.notif[k]===true});
S.nlog=Array.isArray(S.nlog)?S.nlog:[];
if(S.nlog.length>60)S.nlog.length=60;
if(typeof S.timerOn!=="boolean")S.timerOn=!!S.since;
if(typeof S.timerOp!=="number")S.timerOp=0;
let GOAL=S.goal*36e5;
const save=()=>{try{localStorage.setItem("prod_v1",JSON.stringify(S))}catch(e){}queueNativeBackupSync();};
const cleanTxt=s=>String(s||"").replace(/[ \t]{2,}/g," ").replace(/^[,:;]\s*/,"").trim();
const pname=()=>S.name||"";
const fh=h=>String(h).replace(".",",")+" h";
const pad=n=>String(n).padStart(2,"0");
const hrs=ms=>ms/36e5;
const hh=(ms,n)=>hrs(ms).toFixed(n).replace(".",",")+" h";
function fmtDur(ms){
  if(!(ms>0))return "0 min";
  const mins=Math.round(ms/6e4);
  if(mins<60)return mins+" min";
  const h=Math.round(ms/36e5*10)/10;
  if(Math.abs(h-Math.round(h))<0.05)return Math.round(h)+" h";
  return h.toFixed(1).replace(".",",")+" h";
}
const key=d=>{d=new Date(d);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
function normFirstUse(){
  const today=key(Date.now());
  let f=(typeof S.firstUse==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(S.firstUse)&&S.firstUse<=today)?S.firstUse:"";
  if(!f){
    const ks=Object.keys(S.data).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<=today&&(S.data[k]||0)>0).sort();
    f=ks[0]||today;
  }
  S.firstUse=f;
}
normFirstUse();
function addSpan(a,b){while(a<b){const d=new Date(a);const nx=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();const e=Math.min(b,nx);const k=key(a);S.data[k]=(S.data[k]||0)+(e-a);a=e}}
function dayTotal(k,now){let v=S.data[k]||0;if(S.since){const ds=new Date(k+"T00:00:00").getTime(),de=ds+864e5;const a=Math.max(S.since,ds),b=Math.min(now,de);if(b>a)v+=b-a}return v}

/* ================= Pont natif Android ================= */
const NATIVE=(typeof window.ProViaNative!=="undefined"&&window.ProViaNative)?window.ProViaNative:null;
let inForeground=true, nativeInfo=null;
function updateNativeInfo(){
  if(!NATIVE)return null;
  try{nativeInfo=JSON.parse(NATIVE.getInfo()||"{}")}catch(e){nativeInfo=null}
  try{renderFocusUI()}catch(e){}
  return nativeInfo;
}
function sysPost(id,channel,title,body,opts){
  if(!NATIVE)return false;
  if(!(opts&&opts.force)&&inQuietHours(Date.now()))return false;
  try{
    if(typeof NATIVE.postWithOptions==="function")NATIVE.postWithOptions(id|0,channel,title,body,JSON.stringify(opts||{}));
    else NATIVE.post(id|0,channel,title,body);
    return true;
  }catch(e){return false}
}
function browserSystem(title,body,opts){
  opts=opts||{};
  try{
    if("Notification" in window && Notification.permission==="granted"){
      const n=new Notification(title,{body,icon:"icon.png",tag:opts.group||"provia",silent:opts.sound===false});
      if(opts.sound!==false&&navigator.vibrate&&opts.vibration!==false){try{navigator.vibrate(opts.kind==="record"?[18,30,18]:opts.kind==="reminder"?7:12)}catch(e){}}
    }
  }catch(e){}
}
function canSystemNotify(){
  if(!S.notif.enabled)return false;
  if(NATIVE){const i=updateNativeInfo();return !!(i&&i.notificationsEnabled)}
  return ("Notification" in window)&&Notification.permission==="granted";
}
function sysAuthState(){
  if(NATIVE){
    const i=updateNativeInfo();
    if(!i)return{ok:false,unsupported:true};
    return{ok:!!i.notificationsEnabled,native:true};
  }
  if(!("Notification" in window))return{ok:false,unsupported:true};
  return{ok:Notification.permission==="granted",native:false};
}
function sysScheduleAlarm(al){
  if(NATIVE){
    try{NATIVE.schedule(al.id|0,al.channel,al.title,al.body,Math.round(al.at),al.kind)}catch(e){}
    return;
  }
  const prev=fallbackTimers[al.id];if(prev)clearTimeout(prev.timer);
  const delay=al.at-Date.now();
  if(delay>0&&delay<2147483000){
    const timer=setTimeout(()=>{delete fallbackTimers[al.id];fallbackDeliver(al)},delay);
    fallbackTimers[al.id]={timer,payload:al};
  }
}
function sysCancelAlarm(id){
  if(NATIVE){try{NATIVE.cancel(id|0)}catch(e){}return}
  const p=fallbackTimers[id];if(p){clearTimeout(p.timer);delete fallbackTimers[id]}
}
const fallbackTimers={};
