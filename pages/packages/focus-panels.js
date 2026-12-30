"use strict";(()=>{var s=`html.srd-extension-focus-panels .Root__nav-bar,
html.srd-extension-focus-panels .Root__right-sidebar {
  opacity: 0.46;
  filter: saturate(0.72);
  transition: opacity 180ms ease, filter 180ms ease !important;
}

html.srd-extension-focus-panels .Root__nav-bar:hover,
html.srd-extension-focus-panels .Root__nav-bar:focus-within,
html.srd-extension-focus-panels .Root__right-sidebar:hover,
html.srd-extension-focus-panels .Root__right-sidebar:focus-within {
  opacity: 1;
  filter: none;
}

@media (prefers-reduced-motion: reduce) {
  html.srd-extension-focus-panels .Root__nav-bar,
  html.srd-extension-focus-panels .Root__right-sidebar {
    transition: none !important;
  }
}
`;var i="focus-panels",t="spotify-redesign-focus-panels-style",o="srd-extension-focus-panels",a={activate(){if(!document.getElementById(t)){let e=document.createElement("style");e.id=t,e.textContent=s,document.head.appendChild(e)}document.documentElement.classList.add(o)},deactivate(){document.documentElement.classList.remove(o),document.getElementById(t)?.remove()}};window.SpotifyRedesign?.registerPackage(i,a);})();
