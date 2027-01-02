/* ProVia - goals.js : programme de révision */
"use strict";
(function(){
const SUB=[["PC",29,0,"#2563EB"],["Maths",17,0,"#E11D48"],["SVT",12,0,"#059669"],["Anglais",10,0,"#7C3AED"],["Philo",4,0,"#D97706"]];
const MS=864e5,U=s=>s>2?"Unité":"Leçon";
const day=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const start=i=>{const d=new Date(P().start+"T00:00");d.setDate(d.getDate()+7*i);return d};
const NW=()=>P().q.length,wk=t=>Math.max(0,Math.min(NW()-1,Math.floor((t-start(0))/(7*MS))));
/* Ramadan : semaines allégées de moitié */
const RAM=[["2027-02-08","2027-03-10"],["2028-01-28","2028-02-27"]];
const W=w=>{const m=day(new Date(+start(w)+3*MS));return RAM.some(r=>m>=r[0]&&m<r[1])?.5:1};
const sum=a=>a.reduce((x,y)=>x+y,0);
let tab=0,week=0,edit=false;
function P(){
  let p=S.plan;
  if(p&&p.v===2)Object.assign(p,{v:3,start:"2027-01-04",end:"2027-04-18",set:true});
  if(!p||p.v!==3){
    const t=new Date();t.setDate(t.getDate()-(t.getDay()+6)%7);
    p=S.plan={v:3,exam:"2027-06-01",end:"2027-05-01",start:day(t),set:false,subs:SUB.map(x=>[x[1],0]),q:[],L:SUB.map(()=>[])};
    build();
  }
  return p;
}
function build(){
  const p=S.plan,n=Math.max(1,Math.ceil((new Date(p.end+"T00:00")-start(0))/(7*MS)));
  p.q=Array.from({length:n},()=>SUB.map(()=>0));SUB.forEach((_,s)=>rebalance(s,-1));
}
const R=s=>P().subs[s][0]-P().subs[s][1];
const cum=(s,w)=>Math.min(R(s),sum(P().q.slice(0,w+1).map(r=>r[s])));
const les=(s,i)=>P().L[s][i]||[0,0,0];
const full=l=>l[0]&&l[1];
const pct=s=>{let h=0;for(let i=0;i<R(s);i++)h+=les(s,i)[0]+les(s,i)[1];return Math.round((P().subs[s][1]+h/2)/P().subs[s][0]*100)||0};
const late=(s,w)=>{let n=0;for(let i=0;i<cum(s,w-1);i++)if(!full(les(s,i)))n++;return n};
function rebalance(s,w){
  const q=P().q,rest=Math.max(0,R(s)-cum(s,w));
  let tot=0,c=0,prev=0;
  for(let j=w+1;j<q.length;j++)tot+=W(j);
  if(!tot){q[q.length-1][s]+=rest;return}
  for(let j=w+1;j<q.length;j++){c+=W(j);const t=Math.min(rest,Math.floor(rest*c/tot+s*.18));q[j][s]=t-prev;prev=t}
}
function lessons(w){
  const now=wk(Date.now());let h="";
  SUB.forEach((x,s)=>{
    const from=cum(s,w-1),to=cum(s,w);
    for(let i=w===now?0:from;i<to;i++){
      const l=les(s,i);
      if(i<from&&full(l)&&!(l[2]>=+start(w)))continue;
      h+=`<div class="gl-les${full(l)?" done":""}" style="--c:${x[3]}"><span><b>${x[0]}</b><small>${U(s)} ${P().subs[s][1]+i+1}${i<from?' <em>reportée</em>':""}</small></span>${["Compris","Exercices"].map((t,k)=>`<button type="button" class="${l[k]?"on":""}" aria-pressed="${!!l[k]}" data-a="tick" data-s="${s}" data-i="${i}" data-k="${k}">${l[k]?"✓ ":""}${t}</button>`).join("")}</div>`;
    }
  });
  return h||'<p class="gl-note">Rien à faire cette semaine. Profites-en pour réviser.</p>';
}
const rings=()=>`<div class="gl-rings">${SUB.map((x,s)=>{const n=late(s,wk(Date.now()));return `<div style="--c:${x[3]}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/><circle class="v" cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${pct(s)} 100"/><text x="20" y="23">${pct(s)}%</text></svg><small>${x[0]}</small>${n?`<i>${n}</i>`:""}</div>`}).join("")}</div>`;
const exam=()=>Math.max(0,Math.ceil((new Date(P().exam+"T08:00")-Date.now())/MS));
const count=()=>`<div class="gl-count"><b>${exam()}</b><span>jours avant l'examen national</span></div>`;

const card=document.createElement("section");card.className="card gl-home";$("monthViewport").before(card);
const ov=document.createElement("div");ov.className="overlay gl-full";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-label","Mon programme");
ov.innerHTML=`<div class="sheet"><div class="gl-head"><h2>Mon programme</h2><button class="iconbtn" type="button" data-a="close" aria-label="Fermer">${svg("x",18)}</button></div><div id="glTop"></div><div class="tabs gl-tabs"><i class="wk-ind" aria-hidden="true"></i><button type="button" class="on" data-a="tab" data-v="0">Semaine</button><button type="button" data-a="tab" data-v="1">Mois</button></div><div id="glBody"></div></div>`;
document.body.appendChild(ov);
const tabs=ov.querySelector(".tabs"),sheet=ov.firstElementChild;
function slide(){const b=tabs.querySelectorAll("button")[tab],i=tabs.querySelector(".wk-ind");i.style.setProperty("--tx",b.offsetLeft+"px");i.style.width=b.offsetWidth+"px"}
const step=(a,s,val,label)=>`<span class="gl-step"><button type="button" data-a="${a}" data-s="${s}" data-v="-1" aria-label="Moins ${label}">−</button><em>${val}</em><button type="button" data-a="${a}" data-s="${s}" data-v="1" aria-label="Plus ${label}">+</button></span>`;
function weekView(){
  const now=wk(Date.now()),f=d=>d.getDate()+" "+MONTHS[d.getMonth()].toLowerCase();
  let h=`<div class="gl-nav"><button class="iconbtn" type="button" data-a="nav" data-v="-1" aria-label="Semaine précédente">${svg("left")}</button><div><b>Semaine ${week+1}</b><small>${f(start(week))} au ${f(new Date(+start(week)+6*MS))}</small></div><button class="iconbtn" type="button" data-a="nav" data-v="1" aria-label="Semaine suivante">${svg("right")}</button></div>
  ${week!==now?'<button type="button" class="gl-today" data-a="now">Revenir à la semaine en cours</button>':""}${lessons(week)}
  <button type="button" class="btn ghost gl-edit" data-a="edit">${svg("edit",17)} ${edit?"Terminer":"Ajuster mon programme"}</button>`;
  if(edit)h+=`<div class="gl-panel"><h3>Leçons en semaine ${week+1}</h3><p class="gl-note">Les semaines suivantes se recalculent toutes seules.</p>${SUB.map((x,s)=>`<div><b>${x[0]}</b>${step("q",s,P().q[week][s],x[0])}</div>`).join("")}
  <h3>Total des leçons</h3>${SUB.map((x,s)=>`<div><b>${x[0]}</b>${step("total",s,P().subs[s][0],x[0])}</div>`).join("")}
  <h3>Déjà faites avant le programme</h3>${SUB.map((x,s)=>`<div><b>${x[0]}</b>${step("base",s,P().subs[s][1],x[0])}</div>`).join("")}
  <div><b>Date de l'examen</b><input type="date" id="glExam" value="${esc(P().exam)}"></div><div><b>Finir les cours le</b><input type="date" id="glEnd" value="${esc(P().end)}"></div><button type="button" class="btn ghost" data-a="wiz">عاود الأسئلة</button></div>`;
  return h;
}
function monthView(){
  const ms=[...new Set(P().q.map((_,w)=>new Date(+start(w)+6*MS).getMonth()))];
  return ms.map(m=>{
    let n=0,d=0;
    SUB.forEach((_,s)=>{for(let w=0;w<NW();w++)if(new Date(+start(w)+6*MS).getMonth()===m)for(let i=cum(s,w-1);i<cum(s,w);i++){n++;d+=(les(s,i)[0]+les(s,i)[1])/2}});
    return `<div class="gl-month"><div><b>${MONTHS[m]}</b><span>${d} / ${n} leçons</span></div><div class="gl-bar"><i style="width:${n?d/n*100:0}%"></i></div></div>`;
  }).join("");
}
function render(){
  card.innerHTML=`<button type="button" class="gl-open" data-a="open"><b>Mon programme</b>${svg("right",18)}</button>${count()}${rings()}${P().skip?'<button type="button" class="btn ghost" data-a="wiz">عمر المعلومات ديالك</button>':""}`;
  if(!ov.classList.contains("on"))return;
  $("glTop").innerHTML=count()+rings();
  $("glBody").innerHTML=tab?monthView():weekView();
}
const close=()=>{ov.classList.remove("on","anim");updateLock()};
function click(e){
  const b=e.target.closest("[data-a]");if(!b)return;
  const p=P(),a=b.dataset.a,v=+b.dataset.v,s=+b.dataset.s;
  if(a==="wiz"){close();return openWiz()}
  if(a==="open"){week=wk(Date.now());tab=0;edit=false;ov.classList.add("on","anim");updateLock();render();sheet.scrollTop=0;tabs.querySelectorAll("button").forEach((x,i)=>x.classList.toggle("on",!i));slide();if(typeof dragSeg==="function")dragSeg(tabs);return}
  ov.classList.remove("anim");
  if(a==="close")return close();
  if(a==="tab"){tab=v;tabs.querySelectorAll("button").forEach((x,i)=>x.classList.toggle("on",i===v));slide()}
  if(a==="nav")week=Math.max(0,Math.min(NW()-1,week+v));
  if(a==="now")week=wk(Date.now());
  if(a==="edit")edit=!edit;
  if(a==="tick"){
    const i=+b.dataset.i,L=p.L[s];while(L.length<=i)L.push([0,0,0]);
    L[i][+b.dataset.k]^=1;L[i][2]=full(L[i])?Date.now():0;
    if(NATIVE)try{NATIVE.vibrate(8)}catch(err){}
  }
  if(a==="q"){p.q[week][s]=Math.max(0,Math.min(R(s)-cum(s,week-1),p.q[week][s]+v));rebalance(s,week)}
  if(a==="total"||a==="base"){
    const u=p.subs[s],j=a==="total"?0:1;u[j]=Math.max(0,Math.min(99,u[j]+v));
    u[0]=Math.max(u[0],1);u[1]=Math.min(u[1],u[0]);rebalance(s,wk(Date.now())-1);
  }
  save();render();widget();if(a!=="tab")syncNotifications();
}
card.addEventListener("click",click);
ov.addEventListener("click",click);
ov.addEventListener("change",e=>{if(e.target.id==="glEnd"&&e.target.value>day(new Date())){P().end=e.target.value;const old=P().q.slice(0,wk(Date.now()));build();old.forEach((r,i)=>{if(i<NW())P().q[i]=r});SUB.forEach((_,s)=>rebalance(s,wk(Date.now())-1));save();render();widget()}
  if(e.target.id==="glExam"&&e.target.value){P().exam=e.target.value;save();render();widget()}});

/* Questions du premier lancement */
const AR=["الفيزياء والكيمياء","الرياضيات","علوم الحياة والأرض","الإنجليزية","الفلسفة"];
const ENDS=[["2027-03-31","آخر مارس"],["2027-04-30","آخر أبريل"],["2027-05-20","20 ماي"]];
const wz=document.createElement("div");wz.className="overlay gl-full gl-wiz";wz.dir="rtl";document.body.appendChild(wz);
let st=0,ans;
function openWiz(){
  const p=P();st=0;ans={end:p.end,done:SUB.map((_,s)=>p.subs[s][1]+p.L[s].filter(full).length)};
  wz.classList.add("on");updateLock();wizard();
}
function wizard(){
  const n=SUB.length;let h;
  if(st<n){const u=st>2?"وحدة":"درس",t=P().subs[st][0];
    h=`<h2 style="--c:${SUB[st][3]}">${AR[st]}</h2><p>شحال من ${u} حافظ دابا؟ (المجموع ${t})</p><b class="wz-n" id="wzN">${ans.done[st]}</b><input type="range" id="wzR" min="0" max="${t}" value="${ans.done[st]}" style="accent-color:${SUB[st][3]}">`}
  else if(st===n)h=`<h2>إمتى بغيتي تسالي الدروس؟</h2><p>رمضان غادي يكون مخفف بالنص.</p>${ENDS.map(e=>`<button type="button" class="wz-c${ans.end===e[0]?" on":""}" data-end="${e[0]}">${e[1]}</button>`).join("")}<p>ولا اختار تاريخ:</p><input type="date" id="wzD" min="${day(new Date(Date.now()+14*MS))}" max="${P().exam}" value="${ans.end}">`;
  else{const now=wk(Date.now());h=`<h2>البرنامج ديالك واجد 🎯</h2><p>هاد الأسبوع:</p>${SUB.map((x,s)=>`<div class="wz-c"><b>${x[0]}</b> : ${P().q[now][s]} ${s>2?"Unité":"Leçon"}</div>`).join("")}<p>${NW()-now} أسبوع باش تسالي.</p>`}
  wz.innerHTML=`<div class="sheet"><div class="gl-bar"><i style="width:${(st+1)/(n+2)*100}%"></i></div><div class="wz-step">${h}</div><div class="wz-nav">${st?'<button type="button" class="btn ghost" data-w="back">رجع</button>':""}<button type="button" class="btn" data-w="next">${st>n?"يالله نبداو":"التالي"}</button></div>${st>n?"":'<button type="button" class="gl-today" data-w="skip">دوز، نعمر من بعد</button>'}</div>`;
}
function endWiz(){wz.classList.remove("on");updateLock();save();render();widget();syncNotifications()}
wz.addEventListener("input",e=>{if(e.target.id==="wzR"){ans.done[st]=+e.target.value;$("wzN").textContent=e.target.value}if(e.target.id==="wzD"&&e.target.value)ans.end=e.target.value});
wz.addEventListener("click",e=>{
  const b=e.target.closest("[data-w],[data-end]");if(!b)return;
  if(b.dataset.end){ans.end=b.dataset.end;return wizard()}
  const a=b.dataset.w,p=P(),n=SUB.length;
  if(a==="skip"){p.set=p.skip=true;return endWiz()}
  if(a==="back"){st--;return wizard()}
  if(st===n){
    const t=new Date();t.setDate(t.getDate()-(t.getDay()+6)%7);
    Object.assign(p,{start:day(t),end:ans.end,subs:p.subs.map((u,s)=>[u[0],ans.done[s]]),L:SUB.map(()=>[])});build();
  }
  if(st>n){p.set=true;p.skip=false;return endWiz()}
  st++;wizard();
});
setInterval(()=>{if(!P().set&&S.entryDone&&!$("onboard").classList.contains("on")&&!wz.classList.contains("on"))openWiz()},700);

/* Notifications : l'essentiel seulement + alertes du programme */
if(!S.notif.essential)Object.assign(S.notif,{essential:true,plan:true,milestones:false,records:false,nightly:false,weekly:true,quietEnabled:true});
function alertPlan(){
  const now=new Date();
  for(let d=0;d<15;d++){
    const at=+new Date(now.getFullYear(),now.getMonth(),now.getDate()+d,18);
    if(at<=+now+5000||![1,4].includes(new Date(at).getDay()))continue;
    const l=SUB.map((x,s)=>[x[0],late(s,wk(at))]).filter(x=>x[1]);
    if(!l.length)continue;
    const danger=sum(l.map(x=>x[1]))>=5;
    return{id:104,channel:"reminders",kind:"plan",at,title:danger?"Attention, ton programme est en danger":"Des leçons sont en retard",body:l.map(x=>x[0]+" : "+x[1]).join(", ")};
  }
}
const sync=window.syncNotifications;
window.syncNotifications=function(){
  sync();sysCancelAlarm(104);
  const a=S.notif.enabled&&S.notif.plan&&alertPlan();
  if(a){scheduled.push(a);sysScheduleAlarm(a)}
};
const settings=window.renderNotifSettings;
window.renderNotifSettings=function(){
  settings();
  const r=document.createElement("div");r.className="set";
  r.innerHTML=`<div class="set-ic">${svg("target",18)}</div><div class="txt"><b>Alertes du programme</b><span>Lundi et jeudi, seulement en cas de retard.</span></div><button type="button" class="sw" role="switch" aria-label="Alertes du programme" aria-checked="${!!S.notif.plan}"></button>`;
  r.querySelector(".sw").onclick=e=>{e.stopPropagation();toggleSetting("plan");e.currentTarget.setAttribute("aria-checked",String(S.notif.plan))};
  $("nSet").prepend(r);
};
window.addEventListener("keydown",e=>{
  if(!ov.classList.contains("on")||!["Escape","ArrowLeft","ArrowRight"].includes(e.key))return;
  e.stopImmediatePropagation();if(e.key==="Escape")close();
},true);
const back=window.__onAndroidBack;
window.__onAndroidBack=()=>{if(wz.classList.contains("on")){if(st){st--;wizard()}return true}if(ov.classList.contains("on")){close();return true}return back?back():false};
let sent;
function widget(){
  if(!NATIVE||!NATIVE.setStudy)return;
  const p=P(),ops=JSON.parse(NATIVE.takeStudyOps()||"[]");
  ops.forEach(o=>{const L=p.L[o.s];while(L.length<=o.i)L.push([0,0,0]);L[o.i][o.k]=o.v;L[o.i][2]=full(L[o.i])?o.t:0});
  if(ops.length){save();render()}
  const css=getComputedStyle(document.documentElement),c={};
  ["bg","card","ink","mute","acc"].forEach(k=>c[k]=css.getPropertyValue("--"+k).trim());
  const items=[];
  SUB.forEach((x,s)=>{for(let w=0;w<NW();w++)for(let i=cum(s,w-1);i<cum(s,w);i++){const l=les(s,i);items.push({s,i,w,u:l[0],e:l[1],ts:l[2],n:x[0],num:p.subs[s][1]+i+1,t:U(s),col:x[3]})}});
  const j=JSON.stringify({start:+start(0),exam:+new Date(p.exam+"T08:00"),c,items});
  if(j!==sent){sent=j;NATIVE.setStudy(j)}
}
let timer;
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(widget,300)}).observe(document.documentElement,{attributes:true});
const resume=window.__onNativeResume;
window.__onNativeResume=()=>{if(resume)resume();widget();render()};
document.addEventListener("visibilitychange",widget);
window.addEventListener("pv-plan",()=>{render();widget()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});
render();widget();save();syncNotifications();
card.classList.add("intro");setTimeout(()=>card.classList.remove("intro"),1600);
})();
