/* ProVia - evolution.js */
"use strict";
/* ================= Mon évolution ================= */
let evomOpen=false;const evoModal=$("evoModal");
const EVO_CHART={W:320,H:196,L:36,R:12,T:16,B:34};
let evoRange="7",evoState=null,evoSelected=null;
function shortDate(k){const d=new Date(k+"T00:00:00");return d.getDate()+" "+MONTHS[d.getMonth()].slice(0,4).toLowerCase()+"."}
function longDate(k){const d=new Date(k+"T00:00:00");return d.getDate()+" "+MONTHS[d.getMonth()]+" "+d.getFullYear()}
function formatDateTime(ts){const d=new Date(ts);return d.getDate()+" "+MONTHS[d.getMonth()].toLowerCase()+" "+d.getFullYear()+" à "+pad(d.getHours())+":"+pad(d.getMinutes())}
function evolutionStats(now){
  now=now||Date.now();
  const today=key(now);
  let first=today;
  if(typeof S.firstUse==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(S.firstUse)&&S.firstUse<=today)first=S.firstUse;
  for(const k in S.data){
    if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<=today&&(S.data[k]||0)>0&&k<first)first=k;
  }
  const [fy,fm,fd]=first.split("-").map(Number),[ty,tm,td]=today.split("-").map(Number);
  let elapsed=Math.round((Date.UTC(ty,tm-1,td)-Date.UTC(fy,fm-1,fd))/864e5)+1;
  if(!isFinite(elapsed)||elapsed<1)elapsed=1;
  const days=[];let active=0,success=0,total=0,best=0,bestKey="";
  for(let i=0;i<elapsed;i++){
    const d=new Date(fy,fm-1,fd+i),k=key(d),ms=Math.max(0,dayTotal(k,now));
    days.push({k,ms});
    if(ms>0){active++;total+=ms}
    if(ms>=GOAL)success++;
    if(ms>best){best=ms;bestKey=k}
  }
  const consistency=elapsed?active/elapsed:0;
  const successRate=active?success/active:0;
  const score=0.5*consistency+0.5*successRate;
  const rating=score>=0.8?"Excellent":score>=0.6?"Bien":score>=0.4?"Moyen":"À améliorer";
  const todayMs=days.length?days[days.length-1].ms:0;
  const prev=days.slice(0,-1);
  const yesterdayMs=prev.length?prev[prev.length-1].ms:0;
  const recent=prev.slice(-7);
  const recentAvg=recent.length?recent.reduce((a,d)=>a+d.ms,0)/recent.length:0;
  const recentActive=recent.filter(d=>d.ms>0).length;
  const hasPrevData=prev.some(d=>d.ms>0);
  const check=evolutionCheck(todayMs,yesterdayMs,recentAvg,hasPrevData,now);
  return{days,elapsedDays:elapsed,active,success,total,best,bestKey,consistency,successRate,score,rating,todayMs,yesterdayMs,recentAvg,recentActive,hasPrevData,todayPct:Math.min(100,Math.round(todayMs/GOAL*100)),check,first,today};
}
function evolutionCheck(todayMs,yesterdayMs,recentAvg,hasPrevData,nowMs){
  const now=nowMs===undefined?Date.now():(nowMs instanceof Date?nowMs.getTime():Number(nowMs));
  const ts=isFinite(now)?now:Date.now();
  const d=new Date(ts);
  const hourNow=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
  const beforeNoon=hourNow<12;
  const today=Math.max(0,Number(todayMs)||0);
  const goal=GOAL||S.goal*36e5||6*36e5;
  const remaining=Math.max(0,goal-today);
  const goalTxt=fh(S.goal),todayTxt=fmtDur(today),remTxt=fmtDur(remaining);
  // Seuls les totaux quotidiens sont stockés : on compare donc à la progression attendue
  // dans la fenêtre d'étude 08:00–23:00 (0 avant 08:00, 100 % après 23:00).
  const fraction=hourNow<=8?0:hourNow>=23?1:(hourNow-8)/15;
  const expected=goal*fraction;
  const expectedTxt=fmtDur(expected);
  const meta={hour:Math.round(hourNow*100)/100,expectedMs:expected,remainingMs:remaining,beforeNoon};

  if(today>=goal){
    return Object.assign({tone:"good",level:"goal",rating:"Objectif atteint",msg:`L-objectif ${goalTxt} tkemmel (bqa lik 0 min). 3afak 3la had l-rythme !`},meta);
  }
  if(expected<=0){
    if(today>0)return Object.assign({tone:"good",level:"ahead",rating:"En avance",msg:`Bdaya mzyana: ${todayTxt} qbel 8h. Bqa lik ${remTxt} bach tkemmel l-objectif.`},meta);
    return Object.assign({tone:"neutral",level:"on_track",rating:"Dans les temps",msg:`Mazal l-wa9t: bqa lik ${remTxt} l-objectif. Bda mlli tkoun jahez.`},meta);
  }

  const ratio=today/expected;
  if(ratio>=1.10){
    return Object.assign({tone:"good",level:"ahead",rating:"En avance",msg:`Nta sabe9: ${todayTxt} daba, w l-objectif f had l-wa9t ${expectedTxt}. Bqa lik ${remTxt} bach tkemmel.`},meta);
  }
  if(ratio>=0.85){
    return Object.assign({tone:"neutral",level:"on_track",rating:"Dans les temps",msg:`Rak f l-trek: ${todayTxt} daba, w l-objectif f had l-wa9t ${expectedTxt}. Bqa lik ${remTxt} bach tkemmel.`},meta);
  }
  if(ratio>=0.55){
    return Object.assign({tone:"warn",level:"slightly_behind",rating:"Un peu en retard",msg:`Chwiya m3etel: ${todayTxt} daba, w l-objectif f had l-wa9t ${expectedTxt}. Bqa lik ${remTxt}; dir session sghira daba.`},meta);
  }
  if(beforeNoon){
    return Object.assign({tone:"warn",level:"far_behind",rating:"Loin derrière",msg:`Mazal bdar: ${todayTxt} daba, w l-objectif f had l-wa9t ${expectedTxt}. Bqa lik ${remTxt}; 3ndek l-wa9t bach tel7e9.`},meta);
  }
  return Object.assign({tone:"bad",level:"far_behind",rating:"Loin derrière",msg:`Rak m3etel bzaf: ${todayTxt} daba, w l-objectif f had l-wa9t ${expectedTxt}. Bqa lik ${remTxt}; yallah bda daba w 9ra3 chwiya.`},meta);
}
function evoRangeRows(st){
  const all=(st&&Array.isArray(st.days))?st.days:[];
  if(evoRange==="all")return all;
  return all.slice(-(evoRange==="30"?30:7));
}
function evoPointInfoText(rows,selectedKey){
  const fallback="Touche un point de la courbe pour voir sa date et sa durée.";
  if(!selectedKey)return fallback;
  const row=(rows||[]).find(r=>r.k===selectedKey);
  return row?`${longDate(row.k)} · ${fmtDur(row.ms)}`:fallback;
}
function buildEvoChart(st,rows,selectedKey,animate){
  const G=EVO_CHART,W=G.W,H=G.H,L=G.L,R=G.R,T=G.T,B=G.B,pw=W-L-R,ph=H-T-B;
  if(animate===undefined)animate=true;
  const raw=Array.isArray(rows)?rows:(st&&Array.isArray(st.days)?st.days:[]);
  rows=raw.map(r=>({k:r.k,ms:Math.max(0,Number(r.ms)||0)}));
  const n=rows.length;
  if(!n){
    return `<svg class="evo-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Aucune donnée d'évolution"><text x="${W/2}" y="${H/2}" text-anchor="middle" font-size="11" fill="var(--mute)">Aucune donnée</text></svg>`;
  }
  const best=rows.reduce((m,r)=>Math.max(m,r.ms),0);
  const yMax=Math.max(GOAL*1.25,best*1.12,3600000);
  const y=v=>T+ph*(1-Math.max(0,Math.min(1,v/yMax)));
  const x=i=>n<=1?L+pw/2:L+(i/(n-1))*pw;
  const pts=rows.map((r,i)=>({x:x(i),y:y(r.ms),ms:r.ms,k:r.k}));
  const gy=y(GOAL),baseY=T+ph;

  // Courbe cubique monotone (PCHIP / Fritsch-Carlson) : tangentes bornées aux extrema,
  // la courbe ne dépasse donc jamais les valeurs réelles ni ne passe sous zéro.
  let linePath="",areaPath="";
  if(n>1){
    const m=[];
    for(let i=0;i<n-1;i++)m[i]=(pts[i+1].y-pts[i].y)/(pts[i+1].x-pts[i].x);
    const t=new Array(n);
    if(n===2){t[0]=m[0];t[1]=m[0];}
    else{
      for(let i=1;i<n-1;i++){
        if(m[i-1]*m[i]<=0)t[i]=0;
        else{
          const h0=pts[i].x-pts[i-1].x,h1=pts[i+1].x-pts[i].x;
          const w1=2*h1+h0,w2=h1+2*h0;
          t[i]=(w1+w2)/(w1/m[i-1]+w2/m[i]);
        }
      }
      const h0=pts[1].x-pts[0].x,h1=pts[2].x-pts[1].x;
      let e0=((2*h0+h1)*m[0]-h0*m[1])/(h0+h1);
      if(Math.sign(e0)!==Math.sign(m[0]))e0=0;
      else if(Math.sign(m[0])!==Math.sign(m[1])&&Math.abs(e0)>3*Math.abs(m[0]))e0=3*m[0];
      t[0]=e0;
      const ha=pts[n-1].x-pts[n-2].x,hb=pts[n-2].x-pts[n-3].x;
      let e1=((2*ha+hb)*m[n-2]-ha*m[n-3])/(ha+hb);
      if(Math.sign(e1)!==Math.sign(m[n-2]))e1=0;
      else if(Math.sign(m[n-2])!==Math.sign(m[n-3])&&Math.abs(e1)>3*Math.abs(m[n-2]))e1=3*m[n-2];
      t[n-1]=e1;
    }
    let d=`M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for(let i=0;i<n-1;i++){
      const h=pts[i+1].x-pts[i].x;
      const c1x=pts[i].x+h/3,c1y=pts[i].y+t[i]*h/3;
      const c2x=pts[i+1].x-h/3,c2y=pts[i+1].y-t[i+1]*h/3;
      d+=` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${pts[i+1].x.toFixed(1)},${pts[i+1].y.toFixed(1)}`;
    }
    linePath=d;
    const by=baseY.toFixed(1);
    areaPath=`${d} L${pts[n-1].x.toFixed(1)},${by} L${pts[0].x.toFixed(1)},${by} Z`;
  }

  const grid=[.25,.5,.75].map(f=>{
    const yy=T+ph*(1-f);
    return `<line x1="${L}" y1="${yy.toFixed(1)}" x2="${W-R}" y2="${yy.toFixed(1)}" stroke="var(--line)" stroke-width="1" stroke-opacity=".55"/>`;
  }).join("");
  const dots=n>1&&n<=31?pts.map(p=>`<circle class="evo-point" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.ms>=GOAL?2.6:2.2}" fill="${p.ms>=GOAL?"var(--ok)":"var(--acc)"}" opacity="${p.ms>=GOAL?".95":".85"}"/>`).join(""):"";
  const last=n>1?`<circle class="evo-last" cx="${pts[n-1].x.toFixed(1)}" cy="${pts[n-1].y.toFixed(1)}" r="3.4" fill="var(--acc)" stroke="var(--bg)" stroke-width="1.6"/>`:"";
  const single=n===1?`<circle class="evo-point" cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="9" fill="var(--acc)" opacity=".14"/><circle class="evo-point" cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="4.6" fill="var(--acc)" stroke="var(--bg)" stroke-width="2"/>`:"";

  const selIdx=selectedKey?rows.findIndex(r=>r.k===selectedKey):-1;
  const sel=selIdx>=0?pts[selIdx]:null;
  let selMarkup="";
  if(sel){
    const tw=112,th=36;
    let tx=Math.max(L,Math.min(W-R-tw,sel.x-tw/2));
    let ty=sel.y-th-10;
    if(ty<T-2)ty=sel.y+12;
    if(ty+th>H-2)ty=H-2-th;
    const cx=(tx+tw/2).toFixed(1);
    selMarkup=`<circle cx="${sel.x.toFixed(1)}" cy="${sel.y.toFixed(1)}" r="7" fill="var(--acc)" opacity=".18"/><circle cx="${sel.x.toFixed(1)}" cy="${sel.y.toFixed(1)}" r="4.2" fill="var(--acc)" stroke="var(--bg)" stroke-width="2"/><g class="evo-tip" pointer-events="none"><rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${tw}" height="${th}" rx="9" fill="var(--card)" stroke="var(--line)" stroke-width="1"/><text x="${cx}" y="${(ty+14).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--mute)">${esc(shortDate(sel.k))}</text><text x="${cx}" y="${(ty+28).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${esc(fmtDur(sel.ms))}</text></g>`;
  }

  const lastLabel=rows[n-1].k===key(Date.now())?"Aujourd'hui":shortDate(rows[n-1].k);
  const xLabels=n===1
    ?`<text x="${(L+pw/2).toFixed(1)}" y="${H-7}" text-anchor="middle" font-size="9.5" fill="var(--mute)">${esc(shortDate(rows[0].k))}</text>`
    :`<text x="${L}" y="${H-7}" font-size="9" fill="var(--mute)">${esc(shortDate(rows[0].k))}</text><text x="${W-R}" y="${H-7}" text-anchor="end" font-size="9" fill="var(--mute)">${esc(lastLabel)}</text>`;

  return `<svg class="evo-svg${animate?" animate":""}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe d'évolution quotidienne ; touche un point pour voir sa date et sa durée">
    <defs><linearGradient id="evoArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".28"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>
    ${grid}
    <line x1="${L}" y1="${baseY.toFixed(1)}" x2="${W-R}" y2="${baseY.toFixed(1)}" stroke="var(--line)" stroke-width="1"/>
    <line x1="${L}" y1="${gy.toFixed(1)}" x2="${W-R}" y2="${gy.toFixed(1)}" stroke="var(--ok)" stroke-width="1.5" stroke-dasharray="4 4" stroke-linecap="round"/>
    <text x="${W-R}" y="${Math.max(T+9,gy-6).toFixed(1)}" text-anchor="end" font-size="9" font-weight="600" fill="var(--ok)">Objectif ${esc(fh(S.goal))}</text>
    <text x="${L-6}" y="${(baseY+3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="var(--mute)">0</text>
    <text x="${L-6}" y="${(gy+3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="var(--ok)">${esc(fh(S.goal))}</text>
    ${n>1?`<path class="evo-area" d="${areaPath}" fill="url(#evoArea)"/><path class="evo-line" pathLength="1" d="${linePath}" fill="none" stroke="var(--acc)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`:""}
    ${dots}${last}${single}${selMarkup}${xLabels}
  </svg>`;
}
function updateEvoChartOnly(){
  if(!evoState)return;
  const rows=evoRangeRows(evoState);
  const chart=$("evoChart");if(chart)chart.innerHTML=buildEvoChart(evoState,rows,evoSelected,false);
  const info=$("evoPointInfo");if(info)info.textContent=evoPointInfoText(rows,evoSelected);
}
function pickEvoPoint(svg,clientX){
  if(!evoState||!svg)return;
  const rows=evoRangeRows(evoState);if(!rows.length)return;
  const rect=svg.getBoundingClientRect();if(!rect.width)return;
  const G=EVO_CHART,vx=(clientX-rect.left)/rect.width*G.W,pw=G.W-G.L-G.R;
  let idx=rows.length<=1?0:Math.round((vx-G.L)/pw*(rows.length-1));
  idx=Math.max(0,Math.min(rows.length-1,idx));
  evoSelected=rows[idx].k;
  updateEvoChartOnly();
}
function renderEvo(animate){
  if(animate===undefined)animate=false;
  const st=evolutionStats(Date.now());evoState=st;
  const chartRows=evoRangeRows(st);
  if(evoSelected&&!chartRows.some(r=>r.k===evoSelected))evoSelected=null;
  const N=pname(),c=st.check,goalTxt=esc(fh(S.goal));
  const line=(N?N+", ":"")+c.msg;
  const pctGlobal=Math.round(st.score*100);
  const yTxt=st.yesterdayMs>0?fmtDur(st.yesterdayMs):"—";
  const avgTxt=st.recentAvg>0?fmtDur(Math.round(st.recentAvg)):"—";
  const rangeBtns=[["7","7 jours"],["30","30 jours"],["all","Tout"]].map(([v,l])=>`<button type="button" data-evorange="${v}" class="${evoRange===v?"on":""}" aria-pressed="${evoRange===v}">${l}</button>`).join("");
  $("evoSub").textContent="Depuis le "+longDate(st.first)+" · "+st.elapsedDays+" jour"+(st.elapsedDays>1?"s":"");
  $("evoBody").innerHTML=`
    <div class="evo-goal">
      <span class="eg-ic">${svg("target",17)}</span>
      <div class="txt"><b>Objectif quotidien</b><span>Ta cible du jour, modifiable à tout moment</span></div>
      <span class="eg-val">${goalTxt}</span>
      <button type="button" data-evoact="editGoal" aria-label="Modifier l'objectif quotidien">${svg("edit",14)} Modifier</button>
    </div>
    <div class="evo-hero" data-tone="${c.tone}">
      <div class="evo-score" style="--p:${st.todayPct}" role="img" aria-label="Objectif du jour : ${st.todayPct} %"><i>${st.todayPct}%</i></div>
      <div class="txt"><span class="evo-kicker">Lyoum · ${esc(fmtDur(st.todayMs))} / ${goalTxt}</span><span class="evo-rating">${esc(c.rating)}</span><p>${esc(line)}</p></div>
    </div>
    <div class="evo-compare">
      <div class="ev-today${c.tone==="good"?" good":""}"><span>Lyoum</span><b>${esc(fmtDur(st.todayMs))}</b></div>
      <div><span>Lbare7</span><b>${esc(yTxt)}</b></div>
      <div><span>Moy. 7 j</span><b>${esc(avgTxt)}</b></div>
      <div><span>Objectif</span><b>${goalTxt}</b></div>
    </div>
    <div class="evo-stats">
      <div><strong>${st.active}</strong><span>Jours actifs sur ${st.elapsedDays}</span></div>
      <div><strong>${st.best>0?esc(fmtDur(st.best)):"—"}</strong><span>Record${st.bestKey&&st.best>0?" · "+esc(shortDate(st.bestKey)):""}</span></div>
      <div><strong>${st.total>0?esc(fmtDur(Math.round(st.total/st.elapsedDays))):"0 min"}</strong><span>Moyenne globale / jour</span></div>
      <div><strong>${Math.round(st.successRate*100)} %</strong><span>Taux de réussite · ${st.success} objectif${st.success>1?"s":""} atteint${st.success>1?"s":""}</span></div>
    </div>
    <div class="evo-chart-card">
      <div class="evo-chart-head"><b>${svg("trend",15)} Courbe d'évolution</b><div class="evo-range tabs" role="group" aria-label="Période de la courbe"><i class="wk-ind" aria-hidden="true"></i>${rangeBtns}</div></div>
      <div class="evo-chart" id="evoChart">${buildEvoChart(st,chartRows,evoSelected,!!animate)}</div>
      <div class="evo-point-info" id="evoPointInfo" aria-live="polite">${esc(evoPointInfoText(chartRows,evoSelected))}</div>
      <div class="evo-legend"><span><i></i>Ta progression quotidienne</span><span><i class="dash"></i>Objectif quotidien (${goalTxt})</span></div>
    </div>
    <div class="evo-note">Score global : ${pctGlobal} % · 50 % régularité (${st.active}/${st.elapsedDays} jours actifs) + 50 % objectifs atteints (${st.success}/${st.active||0}). Le statut ci-dessus compare ta journée à la progression attendue à cette heure (fenêtre 08:00–23:00), avec un ton sans verdict rouge avant midi.</div>`;
  placeEvoRange();
}
function placeEvoRange(){
  requestAnimationFrame(()=>{
    const box=document.querySelector(".evo-range"),b=box&&box.querySelector("button.on"),i=box&&box.querySelector(".wk-ind");
    if(!b||!i)return;
    i.style.width=b.offsetWidth+"px";i.style.setProperty("--tx",b.offsetLeft+"px");
    dragSeg(box);
  });
}
function openEvo(){evomOpen=true;renderEvo(true);evoModal.classList.add("on");updateLock();const sh=evoModal.querySelector(".sheet");if(sh)sh.scrollTop=0}
function closeEvo(){evomOpen=false;evoModal.classList.remove("on");updateLock();}
$("evoClose").onclick=closeEvo;
evoModal.addEventListener("click",e=>{if(e.target===evoModal)closeEvo()});
$("evoBody").addEventListener("click",e=>{
  const rb=e.target.closest("[data-evorange]");
  if(rb){
    const r=rb.dataset.evorange;
    if((r==="7"||r==="30"||r==="all")&&r!==evoRange){evoRange=r;evoSelected=null;renderEvo(true);}
    return;
  }
  if(e.target.closest('[data-evoact="editGoal"]')){openGoalEdit();return}
  const svg=e.target.closest(".evo-chart svg");
  if(svg)pickEvoPoint(svg,e.clientX);
});
