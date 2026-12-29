/* ProVia - main.js */
"use strict";
/* ================= Boucle & cycle de vie ================= */
let lastMin=-1,lastDay=key(Date.now());
function tick(force){
  const now=Date.now();renderClock();
  if(S.since)checkRecords(now);
  const mn=Math.floor(now/6e4);
  if(mn!==lastMin||force){lastMin=mn;updateAll()}
  const k=key(now);
  if(k!==lastDay){lastDay=k;save();updateAll();syncNotifications();renderClock()}
  checkSummaries(now);
  maybeAutoBackup(now);
}
function onResumeUI(){
  inForeground=true;maybeAutoPaletteAfterBackground();lastMin=-1;lastDay=key(Date.now());
  updateNativeInfo();
  pullNativeBackupState();
  syncBackupNativeConfig();
  armBrowserBackupTimer();
  const ch=reconcileNativeTimer();
  tick(true);syncNotifications();
  if(ch)checkRecords(Date.now());
  if(nshOpen)renderNotifSheet();
  if(evomOpen)renderEvo();
  if(bakOpen)renderBackupSheet();
  maybeAutoBackup();
}
window.__setForeground=function(fg){
  inForeground=!!fg;
  if(fg)onResumeUI();
  else{notePaletteBackground();syncNotifications()}
};
window.__onNativeResume=function(){onResumeUI()};
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){inForeground=false;notePaletteBackground();syncNotifications()}
  else onResumeUI();
});
/* ================= Démarrage ================= */
(function init(){
  const n0=new Date();
  const p=getPane(n0.getFullYear(),n0.getMonth());
  activePane=p;
  ensureSlots(p);              // mois précédent / actuel / suivant déjà montés et remplis
  centerTrack();
  setViewportHeight();
  animateBars(p);
  updateAll();
  updateNativeInfo();
  pullNativeBackupState();
  syncBackupNativeConfig();
  armBrowserBackupTimer();
  $("aboutVer").textContent="Version "+APP_VERSION;
  updateGreeting();
  syncNativeName();
  if(NATIVE&&nativeInfo){
    const k=key(Date.now());
    if(nativeInfo.lastNightly===k)S.flags["nb"+k]=1;
    if(nativeInfo.lastWeekly===k)S.flags["wb"+k]=1;
  }
  renderBell();
  const ch=reconcileNativeTimer();
  syncNotifications();
  tick(true);
  if(ch)checkRecords(Date.now());
  if(!S.entryDone)showEntryRequired();
  setTimeout(()=>maybeAutoBackup(),4200);
  setInterval(()=>tick(false),1000);
  setTimeout(()=>{armed=true;renderClock()},400);
  slots.forEach((_,i)=>setTimeout(()=>{ready[i]=true;renderClock()},550+i*110));
})();
