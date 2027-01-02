/* ProVia - onboarding.js */
"use strict";
/* ================= Prénom, guide & parcours d'entrée ================= */
const onboardEl=$("onboard"),obPanel=$("obPanel");
const nameModal=$("nameModal"),nameInput=$("nameInput");
const guideModal=$("guideModal"),guideBody=$("guideBody");
function normalizeName(v){return String(v||"").replace(/\s+/g," ").trim().slice(0,30)}
function syncNativeName(){if(NATIVE){try{NATIVE.setName(S.name||"")}catch(e){}}}
function updateGreeting(){
  const g=$("greet");if(g)g.textContent=S.name?"Bonjour, "+S.name:"";
  const av=$("menuAvatar");if(av)av.textContent=S.name?S.name.charAt(0).toUpperCase():"?";
  const mh=$("menuHello");if(mh)mh.textContent=S.name?"Bonjour, "+S.name:"Configurer mon prénom";
}
function setFirstName(raw,opts){
  opts=opts||{};const n=normalizeName(raw);if(!n)return false;
  const changed=n!==S.name;
  S.name=n;S.onboarded=true;save();
  syncNativeName();updateGreeting();renderBell();
  if(changed){
    syncNotifications();
    if(evomOpen)renderEvo();
    if(nshOpen)renderNotifSheet();
    if(bakOpen)renderBackupSheet();
  }
  if(opts.toast!==false)toast("user","Smitek tsjjlat",(S.name?"Salam "+S.name+" ! ":"Salam ! ")+"Rappels w bilans wlaw 3la ism dyalek.",{type:"success"});
  return true;
}
function openNameEdit(){
  nameInput.value=S.name||"";nameInput.classList.remove("err");
  nameModal.classList.add("on");updateLock();
  setTimeout(()=>{try{nameInput.focus()}catch(e){}},380);
}
function closeNameEdit(){nameModal.classList.remove("on");updateLock();}
$("nameCancel").onclick=closeNameEdit;
$("nameSave").onclick=()=>{
  const n=normalizeName(nameInput.value);
  if(!n){nameInput.classList.remove("err");void nameInput.offsetWidth;nameInput.classList.add("err");nameInput.focus();return}
  setFirstName(n,{toast:false});closeNameEdit();
  toast("user","Smitek tsjjlat",(S.name?"Salam "+S.name+" ! ":"Salam ! ")+"Rappels w bilans wlaw 3la ism dyalek.",{type:"success"});
};
nameModal.addEventListener("click",e=>{if(e.target===nameModal)closeNameEdit()});
nameInput.addEventListener("input",()=>nameInput.classList.remove("err"));
nameInput.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("nameSave").click()}});

/* ---- Illustrations SVG du guide (chrono, objectif, session, courbe) ---- */
function guideIllo(kind){
  if(kind==="target")return`<svg viewBox="0 0 82 62" role="img" aria-label="Objectif quotidien réglable"><circle cx="41" cy="31" r="23" fill="none" stroke="var(--line)" stroke-width="5"/><circle class="gs-goal-fill" cx="41" cy="31" r="23" fill="none" stroke="var(--acc)" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 41 31)"/><circle cx="41" cy="31" r="13" fill="none" stroke="var(--acc2)" stroke-width="3"/><circle cx="41" cy="31" r="4.5" fill="var(--acc)"/><path d="M41 3v7M41 52v7M13 31h7M62 31h7" stroke="var(--mute)" stroke-width="2" stroke-linecap="round"/></svg>`;
  if(kind==="session")return`<svg viewBox="0 0 82 62" role="img" aria-label="Chrono : lancer, pause puis cumul"><path d="M9 9l8 4.5-8 4.5z" fill="var(--acc)"/><rect x="23" y="10" width="52" height="7" rx="3.5" fill="var(--line)"/><rect class="gs2-fill gs2-f1" x="23" y="10" width="52" height="7" rx="3.5" fill="var(--acc)"/><rect x="9" y="29" width="3" height="9" rx="1.2" fill="var(--acc2)"/><rect x="14" y="29" width="3" height="9" rx="1.2" fill="var(--acc2)"/><rect x="23" y="30" width="52" height="7" rx="3.5" fill="var(--line)"/><rect class="gs2-fill gs2-f2" x="23" y="30" width="52" height="7" rx="3.5" fill="var(--acc2)"/><path d="M8 51l4 4 7-8" fill="none" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="23" y="50" width="52" height="7" rx="3.5" fill="var(--line)"/><rect class="gs2-fill gs2-f3" x="23" y="50" width="52" height="7" rx="3.5" fill="var(--ok)"/></svg>`;
  return`<svg viewBox="0 0 82 62" role="img" aria-label="Courbe de progression vers l'objectif"><path d="M9 51h66M9 51V8" stroke="var(--line)" stroke-width="2" stroke-linecap="round"/><path d="M11 39h62" stroke="var(--ok)" stroke-width="1.4" stroke-dasharray="4 4" opacity=".8"/><path d="M11 51C22 50 26 40 35 43 44 46 50 31 63 27L70 51Z" fill="color-mix(in srgb,var(--acc) 14%,transparent)"/><path class="pen" d="M11 48C22 47 26 35 35 38 44 41 50 25 67 17" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" pathLength="180" stroke-dasharray="180"/><circle class="gs3-dot" cx="67" cy="17" r="4.2" fill="var(--ok)" stroke="var(--bg)" stroke-width="1.6"/></svg>`;
}
function guideStepHtml(num,illo,title,text){
  return`<div class="guide-step"><span class="gs-ill">${guideIllo(illo)}</span><div class="gs-txt"><b><i>${num}</i>${title}</b><p>${text}</p></div></div>`;
}
function guideCardsHtml(){
  return`<div class="guide-steps">
    ${guideStepHtml(1,"target","L-hadaf dyalek","Bda b "+esc(fmtDur(GOAL))+" f nhar. Machi 3ou9ouba : beddlo mli tbghi.")}
    ${guideStepHtml(2,"session","Ch3el, pause, kmmel","Ch3el chrono, dir pause mli tsali, w kmmel. Koulchi kayt7seb bo7do.")}
    ${guideStepHtml(3,"curve","Chouf l-progression","L-courbe katwrek 3la koul nhar. Records w rappels kayjiw f l-wa9t.")}
  </div>`;
}
function guideWelcomeHtml(buttonHtml){
  const nm=normalizeName(S.name);
  return`<span class="wkicker">MARHBA BIK</span>
    <h2>${nm?"Merhba bik, "+esc(nm)+" !":"Merhba bik !"}</h2>
    <p class="gw-sub">Chwiya b chwiya. ProVia kay7seb w kayfekkrek, nta ghir bda.</p>
    <div class="gw-hero">
      <div class="gw-copy"><b>Chrono dyalek kaydour</b><span>L-objectif f nhar kay3mar, w l-wa9t m7fou9.</span></div>
      <div class="gw-ill"><svg viewBox="0 0 120 86" role="img" aria-label="Chronomètre qui tourne et objectif du jour qui se remplit"><circle cx="40" cy="50" r="27" fill="none" stroke="var(--line)" stroke-width="6"/><circle class="gw-fill" cx="40" cy="50" r="27" fill="none" stroke="var(--ok)" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 40 50)"/><circle cx="40" cy="50" r="19" fill="color-mix(in srgb,var(--acc) 10%,transparent)"/><g class="gw-hand"><path d="M40 50V30" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><path d="M40 50h11" stroke="var(--acc)" stroke-width="2.5" stroke-linecap="round"/></g><circle cx="40" cy="50" r="3.4" fill="var(--acc)"/><path d="M34 14h12M40 14v9" stroke="var(--mute)" stroke-width="3" stroke-linecap="round"/><circle cx="94" cy="38" r="15" fill="none" stroke="var(--line)" stroke-width="4"/><circle class="gw-goal-arc" cx="94" cy="38" r="15" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 94 38)"/><circle class="gw-goal-dot" cx="94" cy="38" r="5" fill="var(--acc)"/><text x="94" y="70" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${esc(fmtDur(GOAL))}</text></svg></div>
    </div>
    ${guideCardsHtml()}
    <p class="gw-tip">Yallah ${nm?esc(nm)+", ":""}bda b chwiya daba. Koulchi kayb9a 3la telephone dyalek.</p>
    ${buttonHtml||""}`;
}
function renderGuideModal(){
  guideBody.innerHTML=`<div class="guide-welcome">${guideWelcomeHtml(`<button class="btn" id="guideOk">Yallah nbda !</button>`)}</div>`;
}
function openGuide(){renderGuideModal();guideModal.classList.add("on");updateLock();const sh=guideModal.querySelector(".sheet");if(sh)sh.scrollTop=0;}
function closeGuide(){guideModal.classList.remove("on");updateLock();}
$("guideClose").onclick=closeGuide;
guideBody.addEventListener("click",e=>{if(e.target.closest("#guideOk"))closeGuide()});
guideModal.addEventListener("click",e=>{if(e.target===guideModal)closeGuide()});

/* ---- Parcours d'entrée au premier lancement ---- */
let entryStep="choice",entryBusy=false,entryImportPending=false,entryNotice={msg:"",err:false},entryTgDraft=null,entryGoalDraft="";
function entryTg(){if(!entryTgDraft)entryTgDraft={token:S.backup.telegram.token||"",chatId:S.backup.telegram.chatId||""};return entryTgDraft;}
function setEntryNotice(msg,err){
  entryNotice={msg:msg||"",err:!!err};
  const em=$("enMsg");
  if(em){em.textContent=entryNotice.msg;em.classList.toggle("err",entryNotice.err)}
}
function renderEntry(step){
  entryStep=step||entryStep;
  if(!obPanel)return;
  const dis=entryBusy?" disabled":"";
  if(entryStep==="existing"){
    const d=entryTg();
    obPanel.innerHTML=`
      <div class="entry-top"><button class="ob-back" type="button" data-entry="choice"${dis}>${svg("left",14)} Retour</button></div>
      <img class="wlogo" src="icon.png" alt="ProVia" width="64" height="64">
      <span class="wkicker">Données existantes</span>
      <h2>Retrouve ta progression</h2>
      <p>Choisis comment restaurer ta dernière sauvegarde ProVia. Tes données locales actuelles seront remplacées par celles de la sauvegarde.</p>
      <div class="restore-box">
        <h3>${svg("send",16)} Depuis Telegram</h3>
        <div id="enTgHelp" class="bak-helpbox" hidden><b>Configurer ton bot Telegram</b><ol><li>Ouvre <b>@BotFather</b>, envoie <code>/newbot</code> et copie le jeton.</li><li>Ouvre la discussion avec ton bot et envoie <code>/start</code>.</li><li>Colle le jeton ici : ProVia détecte automatiquement ta discussion, sans Chat ID à saisir.</li><li>La restauration cherche le dernier fichier ProVia dans les messages récents, le message épinglé et le dernier fichier connu.</li></ol></div>
        <div class="bak-field">
          <label for="enTgToken">Jeton du bot</label>
          <div class="tg-field-row">
            <input id="enTgToken" name="telegramToken" type="password" autocomplete="off" placeholder="123456789:AA…" value="${esc(d.token)}">
            <button class="helpbtn" type="button" data-entry="tgHelp" aria-label="Aide Telegram" aria-expanded="false">${svg("help",16)}</button>
          </div>
        </div>
        <input id="enTgChat" name="telegramChat" type="hidden" value="${esc(d.chatId)}">
        <div class="tg-detected">
          <div class="txt"><b>${d.chatId?"Discussion détectée":"Discussion automatique"}</b><span>${d.chatId?esc(d.chatId):"Colle le jeton puis appuie sur Détecter : ProVia trouve ta discussion toute seule."}</span></div>
          <button class="bakbtn small" id="enTgDetect" type="button" data-entry="enTgDetect"${dis}>${entryBusy?"Recherche…":"Détecter"}</button>
        </div>
        <div class="obrow"><button class="btn" id="enTgRestore" type="button" data-entry="enTgRestore"${dis}>${svg("send",15)} ${entryBusy?"Recherche…":"Restaurer la dernière sauvegarde"}</button></div>
      </div>
      <div class="or">ou</div>
      <div class="tg-field-row">
        <button class="entry-choice" type="button" data-entry="enLocal"${dis}><span class="ec-ic">${svg("upload",18)}</span><span><b>Choisir un fichier local</b><small>Sélectionne un fichier ProVia-sauvegarde-….json présent sur cet appareil.</small></span></button>
        <button class="helpbtn" type="button" data-entry="enLocalHelp" aria-label="Aide fichier local" aria-expanded="false">${svg("help",16)}</button>
      </div>
      <div id="enLocalHelp" class="bak-helpbox" hidden><b>Comment utiliser le fichier local ?</b><ol><li>Dans Telegram, ouvre le fichier <code>ProVia-sauvegarde-….json</code>, télécharge-le ou enregistre-le sur ton téléphone.</li><li>Reviens ici, appuie sur <b>Choisir un fichier local</b> puis sélectionne ce fichier <code>.json</code>.</li><li>ProVia vérifie la sauvegarde et restaure ta progression. Tu peux aussi copier le fichier depuis un autre appareil ou une clé USB.</li></ol></div>
      <div class="entry-msg${entryNotice.err?" err":""}" id="enMsg" role="status" aria-live="polite">${esc(entryNotice.msg)}</div>
      <small class="wfoot">Ta sauvegarde Telegram se trouve dans la discussion de ton bot. Tu pourras aussi configurer la sauvegarde automatique plus tard dans le menu ⋮.</small>`;
    return;
  }
  if(entryStep==="new"){
    const val=entryGoalDraft===""?"":esc(entryGoalDraft);
    obPanel.innerHTML=`
      <div class="entry-top"><button class="ob-back" type="button" data-entry="choice"${dis}>${svg("left",14)} Retour</button></div>
      <img class="wlogo" src="icon.png" alt="ProVia" width="64" height="64">
      <span class="wkicker">Nouveau départ</span>
      <h2>Bienvenue sur ProVia</h2>
      <p>Dis-nous comment t'appeler et choisis ton objectif quotidien de départ. Tu pourras le modifier librement à tout moment.</p>
      <form id="obForm" novalidate>
        <div class="obfield"><label for="obName">Ton prénom</label><input class="obinput" id="obName" name="firstName" maxlength="30" autocomplete="given-name" placeholder="Ex. Yassine" value="${esc(S.name||"")}"></div>
        <div class="obfield"><label>Ton objectif quotidien</label>
          <div class="goalpick" id="obGoals" role="group" aria-label="Choisir un objectif quotidien"></div>
          <div class="obcustom"><input id="obGoal" name="dailyGoal" type="number" step="0.5" min="0.5" max="16" inputmode="decimal" placeholder="Ex. 4" value="${val}" aria-label="Objectif quotidien en heures"><span>heures par jour</span></div>
          <small class="obhint" id="obGoalHint">Aucune valeur n'est imposée : sélectionne une proposition ou saisis ton propre objectif (0,5 à 16 h).</small>
        </div>
        ${PVQ.html()}
        <button class="btn" id="obSubmit" type="submit"${dis}>Kemmel</button>
        <button class="btn ghost" id="obSkip" type="submit"${dis}>Skip daba</button>
      </form>
      <div class="entry-msg${entryNotice.err?" err":""}" id="enMsg" role="status" aria-live="polite">${esc(entryNotice.msg)}</div>
      <small class="wfoot" id="obHint">Ton prénom et tes données restent sur cet appareil. Tu pourras modifier ton prénom dans le menu ⋮.</small>`;
    const pick=$("obGoals"),gIn=$("obGoal");
    if(pick){
      pick.innerHTML=[1,2,3,4,6,8].map(h=>`<button type="button" data-og="${h}" class="${String(entryGoalDraft)===String(h)?"on":""}">${h} h</button>`).join("");
    }
    return;
  }
  if(entryStep==="guide"){
    obPanel.innerHTML=`
      <img class="wlogo" src="icon.png" alt="ProVia" width="64" height="64">
      <div class="guide-welcome">${guideWelcomeHtml(`<button class="btn" id="obGuideDone" type="button" data-entry="guideDone">Yallah nbda !</button>`)}</div>
      <small class="wfoot">Tu pourras revoir cet écran via ⋮ &gt; Guide d'utilisation et modifier ton prénom via ton profil.</small>`;
    return;
  }
  if(entryStep==="existing"||entryStep==="new"||entryStep==="guide")return;
  entryStep="choice";
  entryNotice={msg:"",err:false};
  obPanel.innerHTML=`
    <img class="wlogo" src="icon.png" alt="ProVia" width="64" height="64">
    <span class="wkicker">Bienvenue</span>
    <h2>Bienvenue sur ProVia</h2>
    <p>Avant de commencer, dis-nous si tu découvres ProVia ou si tu possèdes déjà une sauvegarde à retrouver.</p>
    <div class="entry-choices">
      <button class="entry-choice primary" type="button" data-entry="new"><span class="ec-ic">${svg("sparkles",19)}</span><span><b>Je suis nouveau</b><small>Créer mon espace, choisir mon prénom et mon objectif.</small></span><span class="mchev">${svg("right",16)}</span></button>
      <button class="entry-choice" type="button" data-entry="existing"><span class="ec-ic">${svg("refresh",18)}</span><span><b>J'ai déjà des données</b><small>Restaurer depuis Telegram ou un fichier local.</small></span><span class="mchev">${svg("right",16)}</span></button>
    </div>
    <small class="wfoot">ProVia fonctionne sans compte. Tes données restent sur cet appareil, et la sauvegarde reste sous ton contrôle.</small>`;
}
function showEntryRequired(){
  if(S.entryStage==="guide"&&S.name){S.entryDone=true;S.entryStage="done";S.guideSeen=true;save();return}
  entryStep="choice";
  if(entryStep==="guide"){entryGoalDraft=S.goal;}
  entryBusy=false;entryImportPending=false;
  renderEntry(entryStep);
  onboardEl.classList.add("on");updateLock();
}
function closeEntryOverlay(){
  onboardEl.classList.remove("on");updateLock();
  entryBusy=false;entryImportPending=false;entryStep="choice";entryNotice={msg:"",err:false};
}
function finishNewProfile(name,goal,skip){
  S.name=name;S.goal=goal;GOAL=S.goal*36e5;S.onboarded=true;S.entryDone=true;S.entryStage="done";S.guideSeen=true;save();
  if(window.PVQ)PVQ.ask();
  syncNativeName();updateGreeting();renderBell();
  try{rebuildActive()}catch(e){}
  try{renderClock()}catch(e){}
  syncTimerNative();syncNotifications();
  closeEntryOverlay();
  PVQ.done(skip);
}
function completeEntryRestore(){
  S.entryDone=true;S.entryStage="done";S.onboarded=true;S.guideSeen=true;save();
  closeEntryOverlay();
  toast("check","Mrhba bik men jdid","Rje3ti l-progression dyalek 3la had l-appareil.",{type:"success"});
  setTimeout(()=>maybeAutoBackup(),1600);
}
function handleEntryRestoreText(text){
  try{
    const obj=parseBackupPayload(text);
    entryBusy=false;entryImportPending=false;
    applyBackupObject(obj,"entry");
    completeEntryRestore();
    return true;
  }catch(e){
    entryBusy=false;entryImportPending=false;
    setEntryNotice((e&&e.message)||"Sauvegarde illisible.",true);
    renderEntry(entryStep==="guide"?"choice":"existing");
    return false;
  }
}
function onEntryLocalPicked(text,err){
  entryImportPending=false;entryBusy=false;
  if(!text){
    if(err&&err!=="cancel")setEntryNotice(String(err),true);
    renderEntry(entryStep==="guide"?"choice":"existing");
    return;
  }
  handleEntryRestoreText(text);
}
async function entryTelegramRestore(){
  if(entryBusy)return;
  const d=entryTg();
  const token=String(d.token||"").trim(),chat=String(d.chatId||"").trim();
  if(!token){setEntryNotice("Colle d'abord le jeton du bot fourni par @BotFather.",true);renderEntry("existing");return;}
  entryBusy=true;setEntryNotice(chat?"Recherche du dernier fichier de sauvegarde Telegram…":"Détection automatique de ta discussion Telegram…",false);renderEntry("existing");
  try{
    const usedChat=tgChatOk(chat)?chat:await telegramDetectChat(token);
    entryTgDraft.chatId=usedChat;
    S.backup.telegram.token=token;S.backup.telegram.chatId=usedChat;save();
    setEntryNotice("Recherche du dernier fichier de sauvegarde Telegram…",false);renderEntry("existing");
    const got=await telegramFetchLatest(token,usedChat);
    const obj=parseBackupPayload(got.json);
    S.backup.telegram.lastFileId=got.fileId||S.backup.telegram.lastFileId||"";
    S.backup.telegram.lastMessageId=got.messageId||S.backup.telegram.lastMessageId||0;
    S.backup.telegram.lastError="";
    applyBackupObject(obj,"telegram");
    completeEntryRestore();
  }catch(e){
    entryBusy=false;setEntryNotice((e&&e.message)||"Restauration Telegram impossible.",true);renderEntry("existing");
  }
}
async function entryTelegramDetect(){
  if(entryBusy)return;
  const d=entryTg();const token=String(d.token||"").trim();
  if(!token){setEntryNotice("Colle d'abord le jeton du bot fourni par @BotFather.",true);renderEntry("existing");return;}
  entryBusy=true;setEntryNotice("Recherche de la discussion la plus récente…",false);renderEntry("existing");
  try{
    const chatId=await telegramDetectChat(token);
    entryTgDraft.chatId=chatId;entryBusy=false;
    setEntryNotice("Discussion détectée : "+chatId+". Appuie sur Restaurer.",false);renderEntry("existing");
    const el=$("enTgChat");if(el)el.value=chatId;
  }catch(e){
    entryBusy=false;setEntryNotice((e&&e.message)||"Aucune discussion trouvée.",true);renderEntry("existing");
  }
}
onboardEl.addEventListener("click",e=>{
  const preset=e.target.closest("[data-og]");
  if(preset&&!entryBusy){
    entryGoalDraft=preset.dataset.og;
    const gIn=$("obGoal");if(gIn){gIn.value=entryGoalDraft;gIn.classList.remove("err");}
    obPanel.querySelectorAll("[data-og]").forEach(b=>b.classList.toggle("on",b===preset));
    setEntryNotice("",false);
    return;
  }
  const btn=e.target.closest("[data-entry]");if(!btn)return;
  const act=btn.dataset.entry;
  if(act==="choice"){if(entryBusy)return;entryTgDraft=null;entryGoalDraft="";setEntryNotice("",false);renderEntry("choice");return;}
  if(act==="new"){entryGoalDraft="";setEntryNotice("",false);renderEntry("new");setTimeout(()=>{try{$("obName").focus()}catch(e){}},220);return;}
  if(act==="existing"){entryTgDraft=null;setEntryNotice("",false);renderEntry("existing");return;}
  if(act==="tgHelp"){const h=$("enTgHelp");if(h){h.hidden=!h.hidden;btn.setAttribute("aria-expanded",String(!h.hidden))}return;}
  if(act==="enLocalHelp"){const h=$("enLocalHelp");if(h){h.hidden=!h.hidden;btn.setAttribute("aria-expanded",String(!h.hidden))}return;}
  if(act==="enTgDetect"){entryTelegramDetect();return;}
  if(act==="enTgRestore"){entryTelegramRestore();return;}
  if(act==="enLocal"){entryImportPending=true;entryBusy=true;setEntryNotice("Ouverture du sélecteur de fichier…",false);renderEntry("existing");pickLocalFile(true);return;}
  if(act==="guideDone"||e.target.closest("#obGuideDone")){
    S.guideSeen=true;S.entryDone=true;S.entryStage="done";S.onboarded=true;save();
    closeEntryOverlay();
    toast("check",(S.name?"Mrhba bik "+S.name+" !":"Mrhba bik !"),"L-objectif jahez : "+fmtDur(GOAL)+" f nhar. Bda mnin bghiti.",{type:"success"});
    return;
  }
});
obPanel.addEventListener("input",e=>{
  const t=e.target;
  if(t.id==="enTgToken"||t.id==="enTgChat"){
    const d=entryTg();if(t.id==="enTgToken")d.token=t.value.trim();else d.chatId=t.value.trim();
    return;
  }
  if(t.id==="obName"){t.classList.remove("err");setEntryNotice("",false);return;}
  if(t.id==="obGoal"){
    entryGoalDraft=t.value.trim();t.classList.remove("err");
    obPanel.querySelectorAll("[data-og]").forEach(b=>b.classList.toggle("on",String(b.dataset.og)===String(entryGoalDraft)));
    setEntryNotice("",false);
  }
});
obPanel.addEventListener("submit",e=>{
  if(e.target.id!=="obForm")return;
  e.preventDefault();if(entryBusy)return;
  const nmEl=$("obName"),gEl=$("obGoal");
  const n=normalizeName(nmEl&&nmEl.value);
  const raw=parseFloat(String(gEl&&gEl.value||"").replace(",","."));
  if(!n){if(nmEl){nmEl.classList.remove("err");void nmEl.offsetWidth;nmEl.classList.add("err");nmEl.focus()}setEntryNotice("Indique ton prénom pour continuer.",true);return;}
  if(!isFinite(raw)||raw<0.5||raw>16){
    if(gEl){gEl.classList.remove("err");void gEl.offsetWidth;gEl.classList.add("err");gEl.focus()}
    setEntryNotice("Choisis un objectif entre 0,5 h et 16 h par jour.",true);return;
  }
  const goal=Math.min(16,Math.max(.5,Math.round(raw*2)/2));
  setEntryNotice("",false);
  finishNewProfile(n,goal,!!e.submitter&&e.submitter.id==="obSkip");
});
window.addEventListener("keydown",e=>{if(e.key==="Enter"&&entryStep==="guide"&&onboardEl.classList.contains("on")){e.preventDefault();const b=$("obGuideDone");if(b)b.click();}});
