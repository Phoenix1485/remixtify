"use strict";(()=>{var m=`.srd-cat-track {
  position: relative !important;
  overflow: visible !important;
}

#spotify-redesign-progress-cat {
  --srd-cat-progress: 0;
  position: absolute;
  left: calc(var(--srd-cat-progress) * (100% - 18px));
  top: -16px;
  z-index: 8;
  width: 18px;
  height: 18px;
  pointer-events: none;
  font-size: 16px;
  line-height: 18px;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55));
  transform: translateX(-2px);
  transition: left 160ms linear;
  user-select: none;
}

`;var g="progress-cat",c="spotify-redesign-progress-cat-style",y="spotify-redesign-progress-cat",u=['[data-testid="playback-progressbar"]',".playback-progressbar",".progress-bar",'[class*="playback-progressbar"]'],a,t;function v(){let e=document.querySelector(".playback-bar, .main-nowPlayingBar-nowPlayingBar");if(e)for(let i of u){let r=e.querySelector(i);if(r)return r}for(let i of u){let r=document.querySelector(i);if(r)return r}return null}function h(e){let i=e.matches('input[type="range"]')?e:e.querySelector('input[type="range"]');if(i){let s=Number(i.value),n=Number(i.max||100);if(Number.isFinite(s)&&Number.isFinite(n)&&n>0)return Math.max(0,Math.min(1,s/n))}let r=e.querySelector('[role="slider"]')||(e.getAttribute("role")==="slider"?e:null);if(r){let s=Number(r.getAttribute("aria-valuenow")),n=Number(r.getAttribute("aria-valuemax")||100);if(Number.isFinite(s)&&Number.isFinite(n)&&n>0)return Math.max(0,Math.min(1,s/n))}let o=e.querySelector('[class*="progressFill"], [class*="foreground"]');if(o){let n=getComputedStyle(o).transform.match(/^matrix\(([^,]+),/);if(n)return Math.max(0,Math.min(1,Number(n[1])));let d=parseFloat(getComputedStyle(o).width);if(Number.isFinite(d)&&e.clientWidth>0)return Math.max(0,Math.min(1,d/e.clientWidth))}return 0}function b(){let e=v();e&&t?.parentElement!==e&&(t?.remove(),t=document.createElement("div"),t.id=y,t.textContent="\u{1F408}",t.title="Progress Cat",e.classList.add("srd-cat-track"),e.appendChild(t))}function p(){b();let e=t?.parentElement;t&&e&&t.style.setProperty("--srd-cat-progress",String(h(e)))}function l(){a!==void 0&&(window.clearInterval(a),a=void 0),document.visibilityState==="visible"&&(p(),a=window.setInterval(p,250))}var E={activate(){if(!document.getElementById(c)){let e=document.createElement("style");e.id=c,e.textContent=m,document.head.appendChild(e)}document.addEventListener("visibilitychange",l),l()},deactivate(){document.removeEventListener("visibilitychange",l),a!==void 0&&window.clearInterval(a),a=void 0,t?.parentElement?.classList.remove("srd-cat-track"),t?.remove(),t=void 0,document.getElementById(c)?.remove()}};window.SpotifyRedesign?.registerPackage(g,E);})();
