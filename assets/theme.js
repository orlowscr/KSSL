/* Light / dark theme. Loaded in <head> so the page never flashes the wrong one.
   Follows the device until the visitor picks a theme with the button. */
(function(){
  var root=document.documentElement,mq=matchMedia("(prefers-color-scheme: dark)"),saved=null;
  try{saved=localStorage.getItem("kssl-theme")}catch(e){}
  function apply(t){root.dataset.theme=t;var b=document.getElementById("themeBtn");
    if(b)b.setAttribute("aria-label",t==="dark"?"Switch to light mode":"Switch to dark mode")}
  apply(saved||(mq.matches?"dark":"light"));
  mq.addEventListener("change",function(e){if(!saved)apply(e.matches?"dark":"light")});
  document.addEventListener("DOMContentLoaded",function(){apply(root.dataset.theme)});
  document.addEventListener("click",function(e){if(!e.target.closest("#themeBtn"))return;
    saved=root.dataset.theme==="dark"?"light":"dark";apply(saved);try{localStorage.setItem("kssl-theme",saved)}catch(x){}});
})();
