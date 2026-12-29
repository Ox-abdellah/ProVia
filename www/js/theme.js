/* ProVia - theme.js */
"use strict";
/* ================= Thème ================= */
const root=document.documentElement;
const isDark=()=>root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;
try{const t=localStorage.getItem("prod_theme");if(t==="dark"||t==="light")root.dataset.theme=t}catch(e){}
const PALETTES={
  terracotta:{name:"Terracotta",light:"#FBF6EE",dark:"#1F1915"},
  foret:{name:"Forêt",light:"#F4F7F0",dark:"#141C17"},
  ocean:{name:"Océan",light:"#F3F7FB",dark:"#121B24"},
  prune:{name:"Prune",light:"#F8F3FA",dark:"#1B1520"},
  sauge:{name:"Sauge",light:"#F2F6EF",dark:"#121A15"},
  sable:{name:"Sable",light:"#F8F2E8",dark:"#1B1711"},
  lavande:{name:"Lavande",light:"#F6F3FA",dark:"#17131E"},
  ardoise:{name:"Ardoise",light:"#F0F4F8",dark:"#121920"}
};
const PALETTE_IDS=Object.keys(PALETTES);
const isPaletteId=p=>typeof p==="string"&&Object.prototype.hasOwnProperty.call(PALETTES,p);
let paletteAuto=false,paletteBgSince=0;
function pickAutoPalette(exclude){
  const pool=PALETTE_IDS.filter(p=>p!==exclude);
  const arr=pool.length?pool:PALETTE_IDS;
  return arr[Math.floor(Math.random()*arr.length)]||"terracotta";
}
function currentPalette(){const p=root.dataset.palette;return isPaletteId(p)?p:"terracotta"}
function paletteBg(p,dark){const x=PALETTES[p]||PALETTES.terracotta;return dark?x.dark:x.light}
try{
  const p=localStorage.getItem("prod_palette");
  if(p==="auto"){
    paletteAuto=true;
    let chosen=root.dataset.palette;
    if(!isPaletteId(chosen)){
      chosen=pickAutoPalette(localStorage.getItem("prod_auto_palette"));
      try{localStorage.setItem("prod_auto_palette",chosen)}catch(e){}
    }
    root.dataset.palette=chosen;
  }else{
    paletteAuto=false;
    root.dataset.palette=isPaletteId(p)?p:"terracotta";
  }
}catch(e){
  paletteAuto=false;
  if(!isPaletteId(root.dataset.palette))root.dataset.palette="terracotta";
}
function notePaletteBackground(){
  if(paletteAuto&&!paletteBgSince)paletteBgSince=Date.now();
}
function maybeAutoPaletteAfterBackground(){
  if(!paletteAuto){paletteBgSince=0;return}
  if(!paletteBgSince)return;
  const elapsed=Date.now()-paletteBgSince;
  paletteBgSince=0;
  if(elapsed>60000)applyPalette(pickAutoPalette(currentPalette()),{auto:true});
}
function applyNativeTheme(dark){
  if(dark===undefined)dark=isDark();
  if(NATIVE){try{NATIVE.setTheme(dark)}catch(e){}}
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",paletteBg(currentPalette(),dark));
}
function themeUI(dark){
  if(dark===undefined)dark=isDark();
  const tv=$("themeVal"),sw=$("themeSw"),mi=$("miTheme");
  const pname=(PALETTES[currentPalette()]||PALETTES.terracotta).name;
  if(tv)tv.textContent=(dark?"Sombre":"Clair")+" · "+(paletteAuto?"Auto · "+pname:pname);
  if(sw)sw.setAttribute("aria-checked",String(dark));
  if(mi)mi.setAttribute("aria-checked",String(dark));
  const mic=mi&&mi.querySelector(".mic");
  if(mic){
    const icon=dark?"sun":"moon";
    if(mic.dataset.themeIcon!==icon){mic.innerHTML=svg(icon,18);mic.dataset.themeIcon=icon}
  }
  const pr=$("palRange");
  if(pr){
    const mix=paletteAuto?null:readMix();
    pr.value=mix!==null?mix:PALETTE_IDS.indexOf(currentPalette())*100;
    $("palName").textContent=paletteAuto?"Auto · "+pname:mix!==null&&mix%100?"Mélange":pname;
    $("palAuto").setAttribute("aria-checked",String(paletteAuto));
  }
  document.querySelectorAll("[data-palette-btn]").forEach(b=>{
    const id=b.dataset.paletteBtn;
    const pressed=id==="auto"?paletteAuto:(!paletteAuto&&id===currentPalette());
    b.setAttribute("aria-pressed",String(pressed));
  });
}
function applyPalette(p,opts){
  opts=opts||{};
  clearMix();
  if(opts.auto){
    if(!isPaletteId(p))p=pickAutoPalette(currentPalette());
    paletteAuto=true;
    paletteBgSince=0;
    try{localStorage.setItem("prod_palette","auto");localStorage.setItem("prod_auto_palette",p)}catch(e){}
  }else{
    if(!isPaletteId(p))p="terracotta";
    paletteAuto=false;
    paletteBgSince=0;
    try{localStorage.setItem("prod_palette",p)}catch(e){}
  }
  if(p===currentPalette()){themeUI();applyNativeTheme();return}
  const reduce=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
  const commit=()=>{
    root.dataset.palette=p;
    themeUI();applyNativeTheme();
  };
  if(!reduce&&typeof document.startViewTransition==="function"){
    try{document.startViewTransition(commit);return}catch(e){}
  }
  if(!reduce){root.classList.add("theme-fading");setTimeout(()=>root.classList.remove("theme-fading"),520)}
  commit();
}
/* Fondu fluide jour/nuit : capture d'écran View Transitions sur le compositeur (aucune rafale de repeintures),
   avec repli CSS doux pour les WebView plus anciennes. */
function commitTheme(dark,t){
  root.dataset.theme=t;
  themeUI(dark);
  try{localStorage.setItem("prod_theme",t)}catch(e){}
  applyNativeTheme(dark);
}
let themeAnimating=false,themeFadeTimer=0,themeGuard=0;
function toggleTheme(){
  const dark=!isDark(),t=dark?"dark":"light";
  const reduce=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
  clearTimeout(themeFadeTimer);
  root.classList.remove("theme-fading");
  if(!reduce&&typeof document.startViewTransition==="function"&&!themeAnimating){
    try{
      let done=false;
      const finish=()=>{if(done)return;done=true;themeAnimating=false;clearTimeout(themeGuard);};
      themeAnimating=true;
      const vt=document.startViewTransition(()=>{commitTheme(dark,t)});
      themeGuard=setTimeout(finish,950);
      if(vt&&vt.finished&&vt.finished.then)vt.finished.then(finish,finish);else finish();
      return;
    }catch(e){themeAnimating=false;}
  }
  if(!reduce){root.classList.add("theme-fading");themeFadeTimer=setTimeout(()=>root.classList.remove("theme-fading"),520);}
  commitTheme(dark,t);
}
document.querySelectorAll("[data-palette-btn]").forEach(b=>{
  b.addEventListener("click",()=>{
    const id=b.dataset.paletteBtn;
    if(id==="auto")applyPalette(pickAutoPalette(currentPalette()),{auto:true});
    else applyPalette(id);
    if(NATIVE){try{NATIVE.vibrate(8)}catch(e){}}
  });
});
let mixRaf=0;
$("palRange").addEventListener("input",()=>{
  root.classList.add("mixing");paletteAuto=false;
  if(!mixRaf)mixRaf=requestAnimationFrame(()=>{mixRaf=0;applyMix(+$("palRange").value)});
});
$("palRange").addEventListener("change",e=>{
  const v=+e.target.value;cancelAnimationFrame(mixRaf);mixRaf=0;applyMix(v);
  try{localStorage.setItem("prod_mix",v);localStorage.setItem("prod_palette",PALETTE_IDS[Math.round(v/100)])}catch(_){}
  root.classList.remove("mixing");themeUI();applyNativeTheme();
});
$("palAuto").addEventListener("click",()=>{
  if(paletteAuto)applyPalette(currentPalette());else applyPalette(pickAutoPalette(currentPalette()),{auto:true});
});
$("miTheme").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleTheme()}});
themeUI();applyNativeTheme();

/* ================= Mode concentration (DND automatique, natif Android) ================= */
function focusState(){
  const i=nativeInfo||{};
  const access=!!i.focusAccessGranted;
  const enabled=!!i.focusEnabled;
  return {access,enabled,on:enabled&&access,applied:!!i.focusApplied,pending:!!i.focusPending};
}
function renderFocusUI(){
  const mi=$("miFocus");if(!mi)return;
  if(!NATIVE){mi.hidden=true;return}
  mi.hidden=false;
  const st=focusState(),sw=$("focusSw"),val=$("focusVal");
  if(sw)sw.setAttribute("aria-checked",String(st.on));
  mi.setAttribute("aria-checked",String(st.on));
  if(val)val.textContent=st.on?"Activé":(st.access?"Désactivé":"Autorisation requise");
}
function toggleFocusMode(){
  if(!NATIVE)return;
  const st=focusState();
  try{NATIVE.setFocusMode(!st.on)}catch(e){}
  setTimeout(()=>{if(NATIVE)updateNativeInfo()},180);
}
if($("miFocus")){
  $("miFocus").addEventListener("click",()=>{
    toggleFocusMode();
    if(NATIVE){try{NATIVE.vibrate(8)}catch(e){}}
  });
  $("miFocus").addEventListener("keydown",e=>{
    if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleFocusMode();}
  });
}
window.__nativeFocusChanged=function(){updateNativeInfo();renderFocusUI();};

/* Mélange continu entre les 8 palettes (0..700). */
const MIX_VARS=["--bg","--card","--ink","--mute","--acc","--acc2","--line","--ok","--ok2"];
function readMix(){try{const v=localStorage.getItem("prod_mix");return v===null?null:+v}catch(e){return null}}
function clearMix(){MIX_VARS.forEach(n=>root.style.removeProperty(n));try{localStorage.removeItem("prod_mix")}catch(e){}}
const mixCache={};
function paletteValues(){ // lues une seule fois par thème clair/sombre
  const k=isDark();if(mixCache[k])return mixCache[k];
  const keep=root.dataset.palette,style=root.getAttribute("style")||"";
  MIX_VARS.forEach(n=>root.style.removeProperty(n));
  const g=document.createElement("canvas").getContext("2d");
  const rgb=c=>{g.fillStyle=c;const x=g.fillStyle;return[1,3,5].map(i=>parseInt(x.substr(i,2),16))};
  mixCache[k]=PALETTE_IDS.map(id=>{root.dataset.palette=id;const c=getComputedStyle(root);return MIX_VARS.map(n=>rgb(c.getPropertyValue(n).trim()))});
  root.dataset.palette=keep;root.setAttribute("style",style);
  return mixCache[k];
}
function applyMix(v){
  const P=paletteValues(),a=Math.min(6,Math.floor(v/100)),t=(v-a*100)/100;
  const near=PALETTE_IDS[Math.round(v/100)];if(root.dataset.palette!==near)root.dataset.palette=near;
  MIX_VARS.forEach((n,i)=>root.style.setProperty(n,"rgb("+P[a][i].map((x,c)=>Math.round(x+(P[a+1][i][c]-x)*t))+")"));
}
const restoreMix=()=>{const v=readMix();if(v!==null&&!paletteAuto){applyMix(v);themeUI()}};
new MutationObserver(restoreMix).observe(root,{attributeFilter:["data-theme"]});
restoreMix();
