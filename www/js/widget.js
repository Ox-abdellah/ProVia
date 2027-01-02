/* ProVia - widget.js : envoie historique et couleur aux widgets et à la Now Bar */
"use strict";
(function(){
  if(!NATIVE||!NATIVE.setWidget)return;
  const cv=document.createElement("canvas").getContext("2d");let t=0,sent;
  const push=()=>{clearTimeout(t);t=setTimeout(()=>{try{
    cv.fillStyle=getComputedStyle(root).getPropertyValue("--acc").trim();
    const j=JSON.stringify({days:S.data,goalMs:(S.goal||6)*3600000,acc:cv.fillStyle});
    if(j!==sent){sent=j;NATIVE.setWidget(j)}
  }catch(e){}},250)};
  push();
  go.addEventListener("click",push);
  document.addEventListener("visibilitychange",push);
  new MutationObserver(push).observe(root,{attributeFilter:["data-palette","data-theme","style"]});
})();
