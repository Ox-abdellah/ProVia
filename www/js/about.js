/* ProVia - about.js */
"use strict";
/* ================= À propos ================= */
const aboutModal=$("aboutModal");
function openAbout(){aboutModal.classList.add("on");updateLock();}
function closeAbout(){aboutModal.classList.remove("on");updateLock();}
$("aboutClose").onclick=closeAbout;
aboutModal.addEventListener("click",e=>{if(e.target===aboutModal)closeAbout()});
const GITHUB_URL="https://github.com/Ox-abdellah";
$("githubLink").onclick=()=>{
  let opened=false;
  if(NATIVE&&typeof NATIVE.openExternal==="function"){
    try{opened=NATIVE.openExternal(GITHUB_URL)!==false;}catch(e){opened=false;}
  }
  if(!opened&&NATIVE&&typeof NATIVE.openUrl==="function"){
    try{opened=NATIVE.openUrl(GITHUB_URL)!==false;}catch(e){opened=false;}
  }
  if(!opened){
    try{
      const w=window.open(GITHUB_URL,"_blank","noopener,noreferrer");
      if(!w){const a=document.createElement("a");a.href=GITHUB_URL;a.target="_blank";a.rel="noopener noreferrer";a.style.display="none";document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),50);}
    }catch(e){toast("alert","GitHub","Impossible d'ouvrir le navigateur. Adresse : "+GITHUB_URL,{type:"error"});return;}
  }
  toast("send","GitHub","Ouverture de github.com/Ox-abdellah dans le navigateur.",{type:"success",action:null,duration:3200});
};

/* ================= Objectif ================= */
const modal=$("modal"),gi=$("gi");
const clampG=v=>Math.min(16,Math.max(.5,Math.round(v*2)/2));
const gv=()=>+String(gi.value).replace(",",".")||S.goal;
function openGoalEdit(){gi.value=S.goal;modal.classList.add("on");updateLock();}
const closeG=()=>{modal.classList.remove("on");updateLock()};
$("gcancel").onclick=closeG;modal.onclick=e=>{if(e.target===modal)closeG()};
$("gm").onclick=()=>gi.value=clampG(gv()-.5);
$("gp").onclick=()=>gi.value=clampG(gv()+.5);
document.querySelectorAll(".pres button").forEach(b=>b.onclick=()=>gi.value=b.dataset.h);
$("gsave").onclick=()=>{
  S.goal=clampG(gv());GOAL=S.goal*36e5;save();closeG();
  rebuildActive();renderClock();checkRecords(Date.now());syncNotifications();
  if(evomOpen)renderEvo();
  toast("target","Objectif mis à jour","Nouvelle cible quotidienne : "+fh(S.goal)+".");
};
