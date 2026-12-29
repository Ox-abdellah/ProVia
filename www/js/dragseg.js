/* ProVia - dragseg.js : barre segmentée que l'on peut faire glisser (semaines, 7/30/Tout) */
"use strict";
function dragSeg(box){
  const ind=box.querySelector(".wk-ind"),btns=[...box.querySelectorAll("button")];
  if(!ind||box._seg)return;box._seg=true;
  let x0=0,moving=false,down=false,target=null,skip=false,raf=0,px=0;
  const nearest=x=>btns.reduce((a,b)=>{const c=e=>{const r=e.getBoundingClientRect();return Math.abs(r.left+r.width/2-x)};return c(b)<c(a)?b:a});
  const paint=()=>{
    raf=0;if(!moving)return;
    const r=box.getBoundingClientRect(),w=ind.offsetWidth;
    ind.style.setProperty("--tx",Math.max(4,Math.min(box.clientWidth-w-4,px-r.left-w/2))+"px");
    target=nearest(px);btns.forEach(b=>b.classList.toggle("on",b===target));
  };
  let w0=0,gt=0;
  // le verre reste en permanence : la carte de réfraction suit la taille de l'indicateur
  if(window.ResizeObserver)new ResizeObserver(()=>{clearTimeout(gt);gt=setTimeout(()=>glass(ind,ind.offsetWidth,ind.offsetHeight),40)}).observe(ind,{box:"border-box"});
  const lens=v=>{
    if(v&&!w0){w0=ind.offsetWidth;ind.style.width=w0+22+"px";box.classList.add("lens")}
    else if(!v&&w0){ind.style.width=w0+"px";w0=0;box.classList.remove("lens")}
  };
  box.addEventListener("touchstart",e=>e.stopPropagation(),{passive:true}); // pas de changement de mois
  box.addEventListener("pointerdown",e=>{down=true;moving=false;skip=false;x0=e.clientX;lens(true);release(true)});
  box.addEventListener("pointermove",e=>{
    if(!down)return;px=e.clientX;
    if(!moving){if(Math.abs(px-x0)<6)return;moving=true;ind.style.transition="none";try{box.setPointerCapture(e.pointerId)}catch(_){}}
    if(!raf)raf=requestAnimationFrame(paint);
  });
  const EV=["pointerup","pointercancel","touchend","touchcancel","blur"];
  const release=on=>EV.forEach(n=>window[on?"addEventListener":"removeEventListener"](n,end,true));
  const end=e=>{
    if(e.type==="blur"&&e.target!==window)return;
    release(false);lens(false);if(!down)return;down=false;if(!moving)return;
    px=e.type==="pointerup"?e.clientX:px;paint();moving=false;ind.style.transition="";
    if(target){ind.style.setProperty("--tx",target.offsetLeft+"px");target.click();skip=true;}
  };
  box.addEventListener("click",e=>{if(skip&&e.isTrusted){e.stopPropagation();skip=false}},true);
}

/* Liquid Glass : centre transparent, bords qui réfractent le fond (SVG displacement, Chromium/WebView). */
const glassIds={};
function glass(el,w,h){
  const id="lg"+w+"x"+h;if(!w||!h)return;
  if(!glassIds[id]){
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const g=c.getContext("2d"),im=g.createImageData(w,h),r=h/2,edge=r*.75;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=x+.5-Math.max(r,Math.min(w-r,x+.5)),dy=y+.5-r,d=Math.hypot(dx,dy)||1;
      const k=Math.pow(Math.max(0,Math.min(1,1-(r-d)/edge)),2),i=(y*w+x)*4;
      im.data[i]=128-dx/d*k*127;im.data[i+1]=128-dy/d*k*127;im.data[i+2]=128;im.data[i+3]=255;
    }
    g.putImageData(im,0,0);
    document.body.insertAdjacentHTML("beforeend",`<svg width="0" height="0" style="position:absolute"><filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" width="${w}" height="${h}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${Math.round(h*.7)}" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
    glassIds[id]=1;
  }
  el.style.backdropFilter=`url(#${id}) saturate(1.6)`;
}
