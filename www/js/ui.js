/* ProVia - ui.js */
"use strict";
/* ================= Notifications : coeur ================= */
let immCounter=1000;
const nextImmediateId=()=>100001+((immCounter++)%2000000000);
const TOAST_QUEUE=[];
let toastActive=false,toastHideTimer=0,toastSwipe=null,toastItem=null;
function toastType(icon,opts){
  if(opts&&opts.type)return opts.type;
  if(icon==="trophy")return"record";
  if(icon==="alert"||icon==="x")return"error";
  if(icon==="moon"||icon==="sparkles")return"summary";
  if(icon==="bell"||icon==="clock"||icon==="flame"||icon==="half")return"reminder";
  return"success";
}
function toastActionFor(icon,cat,opts){
  if(opts&&opts.action!==undefined)return opts.action;
  if(opts&&opts.noAction)return null;
  if(icon==="bell"||icon==="clock"||icon==="flame"||cat==="reminders")return{label:"Lance chrono",run:()=>{if(!S.timerOn&&$("go"))$("go").click()}};
  if(icon==="trophy")return{label:"Chouf",run:()=>{if(typeof openNotif==="function")openNotif("hist")}};
  return null;
}
function toast(icon,title,body,opts){
  opts=opts||{};
  const t=String(title||"ProVia").slice(0,35),b=String(body||"").slice(0,90);
  TOAST_QUEUE.push({icon:icon||"bell",title:t,body:b,type:toastType(icon,opts),duration:opts.duration||4600,action:toastActionFor(icon,opts.cat,opts)});
  if(!toastActive)nextToast();
}
function nextToast(){
  const t=$("toast");if(!t)return;
  const item=TOAST_QUEUE.shift();
  if(!item){toastActive=false;toastItem=null;t.classList.remove("on");return}
  toastActive=true;toastItem=item;
  const act=item.action?`<button type="button" class="tact">${esc(item.action.label)}</button>`:"";
  t.dataset.type=item.type;
  t.innerHTML=`<div class="tc"><span class="ti">${svg(item.icon,18)}</span><div class="tx"><b>${esc(item.title)}</b><small>${esc(item.body)}</small></div>${act}<i class="tp" style="animation-duration:${item.duration}ms"></i></div>`;
  const tc=t.querySelector(".tc"),bar=t.querySelector(".tp");
  if(tc)tc.style.transform="";
  if(bar){bar.style.animation="none";void bar.offsetWidth;bar.style.animation="";bar.style.animationDuration=item.duration+"ms"}
  if(t._swipeCleanup){t._swipeCleanup();t._swipeCleanup=null}
  const pointerDown=e=>{
    if(e.target.closest(".tact"))return;
    const startY=e.clientY,startX=e.clientX,start=Date.now();let moved=false;
    toastSwipe={startY,startX,start,moved,card:tc};
    try{t.setPointerCapture(e.pointerId)}catch(err){}
  };
  const pointerMove=e=>{
    if(!toastSwipe||!toastSwipe.card)return;
    const dy=Math.min(0,e.clientY-toastSwipe.startY),dx=e.clientX-toastSwipe.startX;
    if(Math.abs(dy)>6||Math.abs(dx)>6)toastSwipe.moved=true;
    if(dy<0){toastSwipe.card.style.transition="none";toastSwipe.card.style.transform=`translate3d(${dx*.15}px,${dy}px,0)`;toastSwipe.card.style.opacity=String(Math.max(.25,1+dy/140))}
  };
  const pointerUp=e=>{
    const sw=toastSwipe;toastSwipe=null;if(!sw)return;
    const dy=e.clientY-sw.startY,dt=Date.now()-sw.start;
    if(sw.card){sw.card.style.transition=""}
    if(dy<-46||(dy<-18&&dt<260)){dismissToast(true);return}
    if(sw.card){sw.card.style.transform="";sw.card.style.opacity=""}
    if(!sw.moved&&dt<420&&e.type==="pointerup"){
      if(e.target.closest(".tact")){if(item.action)try{item.action.run()}catch(err){}dismissToast();return}
      if(typeof openNotif==="function")openNotif("hist");
      dismissToast();return;
    }
  };
  const cleanup=()=>{t.removeEventListener("pointerdown",pointerDown);t.removeEventListener("pointermove",pointerMove);t.removeEventListener("pointerup",pointerUp);t.removeEventListener("pointercancel",pointerCancel)};
  const pointerCancel=()=>{toastSwipe=null;if(tc){tc.style.transform="";tc.style.opacity=""}};
  t.addEventListener("pointerdown",pointerDown);
  t.addEventListener("pointermove",pointerMove);
  t.addEventListener("pointerup",pointerUp);
  t.addEventListener("pointercancel",pointerCancel);
  t._swipeCleanup=cleanup;
  void t.offsetWidth;t.classList.add("on");
  clearTimeout(toastHideTimer);
  toastHideTimer=setTimeout(()=>dismissToast(),item.duration);
}
function dismissToast(swiped){
  const t=$("toast");if(!t||!toastActive)return;
  clearTimeout(toastHideTimer);
  if(swiped&&t.firstElementChild){const tc=t.firstElementChild;tc.style.transition="transform .2s ease, opacity .2s ease";tc.style.transform="translate3d(0,-130%,0)";tc.style.opacity="0"}
  t.classList.remove("on");
  if(t._swipeCleanup){t._swipeCleanup();t._swipeCleanup=null}
  const delay=swiped?180:260;
  setTimeout(()=>{if(!t.classList.contains("on"))nextToast()},delay);
}
const unreadCount=()=>S.nlog.reduce((n,x)=>n+(x.read?0:1),0);
let lastUnreadCount=null;
function renderBell(){
  (S.nlog||[]).forEach(n=>n.read=true);
  const u=unreadCount(),b=$("badge"),txt=u>9?"9+":String(u);
  if(b){
    b.hidden=u===0;b.textContent=txt;
    if(lastUnreadCount!==null&&u>lastUnreadCount&&!b.hidden){b.classList.remove("pulse");void b.offsetWidth;b.classList.add("pulse");setTimeout(()=>b.classList.remove("pulse"),720)}
  }
  lastUnreadCount=u;
  const sb=$("segBadge");if(sb){sb.hidden=u===0;sb.textContent=txt}
  const mb=$("miNotifBadge");if(mb){mb.hidden=u===0;mb.textContent=txt}
  const ms=$("miNotifSub");if(ms)ms.textContent=S.notif.enabled?(u?u+" non lu"+(u>1?"s":""):"Centre & réglages"):"Notifications en pause";
  const bs=$("miBackupSub");if(bs)bs.textContent=S.backup&&S.backup.lastBackup?"Dernière : "+timeAgo(S.backup.lastBackup):"Telegram & dossier local";
}
