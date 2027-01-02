/* ProVia - notifications.js */
"use strict";
function inQuietHours(now){
  if(!S.notif.quietEnabled)return false;
  const s=parseHM(S.notif.quietStart),e=parseHM(S.notif.quietEnd);
  const m=new Date(now).getHours()*60+new Date(now).getMinutes(),a=s.h*60+s.m,b=e.h*60+e.m;
  if(a===b)return false;
  return a<b?(m>=a&&m<b):(m>=a||m<b);
}
function vibrateKind(type){
  const ms=type==="record"?24:type==="success"?16:type==="reminder"?7:type==="error"?12:10;
  if(NATIVE){try{NATIVE.vibrate(ms)}catch(e){}}
}
function logNotif(icon,title,body,cat,opts){
  opts=opts||{};
  const now=Date.now();
  cat=cat||"progress";
  const kind=icon==="trophy"?"record":icon==="moon"?"summary":icon==="alert"?"error":cat==="reminders"?"reminder":cat==="summaries"?"summary":"success";
  const type=opts.type||toastType(icon,{type:kind==="record"?"record":kind==="summary"?"summary":kind==="error"?"error":kind==="reminder"?"reminder":"success"});
  const item={id:now.toString(36)+Math.random().toString(36).slice(2,6),ts:now,icon,title,body,cat,kind,read:false,meta:opts.meta||null};
  S.nlog.unshift(item);if(S.nlog.length>60)S.nlog.length=60;save();
  renderBell();
  if(nshOpen&&nshTab==="hist")renderNotifHist();
  if(!opts.silent){
    const action=opts.action!==undefined?opts.action:toastActionFor(icon,cat,{});
    toast(icon,title,body,{type,cat,action,duration:opts.duration||(cat==="summaries"?5600:item.kind==="reminder"?6000:4600)});
    vibrateKind(item.kind==="record"?"record":cat==="summaries"?"summary":cat==="reminders"?"reminder":item.kind);
  }
  if(S.notif.enabled&&!opts.noSystem&&!inQuietHours(now)){
    const ch=cat==="reminders"?"reminders":cat==="summaries"?"summaries":"progress";
    const fg=NATIVE?inForeground:!document.hidden;
    if(!fg){
      const done=cat==="summaries"||cat==="progress"?dayTotal(key(now),now):0;
      const pct=Math.max(0,Math.min(100,Math.round(done/GOAL*100)));
      const sysOpts={cat,kind:item.kind,channel:ch,sound:!!S.notif.chSound[ch],vibration:!!S.notif.chVib[ch],progress:(cat==="progress"&&S.timerOn)?pct:-1,group:"provia_"+ch,fullText:cat==="summaries"};
      if(NATIVE)sysPost(nextImmediateId(),ch,title,body,sysOpts);
      else browserSystem(title,body,sysOpts);
    }
  }
  return item;
}
function pushNotif(icon,title,body,cat,opts){return logNotif(icon,title,body,cat,opts)}

function checkRecords(now){
  const k=key(now),t=dayTotal(k,now),pct=t/GOAL,N=pname();
  if(S.notif.enabled&&S.notif.milestones){
    if(t>=GOAL&&!S.flags["g"+k]){
      S.flags["g"+k]=1;S.flags["h"+k]=1;S.flags["q"+k]=1;save();
      if(NATIVE){try{NATIVE.markGoalNotified(k)}catch(e){}}
      pushNotif("check","L-objectif tkemmel 🎉",(N?"Bravo "+N+" ! ":"Bravo ! ")+"Kemmelti "+fmtDur(GOAL)+" lyoum. Fkhr b rassek.","progress",{type:"success",meta:{done:t,goal:GOAL}});
      const st=streakDays(now);
      if(st>=2&&[2,3,5,7,10,14,21,30,50,100,200,365].indexOf(st)>=0&&!S.flags["st"+st+k]){
        S.flags["st"+st+k]=1;save();
        setTimeout(()=>pushNotif("flame",st+" iyyam mteslin 🔥",(N?N+", ":"")+"kemmelti l-objectif "+st+" iyyam b tertib. Ma t7bssch daba !","progress",{type:"success"}),2600);
      }
      syncNotifications();
      return;
    }else if(t<GOAL){
      if(pct>=0.5&&!S.flags["h"+k]){
        S.flags["h"+k]=1;save();
        pushNotif("half","Wsselti l-nuss",(N?N+", derti ":"Derti ")+fmtDur(t)+" men "+fmtDur(GOAL)+". Kemmel b nfs l-7mas !","progress",{type:"success",meta:{done:t,goal:GOAL}});
      }
      if(pct>=0.75&&!S.flags["q"+k]){
        S.flags["q"+k]=1;save();
        pushNotif("flame","Bqa lik ghir "+fmtDur(Math.max(0,GOAL-t)),(N?N+", tri9 9sir":"Tri9 9sir")+" w tkemmel l-objectif dyal lyoum. Yallah !","progress",{type:"success",meta:{done:t,goal:GOAL}});
      }
    }
  }
  if(S.notif.enabled&&S.notif.records){
    let best=0;for(const d in S.data)if(d!==k)best=Math.max(best,S.data[d]||0);
    if(best>0&&t>best&&!S.flags["r"+k]){
      S.flags["r"+k]=1;save();
      pushNotif("trophy","Record jdid 🏆",(N?N+", ":"")+"hadi a7sen journée dyalek : "+fmtDur(t)+". L-record lli fat kan "+fmtDur(best)+".","progress",{type:"record",meta:{done:t,goal:GOAL,best:best}});
    }
  }
}
function streakDays(now){
  let d=new Date(now),n=0;
  for(let i=0;i<400;i++){
    const k=key(d);
    if(dayTotal(k,now)>=GOAL){n++;d.setDate(d.getDate()-1)}else break;
  }
  return n;
}
function fillTemplate(str,now){
  const k=key(now),done=dayTotal(k,now),left=Math.max(0,GOAL-done);
  return cleanTxt(String(str||"")
    .replace(/\{done\}/g,fmtDur(done))
    .replace(/\{left\}/g,fmtDur(left))
    .replace(/\{restant\}/g,fmtDur(left))
    .replace(/\{goal\}/g,fmtDur(GOAL))
    .replace(/\{objectif\}/g,fmtDur(GOAL))
    .replace(/\{pct\}/g,String(Math.round(Math.min(1,done/GOAL)*100)))
    .replace(/\{name\}/g,pname()));
}
function parseHM(s){const m=/^(\d{1,2}):(\d{2})$/.exec(s||"");if(!m)return{h:19,m:0};return{h:Math.min(23,+m[1]),m:Math.min(59,+m[2])}}
function todayAt(base,h,m){return new Date(base.getFullYear(),base.getMonth(),base.getDate(),h,m,0,0).getTime()}
function nextDaily(now,h,m){const d=new Date(now);let t=todayAt(d,h,m);if(t<=now+5000){const n=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1,h,m,0,0);t=n.getTime()}return t}
function nextWeekly(now,dow,h,m){
  const d=new Date(now);let t=new Date(d.getFullYear(),d.getMonth(),d.getDate(),h,m,0,0);
  for(let i=0;i<10&&(t.getDay()!==dow||t.getTime()<=now+5000);i++)t.setDate(t.getDate()+1);
  return t.getTime();
}
/* Prochain rappel intelligent : s'adapte à la progression restante et à l'heure préférée */
function smartReminderCopy(rem,N){
  const R=fmtDur(rem),G=fmtDur(GOAL);
  const styles=[
    {title:"7ane l-wa9t dyalek",body:N?N+", bqa lik "+R+" men "+G+" lyoum. Lance l-chrono w kemmel.":"Bqa lik "+R+" men "+G+" lyoum. Lance l-chrono w kemmel."},
    {title:"Chwiya w tkemmel",body:N?N+", bqa lik ghir "+R+". Khtar wa9t sghir w 3ammr-o.":"Bqa lik ghir "+R+". Khtar wa9t sghir w 3ammr-o."},
    {title:"Mazal 3ndek l-wa9t",body:N?N+", "+R+" w l-objectif dyalek ykon dyalek. Bda daba !":R+" w l-objectif dyalek ykon dyalek. Bda daba !"}
  ];
  return styles[Math.floor(Math.random()*styles.length)];
}
function nextSmartReminder(now){
  const d=new Date(now),k=key(now),pref=parseHM(S.notif.reminderTime);
  const total=dayTotal(k,now),rem=Math.max(0,GOAL-total),N=pname();
  const tomorrowPref=()=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+1,pref.h,pref.m,0,0).getTime();
  const newDay=()=>({at:tomorrowPref(),title:"Nhar jdid, bdaya jdida",body:"L-objectif dyal lyoum howa "+fmtDur(GOAL)+". Lance l-chrono mnin tkon jahez."});
  if(!S.notif.smartAdjust){
    let at=todayAt(d,pref.h,pref.m);
    if(at<=now+30000)at=tomorrowPref();
    if(rem<=0)return{at,title:"Nhar jdid, bdaya jdida",body:"L-objectif dyal lyoum howa "+fmtDur(GOAL)+". Lance l-chrono mnin tkon jahez."};
    return Object.assign({at},smartReminderCopy(rem,N));
  }
  if(rem<=0)return newDay();
  const nowMs=d.getHours()*3600e3+d.getMinutes()*6e4+d.getSeconds()*1e3;
  const workEnd=23*3600e3;           // fin de journée de travail raisonnable
  const buffer=20*6e4;               // marge de sécurité
  const latestStart=workEnd-rem-buffer;
  let targetMs,urgent=false;
  if(latestStart<=nowMs+10*6e4){
    targetMs=nowMs+10*6e4;urgent=true;
  }else{
    const prefMs=pref.h*3600e3+pref.m*6e4;
    if(prefMs<=nowMs+5*6e4){
      targetMs=Math.min(latestStart,nowMs+Math.min(90*6e4,Math.max(20*6e4,(latestStart-nowMs)/2)));
    }else{
      targetMs=Math.min(prefMs,latestStart);
    }
    if(targetMs<nowMs+8*6e4)targetMs=nowMs+8*6e4;
  }
  if(targetMs>workEnd-5*6e4||(urgent&&nowMs>=workEnd-15*6e4))return newDay();
  const at=todayAt(d,0,0)+Math.round(targetMs/1000)*1000;
  if(urgent)return{at,title:"L-wa9t kay-fut ⏳",body:(N?N+", bqa lik ":"Bqa lik ")+fmtDur(rem)+" w nhar kay-tsali. Mazal t9dar, yallah !"};
  return Object.assign({at},smartReminderCopy(rem,N));
}
function syncNotifNativeConfig(){
  if(!NATIVE||typeof NATIVE.syncNotifConfig!=="function")return;
  try{
    NATIVE.syncNotifConfig(JSON.stringify({
      quietEnabled:!!S.notif.quietEnabled,quietStart:S.notif.quietStart,quietEnd:S.notif.quietEnd,
      nightlyTime:S.notif.nightlyTime,weeklyTime:S.notif.weeklyTime,
      sound:S.notif.chSound,vibration:S.notif.chVib
    }));
  }catch(e){}
}
let scheduled=[];
function syncNativeState(now){
  if(!NATIVE)return;
  const k=key(now);
  try{NATIVE.syncState(JSON.stringify({dayKey:k,todayMs:dayTotal(k,now),goalMs:GOAL,since:S.since||0,name:pname()}))}catch(e){}
}
/* ---- Chrono natif (notification continue) : le web reste la source de vérité,
   les actions Pause/Reprendre/Arrêter de la notification sont rejouées ici de façon idempotente. ---- */
let timerSyncBusy=false;
function reconcileNativeTimer(now){
  if(!NATIVE)return false;
  now=now||Date.now();
  let ops=[];
  try{ops=JSON.parse(NATIVE.getTimerOps()||"[]")}catch(e){return false}
  if(!Array.isArray(ops)||!ops.length)return false;
  ops.sort((a,b)=>(a.id|0)-(b.id|0));
  let changed=false,maxId=0;
  for(const op of ops){
    const id=op.id|0;if(id>maxId)maxId=id;
    if(id<=(S.timerOp||0))continue;
    const at=Math.min(+op.at||now,now);
    if(op.type==="pause"||op.type==="stop"){
      if(S.since){if(at>S.since)addSpan(S.since,at);S.since=null;changed=true}
      const on=op.type!=="stop";
      if(S.timerOn!==on){S.timerOn=on;changed=true}
    }else if(op.type==="resume"){
      if(!S.since){S.since=at;changed=true}
      if(!S.timerOn){S.timerOn=true;changed=true}
    }
    S.timerOp=id;
  }
  save();
  try{NATIVE.ackTimerOps(maxId)}catch(e){}
  return changed;
}
function syncTimerNative(now){
  if(!NATIVE||timerSyncBusy)return;
  timerSyncBusy=true;
  try{
    reconcileNativeTimer(now);
    now=now||Date.now();
    const k=key(now);
    NATIVE.syncTimer(JSON.stringify({
      since:S.since||0,dayKey:k,acc:S.data[k]||0,goalMs:GOAL,
      active:!!S.timerOn,todayMs:dayTotal(k,now)
    }));
    updateNativeInfo();
  }catch(e){}finally{timerSyncBusy=false}
}
function syncNotifications(){
  const now=Date.now();
  syncNativeState(now);
  syncTimerNative(now);
  syncNotifNativeConfig();
  [101,102,103].forEach(sysCancelAlarm);
  scheduled=[];
  if(S.notif.enabled){
    if(S.notif.reminder){
      const r=nextSmartReminder(now);
      if(r&&r.at>now+5000)scheduled.push({id:101,channel:"reminders",title:r.title,body:r.body,at:r.at,kind:"reminder"});
    }
    if(S.notif.nightly){
      const nt=parseHM(S.notif.nightlyTime);
      scheduled.push({id:102,channel:"summaries",title:"Bilan dyal lyoum",body:"{done} men {goal}.",at:nextDaily(now,nt.h,nt.m),kind:"nightly"});
    }
    if(S.notif.weekly){
      const wt=parseHM(S.notif.weeklyTime),N=pname();
      scheduled.push({id:103,channel:"summaries",title:"Bilan dyal simana",body:(N?N+", ":"")+"simana tsalat. Chouf chno dert w wejjed l-simana jaya.",at:nextWeekly(now,0,wt.h,wt.m),kind:"weekly"});
    }
    scheduled.forEach(sysScheduleAlarm);
  }
  renderNotifSettingsIfOpen();
  refreshNotifSettings();
}
function renderNotifSettingsIfOpen(){if(nshOpen&&nshTab==="set"){const el=$("nextRows");if(el)el.innerHTML=nextRowsHtml()}}
/* Livraison locale de secours (navigateur desktop / PWA sans natif) */
function fallbackDeliver(al){
  const now=Date.now(),k=key(now),done=dayTotal(k,now),N=pname();
  const deliver=(icon,title,body,cat,opts)=>{
    logNotif(icon,title,body,cat,Object.assign({silent:false,noSystem:false,meta:{done,goal:GOAL}},opts||{}));
  };
  const nightlyBody=()=>{
    if(done<=0)return"Ma tsjjlat ta session lyoum. Ghedda nhar jdid, bda mn lwl.";
    if(done>=GOAL)return(N?"Mzyan a "+N+" ! ":"Mzyan ! ")+fmtDur(done)+" men "+fmtDur(GOAL)+". Rtte7 w nssa 3la rassek.";
    return(N?N+", jme3ti ":"Jme3ti ")+fmtDur(done)+" men "+fmtDur(GOAL)+". Bqa lik "+fmtDur(Math.max(0,GOAL-done))+" 9bel ma yfut nhar.";
  };
  if(al.kind==="reminder"){
    if(done>=GOAL){if(S.notif.milestones&&!S.flags["g"+k]){S.flags["g"+k]=1;save();deliver("check","L-objectif tkemmel 🎉",(N?"Bravo "+N+" ! ":"Bravo ! ")+"Kemmelti "+fmtDur(GOAL)+" lyoum. Fkhr b rassek.","progress",{type:"success"})}return}
    if(done<=0&&S.since===null)deliver("bell","Nhar jdid, bdaya jdida","L-objectif dyal lyoum howa "+fmtDur(GOAL)+". Lance l-chrono mnin tkon jahez.","reminders",{type:"reminder"});
    else deliver("bell",fillTemplate(al.title,now),fillTemplate(al.body,now),"reminders",{type:"reminder"});
  }else if(al.kind==="nightly"){
    if(done<=0)deliver("moon","Bilan dyal lyoum","Ma tsjjlat ta session lyoum. Ghedda nhar jdid, bda mn lwl.","summaries",{type:"summary"});
    else if(done>=GOAL)deliver("moon","Bilan dyal lyoum · Kemmelti 🎉",nightlyBody(),"summaries",{type:"summary"});
    else deliver("moon","Bilan dyal lyoum",nightlyBody(),"summaries",{type:"summary"});
  }else{
    deliver("sparkles",fillTemplate(al.title,now),fillTemplate(al.body,now),"summaries",{type:"summary"});
  }
}
let lastSum=0;
function checkSummaries(now){
  if(!S.notif.enabled||!inForeground||now-lastSum<15000)return;
  lastSum=now;
  const d=new Date(now),k=key(now),N=pname();
  if(NATIVE){
    const i=updateNativeInfo();
    if(i){
      if(i.lastNightly===k&&!S.flags["nb"+k]){S.flags["nb"+k]=1;save()}
      if(i.lastWeekly===k&&!S.flags["wb"+k]){S.flags["wb"+k]=1;save()}
    }
  }
  const nt=parseHM(S.notif.nightlyTime);
  if(S.notif.nightly){
    const t=todayAt(d,nt.h,nt.m);
    if(now>=t&&!S.flags["nb"+k]){
      S.flags["nb"+k]=1;save();
      const done=dayTotal(k,now);
      if(done>=GOAL)pushNotif("moon","Bilan dyal lyoum · Kemmelti 🎉",(N?"Mzyan a "+N+" ! ":"Mzyan ! ")+fmtDur(done)+" men "+fmtDur(GOAL)+". Rtte7 w nssa 3la rassek.","summaries",{type:"summary",meta:{done,goal:GOAL,series:streakDays(now)}});
      else if(done<=0)pushNotif("moon","Bilan dyal lyoum","Ma tsjjlat ta session lyoum. Ghedda nhar jdid, bda mn lwl.","summaries",{type:"summary",meta:{done:0,goal:GOAL,series:streakDays(now)}});
      else pushNotif("moon","Bilan dyal lyoum",(N?N+", jme3ti ":"Jme3ti ")+fmtDur(done)+" men "+fmtDur(GOAL)+". Bqa lik "+fmtDur(Math.max(0,GOAL-done))+" 9bel ma yfut nhar.","summaries",{type:"summary",meta:{done,goal:GOAL,series:streakDays(now)}});
    }
  }
  const wt=parseHM(S.notif.weeklyTime);
  if(S.notif.weekly&&d.getDay()===0){
    const t=todayAt(d,wt.h,wt.m);
    if(now>=t&&!S.flags["wb"+k]){
      S.flags["wb"+k]=1;save();
      const done=dayTotal(k,now);
      pushNotif("sparkles","Bilan dyal simana",(N?N+", ":"")+"simana tsalat. Chouf chno dert w wejjed l-simana jaya.","summaries",{type:"summary",meta:{done,goal:GOAL,series:streakDays(now)}});
    }
  }
}
function weeklyText(now){
  const d=new Date(now),dow=(d.getDay()+6)%7;
  const mon=new Date(d.getFullYear(),d.getMonth(),d.getDate()-dow);
  let tot=0,best=0,bestI=0;
  for(let i=0;i<7;i++){
    const dd=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i);
    const ms=dayTotal(key(dd),now);
    if(ms>0){tot+=ms;if(ms>best){best=ms;bestI=i}}
  }
  if(tot<=0)return"Aucune session cette semaine. La semaine prochaine est une nouvelle page : fixe-toi un petit objectif !";
  const goalWeek=GOAL*7,pct=Math.round(tot/goalWeek*100);
  return fmtDur(tot)+" sur "+fmtDur(goalWeek)+" d'objectif ("+pct+" %). Meilleur jour : "+WD[(bestI+1)%7]+" ("+fmtDur(best)+").";
}

/* ================= Centre de notifications : UI ================= */
let nshOpen=false,nshTab="hist",nFilter="all",notifUndo=null,notifUndoUntil=0;
const nmodal=$("nmodal");
function openNotif(tab){
  nshTab="set";$("segSet").parentNode.style.display="none";nshOpen=true;nmodal.classList.add("on");updateLock();
  if(NATIVE)updateNativeInfo();
  renderNotifSheet();
}
function closeNotif(){nshOpen=false;nmodal.classList.remove("on");updateLock()}
function updateLock(){
  const any=!!document.querySelector(".overlay.on")||menuOpen;
  document.body.classList.toggle("lock",any);
}
$("nclose").onclick=closeNotif;
nmodal.addEventListener("click",e=>{if(e.target===nmodal)closeNotif()});
$("segHist").onclick=()=>{nshTab="hist";renderNotifSheet()};
$("segSet").onclick=()=>{nshTab="set";renderNotifSheet()};
$("markAll").onclick=()=>{S.nlog.forEach(n=>n.read=true);save();renderBell();renderNotifHist()};
$("clearAll").onclick=()=>{S.nlog=[];notifUndo=null;save();renderBell();renderNotifHist()};
$("nFilters").addEventListener("click",e=>{
  const b=e.target.closest("[data-nfilter]");if(!b)return;
  nFilter=b.dataset.nfilter;renderNotifHist();
});
function notifCat(n){return n.cat==="reminders"?"reminders":n.cat==="summaries"?"summaries":"progress"}
function notifCatOfItem(n){return notifCat(n)}
function notifIconFor(n){return n.icon||(notifCat(n)==="summaries"?"moon":notifCat(n)==="reminders"?"bell":"target")}
function notifActionLabel(n){
  const c=notifCat(n);
  if(c==="reminders")return"Lance chrono";
  if(c==="summaries")return"Voir le bilan";
  return"";
}
function launchTimerFromNotif(){if(!S.timerOn&&$("go"))$("go").click()}
window.__startTimerFromNotif=function(){try{launchTimerFromNotif();return true}catch(e){return false}};
function showSummaryDetail(n){
  const m=summaryMetrics(n);
  const txt="Temps : "+fmtDur(m.done)+" · Objectif : "+m.pct+" % · Série : "+m.series+" j";
  toast("moon",String(n.title||"Bilan dyal lyoum").slice(0,35),txt,{type:"summary",action:null,duration:6000});
}
function notifItemAction(n){
  const c=notifCat(n);
  if(c==="reminders")launchTimerFromNotif();
  else if(c==="summaries")showSummaryDetail(n);
}
$("nlist").addEventListener("click",e=>{
  const it=e.target.closest("[data-nid]");if(!it)return;
  const n=S.nlog.find(x=>x.id===it.dataset.nid);if(!n)return;
  if(e.target.closest(".ni-act")){if(!n.read){n.read=true;save();renderBell();renderNotifHist()}notifItemAction(n);return}
  if(!n.read){n.read=true;save();renderBell();renderNotifHist()}
  else if(notifCat(n)==="reminders")notifItemAction(n);
});
$("nlist").addEventListener("keydown",e=>{
  if(e.key!=="Enter"&&e.key!==" ")return;
  const it=e.target.closest("[data-nid]");
  if(!it||e.target.closest(".ni-act"))return;
  e.preventDefault();it.click();
});
function deleteNotifWithUndo(id){
  const idx=S.nlog.findIndex(x=>x.id===id);if(idx<0)return;
  const item=S.nlog[idx];
  S.nlog.splice(idx,1);notifUndo={item,idx};notifUndoUntil=Date.now()+6500;save();
  renderBell();renderNotifHist();
  toast("x","Notification supprimée","Appuie sur Annuler pour la rétablir.",{type:"error",duration:6500,action:{label:"Annuler",run:()=>undoNotifDelete()}});
}
function undoNotifDelete(){
  if(!notifUndo)return;
  const {item,idx}=notifUndo;notifUndo=null;
  if(!S.nlog.some(x=>x.id===item.id))S.nlog.splice(Math.min(idx,S.nlog.length),0,item);
  save();renderBell();renderNotifHist();
  toast("check","Notification rétablie","",{type:"success",action:null,duration:2400});
}
(function bindNotifSwipe(){
  const list=$("nlist");let sw=null;
  list.addEventListener("pointerdown",e=>{
    if(e.target.closest(".ni-act"))return;
    const it=e.target.closest(".nitem");if(!it)return;
    sw={it,id:it.dataset.nid,x:e.clientX,y:e.clientY,dx:0,moved:false};
  });
  list.addEventListener("pointermove",e=>{
    if(!sw||!sw.it)return;
    const dx=e.clientX-sw.x,dy=e.clientY-sw.y;
    if(!sw.moved&&Math.abs(dx)<8)return;
    if(Math.abs(dy)>Math.abs(dx)*1.3&&!sw.moved)return;
    sw.moved=true;sw.dx=Math.min(0,dx);
    sw.it.style.transition="none";sw.it.style.transform=`translateX(${sw.dx}px)`;sw.it.style.opacity=String(Math.max(.35,1+sw.dx/260));
  });
  const end=e=>{
    const s=sw;sw=null;if(!s||!s.it)return;
    s.it.style.transition="";s.it.style.transform="";s.it.style.opacity="";
    if(s.moved&&s.dx<-62)deleteNotifWithUndo(s.id);
    else if(s.moved){s.it.classList.add("del");setTimeout(()=>s.it&&s.it.classList.remove("del"),10)}
  };
  list.addEventListener("pointerup",end);list.addEventListener("pointercancel",end);
})();
function dateBucket(ts,now){
  const t0=new Date(now),y0=new Date(t0.getFullYear(),t0.getMonth(),t0.getDate()).getTime();
  const d=new Date(ts),dd=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
  if(dd>=y0)return"lyoum";if(dd>=y0-864e5)return"lbare7";return"qdim";
}
const BUCKET_LABEL={lyoum:"Lyoum",lbare7:"Lbare7",qdim:"Qdim"};
function summaryMetrics(n){
  const now=Date.now(),k=key(n.ts),m=n.meta||{};
  const done=(typeof m.done==="number"&&isFinite(m.done))?m.done:dayTotal(k,now);
  const goal=(typeof m.goal==="number"&&m.goal>0)?m.goal:GOAL;
  const series=(typeof m.series==="number"&&isFinite(m.series))?m.series:streakDays(now);
  const pct=goal>0?Math.max(0,Math.min(100,Math.round(done/goal*100))):0;
  return{done,goal,series,pct};
}
function renderNotifHist(){
  const list=$("nlist");
  $("nFilters").querySelectorAll("[data-nfilter]").forEach(b=>b.classList.toggle("on",b.dataset.nfilter===nFilter));
  if(!S.nlog.length){
    list.innerHTML=`<div class="nempty"><div class="ne-ic">${svg("bell",24)}</div><b>Ma kayn walo daba.</b> Hna ghadi tban l-objectifs, l-records w l-rappels dyalek.</div>`;
    $("nHistActions").hidden=true;
    return;
  }
  const now=Date.now();
  const items=S.nlog.filter(n=>nFilter==="all"||notifCat(n)===nFilter);
  if(!items.length){
    list.innerHTML=`<div class="nempty"><div class="ne-ic">${svg("bell",24)}</div><b>Ma kayn walo f had l-filtre.</b> Jarreb filtre akhor wla chouf tout l-historique.</div>`;
    $("nHistActions").hidden=true;
    return;
  }
  $("nHistActions").hidden=false;
  let html="",lastBucket="";
  for(const n of items){
    const bucket=dateBucket(n.ts,now);
    if(bucket!==lastBucket){html+=`<div class="ngroup">${BUCKET_LABEL[bucket]}</div>`;lastBucket=bucket}
    const cat=notifCat(n),icon=notifIconFor(n),klass=cat==="summaries"?"summary":n.icon==="trophy"?"record":"";
    if(cat==="summaries"){
      const m=summaryMetrics(n);
      html+=`<div class="nitem summary ${klass} ${n.read?"":"unread"}" data-nid="${esc(n.id)}" data-cat="${cat}" role="button" tabindex="0">
        <div class="ni-ic">${svg(icon,18)}</div>
        <div class="ni-txt summary-card">
          <div class="ni-top"><b>${esc(n.title)}</b><span class="ni-dot"></span></div>
          <div class="ni-body">${esc(n.body)}</div>
          <div class="summary-metrics">
            <div><strong>${esc(fmtDur(m.done))}</strong><span>Temps</span></div>
            <div><strong>${m.pct} %</strong><span>Objectif</span></div>
            <div><strong>${m.series} j</strong><span>Série</span></div>
          </div>
          <div class="summary-prog" aria-label="Progression ${m.pct} %"><i style="transform:scaleX(${Math.max(0,Math.min(100,m.pct))/100})"></i></div>
          <div class="ni-time">${timeAgo(n.ts)}</div>
          <button type="button" class="ni-act" data-nact="viewSummary">${svg("moon",12)} Voir le bilan</button>
        </div>
      </div>`;
    }else{
      const act=notifActionLabel(n);
      html+=`<div class="nitem ${klass} ${n.read?"":"unread"}" data-nid="${esc(n.id)}" data-cat="${n.icon==="trophy"?"record":cat}" role="button" tabindex="0">
        <div class="ni-ic">${svg(icon,18)}</div>
        <div class="ni-txt">
          <div class="ni-top"><b>${esc(n.title)}</b><span class="ni-dot"></span></div>
          <div class="ni-body">${esc(n.body)}</div>
          <div class="ni-time">${timeAgo(n.ts)}</div>
          ${act?`<button type="button" class="ni-act">${cat==="reminders"?svg("play",11):svg("moon",11)} ${act}</button>`:""}
        </div>
      </div>`;
    }
  }
  list.innerHTML=html;
}
function timeAgo(ts){
  const now=Date.now(),d=new Date(ts),n=new Date(now),diff=now-ts;
  const hm=pad(d.getHours())+":"+pad(d.getMinutes());
  if(diff<60e3)return"à l'instant";
  if(diff<3600e3)return"il y a "+Math.floor(diff/60e3)+" min";
  const day0=new Date(n.getFullYear(),n.getMonth(),n.getDate()).getTime();
  const dd=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
  if(dd===day0)return"aujourd'hui à "+hm;
  if(dd===day0-864e5)return"hier à "+hm;
  return"le "+d.getDate()+" "+MONTHS[d.getMonth()].toLowerCase().slice(0,4)+". à "+hm;
}
function renderNotifSheet(){
  $("segHist").classList.toggle("on",nshTab==="hist");
  $("segSet").classList.toggle("on",nshTab==="set");
  $("segHist").setAttribute("aria-selected",nshTab==="hist"?"true":"false");
  $("segSet").setAttribute("aria-selected",nshTab==="set"?"true":"false");
  $("nHist").hidden=nshTab!=="hist";
  $("nSet").hidden=nshTab!=="set";
  $("nsSub").textContent=S.notif.enabled?"Rappels dkiyin, bilans w records":"Notifications f pause";
  renderBell();
  if(nshTab==="hist"){renderPermBanner();renderNotifHist()}
  else renderNotifSettings();
}
function authBannerHtml(){
  if(!S.notif.enabled||S.notif.permDismissed)return"";
  const a=sysAuthState();
  if(a.ok||a.unsupported)return"";
  return`<div class="perm">${svg("alert",18)}<div class="txt"><b>Notifications système désactivées</b><span>Autorise-les pour recevoir les rappels, bilans et le chrono dans la barre d'état, même app fermée.</span></div><div class="perms"><button class="pbtn solid" data-nact="ask">Autoriser</button><button class="pbtn" data-nact="settings">Réglages</button><button class="iconbtn permx" data-nact="dismissperm" aria-label="Masquer cette bannière">${svg("x",14)}</button></div></div>`;
}
function renderPermBanner(){$("permBanner").innerHTML=authBannerHtml()}
function prettyWhen(ts){
  const d=new Date(ts),n=new Date();
  const day0=new Date(n.getFullYear(),n.getMonth(),n.getDate()).getTime();
  const dd=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
  const hm=pad(d.getHours())+":"+pad(d.getMinutes());
  if(dd===day0)return"aujourd'hui à "+hm;
  if(dd===day0+864e5)return"demain à "+hm;
  if(dd===day0-864e5)return"hier à "+hm;
  if(dd<day0+7*864e5)return WD[d.getDay()]+" à "+hm;
  return"le "+d.getDate()+" "+MONTHS[d.getMonth()].toLowerCase().slice(0,4)+". à "+hm;
}
const ALARM_LABEL={101:"Rappel intelligent",102:"Bilan du jour",103:"Bilan hebdomadaire"};
const SET_ROWS=[
  {k:"reminder",ic:"clock",t:"Rappels intelligents",d:"Un rappel au bon moment si l'objectif n'est pas encore atteint."},
  {k:"milestones",ic:"check",t:"Étapes & objectifs",d:"50 %, 75 %, objectif atteint et séries de jours."},
  {k:"records",ic:"trophy",t:"Records",d:"Quand tu bats ta meilleure journée."},
  {k:"nightly",ic:"moon",t:"Bilan du jour",d:"Chaque soir à l'heure choisie, ton résumé et ta progression."},
  {k:"weekly",ic:"sparkles",t:"Bilan hebdomadaire",d:"Chaque dimanche à l'heure choisie, le récap de ta semaine."}
];
function nextRowsHtml(){
  const N=S.notif;
  const nextRows=scheduled.slice().sort((a,b)=>a.at-b.at).map(al=>`<div class="nextrow"><i></i><span><b>${ALARM_LABEL[al.id]||esc(al.title)}</b> · ${prettyWhen(al.at)}</span></div>`).join("");
  return N.enabled&&nextRows?nextRows:`<div class="nextrow"><i style="opacity:.35"></i><span>Aucun rappel programmé.</span></div>`;
}
function luFailReason(c){
  c=c||{};
  if(c.channelEligible===false)return "canal de notification réglé au minimum";
  if(c.ongoing===false)return "notification non continue";
  if(c.titlePresent===false)return "titre de notification manquant";
  if(c.customRemoteViews===true)return "RemoteViews personnalisés détectés";
  if(c.colorized===true)return "notification colorisée";
  if(c.groupSummary===true)return "notification de résumé de groupe";
  return "style ou critères système non reconnus";
}
function timerNoteHtml(){
  if(NATIVE)updateNativeInfo();
  const a=sysAuthState();
  if(!a.ok&&!a.unsupported)return "<div>Chrono dans la barre d'état : autorisation des notifications refusée. Le chrono reste utilisable dans l'application, mais aucun minuteur n'apparaît dans la barre d'état.</div>";
  const base="Chrono dans la barre d'état : le minuteur actif reste visible avec Pause / Reprendre / Arrêter, même application fermée. Ce minuteur reste actif même si les notifications ProVia sont en pause.";
  if(!NATIVE)return `<div>${base}</div>`;
  const i=nativeInfo||{}, c=i.liveUpdatesChecks||{};
  const supported=!!i.liveUpdatesSupported, allowed=!!i.liveUpdatesAllowed;
  const requested=!!i.liveUpdatesRequested, eligible=!!i.liveUpdatesEligible, promoted=!!i.liveUpdatesPromoted;
  if(!supported)return `<div>${base}</div><div class="liveRow"><b>Live Updates Android 16+ :</b> non disponible sur cet appareil. La notification continue avec chronomètre reste utilisée.</div>`;
  if(promoted)return `<div class="liveRow"><b>Live Updates actif :</b> le système a réellement promu la notification (drapeau système confirmé) pour l'afficher en direct dans la barre d'état / le Now Bar.</div><div>${base}</div>`;
  if(allowed){
    if(requested&&eligible)return `<div>${base}</div><div class="liveRow"><b>Live Updates — en attente de promotion :</b> demande envoyée et notification reconnue éligible par Android, mais le système ne l'a pas encore promue. L'affichage en direct dépend de Samsung One UI / Now Bar ; sinon la notification continue reste affichée.</div>`;
    if(requested&&!eligible)return `<div>${base}</div><div class="liveRow"><b>Live Updates — non promu :</b> la demande est envoyée, mais la notification n'est pas reconnue éligible (${esc(luFailReason(c))}). La notification continue reste disponible.</div>`;
    return `<div>${base}</div><div class="liveRow"><b>Live Updates autorisé</b> pour ProVia. La demande est envoyée lorsque le chrono tourne ; l'éligibilité et la promotion réelle sont vérifiées séparément. L'affichage en direct dépend aussi du système (One UI / Now Bar).</div>`;
  }
  return `<div>${base}</div><div class="liveRow"><b>Live Updates désactivé pour ProVia.</b> Autorise les Live Notifications dans les réglages Android pour demander l'affichage en direct du chrono. <button class="linkbtn" data-nact="promotion">Ouvrir les réglages</button></div>`;
}
function renderNotifSettings(){
  const N=S.notif;
  $("nSet").innerHTML=`
    <div class="set">
      <div class="set-ic">${svg("bell",18)}</div>
      <div class="txt"><b>Notifications</b><span>Rappels, bilans et records — même app fermée.</span></div>
      <button class="sw" role="switch" aria-label="Notifications" data-set="enabled" aria-checked="${N.enabled}"></button>
    </div>
    <div id="setBanner">${authBannerHtml()}</div>
    ${SET_ROWS.map(r=>{
      const sub=r.k==="reminder"?`<div class="subset ${N.reminder?"":"off"}">
        <label for="rtime">Heure préférée <input type="time" id="rtime" name="reminderTime" value="${esc(N.reminderTime)}" ${N.reminder?"":"disabled"}></label>
        <div class="set slim">
          <div class="txt"><b>Heure adaptative</b><span>Avance le rappel si ton objectif devient difficile à tenir avant la fin de journée.</span></div>
          <button class="sw" role="switch" aria-label="Heure adaptative" data-set="smartAdjust" aria-checked="${N.smartAdjust}" ${N.reminder?"":"disabled"}></button>
        </div>
      </div>`:r.k==="nightly"?`<div class="subset ${N.nightly?"":"off"}">
        <label for="ntime">Heure du bilan <input type="time" id="ntime" name="nightlyTime" value="${esc(N.nightlyTime)}" ${N.nightly?"":"disabled"}></label>
      </div>`:r.k==="weekly"?`<div class="subset ${N.weekly?"":"off"}">
        <label for="wtime">Dimanche à <input type="time" id="wtime" name="weeklyTime" value="${esc(N.weeklyTime)}" ${N.weekly?"":"disabled"}></label>
      </div>`:"";
      return`<div class="set">
        <div class="set-ic">${svg(r.ic,18)}</div>
        <div class="txt"><b>${r.t}</b><span>${r.d}</span></div>
        <button class="sw" role="switch" aria-label="${r.t}" data-set="${r.k}" aria-checked="${N[r.k]}"></button>
      </div>${sub}`;
    }).join("")}
    <div class="set">
      <div class="set-ic">${svg("moon",18)}</div>
      <div class="txt"><b>Heures calmes</b><span>Aucune notification système pendant cette plage (par ex. 23:00 → 07:00).</span></div>
      <button class="sw" role="switch" aria-label="Heures calmes" data-set="quietEnabled" aria-checked="${N.quietEnabled}"></button>
    </div>
    <div class="subset ${N.quietEnabled?"":"off"}" id="quietSub">
      <div class="quiet-grid">
        <label for="qstart">Début <input type="time" id="qstart" name="quietStart" value="${esc(N.quietStart)}" ${N.quietEnabled?"":"disabled"}></label>
        <label for="qend">Fin <input type="time" id="qend" name="quietEnd" value="${esc(N.quietEnd)}" ${N.quietEnabled?"":"disabled"}></label>
      </div>
    </div>
    <div class="subset-title">${svg("bell",14)} Canaux système</div>
    ${["reminders","progress","summaries"].map(ch=>`<div class="chopt-row"><span>${{reminders:"Rappels",progress:"Progrès & chrono",summaries:"Bilans"}[ch]}</span><span class="chopts"><button type="button" data-setch="chSound" data-ch="${ch}" class="${N.chSound[ch]?"on":""}">Son</button><button type="button" data-setch="chVib" data-ch="${ch}" class="${N.chVib[ch]?"on":""}">Vibration</button></span></div>`).join("")}
    <button type="button" class="testbtn" data-nact="testnotif">${svg("bell",15)} Tester la notification</button>
    <div class="nextbox">
      <b>${svg("clock",14)} Prochains rappels</b>
      <div id="nextRows">${nextRowsHtml()}</div>
    </div>
    <div class="appnote">${NATIVE?"Les rappels sont programmés par Android : ils fonctionnent même quand l'application est fermée.":"Dans le navigateur, les rappels ne sonnent que tant que la page reste ouverte. Installe l'application Android ProVia pour les recevoir en permanence."}</div>
    <div class="appnote" id="timerNote">${timerNoteHtml()}</div>`;
  const initNote=$("timerNote");if(initNote)initNote._h=timerNoteHtml();
}
/* Met à jour les réglages ouverts sans reconstruire le DOM : les interrupteurs (.sw) gardent leur transition. */
function refreshNotifSettings(){
  if(!nshOpen||nshTab!=="set")return;
  const set=$("nSet");if(!set||!set.firstChild)return;
  const N=S.notif;
  $("nsSub").textContent=N.enabled?"Rappels dkiyin, bilans w records":"Notifications f pause";
  set.querySelectorAll("[data-set]").forEach(sw=>{
    const k=sw.dataset.set,val=!!N[k];
    if(sw.getAttribute("aria-checked")!==String(val))sw.setAttribute("aria-checked",String(val));
    if(k==="smartAdjust")sw.disabled=!N.reminder;
  });
  set.querySelectorAll(".subset").forEach(sub=>{
    const key=sub.id==="quietSub"?"quietEnabled":sub.querySelector("#rtime")?"reminder":sub.querySelector("#ntime")?"nightly":"weekly";
    const on=!!N[key];sub.classList.toggle("off",!on);
    sub.querySelectorAll("input").forEach(inp=>{inp.disabled=!on});
  });
  const syncTime=(id,key)=>{const el=$(id);if(el&&document.activeElement!==el&&el.value!==N[key])el.value=N[key]};
  syncTime("rtime","reminderTime");syncTime("ntime","nightlyTime");syncTime("wtime","weeklyTime");syncTime("qstart","quietStart");syncTime("qend","quietEnd");
  set.querySelectorAll("[data-setch]").forEach(b=>{const v=!!(N[b.dataset.setch]&&N[b.dataset.setch][b.dataset.ch]);b.classList.toggle("on",v)});
  const b=$("setBanner");if(b)b.innerHTML=authBannerHtml();
  const nr=$("nextRows");if(nr)nr.innerHTML=nextRowsHtml();
  const tn=$("timerNote");if(tn){const html=timerNoteHtml();if(tn._h!==html){tn._h=html;tn.innerHTML=html}}
}
function toggleSetting(k){
  S.notif[k]=!S.notif[k];save();
  if(NATIVE){try{NATIVE.vibrate(8)}catch(e){}}
  if(k==="enabled"&&S.notif.enabled){
    const a=sysAuthState();
    if(!a.ok&&!a.unsupported)requestAuth();
  }
  // Bascule visuelle immédiate (pas de reconstruction du panneau) puis synchronisation.
  const sw=document.querySelector('#nSet [data-set="'+k+'"]');
  if(sw)sw.setAttribute("aria-checked",String(S.notif[k]));
  syncNotifications();
  refreshNotifSettings();
}
function testNotification(){
  const ch="reminders";
  const title="Test ProVia",body="Had test dyal l-notifications. Koulchi khdam mzyan !";
  const opts={cat:ch,kind:"reminder",channel:ch,sound:!!S.notif.chSound[ch],vibration:!!S.notif.chVib[ch],group:"provia_test",force:true};
  if(NATIVE){
    if(!sysPost(nextImmediateId(),ch,title,body,opts))toast("alert","Test impossible","Autorise les notifications système pour tester ce canal.");
  }else if("Notification" in window&&Notification.permission==="granted"){
    try{new Notification(title,{body,icon:"icon.png",tag:"provia_test",silent:!opts.sound});}catch(e){}
    if(opts.vibration&&navigator.vibrate){try{navigator.vibrate(8)}catch(e){}}
  }else{
    toast("alert","Notifications non autorisées","Autorise les notifications pour tester ce canal.");
  }
  toast("check","Test envoyé","Notification de test : "+title+".",{type:"success",action:null,duration:3200});
}
function requestAuth(){
  if(NATIVE){
    updateNativeInfo();
    try{NATIVE.requestNotificationPermission()}catch(e){}
  }else if("Notification" in window){
    Notification.requestPermission().then(()=>{if(nshOpen)renderNotifSheet();syncNotifications()});
  }
}
function openAuthSettings(){
  if(NATIVE){try{NATIVE.openNotificationSettings()}catch(e){}}
  else toast("alert","Réglages du navigateur","Autorisez les notifications pour ce site dans les réglages du navigateur.");
}
function openLiveUpdateSettings(){
  if(NATIVE){try{NATIVE.openLiveUpdateSettings()}catch(e){}}
  else toast("alert","Live Updates Android 16","Les Live Updates sont disponibles dans l'application Android ProVia sur Android 16+.");
}
document.addEventListener("click",e=>{
  const act=e.target.closest("[data-nact]");
  if(act){
    if(act.dataset.nact==="ask")requestAuth();
    else if(act.dataset.nact==="settings")openAuthSettings();
    else if(act.dataset.nact==="promotion")openLiveUpdateSettings();
    else if(act.dataset.nact==="dismissperm"){
      S.notif.permDismissed=true;save();renderPermBanner();refreshNotifSettings();
    }else if(act.dataset.nact==="testnotif")testNotification();
    return;
  }
  const chbtn=e.target.closest("[data-setch]");
  if(chbtn){
    const k=chbtn.dataset.setch,ch=chbtn.dataset.ch;
    if(S.notif[k]&&typeof S.notif[k][ch]==="boolean"){
      S.notif[k][ch]=!S.notif[k][ch];save();syncNotifNativeConfig();refreshNotifSettings();
      if(NATIVE){try{NATIVE.vibrate(8)}catch(e){}}
    }
    return;
  }
  const sw=e.target.closest("[data-set]");
  if(sw&&!sw.disabled){toggleSetting(sw.dataset.set)}
});
$("nSet").addEventListener("change",e=>{
  const t=e.target,id=t.id;
  const map={rtime:["reminderTime","19:00"],ntime:["nightlyTime","22:45"],wtime:["weeklyTime","20:30"],qstart:["quietStart","23:00"],qend:["quietEnd","07:00"]};
  if(map[id]){
    const v=/^\d{2}:\d{2}$/.test(t.value||"")?t.value:map[id][1];
    S.notif[map[id][0]]=v;save();syncNotifications();
  }
});
window.__onNativePermission=function(granted){
  if(granted)S.notif.permDismissed=false;
  save();
  updateNativeInfo();
  if(nshOpen)renderNotifSheet();
  renderBell();syncNotifications();syncTimerNative();
  if(granted)toast("bell","Notifications mfe3lin","Ghadi twsslek l-rappels w l-bilans dyal ProVia.");
  else toast("alert","Ma tfe3lch","T9dar tfe3lhom men b3d f les réglages.");
};
window.__nativeTimerChanged=function(){
  const ch=reconcileNativeTimer();
  updateNativeInfo();
  if(ch){renderClock();updateAll();checkRecords(Date.now())}
  refreshNotifSettings();
  syncTimerNative();
};
window.__openNotifCenter=function(){openNotif("hist")};
