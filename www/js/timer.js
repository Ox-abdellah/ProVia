/* ProVia - timer.js */
"use strict";
/* ================= Chronomètre ================= */
const CIRC=2*Math.PI*88,arc=$("arc");
arc.style.strokeDasharray=CIRC;arc.style.strokeDashoffset=CIRC;
$("ticks").innerHTML=Array.from({length:60},(_,i)=>`<line class="tk" x1="110" y1="4" x2="110" y2="${i%5?9:13}" stroke-width="${i%5?1.4:2.4}" transform="rotate(${i*6} 110 110)"/>`).join("");
const ticks=[...$("ticks").children];
const dg='<span class="dg"></span>';
$("clock").innerHTML=dg+dg+'<span class="cl">:</span>'+dg+dg+'<span class="sec"><span class="cl">:</span>'+dg+dg+'</span>';
const slots=[...$("clock").querySelectorAll(".dg")],ready=slots.map(()=>false);
function setDigit(el,v){
  if(el.dataset.v===v)return;
  const first=el.dataset.v===undefined,olds=[...el.children];
  const n=document.createElement("span");n.textContent=v;el.dataset.v=v;el.appendChild(n);
  if(first)return;
  if(prefersReduced()){olds.forEach(x=>x.remove());return}
  const o={duration:560,easing:"cubic-bezier(.22,1,.36,1)",fill:"both"};
  olds.forEach(x=>x.animate([{transform:"translateY(0)",opacity:1},{transform:"translateY(-80%)",opacity:0}],o).onfinish=()=>x.remove());
  n.animate([{transform:"translateY(80%)",opacity:0},{transform:"translateY(0)",opacity:1}],o);
}
const go=$("go");
go.onclick=()=>{
  if(!NATIVE){try{if("Notification" in window&&Notification.permission==="default")Notification.requestPermission()}catch(e){}}
  const now=Date.now();
  if(S.since){
    addSpan(S.since,now);S.since=null;S.timerOn=true;save();
    renderClock();updateAll();checkRecords(now);syncNotifications();
  }else{
    S.since=now;S.timerOn=true;save();
    renderClock();updateAll();syncNotifications();
  }
};
let armed=false,lastIc="",lastArcKey="";
let lastTickOn=-1,lastTickT1=-1,lastTickT2=-1,lastRun=null,lastState="",lastGol="",lastGoCls="",lastArcPct=null;
/* Ne touche que les 3 traits qui changent réellement (au lieu de parcourir les 60 chaque seconde). */
function paintTicks(run,sec){
  const on=run?sec:-1,t1=run?(sec+59)%60:-1,t2=run?(sec+58)%60:-1;
  if(lastTickOn!==on){if(lastTickOn>=0)ticks[lastTickOn].classList.remove("on");if(on>=0)ticks[on].classList.add("on");lastTickOn=on}
  if(lastTickT1!==t1){if(lastTickT1>=0)ticks[lastTickT1].classList.remove("t1");if(t1>=0)ticks[t1].classList.add("t1");lastTickT1=t1}
  if(lastTickT2!==t2){if(lastTickT2>=0)ticks[lastTickT2].classList.remove("t2");if(t2>=0)ticks[t2].classList.add("t2");lastTickT2=t2}
}
function renderClock(){
  const now=Date.now(),t=dayTotal(key(now),now),s=Math.floor(t/1e3);
  const v=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].flatMap(n=>pad(n).split(""));
  slots.forEach((el,i)=>setDigit(el,ready[i]?v[i]:"0"));
  const p=Math.min(1,t/GOAL),run=!!S.since,sec=s%60;
  // L'anneau (stroke-dashoffset, repeinture SVG) n'est mis à jour qu'à la minute ou au changement d'état,
  // au lieu de relancer une transition de 1,8 s chaque seconde (source de saccades pendant les autres animations).
  const arcKey=(run?"r":"p")+"|"+Math.floor(t/6e4)+"|"+(t>=GOAL?"f":"");
  if(armed&&arcKey!==lastArcKey){lastArcKey=arcKey;arc.style.strokeDashoffset=CIRC*(1-p);arc.classList.toggle("full",t>=GOAL)}
  paintTicks(run,sec);
  if(lastRun!==run){
    lastRun=run;
    $("clock").classList.toggle("run",run);
    $("stw").classList.toggle("run-on",run);
  }
  const st=(run?"En cours":"En pause")+" · "+Math.round(p*100)+" %";
  if(st!==lastState){lastState=st;$("state").textContent=st}
  const gl=run?"Pause":(t>0?"Reprendre":"Démarrer");
  if(gl!==lastGol){lastGol=gl;$("gol").textContent=gl}
  const ic=run?"pause":"play";if(ic!==lastIc){lastIc=ic;$("goic").innerHTML=svg(ic,18)}
  const cls="btn"+(run?" run":"");if(cls!==lastGoCls){lastGoCls=cls;go.className=cls}
}
