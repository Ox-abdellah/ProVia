/* ProVia - backup.js */
"use strict";
/* ================= Sauvegarde : Telegram, dossier local, planification & reset ================= */
let bakOpen=false;const bakModal=$("bakModal");
const resetModal=$("resetModal");
let backupSyncTimer=0,backupBrowserTimer=0,backupAutoBusy=false,backupAutoAttemptDay="";
let folderDirHandle=null,folderWriteWait=null,folderReadWait=null;
const backupBusy={telegram:false,detect:false,folder:false,restore:false};

function backupModes(){
  const tg=S.backup.telegram,fd=S.backup.folder;
  return{telegram:!!(tg.enabled&&tg.token&&tg.chatId),folder:!!(fd.enabled&&fd.uri)};
}
function anyBackupModeActive(){const m=backupModes();return m.telegram||m.folder;}
function normalizeBackupState(){
  if(!anyBackupModeActive()&&S.backup.schedule.enabled)S.backup.schedule.enabled=false;
}
function backupSnapshot(){
  const copy=JSON.parse(JSON.stringify(S));
  delete copy.backup; // ne jamais embarquer les secrets (jeton bot) ni l'URI locale dans le fichier
  return copy;
}
function makeBackupPayload(){try{reconcileNativeTimer()}catch(e){}return{app:"ProVia",format:1,version:APP_VERSION,exportedAt:new Date().toISOString(),state:backupSnapshot()}}

/* ---- Synchronisation de la configuration et de l'instantané vers Android ---- */
function queueNativeBackupSync(){
  if(typeof NATIVE==="undefined"||!NATIVE||typeof NATIVE.saveBackupConfig!=="function")return;
  clearTimeout(backupSyncTimer);
  backupSyncTimer=setTimeout(()=>{syncBackupNativeConfig();},140);
}
function syncBackupNativeConfig(){
  if(typeof NATIVE==="undefined"||!NATIVE||typeof NATIVE.saveBackupConfig!=="function")return;
  normalizeBackupState();
  const sc=S.backup.schedule,tg=S.backup.telegram,fd=S.backup.folder;
  const cfg={
    schedule:{enabled:!!sc.enabled&&anyBackupModeActive(),mode:sc.mode==="custom"?"custom":"midnight",time:sc.mode==="custom"?sc.time:"00:00"},
    telegram:{enabled:!!tg.enabled,token:tg.token||"",chatId:tg.chatId||""},
    folder:{enabled:!!fd.enabled,uri:fd.uri||""},
    payload:makeBackupPayload()
  };
  try{NATIVE.saveBackupConfig(JSON.stringify(cfg));}catch(e){}
  try{updateNativeInfo();}catch(e){}
}
function pullNativeBackupState(){
  if(typeof NATIVE==="undefined"||!NATIVE)return false;
  try{updateNativeInfo();}catch(e){return false}
  const i=nativeInfo;if(!i)return false;
  let changed=false;
  const ts=Number(i.backupLastTs)||0;
  if(ts>(Number(S.backup.lastBackup)||0)){S.backup.lastBackup=ts;changed=true;}
  const nd=i.backupLastAutoDay?String(i.backupLastAutoDay):"";
  if(nd&&nd>=(S.backup.lastAutoDay||"")){if(nd!==S.backup.lastAutoDay){S.backup.lastAutoDay=nd;changed=true;}}
  if(i.backupTgFileId&&i.backupTgFileId!==S.backup.telegram.lastFileId){S.backup.telegram.lastFileId=String(i.backupTgFileId);changed=true;}
  const nm=Number(i.backupTgMessageId)||0;
  if(nm&&nm!==Number(S.backup.telegram.lastMessageId||0)){S.backup.telegram.lastMessageId=nm;changed=true;}
  const st=i.backupStatus?String(i.backupStatus):"";
  const sts=Number(i.backupStatusTs)||0;
  if(sts>(Number(S.backup.lastNativeStatusTs)||0)){
    S.backup.lastNativeStatusTs=sts;S.backup.nativeStatus=st;changed=true;
  }else if(!st&&S.backup.nativeStatus&&sts>=Number(S.backup.lastNativeStatusTs||0)&&sts>0){
    S.backup.nativeStatus="";changed=true;
  }
  if(changed){try{localStorage.setItem("prod_v1",JSON.stringify(S))}catch(e){}}
  return changed;
}

/* ---- Telegram Bot API ---- */
function tgTokenOk(token){return /^\d+:[A-Za-z0-9_-]{3,}$/.test(String(token||"").trim());}
function tgChatOk(chat){const c=String(chat||"").trim();return /^-?\d+$/.test(c)||/^@[A-Za-z0-9_]{4,}$/.test(c);}
async function tgFetchJson(url,options){
  let r;
  try{r=await fetch(url,options);}catch(e){
    const detail=e&&e.message?" ("+e.name+": "+e.message+")":"";
    throw new Error("Connexion Internet indisponible pour Telegram"+detail+".");
  }
  let data=null,raw="";
  try{raw=await r.text();data=JSON.parse(raw);}catch(e){}
  if(!r.ok||!data||data.ok!==true){
    const desc=data&&data.description?String(data.description):("Erreur Telegram (HTTP "+r.status+(r.statusText?" "+r.statusText:"")+").");
    const err=new Error(desc);err.tgCode=data&&data.error_code;err.httpStatus=r.status;throw err;
  }
  return data.result;
}
async function telegramDownloadText(token,filePath){
  const tk=String(token||"").trim(),fp=String(filePath||"").replace(/^\/+/,"");
  if(!tgTokenOk(tk))throw new Error("Jeton du bot invalide.");
  if(!fp)throw new Error("Chemin du fichier Telegram manquant.");
  if(NATIVE&&typeof NATIVE.telegramDownloadFile==="function"){
    let res=null;
    try{res=NATIVE.telegramDownloadFile(tk,fp);}catch(e){throw new Error("Téléchargement natif impossible : "+((e&&e.message)||e));}
    if(typeof res==="string"){try{res=JSON.parse(res);}catch(e){throw new Error("Réponse native illisible : "+String(res).slice(0,140));}}
    if(!res||typeof res!=="object")throw new Error("Téléchargement natif vide.");
    if(res.ok===true)return String(res.text||"");
    throw new Error(String(res.error||("téléchargement impossible (HTTP "+(res.status||"?")+").")));
  }
  const url="https://api.telegram.org/file/bot"+tk+"/"+fp;
  let r;
  try{r=await fetch(url);}catch(e){
    throw new Error("téléchargement impossible ("+((e&&e.name)||"erreur réseau")+": "+((e&&e.message)||"connexion bloquée")+").");
  }
  if(!r.ok){
    let detail="";
    try{const raw=await r.text();const j=JSON.parse(raw);detail=j&&j.description?String(j.description):raw.slice(0,140);}catch(e){}
    throw new Error("téléchargement impossible (HTTP "+r.status+(r.statusText?" "+r.statusText:"")+(detail?" : "+detail:"")+").");
  }
  return await r.text();
}
function tgUpdateMessage(upd){
  if(!upd||typeof upd!=="object")return null;
  return upd.message||upd.channel_post||upd.edited_message||upd.edited_channel_post||null;
}
async function resolveTelegramChat(token,force){
  const tk=String(token||"").trim();
  if(!tgTokenOk(tk))throw new Error("Jeton du bot invalide. Copie celui fourni par @BotFather.");
  const tg=S.backup.telegram;
  const current=String(tg.chatId||"").trim();
  if(!force&&tgChatOk(current))return current;
  const chat=String(await telegramDetectChat(tk)||"").trim();
  if(!tgChatOk(chat))throw new Error("Aucune discussion Telegram trouvée pour ce bot.");
  tg.chatId=chat;tg.lastError="";
  try{save();syncBackupNativeConfig();}catch(e){}
  return chat;
}
async function telegramDetectChat(token){
  const tk=String(token||"").trim();
  if(!tgTokenOk(tk))throw new Error("Jeton du bot invalide. Copie celui fourni par @BotFather.");
  const url="https://api.telegram.org/bot"+tk+"/getUpdates?limit=100&allowed_updates="+encodeURIComponent(JSON.stringify(["message","channel_post","edited_message"]));
  const res=await tgFetchJson(url,{method:"GET"});
  let best=null;
  for(const upd of Array.isArray(res)?res:[]){
    const m=tgUpdateMessage(upd);if(!m||!m.chat)continue;
    const date=Number(m.date||0)*1000||Number(upd.update_id||0);
    if(!best||date>best.date)best={date,chat:String(m.chat.id)};
  }
  if(!best)throw new Error("Aucune discussion trouvée. Ouvre ton bot dans Telegram, envoie-lui /start puis réessaie.");
  return best.chat;
}
function tgChatMatches(chat,chatId){
  const wanted=String(chatId||"").trim();if(!wanted)return true;
  if(!chat)return false;
  if(String(chat.id)===wanted)return true;
  if(wanted.charAt(0)==="@"&&chat.username&&("@"+chat.username).toLowerCase()===wanted.toLowerCase())return true;
  return false;
}
function tgDocCandidate(msg,source){
  if(!msg||!msg.document)return null;
  const doc=msg.document,name=String(doc.file_name||""),mime=String(doc.mime_type||""),cap=String(msg.caption||"");
  const looksJson=/json/i.test(mime)||/\.json$/i.test(name);
  const looksProvia=/^provia/i.test(name)||/provia/i.test(cap);
  if(!(looksJson&&looksProvia))return null;
  return{fileId:String(doc.file_id||""),dateMs:Number(msg.date||0)*1000,messageId:Number(msg.message_id||0),filename:name,source:source||"update"};
}
async function telegramFetchLatest(token,chatId){
  const tk=String(token||"").trim();
  if(!tgTokenOk(tk))throw new Error("Jeton du bot invalide. Copie celui fourni par @BotFather.");
  let chat=String(chatId||"").trim();
  if(!tgChatOk(chat))chat=await resolveTelegramChat(tk,true);
  if(NATIVE)pullNativeBackupState();
  const candidates=[];
  let updatesError="";
  try{
    const url="https://api.telegram.org/bot"+tk+"/getUpdates?limit=100&allowed_updates="+encodeURIComponent(JSON.stringify(["message","channel_post","edited_message","edited_channel_post"]));
    const ups=await tgFetchJson(url,{method:"GET"});
    for(const upd of Array.isArray(ups)?ups:[]){
      const m=tgUpdateMessage(upd);if(!m||!tgChatMatches(m.chat,chat))continue;
      const c=tgDocCandidate(m,"update");if(c&&c.fileId)candidates.push(c);
    }
  }catch(e){
    updatesError=String((e&&e.message)||"");
    if(!updatesError||updatesError.indexOf("Connexion Internet")>=0)throw e;
  }
  try{
    const info=await tgFetchJson("https://api.telegram.org/bot"+tk+"/getChat?chat_id="+encodeURIComponent(chat),{method:"GET"});
    const pm=info&&info.pinned_message;
    if(pm){const c=tgDocCandidate(pm,"pinned");if(c&&c.fileId)candidates.push(c);}
  }catch(e){}
  if(S.backup.telegram.lastFileId){
    const dt=Number(S.backup.telegram.lastSync||S.backup.lastBackup||0);
    candidates.push({fileId:S.backup.telegram.lastFileId,dateMs:dt||1,messageId:Number(S.backup.telegram.lastMessageId||0),filename:"",source:"connu"});
  }
  if(NATIVE&&nativeInfo&&nativeInfo.backupTgFileId){
    candidates.push({fileId:String(nativeInfo.backupTgFileId),dateMs:Number(nativeInfo.backupLastTs||0)||1,messageId:Number(nativeInfo.backupTgMessageId||0),filename:"",source:"connu"});
  }
  const valid=[],seen=new Set();
  for(const c of candidates){if(c&&c.fileId&&!seen.has(c.fileId)){seen.add(c.fileId);valid.push(c)}}
  if(!valid.length){
    let msg="Aucun fichier de sauvegarde ProVia trouvé dans cette discussion Telegram. Envoie ou renvoie le dernier fichier ProVia-sauvegarde-….json au bot (ou épingle-le), puis réessaie.";
    if(/webhook/i.test(updatesError))msg+=" Le bot a un webhook actif : supprime-le pour permettre à ProVia de lire les messages récents.";
    throw new Error(msg);
  }
  valid.sort((a,b)=>(b.dateMs-a.dateMs)||(b.messageId-a.messageId));
  // On lit tous les fichiers et on garde celui exporté le plus récemment (pas la date du message).
  let lastError="",best=null;const all={};
  for(const c of valid){
    try{
      const file=await tgFetchJson("https://api.telegram.org/bot"+tk+"/getFile?file_id="+encodeURIComponent(c.fileId),{method:"GET"});
      const filePath=file&&file.file_path?String(file.file_path):"";
      if(!filePath)throw new Error("chemin du fichier indisponible.");
      const text=await telegramDownloadText(tk,filePath);
      const obj=parseBackupPayload(text),st=obj.state||obj;
      if(!st.data||typeof st.data!=="object")throw new Error("ce fichier ne contient pas de données ProVia.");
      for(const k in st.data){const v=Number(st.data[k]);if(v>(all[k]||0))all[k]=v;}
      const at=Date.parse(obj.exportedAt)||c.dateMs||0;
      if(!best||at>best.at)best={at,json:text,fileId:c.fileId,messageId:c.messageId,filePath,filename:c.filename,chatId:chat,source:c.source};
    }catch(e){lastError=String((e&&e.message)||"");}
  }
  if(best){ // fusion : aucun jour présent dans un fichier ou sur l'appareil n'est perdu
    const o=JSON.parse(best.json),st=o.state||o;
    for(const k in S.data)if(S.data[k]>(all[k]||0))all[k]=S.data[k];
    st.data=all;best.json=JSON.stringify(o);
    best.last=Object.keys(all).sort().pop()||"";return best;
  }
  throw new Error("Sauvegarde trouvée mais illisible."+(lastError?" Détail : "+lastError:""));
}
async function telegramPinMessage(token,chatId,messageId){
  if(!messageId)return false;
  let timer=0;
  try{
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    if(ctrl)timer=setTimeout(()=>{try{ctrl.abort()}catch(e){}},6000);
    await tgFetchJson("https://api.telegram.org/bot"+String(token||"").trim()+"/pinChatMessage?chat_id="+encodeURIComponent(chatId)+"&message_id="+encodeURIComponent(messageId)+"&disable_notification=true",{method:"POST",signal:ctrl?ctrl.signal:undefined});
    return true;
  }catch(e){return false;}
  finally{if(timer)clearTimeout(timer);}
}
async function telegramSendBackup(jsonString,token,chatId,day){
  const form=new FormData();
  form.append("chat_id",chatId);
  form.append("caption","ProVia — sauvegarde du "+day);
  const filename="ProVia-sauvegarde-"+day+".json";
  try{form.append("document",new Blob([jsonString],{type:"application/json"}),filename);}
  catch(e){form.append("document",jsonString,filename);}
  const res=await tgFetchJson("https://api.telegram.org/bot"+token+"/sendDocument",{method:"POST",body:form});
  const msg=res&&typeof res==="object"?res:{};
  const doc=msg.document&&typeof msg.document==="object"?msg.document:{};
  const messageId=Number(msg.message_id||0);
  if(messageId)await telegramPinMessage(token,chatId,messageId);
  return{fileId:String(doc.file_id||""),messageId};
}
async function telegramBackup(opts){
  opts=opts||{};
  const tg=S.backup.telegram;
  const token=String(tg.token||"").trim();
  let chat=String(tg.chatId||"").trim();
  if(!tgTokenOk(token)){
    tg.lastError="Jeton du bot invalide. Copie celui fourni par @BotFather.";
    if(!opts.silent)toast("alert","Telegram",tg.lastError);
    return false;
  }
  if(backupBusy.telegram||backupBusy.detect)return false;
  backupBusy.telegram=true;tg.lastError="";
  if(!opts.silent)renderBackupSheetIfOpen();
  try{
    if(!tgChatOk(chat))chat=await resolveTelegramChat(token,true);
    const day=key(Date.now());
    const res=await telegramSendBackup(JSON.stringify(makeBackupPayload()),token,chat,day);
    const now=Date.now();
    if(res.fileId)tg.lastFileId=res.fileId;
    if(res.messageId)tg.lastMessageId=res.messageId;
    tg.chatId=chat;tg.lastSync=now;tg.lastError="";
    S.backup.lastBackup=now;S.backup.lastDaily=day;
    if(opts.scheduled)S.backup.lastAutoDay=day;
    save();
    if(!opts.silent)toast("send","Sauvegarde Telegram","Ta progression a été envoyée dans ta discussion Telegram.");
    renderBell();return true;
  }catch(e){
    tg.lastError=(e&&e.message)||"Envoi Telegram impossible.";
    if(!opts.silent)toast("alert","Telegram",tg.lastError);
    return false;
  }finally{
    backupBusy.telegram=false;syncBackupNativeConfig();renderBackupSheetIfOpen();
  }
}
async function telegramRestore(opts){
  opts=opts||{};
  const tg=S.backup.telegram;
  const token=String(tg.token||"").trim(),chat=String(tg.chatId||"").trim();
  if(!tgTokenOk(token)){toast("alert","Telegram","Renseigne le jeton du bot avant de restaurer.");return false;}
  if(!opts.confirmDone&&!confirm("Restaurer la dernière sauvegarde Telegram ?\n\nLes jours de la sauvegarde seront fusionnés avec ceux de cet appareil."))return false;
  if(backupBusy.restore||backupBusy.detect)return false;
  backupBusy.restore=true;tg.lastError="";renderBackupSheetIfOpen();
  try{
    const got=await telegramFetchLatest(token,chat);
    const obj=parseBackupPayload(got.json);
    if(got.chatId)tg.chatId=got.chatId;
    if(got.fileId)tg.lastFileId=got.fileId;
    if(got.messageId)tg.lastMessageId=got.messageId;
    tg.lastError="";
    applyBackupObject(obj,"telegram");
    S.backup.lastRestore=Date.now();save();
    toast("check","Sauvegarde Telegram restaurée","Fichier du "+new Date(got.at).toLocaleString("fr-FR")+" · dernier jour : "+got.last+". Si des jours manquent, importe le fichier à la main.");
    return true;
  }catch(e){
    tg.lastError=(e&&e.message)||"Restauration Telegram impossible.";
    toast("alert","Telegram",tg.lastError);return false;
  }finally{backupBusy.restore=false;renderBackupSheetIfOpen();}
}

/* ---- Dossier local choisi (SAF Android / File System Access navigateur) ---- */
function folderName(){return S.backup.folder.name||"Dossier choisi";}
async function writeBrowserFolder(json){
  if(!folderDirHandle)throw new Error("Choisis d'abord un dossier local.");
  const fh=await folderDirHandle.getFileHandle(BACKUP_FILE,{create:true});
  const w=await fh.createWritable();await w.write(json);await w.close();
}
async function readBrowserFolder(){
  if(!folderDirHandle)throw new Error("Choisis d'abord un dossier local.");
  const fh=await folderDirHandle.getFileHandle(BACKUP_FILE);
  const f=await fh.getFile();return await f.text();
}
async function chooseBackupFolder(){
  if(backupBusy.folder)return;
  if(NATIVE&&typeof NATIVE.chooseBackupFolder==="function"){
    backupBusy.folder=true;renderBackupSheetIfOpen();
    try{NATIVE.chooseBackupFolder();}
    catch(e){backupBusy.folder=false;S.backup.folder.lastError="Impossible d'ouvrir le sélecteur de dossier.";renderBackupSheetIfOpen();}
    return;
  }
  if(window.showDirectoryPicker){
    backupBusy.folder=true;renderBackupSheetIfOpen();
    try{
      const h=await window.showDirectoryPicker({mode:"readwrite"});
      folderDirHandle=h;
      S.backup.folder.uri="browser:"+h.name;S.backup.folder.name=h.name;S.backup.folder.enabled=true;S.backup.folder.lastError="";
      save();syncBackupNativeConfig();armBrowserBackupTimer();
      toast("folder","Dossier local prêt","Les sauvegardes seront écrites dans « "+h.name+" ».");
    }catch(e){
      if(!e||e.name!=="AbortError")S.backup.folder.lastError=(e&&e.message)||"Sélection du dossier impossible.";
    }finally{backupBusy.folder=false;renderBackupSheetIfOpen();}
    return;
  }
  toast("alert","Dossier local","La sélection d'un dossier est disponible dans l'application Android (ou un navigateur compatible).");
}
window.__onBackupFolder=function(uri,name,err){
  backupBusy.folder=false;
  if(!uri){
    if(err&&err!=="cancel"){S.backup.folder.lastError=String(err);toast("alert","Dossier local",String(err));}
    renderBackupSheetIfOpen();return;
  }
  S.backup.folder.uri=String(uri);S.backup.folder.name=String(name||"Dossier choisi");S.backup.folder.enabled=true;S.backup.folder.lastError="";
  save();syncBackupNativeConfig();armBrowserBackupTimer();
  toast("folder","Dossier local prêt","Les sauvegardes seront écrites dans « "+folderName()+" ».");
  renderBackupSheetIfOpen();
};
async function folderBackup(opts){
  opts=opts||{};
  const fd=S.backup.folder;
  if(!fd.uri){if(!opts.silent)toast("alert","Dossier local","Choisis d'abord un dossier local.");return false;}
  if(backupBusy.folder)return false;
  backupBusy.folder=true;fd.lastError="";
  if(!opts.silent)renderBackupSheetIfOpen();
  try{
    const json=JSON.stringify(makeBackupPayload());
    if(NATIVE&&typeof NATIVE.writeFolderBackup==="function"){
      await new Promise((resolve,reject)=>{
        folderWriteWait={resolve,reject};
        try{NATIVE.writeFolderBackup(fd.uri,json)}catch(e){folderWriteWait=null;reject(e);}
      });
    }else{
      await writeBrowserFolder(json);
    }
    const now=Date.now();
    S.backup.lastBackup=now;S.backup.lastDaily=key(now);fd.lastWrite=now;fd.lastError="";
    if(opts.scheduled)S.backup.lastAutoDay=key(now);
    save();
    if(!opts.silent)toast("folder","Sauvegarde locale","Ta progression a été enregistrée dans « "+folderName()+" ».");
    renderBell();return true;
  }catch(e){
    fd.lastError=(e&&e.message)||"Écriture dans le dossier impossible.";
    if(!opts.silent)toast("alert","Dossier local",fd.lastError);
    return false;
  }finally{backupBusy.folder=false;syncBackupNativeConfig();renderBackupSheetIfOpen();}
}
window.__onFolderBackupWritten=function(ok,msg){
  const w=folderWriteWait;folderWriteWait=null;if(!w)return;
  if(ok)w.resolve();else w.reject(new Error(msg||"Écriture dans le dossier impossible."));
};
async function folderRestore(opts){
  opts=opts||{};
  const fd=S.backup.folder;
  if(!fd.uri){toast("alert","Dossier local","Choisis d'abord un dossier local.");return false;}
  if(!opts.confirmDone&&!confirm("Restaurer la sauvegarde du dossier local ?\n\nLes jours de la sauvegarde seront fusionnés avec ceux de cet appareil."))return false;
  if(backupBusy.folder)return false;
  backupBusy.folder=true;fd.lastError="";renderBackupSheetIfOpen();
  try{
    let text;
    if(NATIVE&&typeof NATIVE.readFolderBackup==="function"){
      text=await new Promise((resolve,reject)=>{
        folderReadWait={resolve,reject};
        try{NATIVE.readFolderBackup(fd.uri)}catch(e){folderReadWait=null;reject(e);}
      });
    }else{
      text=await readBrowserFolder();
    }
    const obj=parseBackupPayload(text);
    fd.lastError="";
    applyBackupObject(obj,"folder");
    S.backup.lastRestore=Date.now();save();
    toast("check","Sauvegarde locale restaurée","Ta progression a été récupérée depuis « "+folderName()+" ».");
    return true;
  }catch(e){
    fd.lastError=(e&&e.message)||"Lecture du dossier impossible.";
    toast("alert","Dossier local",fd.lastError);return false;
  }finally{backupBusy.folder=false;renderBackupSheetIfOpen();}
}
window.__onFolderBackupRead=function(text,err){
  const w=folderReadWait;folderReadWait=null;if(!w)return;
  if(text!=null&&text!=="")w.resolve(String(text));else w.reject(new Error(err&&err!=="cancel"?String(err):"Lecture du dossier impossible."));
};

/* ---- Planification automatique quotidienne (minuit ou heure choisie) ---- */
function scheduleTimeHHMM(){
  const sc=S.backup.schedule;
  return sc.mode==="custom"&&/^\d{2}:\d{2}$/.test(sc.time||"")?sc.time:"00:00";
}
function nextScheduledDate(now){
  const d=new Date(now||Date.now()),p=scheduleTimeHHMM().split(":").map(Number);
  const t=new Date(d.getFullYear(),d.getMonth(),d.getDate(),p[0],p[1],0,0);
  if(t.getTime()<=d.getTime()+1000)t.setDate(t.getDate()+1);
  return t.getTime();
}
async function runScheduledBackup(now,opts){
  opts=opts||{};now=now||Date.now();normalizeBackupState();
  if(!S.backup.schedule.enabled||!anyBackupModeActive())return false;
  if(backupAutoBusy)return false;
  backupAutoBusy=true;
  const day=key(now),modes=backupModes();let ok=false;
  try{
    if(modes.telegram){const r=await telegramBackup({silent:true,scheduled:true});ok=r||ok;}
    if(modes.folder){const r=await folderBackup({silent:true,scheduled:true});ok=r||ok;}
    if(ok){S.backup.lastAutoDay=day;save();}
  }finally{backupAutoBusy=false;armBrowserBackupTimer();renderBackupSheetIfOpen();}
  return ok;
}
function maybeAutoBackup(now){
  now=now||Date.now();
  if(!S.entryDone||!S.onboarded)return false;
  const sc=S.backup.schedule;
  if(!sc.enabled||!anyBackupModeActive())return false;
  const p=scheduleTimeHHMM().split(":").map(Number),d=new Date(now);
  const target=new Date(d.getFullYear(),d.getMonth(),d.getDate(),p[0],p[1],0,0).getTime();
  const day=key(now);
  if(now<target)return false;
  if(Number(sc.armedAt||0)&&key(sc.armedAt)===day&&target<Number(sc.armedAt))return false;
  if(S.backup.lastAutoDay===day)return false;
  if(NATIVE){
    pullNativeBackupState();
    if(S.backup.lastAutoDay===day)return false;
    // L'alarme native peut se déclencher au même instant que l'application est ouverte :
    // on lui laisse une minute pour terminer avant le rattrapage JavaScript.
    if(now<target+60000)return false;
  }
  if(backupAutoAttemptDay===day)return false;
  backupAutoAttemptDay=day;
  runScheduledBackup(now,{catchup:true});
  return true;
}
function armBrowserBackupTimer(){
  clearTimeout(backupBrowserTimer);backupBrowserTimer=0;
  if(typeof NATIVE!=="undefined"&&NATIVE)return;
  normalizeBackupState();
  if(!S.backup.schedule.enabled||!anyBackupModeActive())return;
  const next=nextScheduledDate(Date.now());
  const delay=Math.max(1000,Math.min(2147483000,next-Date.now()));
  backupBrowserTimer=setTimeout(()=>{backupAutoAttemptDay="";maybeAutoBackup(Date.now());armBrowserBackupTimer();},delay);
}

/* ---- Export / import ponctuel (fichier JSON) ---- */
function exportLocal(){
  let payload;
  try{payload=JSON.stringify(makeBackupPayload())}catch(e){toast("alert","Export impossible","Sauvegarde illisible.");return}
  if(NATIVE){
    try{NATIVE.exportBackup(payload);toast("download","Export en cours","Choisis où enregistrer ta sauvegarde ProVia.")}
    catch(e){toast("alert","Export impossible","La sauvegarde locale n'est pas disponible.")}
    return;
  }
  try{
    const blob=new Blob([payload],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    const fname="ProVia-sauvegarde-"+key(Date.now())+".json";
    a.href=url;a.download=fname;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast("download","Sauvegarde exportée","Fichier JSON téléchargé.");
  }catch(e){toast("alert","Export impossible","Ton navigateur a refusé le téléchargement.")}
}
function handleBackupImportedText(text,err){
  if(!text){if(err&&err!=="cancel")toast("alert","Import impossible",String(err));return false;}
  try{
    const obj=parseBackupPayload(text);
    if(!confirm("Restaurer cette sauvegarde ?\n\nLes jours de la sauvegarde seront fusionnés avec ceux de cet appareil."))return false;
    applyBackupObject(obj,"local");
    toast("check","Sauvegarde restaurée","Tes données ProVia ont été restaurées.");
    return true;
  }catch(e){toast("alert","Import impossible",(e&&e.message)||"Fichier invalide.");return false;}
}
function pickLocalFile(forEntry){
  if(NATIVE){
    entryImportPending=!!forEntry;
    try{
      NATIVE.importBackup();
      if(!forEntry)toast("upload","Import en cours","Choisis ton fichier de sauvegarde ProVia.");
    }catch(e){
      if(forEntry)onEntryLocalPicked(null,(e&&e.message)||"Import impossible.");
      else{entryImportPending=false;toast("alert","Import impossible","L'import local n'est pas disponible.");}
    }
    return;
  }
  try{
    const inp=document.createElement("input");inp.type="file";inp.accept="application/json,.json";inp.style.display="none";
    let done=false,focusTimer=0;
    const cleanup=()=>{
      done=true;clearTimeout(focusTimer);
      window.removeEventListener("focus",onFocus);
      try{inp.remove()}catch(e){}
    };
    const cancelPick=()=>{
      if(done)return;
      cleanup();
      if(forEntry)onEntryLocalPicked(null,"cancel");
    };
    function onFocus(){
      if(done)return;
      clearTimeout(focusTimer);
      focusTimer=setTimeout(()=>{if(!done&&(!inp.files||!inp.files.length))cancelPick();},500);
    }
    inp.addEventListener("cancel",cancelPick);
    window.addEventListener("focus",onFocus);
    inp.onchange=()=>{
      if(done)return;
      const f=inp.files&&inp.files[0];
      if(!f){cancelPick();return;}
      done=true;clearTimeout(focusTimer);window.removeEventListener("focus",onFocus);
      const r=new FileReader();
      r.onload=()=>{const text=String(r.result||"");inp.remove();if(forEntry)onEntryLocalPicked(text,"");else handleBackupImportedText(text,"");};
      r.onerror=()=>{inp.remove();if(forEntry)onEntryLocalPicked(null,"Lecture du fichier échouée.");else toast("alert","Import impossible","Lecture du fichier échouée.");};
      r.readAsText(f);
    };
    document.body.appendChild(inp);inp.click();
  }catch(e){
    if(forEntry)onEntryLocalPicked(null,"Ton navigateur a refusé l'ouverture du fichier.");
    else toast("alert","Import impossible","Ton navigateur a refusé l'ouverture du fichier.");
  }
}
window.__onBackupExported=function(ok,msg){
  if(ok)toast("download","Sauvegarde exportée","Fichier JSON enregistré sur ton appareil.");
  else if(msg&&msg!=="cancel")toast("alert","Export impossible",msg);
};
window.__onBackupImported=function(text,err){
  if(entryImportPending){onEntryLocalPicked(text,err);return;}
  handleBackupImportedText(text,err);
};

/* ---- Analyse / restauration d'une sauvegarde ---- */
function parseBackupPayload(text){
  let obj;
  try{obj=JSON.parse(String(text||""))}catch(e){throw new Error("Le fichier n'est pas un JSON valide.")}
  if(!obj||typeof obj!=="object")throw new Error("Sauvegarde invalide.");
  return obj;
}
function applyBackupObject(obj,source){
  const st=(obj&&obj.state&&typeof obj.state==="object")?obj.state:obj;
  if(!st||typeof st!=="object"||!st.data||typeof st.data!=="object")throw new Error("Ce fichier ne contient pas de données ProVia.");
  const data={};
  for(const k in st.data){if(/^\d{4}-\d{2}-\d{2}$/.test(k)){const v=Number(st.data[k]);if(isFinite(v)&&v>=0)data[k]=v}}
  if(Object.keys(st.data).length&&!Object.keys(data).length)throw new Error("Les données de sauvegarde sont illisibles.");
  try{reconcileNativeTimer()}catch(e){}
  const curBackup=S.backup||{};
  const prevFirstUse=S.firstUse;
  // Fusion : les jours de la sauvegarde et ceux de l'appareil sont conserves (max par jour).
  const merged=Object.assign({},S.data||{});
  for(const k in data)if(data[k]>(merged[k]||0))merged[k]=data[k];
  S.data=merged;
  // session encore en cours au moment de la sauvegarde : on la compte jusqu'à exportedAt
  const since=Number(st.since),end=Date.parse(obj.exportedAt);
  if(since>0&&end>since&&end-since<=864e5)addSpan(since,end);
  const bakFirstUse=(typeof st.firstUse==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(st.firstUse))?st.firstUse:"";
  S.firstUse=[prevFirstUse,bakFirstUse,...Object.keys(merged).filter(k=>(merged[k]||0)>0)].filter(f=>typeof f==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(f)).sort()[0]||"";
  normFirstUse();
  const goal=Number(st.goal);if(isFinite(goal))S.goal=clampG(goal);
  GOAL=S.goal*36e5;
  S.flags=(st.flags&&typeof st.flags==="object")?st.flags:{};
  const nm=normalizeName(st.name);if(nm)S.name=nm;
  if(st.plan&&Array.isArray(st.plan.q)){S.plan=st.plan;setTimeout(()=>window.dispatchEvent(new Event("pv-plan")),0)}
  S.onboarded=true;S.entryDone=true;S.entryStage="done";S.guideSeen=true;
  S.notif=Object.assign({},DEF_NOTIF,st.notif&&typeof st.notif==="object"?st.notif:{});
  if(!/^\d{2}:\d{2}$/.test(S.notif.reminderTime||""))S.notif.reminderTime="19:00";
  S.nlog=Array.isArray(st.nlog)?st.nlog.filter(x=>x&&typeof x==="object").slice(0,60):[];
  if(S.since){const now=Date.now();if(now>S.since&&now-S.since<=864e5)addSpan(S.since,now);}
  S.since=null;S.timerOn=false;S.timerOp=Math.max(Number(S.timerOp)||0,0);
  S.backup=Object.assign({},DEF_BACKUP,curBackup);S.backup.lastRestore=Date.now();
  backupAutoAttemptDay="";
  save();
  syncNativeName();updateGreeting();renderBell();
  if(onboardEl)onboardEl.classList.remove("on");
  try{rebuildActive()}catch(e){}
  try{renderClock()}catch(e){}
  syncNotifications();syncTimerNative();
  if(evomOpen)renderEvo();
  if(bakOpen)renderBackupSheet();
  if(nshOpen)renderNotifSheet();
  syncBackupNativeConfig();armBrowserBackupTimer();
  return true;
}

/* ---- Interface de sauvegarde ---- */
function renderBackupSheetIfOpen(){if(bakOpen)renderBackupSheet();}
function readTgForm(){
  const t=$("tgToken"),c=$("tgChatId");
  return{token:t?t.value.trim():S.backup.telegram.token,chatId:c?c.value.trim():S.backup.telegram.chatId};
}
function applyTgForm(){
  const d=readTgForm();
  const prev=String(S.backup.telegram.token||"").trim();
  if(prev&&d.token&&prev!==d.token)d.chatId="";
  S.backup.telegram.token=d.token;S.backup.telegram.chatId=d.chatId;
  return d;
}
function backupHelpTelegramHtml(){
  return`<b>Comment utiliser la sauvegarde Telegram ?</b><ol>
    <li>Dans Telegram, ouvre <b>@BotFather</b>, envoie <code>/newbot</code> et copie le jeton fourni.</li>
    <li>Ouvre la discussion avec ton bot et envoie-lui <code>/start</code> (ou ajoute-le à ton groupe/chaîne).</li>
    <li>Colle le jeton ci-dessous : ProVia détecte automatiquement ta discussion, sans saisie manuelle du Chat ID.</li>
    <li>Chaque sauvegarde envoie un fichier <code>ProVia-sauvegarde-….json</code> et l'épingle si Telegram l'autorise. La restauration vérifie les messages récents, le message épinglé et le dernier fichier connu.</li>
    <li>Sur un autre appareil, renvoie ou épingle le dernier fichier ProVia dans la discussion du bot, puis appuie sur <b>Restaurer depuis Telegram</b>.</li>
  </ol>`;
}
function backupHelpFolderHtml(){
  return`<b>Comment utiliser le dossier local ?</b><ol>
    <li>Appuie sur <b>Choisir un dossier</b> et sélectionne (ou crée) un dossier sur ton téléphone.</li>
    <li>Autorise l'accès : Android mémorise ce dossier pour les sauvegardes suivantes.</li>
    <li>ProVia y écrit <code>${BACKUP_FILE}</code> à chaque sauvegarde, manuelle ou automatique.</li>
    <li>Pour restaurer, appuie sur <b>Restaurer depuis le dossier</b> (ou utilise « Importer un fichier » avec un fichier ProVia-sauvegarde-….json).</li>
  </ol>`;
}
function renderBackupSheet(opts){
  const body=$("bakBody");if(!body)return;
  const sheet=body.closest(".sheet"),keepScroll=sheet?sheet.scrollTop:0;
  normalizeBackupState();
  if(NATIVE)pullNativeBackupState();
  const tg=S.backup.telegram,fd=S.backup.folder,sc=S.backup.schedule,b=S.backup;
  const modes=backupModes(),any=modes.telegram||modes.folder;
  const busy=bakBusy();
  const animCls=w=>{
    if(!opts||opts.anim!==w)return "";
    const on=w==="telegram"?!!tg.enabled:w==="folder"?!!fd.enabled:!!(sc.enabled&&any);
    return on?" just-on":" just-off";
  };
  const lastB=b.lastBackup?esc(formatDateTime(b.lastBackup)):"Jamais";
  const lastR=b.lastRestore?esc(formatDateTime(b.lastRestore)):"Jamais";
  const statsDays=Object.keys(S.data).filter(k=>(S.data[k]||0)>0).length;
  const modeNames=[modes.telegram?"Telegram":"",modes.folder?"dossier local":""].filter(Boolean);
  const activeList=modeNames.join(" + ");
  const overviewDesc=any
    ?((modeNames.length>1?"Modes actifs : ":"Mode actif : ")+activeList+(sc.enabled?" · sauvegarde automatique programmée.":". Active la sauvegarde automatique plus bas si tu veux."))
    :"Aucun canal actif. Configure Telegram ou un dossier local ci-dessous.";
  const tgChip=modes.telegram?"Telegram · actif":(tg.token?"Telegram · à finir":"Telegram · inactif");
  const fdChip=modes.folder?"Dossier · actif":(fd.uri?"Dossier · à activer":"Dossier · inactif");
  const autoChip=(sc.enabled&&any)?"Auto · active":"Auto · inactive";
  const overview=`
    <div class="bak-overview" id="bakOverview">
      <div class="bo-head">
        <span class="bo-ic">${svg("shield",19)}</span>
        <div class="txt"><b>État de ta sauvegarde</b><span>${esc(overviewDesc)}</span></div>
      </div>
      <div class="bo-modes">
        <span class="bo-chip${modes.telegram?" on":""}">${svg("send",13)} ${esc(tgChip)}</span>
        <span class="bo-chip${modes.folder?" on":""}">${svg("folder",13)} ${esc(fdChip)}</span>
        <span class="bo-chip${sc.enabled&&any?" on":""}">${svg("clock",13)} ${esc(autoChip)}</span>
      </div>
      <div class="bo-meta">
        <span><b>Dernière sauvegarde</b>${lastB}</span>
        <span><b>Dernière restauration</b>${lastR}</span>
        <span><b>Historique local</b>${statsDays} jour${statsDays>1?"s":""} enregistré${statsDays>1?"s":""}${S.name?" · "+esc(S.name):""}</span>
      </div>
    </div>`;
  const tgPill=modes.telegram?`<span class="pill ok">Actif</span>`:(tg.token||tg.chatId?`<span class="pill warn">Incomplet</span>`:`<span class="pill">Inactif</span>`);
  const fdPill=modes.folder?`<span class="pill ok">Actif</span>`:(fd.uri?`<span class="pill warn">Inactif</span>`:`<span class="pill">Aucun dossier</span>`);
  const schedPill=sc.enabled&&any?`<span class="pill ok">Active</span>`:`<span class="pill">Inactive</span>`;
  const nextAt=(NATIVE&&nativeInfo&&Number(nativeInfo.backupNextAt))||nextScheduledDate(Date.now());
  const schedDesc=sc.mode==="custom"?"chaque jour à "+esc(sc.time):"chaque jour à minuit";
  const tgCard=`
    <div class="bak-card" id="bakTelegram">
      <h3>${svg("send",16)} Telegram ${tgPill}</h3>
      <p>Envoie ta sauvegarde dans ta propre discussion Telegram grâce à ton bot.</p>
      <div class="bak-helpbox" id="bakHelpTelegram" hidden>${backupHelpTelegramHtml()}</div>
      <div class="bak-field">
        <label for="tgToken">Jeton du bot (@BotFather)</label>
        <div class="tg-field-row">
          <input id="tgToken" name="telegramToken" type="password" autocomplete="off" placeholder="123456789:AA…" value="${esc(tg.token)}">
          <button class="helpbtn" type="button" data-bakhelp="telegram" aria-label="Aide Telegram" aria-expanded="false">${svg("help",16)}</button>
        </div>
      </div>
      <input id="tgChatId" name="telegramChat" type="hidden" value="${esc(tg.chatId)}">
      <div class="tg-detected">
        <div class="txt"><b>${tg.chatId?"Discussion détectée":"Discussion automatique"}</b><span>${tg.chatId?esc(tg.chatId):"Colle le jeton puis appuie sur Détecter : ProVia retrouve ta discussion automatiquement."}</span></div>
        <button class="bakbtn small" type="button" data-bakact="telegramDetect" ${busy?"disabled":""}>${backupBusy.detect?"Recherche…":"Détecter"}</button>
      </div>
      <div class="bak-msg${tg.lastError?" err":""}" id="tgMsg">${tg.lastError?esc(tg.lastError):"Le jeton reste enregistré uniquement sur cet appareil."}</div>
      <div class="bak-toggle">
        <div class="txt"><b>Activer le mode Telegram</b><span>${modes.telegram?"Ce mode compte pour la sauvegarde automatique.":"Renseigne le jeton puis active-le : la discussion sera détectée automatiquement."}</span></div>
        <button class="sw${animCls("telegram")}" role="switch" aria-label="Activer Telegram" data-bakact="telegramToggle" aria-checked="${!!tg.enabled}" ${busy?"disabled":""}></button>
      </div>
      <div class="bak-actions">
        <button class="bakbtn primary" type="button" data-bakact="telegramBackup" ${busy?"disabled":""}>${svg("send",15)} ${backupBusy.telegram?"Envoi…":"Sauvegarder maintenant"}</button>
        <button class="bakbtn" type="button" data-bakact="telegramRestore" ${busy?"disabled":""}>${svg("download",15)} Restaurer depuis Telegram</button>
        <button class="bakbtn small" type="button" data-bakact="telegramSave" ${busy?"disabled":""}>${svg("check",14)} Enregistrer la config</button>
      </div>
    </div>`;
  const folderCard=`
    <div class="bak-card" id="bakFolder">
      <h3>${svg("folder",16)} Dossier local ${fdPill}</h3>
      <p>Enregistre ta sauvegarde dans un dossier de ton téléphone, sans compte ni connexion.</p>
      <div class="bak-helpbox" id="bakHelpFolder" hidden>${backupHelpFolderHtml()}</div>
      <div class="bak-field">
        <label>Dossier de sauvegarde</label>
        <div class="tg-field-row">
          <div class="bak-folder">
            <span class="bak-acc-ic">${svg("folder",16)}</span>
            <span class="bak-acc-txt">${fd.uri?`<b>${esc(folderName())}</b><span>Fichier sauvegardé : ${esc(BACKUP_FILE)}</span>`:"<b>Aucun dossier choisi</b><span>Choisis un dossier pour y déposer tes sauvegardes.</span>"}</span>
          </div>
          <button class="helpbtn" type="button" data-bakhelp="folder" aria-label="Aide dossier local" aria-expanded="false">${svg("help",16)}</button>
        </div>
      </div>
      <div class="bak-msg${fd.lastError?" err":""}" id="fdMsg">${fd.lastError?esc(fd.lastError):"Android mémorise l'autorisation d'accès au dossier choisi."}</div>
      <div class="bak-toggle">
        <div class="txt"><b>Activer le dossier local</b><span>${modes.folder?"Ce mode compte pour la sauvegarde automatique.":(fd.uri?"Active-le pour les sauvegardes automatiques.":"Choisis d'abord un dossier.")}</span></div>
        <button class="sw${animCls("folder")}" role="switch" aria-label="Activer le dossier local" data-bakact="folderToggle" aria-checked="${!!(fd.enabled&&fd.uri)}" ${busy||!fd.uri?"disabled":""}></button>
      </div>
      <div class="bak-actions">
        ${fd.uri
          ?`<button class="bakbtn primary" type="button" data-bakact="folderBackup" ${busy?"disabled":""}>${svg("download",15)} ${backupBusy.folder?"Sauvegarde…":"Sauvegarder dans le dossier"}</button>
             <button class="bakbtn" type="button" data-bakact="folderRestore" ${busy?"disabled":""}>${svg("upload",15)} Restaurer depuis le dossier</button>
             <button class="bakbtn" type="button" data-bakact="folderChoose" ${busy?"disabled":""}>${svg("folder",15)} ${backupBusy.folder?"Ouverture…":"Changer de dossier"}</button>`
          :`<button class="bakbtn primary" type="button" data-bakact="folderChoose" ${busy?"disabled":""}>${svg("folder",15)} ${backupBusy.folder?"Ouverture…":"Choisir un dossier"}</button>
             <button class="bakbtn" type="button" data-bakact="folderBackup" disabled>${svg("download",15)} Sauvegarder dans le dossier</button>
             <button class="bakbtn" type="button" data-bakact="folderRestore" disabled>${svg("upload",15)} Restaurer depuis le dossier</button>`}
      </div>
      <div class="bak-manual">
        <span class="bml">Fichier ponctuel</span>
        <button class="bakbtn small" type="button" data-bakact="export">${svg("download",13)} Exporter un fichier</button>
        <button class="bakbtn small" type="button" data-bakact="import">${svg("upload",13)} Importer un fichier</button>
      </div>
    </div>`;
  const exactWarn=(NATIVE&&nativeInfo&&nativeInfo.exactAlarmsAllowed===false&&sc.enabled&&any)
    ?`<div class="bak-status">${svg("alert",14)} Pour une exécution pile à l'heure, autorise les alarmes exactes dans les réglages Android. <button class="linkbtn" type="button" data-bakact="exactAlarm">Autoriser</button></div>`:"";
  const natStatus=b.nativeStatus?`<div class="bak-status">${svg("alert",14)} Dernière exécution automatique : ${esc(b.nativeStatus)}</div>`:"";
  const schedCard=`
    <div class="bak-card" id="bakSchedule">
      <h3>${svg("clock",16)} Planification automatique ${schedPill}</h3>
      <p>Met à jour chaque jour les modes actifs, même lorsque l'application est fermée${NATIVE?"":" (si la page reste ouverte)"}.</p>
      <div class="bak-toggle">
        <div class="txt"><b>Sauvegarde quotidienne automatique</b><span>${any?(sc.enabled?"Mise à jour programmée "+schedDesc+".":"Choisis l'heure de la mise à jour quotidienne."):"Active d'abord Telegram ou un dossier local pour débloquer cette option."}</span></div>
        <button class="sw${animCls("schedule")}" role="switch" aria-label="Sauvegarde quotidienne automatique" data-bakact="scheduleToggle" aria-checked="${!!(sc.enabled&&any)}" ${!any?"disabled":""}></button>
      </div>
      ${any?`<div class="sched-opts ${sc.enabled?"":"off"}">
        <div class="sched-mode" role="group" aria-label="Heure de la sauvegarde automatique">
          <button type="button" class="${sc.mode==="midnight"?"on":""}" data-bakact="schedMidnight" ${sc.enabled?"":"disabled"}>À minuit</button>
          <button type="button" class="${sc.mode==="custom"?"on":""}" data-bakact="schedCustom" ${sc.enabled?"":"disabled"}>Heure choisie</button>
        </div>
        ${sc.mode==="custom"?`<label class="sched-time">à <input type="time" id="schTime" name="scheduleTime" value="${esc(sc.time)}" ${sc.enabled?"":"disabled"}></label>`:""}
        <div class="bak-status">${sc.enabled?`${svg("clock",14)} Prochaine sauvegarde : <b>${esc(formatDateTime(nextAt))}</b><br>Modes actifs : ${activeList||"aucun"}.`:"La planification est indépendante : elle reste inactive tant que tu ne l'actives pas."}</div>
        ${exactWarn}${natStatus}
      </div>`:`<div class="bak-status">${svg("info",14)} Aucun mode actif. Active Telegram ou un dossier local pour pouvoir planifier la sauvegarde quotidienne.</div>`}
    </div>`;
  const resetCard=`
    <div class="bak-card danger-card" id="bakReset">
      <h3>${svg("alert",16)} Réinitialisation d'usine</h3>
      <p>Remet ProVia à zéro sur cet appareil : chrono, historique, prénom, objectif, notifications et réglages de sauvegarde. Les fichiers déjà envoyés sur Telegram ou dans ton dossier ne sont pas supprimés.</p>
      <button class="bakbtn danger" type="button" data-bakact="factoryReset">${svg("refresh",15)} Réinitialiser ProVia</button>
    </div>`;
  body.innerHTML=`${overview}
    <div class="bak-section">Canaux de sauvegarde</div>
    ${tgCard}${folderCard}
    <div class="bak-section">Automatisation</div>
    ${schedCard}
    <div class="appnote">${NATIVE?"La planification Android utilise AlarmManager : elle fonctionne application fermée et après redémarrage. Les alarmes exactes dépendent de l'autorisation système.":"Dans le navigateur, la sauvegarde automatique ne s'exécute que tant que la page reste ouverte. L'application Android la lance même fermée."}</div>
    <div class="bak-section">Zone sensible</div>
    ${resetCard}`;
  if(sheet&&keepScroll)sheet.scrollTop=keepScroll;
}
function bakBusy(){return backupBusy.telegram||backupBusy.detect||backupBusy.folder||backupBusy.restore;}
function openBackup(){
  bakOpen=true;normalizeBackupState();renderBackupSheet();bakModal.classList.add("on");updateLock();
  const sh=bakModal.querySelector(".sheet");if(sh)sh.scrollTop=0;
  if(NATIVE){pullNativeBackupState();syncBackupNativeConfig();renderBackupSheet();}
}
function closeBackup(){
  bakOpen=false;bakModal.classList.remove("on");
  const d=applyTgForm();S.backup.telegram.token=d.token;S.backup.telegram.chatId=d.chatId;
  save();updateLock();
}
$("bakClose").onclick=closeBackup;
bakModal.addEventListener("click",e=>{if(e.target===bakModal)closeBackup()});

async function toggleTelegramMode(){
  const d=applyTgForm();
  if(!tgTokenOk(d.token)){
    S.backup.telegram.lastError="Colle d'abord le jeton du bot fourni par @BotFather.";
    try{localStorage.setItem("prod_v1",JSON.stringify(S))}catch(e){}
    renderBackupSheet();return;
  }
  if(!tgChatOk(d.chatId)){
    if(backupBusy.detect)return;
    backupBusy.detect=true;S.backup.telegram.lastError="";renderBackupSheet();
    try{await resolveTelegramChat(d.token,true);}
    catch(e){S.backup.telegram.lastError=(e&&e.message)||"Discussion Telegram introuvable.";renderBackupSheet();return;}
    finally{backupBusy.detect=false;}
  }
  const wasSched=S.backup.schedule.enabled;
  S.backup.telegram.enabled=!S.backup.telegram.enabled;
  S.backup.telegram.lastError="";
  if(S.backup.telegram.enabled)backupAutoAttemptDay="";
  normalizeBackupState();
  save();syncBackupNativeConfig();armBrowserBackupTimer();renderBackupSheet({anim:"telegram"});
  if(S.backup.telegram.enabled)toast("send","Mode Telegram activé","Tu peux sauvegarder ou planifier la sauvegarde quotidienne.");
  else{
    toast("send","Mode Telegram désactivé","Les sauvegardes manuelles restent possibles.");
    if(wasSched&&!S.backup.schedule.enabled)toast("info","Planification désactivée","Aucun autre mode actif : active un mode pour replanifier.");
  }
}
function toggleFolderMode(){
  const fd=S.backup.folder;
  if(!fd.uri){toast("alert","Dossier local","Choisis d'abord un dossier.");return;}
  const wasSched=S.backup.schedule.enabled;
  fd.enabled=!fd.enabled;fd.lastError="";
  if(fd.enabled)backupAutoAttemptDay="";
  normalizeBackupState();save();syncBackupNativeConfig();armBrowserBackupTimer();renderBackupSheet({anim:"folder"});
  if(fd.enabled)toast("folder","Mode dossier local activé","Tu peux sauvegarder ou planifier la sauvegarde quotidienne.");
  else{
    toast("folder","Mode dossier local désactivé","Les sauvegardes manuelles restent possibles.");
    if(wasSched&&!S.backup.schedule.enabled)toast("info","Planification désactivée","Aucun autre mode actif : active un mode pour replanifier.");
  }
}
async function onTelegramDetect(){
  if(backupBusy.telegram||backupBusy.detect)return;
  const d=applyTgForm();
  if(!tgTokenOk(d.token)){S.backup.telegram.lastError="Jeton du bot invalide. Copie celui fourni par @BotFather.";renderBackupSheet();return;}
  backupBusy.detect=true;S.backup.telegram.lastError="";renderBackupSheet();
  try{
    const chatId=await telegramDetectChat(d.token);
    S.backup.telegram.chatId=chatId;S.backup.telegram.lastError="";
    save();syncBackupNativeConfig();
    toast("send","Discussion détectée","Chat ID rempli : "+chatId);
  }catch(e){S.backup.telegram.lastError=(e&&e.message)||"Aucune discussion trouvée.";}
  finally{backupBusy.detect=false;renderBackupSheet();}
}
async function onTelegramSave(){
  const d=applyTgForm();
  if(!tgTokenOk(d.token)){S.backup.telegram.lastError="Colle le jeton du bot fourni par @BotFather avant d'enregistrer.";renderBackupSheet();return;}
  if(!tgChatOk(d.chatId)){
    if(backupBusy.detect)return;
    backupBusy.detect=true;S.backup.telegram.lastError="";renderBackupSheet();
    try{await resolveTelegramChat(d.token,true);}
    catch(e){S.backup.telegram.lastError=(e&&e.message)||"Discussion Telegram introuvable.";renderBackupSheet();return;}
    finally{backupBusy.detect=false;}
  }
  S.backup.telegram.lastError="";
  save();syncBackupNativeConfig();renderBackupSheet();
  toast("check","Configuration Telegram enregistrée","Ton bot est prêt pour les sauvegardes ProVia.");
}
function onScheduleToggle(){
  normalizeBackupState();
  if(!anyBackupModeActive()){toast("info","Planification indisponible","Active d'abord Telegram ou un dossier local.");renderBackupSheet();return;}
  const sc=S.backup.schedule;
  sc.enabled=!sc.enabled;sc.armedAt=Date.now();backupAutoAttemptDay="";
  save();syncBackupNativeConfig();armBrowserBackupTimer();renderBackupSheet({anim:"schedule"});
  if(sc.enabled)toast("clock","Planification activée","Mise à jour quotidienne "+(sc.mode==="custom"?"à "+sc.time:"à minuit")+".");
  else toast("clock","Planification désactivée","Tes sauvegardes manuelles restent disponibles.");
}
function setScheduleHour(hhmm){
  const t=/^\d{2}:\d{2}$/.test(String(hhmm||""))?String(hhmm):"00:00";
  S.backup.schedule.time=t;S.backup.schedule.armedAt=Date.now();backupAutoAttemptDay="";
  save();syncBackupNativeConfig();armBrowserBackupTimer();renderBackupSheet();
}
function openResetModal(){resetModal.classList.add("on");updateLock();}
function closeResetModal(){resetModal.classList.remove("on");updateLock();}
$("resetCancel").onclick=closeResetModal;
resetModal.addEventListener("click",e=>{if(e.target===resetModal)closeResetModal()});
function confirmFactoryReset(){
  closeResetModal();
  const folderUri=S.backup.folder.uri||"";
  if(NATIVE&&typeof NATIVE.factoryReset==="function"){try{NATIVE.factoryReset(folderUri);}catch(e){}}
  clearTimeout(backupSyncTimer);clearTimeout(backupBrowserTimer);
  backupSyncTimer=0;backupBrowserTimer=0;backupAutoBusy=false;backupAutoAttemptDay="";
  folderDirHandle=null;folderWriteWait=null;folderReadWait=null;
  entryImportPending=false;entryBusy=false;entryTgDraft=null;entryGoalDraft="";entryNotice={msg:"",err:false};
  try{localStorage.removeItem("prod_v1");localStorage.removeItem("prod_theme");localStorage.removeItem("prod_palette");localStorage.removeItem("prod_auto_palette");}catch(e){}
  S={data:{},since:null,flags:{},goal:6,name:"",onboarded:false,entryDone:false,entryStage:"choice",guideSeen:false,backup:{}};
  S.backup=Object.assign({},DEF_BACKUP,{telegram:Object.assign({},DEF_TELEGRAM),folder:Object.assign({},DEF_FOLDER),schedule:Object.assign({},DEF_SCHEDULE)});
  S.notif=Object.assign({},DEF_NOTIF,{chSound:Object.assign({},DEF_NOTIF.chSound),chVib:Object.assign({},DEF_NOTIF.chVib)});S.nlog=[];S.timerOn=false;S.timerOp=0;
  S.flags={};
  GOAL=S.goal*36e5;
  document.querySelectorAll(".overlay.on").forEach(el=>el.classList.remove("on"));
  menuOpen=false;if(menuEl)menuEl.classList.remove("on");if(menuBtn)menuBtn.setAttribute("aria-expanded","false");
  bakOpen=false;nshOpen=false;evomOpen=false;
  root.removeAttribute("data-theme");
  root.dataset.palette="terracotta";
  paletteAuto=false;paletteBgSince=0;
  const d0=isDark();themeUI(d0);applyNativeTheme(d0);
  try{normFirstUse();save();}catch(e){}
  try{rebuildActive()}catch(e){}
  try{updateAll();renderClock();}catch(e){}
  syncNativeName();updateGreeting();renderBell();
  try{syncTimerNative();syncNotifications();}catch(e){}
  updateLock();showEntryRequired();
  toast("refresh","ProVia réinitialisée","Toutes les données locales ont été effacées. Tu peux repartir de zéro.");
}
$("resetConfirm").onclick=confirmFactoryReset;
bakBodyClickHandler();
function bakBodyClickHandler(){
  const bd=$("bakBody");if(!bd)return;
  bd.addEventListener("click",e=>{
    const help=e.target.closest("[data-bakhelp]");
    if(help){
      const which=help.dataset.bakhelp,box=$(which==="telegram"?"bakHelpTelegram":"bakHelpFolder");
      if(box){const show=box.hidden;box.hidden=!show;help.setAttribute("aria-expanded",String(show));}
      return;
    }
    const btn=e.target.closest("[data-bakact]");if(!btn)return;
    const act=btn.dataset.bakact;
    if(act==="telegramSave")onTelegramSave();
    else if(act==="telegramToggle")toggleTelegramMode();
    else if(act==="telegramDetect")onTelegramDetect();
    else if(act==="telegramBackup"){
      const d=applyTgForm();
      if(!tgTokenOk(d.token)){S.backup.telegram.lastError="Colle le jeton du bot avant de sauvegarder.";renderBackupSheet();return;}
      S.backup.telegram.lastError="";save();telegramBackup({});
    }
    else if(act==="telegramRestore"){
      const d=applyTgForm();S.backup.telegram.lastError="";
      if(!tgTokenOk(d.token)){S.backup.telegram.lastError="Colle le jeton du bot avant de restaurer.";renderBackupSheet();return;}
      save();telegramRestore({});
    }
    else if(act==="folderChoose")chooseBackupFolder();
    else if(act==="folderToggle")toggleFolderMode();
    else if(act==="folderBackup")folderBackup({});
    else if(act==="folderRestore")folderRestore({});
    else if(act==="scheduleToggle")onScheduleToggle();
    else if(act==="schedMidnight"){
      if(!S.backup.schedule.enabled)return;
      S.backup.schedule.mode="midnight";S.backup.schedule.armedAt=Date.now();backupAutoAttemptDay="";
      save();syncBackupNativeConfig();armBrowserBackupTimer();renderBackupSheet();
    }
    else if(act==="schedCustom"){
      if(!S.backup.schedule.enabled)return;
      S.backup.schedule.mode="custom";S.backup.schedule.armedAt=Date.now();backupAutoAttemptDay="";
      save();syncBackupNativeConfig();armBrowserBackupTimer();renderBackupSheet();
      setTimeout(()=>{try{$("schTime").focus()}catch(e){}},180);
    }
    else if(act==="exactAlarm"){if(NATIVE&&typeof NATIVE.openExactAlarmSettings==="function"){try{NATIVE.openExactAlarmSettings()}catch(e){}}}
    else if(act==="export")exportLocal();
    else if(act==="import")pickLocalFile(false);
    else if(act==="factoryReset")openResetModal();
  });
  bd.addEventListener("change",e=>{
    if(e.target&&e.target.id==="schTime"&&/^\d{2}:\d{2}$/.test(e.target.value||"")){
      S.backup.schedule.mode="custom";setScheduleHour(e.target.value);
    }
  });
  bd.addEventListener("input",e=>{
    if(!e.target)return;
    if(e.target.id==="tgToken"||e.target.id==="tgChatId"){
      e.target.classList.remove("err");
      const m=$("tgMsg");if(m){m.classList.remove("err");m.textContent="Modifications non enregistrées — appuie sur Enregistrer ou sur un bouton d'action.";}
    }
  });
}
