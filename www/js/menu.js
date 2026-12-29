/* ProVia - menu.js */
"use strict";
/* ================= Menu principal ⋮ ================= */
const menuEl=$("menu"),menuBtn=$("menuBtn");let menuOpen=false;
function openMenu(){menuOpen=true;menuEl.classList.add("on");menuBtn.setAttribute("aria-expanded","true");updateLock();}
function closeMenu(){menuOpen=false;menuEl.classList.remove("on");menuBtn.setAttribute("aria-expanded","false");updateLock();}
function toggleMenu(){menuOpen?closeMenu():openMenu();}
menuBtn.onclick=e=>{e.stopPropagation();toggleMenu();};
document.addEventListener("click",e=>{if(menuOpen&&!e.target.closest(".menu-wrap"))closeMenu()});
$("miProfile").onclick=()=>{closeMenu();openNameEdit()};
$("miEvo").onclick=()=>{closeMenu();openEvo()};
$("miNotif").onclick=()=>{closeMenu();openNotif("hist")};
$("miBackup").onclick=()=>{closeMenu();openBackup()};
$("miTheme").onclick=()=>{toggleTheme();if(NATIVE){try{NATIVE.vibrate(8)}catch(e){}}};
$("miGuide").onclick=()=>{closeMenu();openGuide()};
$("miAbout").onclick=()=>{closeMenu();openAbout()};
