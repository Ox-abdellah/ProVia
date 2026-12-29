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
  document.querySelectorAll("[data-palette-btn]").forEach(b=>{
    const id=b.dataset.paletteBtn;
    const pressed=id==="auto"?paletteAuto:(!paletteAuto&&id===currentPalette());
    b.setAttribute("aria-pressed",String(pressed));
  });
}
function applyPalette(p,opts){
  opts=opts||{};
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
