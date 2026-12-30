"use strict";(()=>{var ha=`:root {
  --srd-primary: #7c3aed;
  --srd-secondary: #14b8a6;
  --srd-accent: var(--srd-primary);
  --srd-accent-strong: color-mix(in srgb, var(--srd-primary) 72%, white);
  --srd-panel: #090a0d;
  --srd-panel-raised: #111217;
  --srd-canvas: #060709;
  --srd-border: rgba(255, 255, 255, 0.085);
  --srd-text: #f4f4f6;
  --srd-muted: #92939c;
}

.srd-topbar-host {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-inline-start: clamp(120px, 16vw, 260px);
  margin-inline-end: 8px;
  z-index: 2147483000;
  pointer-events: auto !important;
  -webkit-app-region: no-drag !important;
}

.srd-topbar-host--fallback {
  position: fixed;
  top: 10px;
  left: 16px;
  z-index: 10000;
}

.srd-settings-button,
.srd-update-button,
.srd-button {
  border: 1px solid var(--srd-border);
  background: var(--srd-panel-raised);
  color: var(--srd-text);
  border-radius: 11px;
  cursor: pointer;
  font: inherit;
  transition: background 120ms ease, transform 120ms ease, border-color 120ms ease;
  pointer-events: auto !important;
  -webkit-app-region: no-drag !important;
  touch-action: manipulation;
}

.srd-settings-button {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  font-size: 17px;
}

.srd-update-button {
  height: 34px;
  padding: 0 13px;
  border-color: color-mix(in srgb, var(--srd-primary) 50%, transparent);
  background: color-mix(in srgb, var(--srd-primary) 18%, #0b0c0f);
  color: color-mix(in srgb, var(--srd-primary) 42%, white);
  font-size: 12px;
  font-weight: 750;
}

.srd-settings-button:hover,
.srd-update-button:hover,
.srd-button:hover {
  background: #303038;
  border-color: rgba(255, 255, 255, 0.2);
}

.srd-update-button:disabled {
  cursor: wait;
  opacity: 0.7;
  transform: none;
}

.srd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 20000;
  display: grid;
  place-items: center;
  padding: 32px;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(8px);
  pointer-events: auto !important;
  -webkit-app-region: no-drag !important;
}

.srd-backdrop button,
.srd-backdrop [role="switch"] {
  pointer-events: auto !important;
  -webkit-app-region: no-drag !important;
}

.srd-modal {
  width: min(920px, 94vw);
  max-height: min(720px, 88vh);
  overflow: hidden;
  border: 1px solid var(--srd-border);
  border-radius: 20px;
  background: var(--srd-panel);
  color: var(--srd-text);
  box-shadow: 0 28px 90px rgba(0, 0, 0, 0.55);
}

.srd-modal-header,
.srd-row,
.srd-package-card {
  display: flex;
  align-items: center;
}

.srd-modal-header {
  justify-content: space-between;
  padding: 20px 22px 12px;
}

.srd-modal-title {
  margin: 0;
  font-size: 22px;
}

.srd-close {
  border: 0;
  background: transparent;
  color: var(--srd-muted);
  cursor: pointer;
  font-size: 26px;
}

.srd-tabs {
  display: flex;
  gap: 8px;
  padding: 0 22px 14px;
  border-bottom: 1px solid var(--srd-border);
}

.srd-tab {
  min-width: 104px;
  padding: 9px 16px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--srd-muted);
  cursor: pointer;
  font-weight: 700;
}

.srd-tab[aria-selected="true"] {
  background: linear-gradient(135deg, var(--srd-primary), var(--srd-secondary));
  color: white;
  box-shadow: 0 8px 22px color-mix(in srgb, var(--srd-primary) 24%, transparent);
}

.srd-content {
  overflow: auto;
  max-height: 580px;
  padding: 22px;
}

.srd-theme-studio {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  align-items: center;
  gap: 28px;
  min-height: 178px;
  padding: 24px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--srd-primary) 24%, var(--srd-border));
  border-radius: 18px;
  background:
    radial-gradient(circle at 88% 20%, color-mix(in srgb, var(--srd-secondary) 18%, transparent), transparent 38%),
    linear-gradient(135deg, color-mix(in srgb, var(--srd-primary) 12%, #0b0c10), #08090c 60%);
}

.srd-theme-studio-copy h3 {
  margin: 6px 0 7px;
  font-size: 25px;
  letter-spacing: -0.035em;
}

.srd-theme-studio-copy p {
  max-width: 430px;
  margin: 0;
  color: var(--srd-muted);
  font-size: 13px;
  line-height: 1.5;
}

.srd-eyebrow {
  color: color-mix(in srgb, var(--srd-primary) 62%, white);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.2em;
}

.srd-theme-live-preview {
  position: relative;
  height: 132px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 15px;
  background: #050608;
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.35);
}

.srd-theme-live-preview span {
  position: absolute;
  display: block;
  border: 1px solid rgba(255, 255, 255, 0.07);
  background: #101116;
}

.srd-preview-rail {
  inset: 8px auto 8px 8px;
  width: 32px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--srd-primary) 18%, #0b0c10) !important;
}

.srd-preview-header {
  top: 8px;
  right: 8px;
  left: 48px;
  height: 22px;
  border-radius: 8px;
}

.srd-preview-card {
  top: 38px;
  bottom: 34px;
  width: calc(50% - 32px);
  border-radius: 10px;
}

.srd-preview-card--one {
  left: 48px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--srd-primary) 28%, #111218), #0b0c10) !important;
}

.srd-preview-card--two {
  right: 8px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--srd-secondary) 24%, #111218), #0b0c10) !important;
}

.srd-preview-player {
  right: 8px;
  bottom: 8px;
  left: 48px;
  height: 18px;
  border-radius: 7px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--srd-primary) 20%, #111218), #101116) !important;
}

.srd-theme-customizer {
  padding: 20px 0;
  border-bottom: 1px solid var(--srd-border);
}

.srd-theme-customizer-grid {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(310px, 1.15fr);
  gap: 12px;
}

.srd-theme-customizer .srd-color-controls {
  width: auto;
  flex-basis: auto;
}

.srd-effect-control {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  padding: 13px;
  border: 1px solid var(--srd-border);
  border-radius: 12px;
  background: #101116;
}

.srd-control-label {
  color: var(--srd-text);
  font-size: 12px;
  font-weight: 750;
}

.srd-row {
  justify-content: space-between;
  gap: 24px;
  padding: 16px 0;
  border-bottom: 1px solid var(--srd-border);
}

.srd-row h3,
.srd-package-card h3 {
  margin: 0 0 4px;
  font-size: 15px;
}

.srd-row p,
.srd-package-card p,
.srd-meta {
  margin: 0;
  color: var(--srd-muted);
  font-size: 13px;
  line-height: 1.45;
}

.srd-toggle {
  position: relative;
  flex: 0 0 auto;
  width: 44px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: #4a4a54;
  cursor: pointer;
}

.srd-toggle::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: white;
  transition: transform 150ms ease;
}

.srd-toggle[aria-checked="true"] {
  background: var(--srd-accent);
}

.srd-toggle[aria-checked="true"]::after {
  transform: translateX(20px);
}

.srd-package-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 12px;
}

.srd-package-card {
  align-items: flex-start;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--srd-border);
  border-radius: 14px;
  background: var(--srd-panel-raised);
}

.srd-package-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--srd-primary) 18%, transparent);
  font-size: 22px;
}

.srd-package-copy {
  flex: 1;
  min-width: 0;
}

.srd-button {
  margin-top: 12px;
  padding: 7px 13px;
  font-size: 12px;
  font-weight: 700;
}

.srd-button--primary {
  border-color: var(--srd-accent);
  background: var(--srd-accent);
}

.srd-button--danger {
  border-color: #ef4444;
  background: #b91c1c;
  color: white;
}

.srd-button--danger:hover {
  border-color: #f87171;
  background: #dc2626;
}

.srd-empty {
  padding: 36px 12px;
  color: var(--srd-muted);
  text-align: center;
}

.srd-confirm-copy {
  padding: 8px 22px 4px;
  color: var(--srd-muted);
  font-size: 14px;
  line-height: 1.55;
}

.srd-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 18px 22px 22px;
}

.srd-row--colors {
  align-items: flex-start;
}

.srd-color-copy {
  max-width: 360px;
}

.srd-color-controls {
  display: grid;
  flex: 0 0 224px;
  gap: 8px;
}

.srd-color-control {
  display: grid;
  grid-template-columns: 30px 1fr auto;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 5px 10px 5px 6px;
  border: 1px solid var(--srd-border);
  border-radius: 11px;
  background: #101116;
  cursor: pointer;
  -webkit-app-region: no-drag !important;
}

.srd-color-picker {
  width: 30px;
  height: 30px;
  padding: 0;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  -webkit-app-region: no-drag !important;
}

.srd-color-picker::-webkit-color-swatch-wrapper {
  padding: 0;
}

.srd-color-picker::-webkit-color-swatch {
  border: 0;
}

.srd-color-name {
  color: var(--srd-text);
  font-size: 12px;
  font-weight: 700;
}

.srd-color-value {
  color: var(--srd-muted);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 10px;
}

.srd-color-reset {
  justify-self: end;
  padding: 5px 9px;
  border: 0;
  background: transparent;
  color: var(--srd-muted);
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  -webkit-app-region: no-drag !important;
}

.srd-color-reset:hover {
  color: var(--srd-text);
}

.srd-segmented {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--srd-border);
  border-radius: 11px;
  background: #0d0e12;
  -webkit-app-region: no-drag !important;
}

.srd-segmented-option {
  min-height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--srd-muted);
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 750;
  -webkit-app-region: no-drag !important;
}

.srd-segmented-option:hover {
  color: var(--srd-text);
}

.srd-segmented-option[aria-pressed="true"] {
  background: color-mix(in srgb, var(--srd-primary) 24%, #17181d);
  color: #fff;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--srd-primary) 34%, transparent);
}

.srd-theme-section,
.srd-custom-css {
  padding: 20px 0;
  border-bottom: 1px solid var(--srd-border);
}

.srd-theme-heading,
.srd-custom-css-heading {
  margin-bottom: 14px;
}

.srd-theme-heading h3,
.srd-custom-css-heading h3 {
  margin: 0 0 4px;
  font-size: 14px;
}

.srd-theme-heading p,
.srd-custom-css-heading p {
  margin: 0;
  color: var(--srd-muted);
  font-size: 12px;
  line-height: 1.45;
}

.srd-theme-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.srd-theme-choice {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  align-items: center;
  gap: 11px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--srd-border);
  border-radius: 13px;
  background: #101115;
  color: var(--srd-text);
  cursor: pointer;
  text-align: left;
}

.srd-theme-choice:hover {
  border-color: rgba(255, 255, 255, 0.2);
  background: #15161b;
}

.srd-theme-choice[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--srd-primary) 62%, white 8%);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--srd-primary) 28%, transparent);
}

.srd-theme-preview {
  display: block;
  width: 64px;
  height: 42px;
  border-radius: 9px;
  background:
    radial-gradient(circle at 22% 20%, var(--srd-theme-primary), transparent 47%),
    radial-gradient(circle at 82% 78%, var(--srd-theme-secondary), transparent 44%),
    #07080a;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
}

.srd-theme-choice-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.srd-theme-choice-copy strong {
  font-size: 13px;
}

.srd-theme-choice-copy small {
  overflow: hidden;
  color: var(--srd-muted);
  font-size: 11px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.srd-css-editor {
  box-sizing: border-box;
  width: 100%;
  min-height: 170px;
  resize: vertical;
  padding: 13px 14px;
  border: 1px solid var(--srd-border);
  border-radius: 12px;
  outline: 0;
  background: #050608;
  color: #d9dae2;
  font: 12px/1.55 Consolas, "Cascadia Code", monospace;
  tab-size: 2;
}

.srd-css-editor:focus {
  border-color: color-mix(in srgb, var(--srd-primary) 64%, white 8%);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--srd-primary) 15%, transparent);
}

.srd-css-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

@media (max-width: 620px) {
  .srd-row--colors {
    align-items: stretch;
    flex-direction: column;
  }

  .srd-color-controls {
    flex-basis: auto;
    width: 100%;
  }

  .srd-theme-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 840px) {
  .srd-theme-studio {
    grid-template-columns: 1fr;
  }

  .srd-theme-live-preview {
    display: none;
  }

  .srd-theme-grid,
  .srd-theme-customizer-grid {
    grid-template-columns: 1fr;
  }
}

/* Ultra Dark: restrained near-black surfaces with user-controlled accents. */
html.srd-theme-active {
  --background-base: #050506 !important;
  --background-base-min: #050506 !important;
  --background-elevated-base: #111216 !important;
  --background-elevated-highlight: #18191e !important;
  --background-tinted-base: rgba(255, 255, 255, 0.045) !important;
  --background-tinted-highlight: rgba(255, 255, 255, 0.075) !important;
  --text-base: #f4f4f6 !important;
  --text-subdued: #92939c !important;
  --essential-base: #f4f4f6 !important;
  --essential-subdued: #92939c !important;
  --decorative-subdued: rgba(255, 255, 255, 0.08) !important;
}

html.srd-theme-active body {
  background: #030304 !important;
}

html.srd-theme-active body::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  opacity: 0;
  background: transparent;
  transition: opacity 180ms ease;
  will-change: auto;
}

html.srd-theme-active body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease;
}

html.srd-theme-active[data-srd-effect="ambient"] body {
  background:
    radial-gradient(circle at 16% -12%, color-mix(in srgb, var(--srd-primary) 10%, transparent), transparent 36%),
    radial-gradient(circle at 88% 108%, color-mix(in srgb, var(--srd-secondary) 7%, transparent), transparent 34%),
    #030304 !important;
}

html.srd-theme-active[data-srd-effect="ambient"] body::before {
  opacity: 1;
  background:
    radial-gradient(circle at 24% 24%, color-mix(in srgb, var(--srd-primary) 7%, transparent), transparent 34%),
    radial-gradient(circle at 78% 74%, color-mix(in srgb, var(--srd-secondary) 5%, transparent), transparent 30%);
}

html.srd-theme-active[data-srd-effect="grid"] body::before {
  opacity: 0.52;
  background-image:
    linear-gradient(color-mix(in srgb, var(--srd-primary) 7%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--srd-secondary) 6%, transparent) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: linear-gradient(to bottom, black, transparent 78%);
}

html.srd-theme-active[data-srd-effect="grid"] body::after {
  opacity: 1;
  background: radial-gradient(circle at 52% -5%, color-mix(in srgb, var(--srd-primary) 8%, transparent), transparent 38%);
}

html.srd-theme-active .Root,
html.srd-theme-active .Root__top-container,
html.srd-theme-active #main {
  background: transparent !important;
}

html.srd-theme-active .Root__nav-bar,
html.srd-theme-active .Root__main-view,
html.srd-theme-active .Root__right-sidebar,
html.srd-theme-active .main-yourLibraryX-library,
html.srd-theme-active .main-nowPlayingView-nowPlayingWidget {
  border: 1px solid rgba(255, 255, 255, 0.065) !important;
  border-radius: 16px !important;
  background: rgba(7, 7, 9, 0.94) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.025), 0 14px 40px rgba(0, 0, 0, 0.24) !important;
  backdrop-filter: blur(20px) !important;
}

html.srd-theme-active .main-globalNav-globalNav,
html.srd-theme-active .main-topBar-container,
html.srd-theme-active .main-topBar-topbarContent,
html.srd-theme-active [data-testid="topbar-content"] {
  background: rgba(4, 4, 5, 0.82) !important;
  backdrop-filter: blur(20px) !important;
}

html.srd-theme-active .main-globalNav-searchContainer,
html.srd-theme-active [data-testid="search-input"] {
  border-color: rgba(255, 255, 255, 0.08) !important;
  background: #101115 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.035) !important;
}

html.srd-theme-active .main-card-card,
html.srd-theme-active [data-testid="card-container"] {
  border: 1px solid rgba(255, 255, 255, 0.06) !important;
  border-radius: 15px !important;
  background: #0d0e11 !important;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.25) !important;
  transition: transform 220ms cubic-bezier(0.2, 0.75, 0.25, 1), border-color 180ms ease, background 180ms ease, box-shadow 220ms ease !important;
}

html.srd-theme-active .main-card-card:hover,
html.srd-theme-active [data-testid="card-container"]:hover {
  border-color: color-mix(in srgb, var(--srd-primary) 42%, rgba(255, 255, 255, 0.06)) !important;
  background: color-mix(in srgb, var(--srd-primary) 8%, #111217) !important;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.38) !important;
}

html.srd-theme-active .main-card-imageContainer,
html.srd-theme-active .main-card-imageContainer img,
html.srd-theme-active [data-testid="card-image"] {
  border-radius: 14px !important;
}

html.srd-theme-active [data-testid="shortcut"] {
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.065) !important;
  border-radius: 14px !important;
  background: #101115 !important;
  transition: background 160ms ease, border-color 160ms ease !important;
}

html.srd-theme-active [data-testid="shortcut"]:hover {
  border-color: color-mix(in srgb, var(--srd-secondary) 34%, rgba(255, 255, 255, 0.06)) !important;
  background: #16171b !important;
}

/* Home composition: more breathing room without replacing Spotify's modules. */
html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) {
  margin-bottom: 38px !important;
}

html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) > :first-child {
  gap: 12px !important;
}

html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) > :first-child > * {
  min-height: 56px !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.065) !important;
  border-radius: 14px !important;
  background: color-mix(in srgb, var(--srd-primary) 6%, #0d0e11) !important;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.2) !important;
  transition: transform 220ms cubic-bezier(0.2, 0.75, 0.25, 1), border-color 180ms ease, background 180ms ease, box-shadow 220ms ease !important;
}

html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) > :first-child > *:hover,
html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) > :first-child > *:focus-within {
  z-index: 2;
  border-color: color-mix(in srgb, var(--srd-primary) 40%, rgba(255, 255, 255, 0.08)) !important;
  background: color-mix(in srgb, var(--srd-primary) 12%, #111217) !important;
  box-shadow: 0 16px 34px rgba(0, 0, 0, 0.34), 0 0 24px color-mix(in srgb, var(--srd-primary) 9%, transparent) !important;
}

html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) [data-testid="shortcut-image"] {
  transition: transform 260ms cubic-bezier(0.2, 0.75, 0.25, 1), filter 220ms ease !important;
}

html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) > :first-child > *:hover [data-testid="shortcut-image"] {
  filter: saturate(1.08) contrast(1.03);
}

html.srd-theme-active [data-testid="home-page"] section[aria-label]:not([data-testid="component-shelf"]) [data-testid="play-button"] {
  display: none !important;
}

html.srd-theme-active [data-testid="home-page"] [data-testid="component-shelf"] {
  margin-bottom: 32px !important;
}

html.srd-theme-active [data-testid="home-page"] [data-testid="component-shelf"] [data-testid="rich-title-row-shelf-header"] {
  margin-bottom: 14px !important;
}

html.srd-theme-active [data-testid="home-page"] [data-testid="component-shelf"] [data-testid="grid-container"] {
  column-gap: 16px !important;
  padding-inline: 40px !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card {
  border-radius: 18px !important;
  transform-origin: center bottom;
  transition: transform 240ms cubic-bezier(0.2, 0.75, 0.25, 1), border-color 180ms ease, background 180ms ease, box-shadow 240ms ease !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card:hover,
html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card:focus-within {
  z-index: 3;
  border-color: color-mix(in srgb, var(--srd-primary) 42%, rgba(255, 255, 255, 0.08)) !important;
  background: color-mix(in srgb, var(--srd-primary) 9%, #111217) !important;
  box-shadow: 0 22px 44px rgba(0, 0, 0, 0.4), 0 0 28px color-mix(in srgb, var(--srd-primary) 7%, transparent) !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card [data-testid="card-image"] {
  transition: transform 300ms cubic-bezier(0.2, 0.75, 0.25, 1), filter 220ms ease !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card:hover [data-testid="card-image"] {
  filter: saturate(1.06) contrast(1.025);
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card [data-testid="play-button"],
html.srd-theme-active .contentSpacing [data-testid="play-button"] {
  transition: transform 180ms cubic-bezier(0.2, 0.75, 0.25, 1), filter 180ms ease !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card [data-testid="play-button"]:hover,
html.srd-theme-active .contentSpacing [data-testid="play-button"]:hover {
  filter: brightness(1.08) drop-shadow(0 7px 14px color-mix(in srgb, var(--srd-primary) 30%, transparent));
}

html.srd-theme-active .contentSpacing button:not([data-testid="play-button"]) {
  margin-inline: 3px !important;
  transition: color 160ms ease, background 160ms ease, border-color 160ms ease, transform 180ms cubic-bezier(0.2, 0.75, 0.25, 1) !important;
}

html.srd-theme-active .contentSpacing button:not([data-testid="play-button"]):hover {
  background: color-mix(in srgb, var(--srd-primary) 10%, #111217) !important;
}

html.srd-theme-active .main-trackList-trackListRow {
  border: 1px solid transparent !important;
  border-radius: 12px !important;
  transition: background 140ms ease, border-color 140ms ease !important;
}

html.srd-theme-active .main-trackList-trackListRow:hover,
html.srd-theme-active .main-trackList-trackListRow[aria-selected="true"] {
  border-color: rgba(255, 255, 255, 0.055) !important;
  background: rgba(255, 255, 255, 0.045) !important;
}

html.srd-theme-active .Root__now-playing-bar,
html.srd-theme-active .main-nowPlayingBar-nowPlayingBar {
  border-top: 1px solid rgba(255, 255, 255, 0.07) !important;
  background: rgba(5, 5, 6, 0.98) !important;
  box-shadow: 0 -12px 36px rgba(0, 0, 0, 0.32) !important;
  backdrop-filter: blur(22px) !important;
}

html.srd-theme-active .progress-bar__fg,
html.srd-theme-active [class*="progressBar"] [class*="foreground"] {
  background: linear-gradient(90deg, var(--srd-primary), var(--srd-secondary)) !important;
}

html.srd-theme-active h1,
html.srd-theme-active h2 {
  letter-spacing: -0.035em !important;
}

html.srd-theme-active [role="dialog"],
html.srd-theme-active [role="menu"],
html.srd-theme-active .main-contextMenu-menu {
  border: 1px solid rgba(255, 255, 255, 0.075) !important;
  border-radius: 14px !important;
  background: rgba(10, 10, 12, 0.97) !important;
  box-shadow: 0 22px 70px rgba(0, 0, 0, 0.52) !important;
  backdrop-filter: blur(22px) !important;
}

html.srd-theme-active .srd-settings-button {
  border-color: color-mix(in srgb, var(--srd-primary) 48%, rgba(255, 255, 255, 0.08)) !important;
  background: color-mix(in srgb, var(--srd-primary) 24%, #0b0b0e) !important;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.025), 0 8px 24px rgba(0, 0, 0, 0.3) !important;
}

html.srd-theme-active .srd-modal {
  border-color: color-mix(in srgb, var(--srd-primary) 24%, rgba(255, 255, 255, 0.07)) !important;
  background: #090a0d !important;
  box-shadow: 0 34px 100px rgba(0, 0, 0, 0.7) !important;
}

/* Studio changes the application composition without replacing Spotify's controls. */
@media (min-width: 1200px) {
  html.srd-theme-active[data-srd-layout="studio"] .Root__top-container:has(.Root__right-sidebar) {
    grid-template-columns: minmax(82px, 6.5vw) minmax(0, 1fr) minmax(286px, 21vw) !important;
    gap: 8px !important;
    padding-inline: 8px !important;
  }
}

html.srd-theme-active[data-srd-layout="studio"] .Root__nav-bar,
html.srd-theme-active[data-srd-layout="studio"] .Root__main-view,
html.srd-theme-active[data-srd-layout="studio"] .Root__right-sidebar {
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .Root__now-playing-bar {
  box-sizing: border-box !important;
  width: auto !important;
  margin: 0 8px 8px !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.075) !important;
  border-radius: 16px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .main-nowPlayingBar-nowPlayingBar {
  min-height: 80px !important;
  padding-inline: 18px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .main-gridContainer-gridContainer {
  gap: 18px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .main-view-container__scroll-node-child {
  padding-bottom: 22px !important;
}

html.srd-theme-active[data-srd-density="compact"] .contentSpacing {
  padding-inline: 18px !important;
}

html.srd-theme-active[data-srd-density="compact"] .main-gridContainer-gridContainer {
  gap: 10px !important;
}

html.srd-theme-active[data-srd-density="compact"] .main-card-card,
html.srd-theme-active[data-srd-density="compact"] [data-testid="card-container"] {
  padding: 10px !important;
}

html.srd-theme-active[data-srd-density="compact"] .main-trackList-trackListRow {
  min-height: 48px !important;
}

/* Current Spotify structure: relabelled by core.ts from stable IDs, test IDs and grid areas. */
html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
  box-sizing: border-box !important;
  width: 100vw !important;
  height: 100vh !important;
  padding: 10px !important;
  gap: 10px !important;
  grid-template-areas:
    "left-sidebar global-nav right-sidebar"
    "left-sidebar main-view right-sidebar"
    "left-sidebar now-playing-bar right-sidebar" !important;
  grid-template-columns: var(--srd-library-width, 260px) minmax(520px, 1fr) 420px !important;
  grid-template-rows: 62px minmax(0, 1fr) 92px !important;
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-global-nav {
  grid-area: global-nav !important;
  box-sizing: border-box !important;
  min-width: 0 !important;
  width: auto !important;
  height: auto !important;
  margin: 0 !important;
  border: 1px solid rgba(255, 255, 255, 0.07) !important;
  border-radius: 18px !important;
  background: var(--srd-panel) !important;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.3) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-global-nav > .srd-topbar-host {
  position: absolute !important;
  top: 13px !important;
  left: 142px !important;
  margin: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-left-sidebar {
  grid-area: left-sidebar !important;
  box-sizing: border-box !important;
  width: auto !important;
  height: auto !important;
  min-width: 0 !important;
  margin: 0 !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.07) !important;
  border-radius: 22px !important;
  background:
    linear-gradient(155deg, color-mix(in srgb, var(--srd-primary) 10%, transparent), transparent 26%),
    var(--srd-panel) !important;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.34) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-left-sidebar::before {
  content: "SPECTRA";
  position: absolute;
  top: 22px;
  left: 22px;
  z-index: 5;
  color: #fff;
  font-size: 13px;
  font-weight: 850;
  letter-spacing: 0.22em;
  text-shadow: 0 0 22px color-mix(in srgb, var(--srd-primary) 55%, transparent);
  pointer-events: none;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-left-sidebar::after {
  content: "";
  position: absolute;
  top: 49px;
  left: 22px;
  z-index: 5;
  width: 38px;
  height: 2px;
  border-radius: 99px;
  background: linear-gradient(90deg, var(--srd-primary), var(--srd-secondary));
  box-shadow: 0 0 14px color-mix(in srgb, var(--srd-primary) 55%, transparent);
  pointer-events: none;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid.srd-library-collapsed .srd-left-sidebar::before {
  content: "S";
  left: 50%;
  transform: translateX(-50%);
}

html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid.srd-library-collapsed .srd-left-sidebar::after {
  left: 50%;
  width: 30px;
  transform: translateX(-50%);
}

html.srd-theme-active[data-srd-layout="studio"] .srd-left-sidebar > nav {
  box-sizing: border-box !important;
  width: 100% !important;
  height: 100% !important;
  padding-top: 62px !important;
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-left-sidebar .YourLibraryX {
  width: 100% !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-main-view {
  grid-area: main-view !important;
  width: auto !important;
  height: auto !important;
  min-width: 0 !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.07) !important;
  border-radius: 22px !important;
  background: var(--srd-canvas) !important;
  box-shadow: 0 22px 55px rgba(0, 0, 0, 0.32) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-main-view .main-view-container,
html.srd-theme-active[data-srd-layout="studio"] .srd-main-view .main-view-container__scroll-node,
html.srd-theme-active[data-srd-layout="studio"] .srd-main-view .main-view-container__scroll-node > div:not(.os-scrollbar) {
  width: 100% !important;
  height: 100% !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone {
  grid-area: now-playing-bar !important;
  box-sizing: border-box !important;
  width: auto !important;
  height: auto !important;
  min-width: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: visible !important;
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player {
  box-sizing: border-box !important;
  width: 100% !important;
  height: 100% !important;
  min-width: 0 !important;
  margin: 0 !important;
  padding-inline: 16px !important;
  overflow: hidden !important;
  border: 1px solid color-mix(in srgb, var(--srd-primary) 25%, rgba(255, 255, 255, 0.07)) !important;
  border-radius: 22px !important;
  background:
    linear-gradient(100deg, color-mix(in srgb, var(--srd-primary) 9%, transparent), transparent 30%, color-mix(in srgb, var(--srd-secondary) 5%, transparent)),
    var(--srd-panel) !important;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.44), inset 0 1px rgba(255, 255, 255, 0.035) !important;
}

html.srd-theme-active .srd-player [data-testid="progress-bar-background"] > * {
  background: linear-gradient(90deg, var(--srd-primary), var(--srd-secondary)) !important;
}

html.srd-theme-active [data-testid="home-ad-card"] {
  border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important;
  background-color: #08090b !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card {
  overflow: hidden !important;
  border-radius: 18px !important;
  background: #0d0e12 !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.055), 0 12px 28px rgba(0, 0, 0, 0.2) !important;
  transition: transform 240ms cubic-bezier(0.2, 0.75, 0.25, 1), box-shadow 220ms ease, background 180ms ease, border-color 180ms ease !important;
}

html.srd-theme-active [data-testid="carousel-scroller"] .e-10451-card:hover {
  background: color-mix(in srgb, var(--srd-primary) 8%, #111218) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--srd-primary) 42%, transparent), 0 16px 34px rgba(0, 0, 0, 0.3) !important;
}

html.srd-theme-active [data-testid="card-image"],
html.srd-theme-active [data-testid="cover-art-image"] {
  border-radius: 14px !important;
}

html.srd-theme-active .contentSpacing button {
  border: 1px solid rgba(255, 255, 255, 0.07) !important;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.22) !important;
}

/* Page action bar: replace Spotify's circle controls with a stable, even button rail. */
html.srd-theme-active [data-testid="action-bar"] {
  padding-block: 18px !important;
}

html.srd-theme-active [data-testid="action-bar-row"] {
  align-items: center !important;
  gap: 8px !important;
}

html.srd-theme-active [data-testid="action-bar-row"] button:not([role="combobox"]):not([data-testid="play-button"]) {
  box-sizing: border-box !important;
  display: grid !important;
  place-items: center !important;
  flex: 0 0 44px !important;
  width: 44px !important;
  min-width: 44px !important;
  height: 44px !important;
  min-height: 44px !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  border-radius: 12px !important;
  color: var(--srd-text) !important;
  background: color-mix(in srgb, var(--srd-primary) 7%, #101116) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.035), 0 8px 18px rgba(0, 0, 0, 0.22) !important;
  transform: none !important;
  transition: color 150ms ease, border-color 150ms ease, background 150ms ease, box-shadow 150ms ease !important;
}

html.srd-theme-active [data-testid="action-bar-row"] button:not([role="combobox"]):not([data-testid="play-button"]):hover,
html.srd-theme-active [data-testid="action-bar-row"] button:not([role="combobox"]):not([data-testid="play-button"]):focus-visible {
  border-color: color-mix(in srgb, var(--srd-primary) 48%, rgba(255, 255, 255, 0.1)) !important;
  background: color-mix(in srgb, var(--srd-primary) 15%, #131419) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.05), 0 10px 24px rgba(0, 0, 0, 0.3) !important;
  transform: none !important;
}

html.srd-theme-active [data-testid="action-bar-row"] [data-testid="play-button"] {
  box-sizing: border-box !important;
  display: grid !important;
  place-items: center !important;
  flex-basis: 58px !important;
  width: 58px !important;
  min-width: 58px !important;
  height: 44px !important;
  min-height: 44px !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
  border: 0 !important;
  border-radius: 14px !important;
  color: #050507 !important;
  background: linear-gradient(135deg, var(--srd-primary), var(--srd-secondary)) !important;
  box-shadow: 0 10px 26px color-mix(in srgb, var(--srd-primary) 24%, rgba(0, 0, 0, 0.35)) !important;
  transform: none !important;
  transition: filter 150ms ease, box-shadow 150ms ease !important;
}

html.srd-theme-active [data-testid="action-bar-row"] button > span {
  display: grid !important;
  width: 100% !important;
  height: 100% !important;
  place-items: center !important;
  border-radius: inherit !important;
  background: transparent !important;
  transform: none !important;
}

html.srd-theme-active [data-testid="action-bar-row"] button svg {
  color: inherit !important;
  fill: currentColor !important;
  transform: none !important;
}

html.srd-theme-active [data-testid="action-bar-row"] [data-testid="add-button"] svg,
html.srd-theme-active [data-testid="action-bar-row"] button[aria-label^="Download" i] svg {
  display: none !important;
}

html.srd-theme-active [data-testid="action-bar-row"] [data-testid="add-button"]::before {
  content: "+";
  font-size: 25px;
  font-weight: 420;
  line-height: 1;
}

html.srd-theme-active [data-testid="action-bar-row"] button[aria-label^="Download" i]::before {
  content: "\\2193";
  font-size: 23px;
  font-weight: 520;
  line-height: 1;
}

html.srd-theme-active [data-testid="action-bar-row"] button[role="combobox"] {
  height: 40px !important;
  padding-inline: 13px !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  border-radius: 11px !important;
  background: #101116 !important;
  box-shadow: none !important;
  transform: none !important;
}

/* Workbench composition: detail pages become a split music workspace. */
html.srd-theme-active[data-srd-layout="studio"] :is(
  [data-testid="album-page"],
  [data-testid="playlist-page"]
) {
  isolation: isolate;
}

html.srd-theme-active[data-srd-layout="studio"] :is(
  [data-testid="album-page"],
  [data-testid="playlist-page"]
) > div:has([data-testid="action-bar"]) {
  z-index: 3 !important;
  height: auto !important;
  min-height: 0 !important;
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="action-bar"] {
  height: auto !important;
  min-height: 72px !important;
  padding: 14px 16px !important;
  border: 1px solid rgba(255, 255, 255, 0.07) !important;
  border-radius: 18px !important;
  background:
    linear-gradient(100deg, color-mix(in srgb, var(--srd-primary) 9%, transparent), transparent 36%),
    color-mix(in srgb, var(--srd-panel-raised) 94%, black) !important;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.26), inset 0 1px rgba(255, 255, 255, 0.025) !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="action-bar-row"] {
  width: 100% !important;
  min-height: 44px !important;
}

html.srd-theme-active[data-srd-layout="studio"] :is(
  [data-testid="album-page"],
  [data-testid="playlist-page"]
) > .contentSpacing:has([data-testid="track-list"]) {
  box-sizing: border-box !important;
  padding: 16px !important;
  border: 1px solid rgba(255, 255, 255, 0.065) !important;
  border-radius: 22px !important;
  background: color-mix(in srgb, var(--srd-panel) 96%, transparent) !important;
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.26) !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="track-list"] {
  padding: 2px !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="track-list"] > [role="presentation"]:first-child {
  margin-bottom: 10px !important;
  border-bottom: 0 !important;
  border-radius: 12px !important;
  background: rgba(255, 255, 255, 0.025) !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="tracklist-row"] {
  box-sizing: border-box !important;
  width: calc(100% - 8px) !important;
  min-height: 58px !important;
  margin: 5px 4px !important;
  padding-inline: 8px !important;
  border: 1px solid rgba(255, 255, 255, 0.048) !important;
  border-radius: 14px !important;
  background: color-mix(in srgb, var(--srd-panel-raised) 78%, transparent) !important;
  box-shadow: inset 3px 0 color-mix(in srgb, var(--srd-primary) 22%, transparent) !important;
  transform: none !important;
  transition: border-color 150ms ease, background 150ms ease, box-shadow 150ms ease !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="tracklist-row"]:hover,
html.srd-theme-active[data-srd-layout="studio"] [data-testid="tracklist-row"][aria-selected="true"] {
  border-color: color-mix(in srgb, var(--srd-primary) 28%, rgba(255, 255, 255, 0.06)) !important;
  background: color-mix(in srgb, var(--srd-primary) 9%, var(--srd-panel-raised)) !important;
  box-shadow: inset 3px 0 var(--srd-primary), 0 8px 20px rgba(0, 0, 0, 0.2) !important;
  transform: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="tracklist-row"] button {
  transform: none !important;
}

/* Home is a bento dashboard: pairs of independent shelves instead of one long feed. */
html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] > .contentSpacing {
  box-sizing: border-box !important;
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  align-items: start !important;
  gap: 18px !important;
  width: 100% !important;
  padding: 24px 28px 54px !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] > .contentSpacing > section[aria-label]:not([data-testid="component-shelf"]) {
  grid-column: 1 / -1 !important;
  margin: 0 0 4px !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="component-shelf"] {
  box-sizing: border-box !important;
  min-width: 0 !important;
  width: 100% !important;
  margin: 0 !important;
  padding: 16px 0 12px !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.06) !important;
  border-radius: 22px !important;
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--srd-primary) 6%, transparent), transparent 44%),
    color-mix(in srgb, var(--srd-panel) 95%, transparent) !important;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.22) !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="component-shelf"]:nth-of-type(3n + 1),
html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="component-shelf"]:has(> [data-testid="grid-container"]) {
  grid-column: 1 / -1 !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="rich-title-row-shelf-header"] {
  box-sizing: border-box !important;
  width: 100% !important;
  padding-inline: 18px !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="carousel-scroller"] {
  box-sizing: border-box !important;
  width: 100% !important;
  padding-inline: 10px !important;
  scroll-padding-inline: 10px !important;
}

html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="carousel-scroller"] .e-10451-card {
  min-width: 172px !important;
  max-width: 214px !important;
  border: 1px solid rgba(255, 255, 255, 0.055) !important;
  border-radius: 17px !important;
  background: color-mix(in srgb, var(--srd-panel-raised) 88%, transparent) !important;
}

/* Now Playing is its own instrument panel, not a continuation of the center feed. */
html.srd-theme-active[data-srd-layout="studio"] .srd-right-sidebar {
  padding: 7px !important;
  border-radius: 24px !important;
  background:
    linear-gradient(175deg, color-mix(in srgb, var(--srd-secondary) 7%, transparent), transparent 30%),
    var(--srd-panel) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-right-sidebar [data-testid="NPV_Panel_OpenDiv"]::before {
  content: "NOW / PLAYING";
  display: block;
  margin: 4px 10px 12px;
  color: color-mix(in srgb, var(--srd-secondary) 58%, white);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.18em;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-right-sidebar [data-testid="cover-art-image"],
html.srd-theme-active[data-srd-layout="studio"] .srd-right-sidebar [data-testid="npv-artist-bio-button"] {
  border-radius: 18px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-right-sidebar [data-testid="context-item-info-title"] {
  letter-spacing: -0.025em !important;
}

@media (min-width: 1250px) {
  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) {
    box-sizing: border-box !important;
    display: grid !important;
    grid-template-columns: minmax(300px, 350px) minmax(0, 1fr) !important;
    grid-template-areas:
      "identity commands"
      "identity collection"
      "recommendations recommendations" !important;
    align-items: start !important;
    gap: 16px !important;
    width: 100% !important;
    padding: 74px 18px 18px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > :first-child {
    grid-area: identity !important;
    align-self: start !important;
    position: sticky !important;
    top: 18px !important;
    min-width: 0 !important;
    height: auto !important;
    min-height: 520px !important;
    overflow: hidden !important;
    border: 1px solid rgba(255, 255, 255, 0.07) !important;
    border-radius: 24px !important;
    background:
      radial-gradient(circle at 50% 18%, color-mix(in srgb, var(--srd-primary) 17%, transparent), transparent 42%),
      var(--srd-panel) !important;
    box-shadow: 0 22px 54px rgba(0, 0, 0, 0.32) !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > :first-child > .contentSpacing {
    box-sizing: border-box !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 20px !important;
    width: 100% !important;
    height: auto !important;
    min-height: 520px !important;
    padding: 24px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > :first-child button[aria-label="View album artwork"] {
    align-self: center !important;
    width: min(100%, 260px) !important;
    height: auto !important;
    aspect-ratio: 1 !important;
    margin: 0 !important;
    overflow: hidden !important;
    border: 1px solid rgba(255, 255, 255, 0.09) !important;
    border-radius: 20px !important;
    box-shadow: 0 24px 46px rgba(0, 0, 0, 0.4) !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > :first-child .contentSpacing > div:last-child {
    box-sizing: border-box !important;
    width: 100% !important;
    min-width: 0 !important;
    padding: 0 !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > :first-child h1 {
    font-size: clamp(28px, 3vw, 46px) !important;
    line-height: 1.02 !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > div:has([data-testid="action-bar"]) {
    grid-area: commands !important;
    position: static !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > .contentSpacing:has([data-testid="track-list"]) {
    grid-area: collection !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] :is(
    [data-testid="album-page"],
    [data-testid="playlist-page"]
  ) > .contentSpacing:has([data-testid="component-shelf"]) {
    grid-area: recommendations !important;
    padding-inline: 0 !important;
  }
}

@media (max-width: 1249px) {
  html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] > .contentSpacing {
    grid-template-columns: minmax(0, 1fr) !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] [data-testid="home-page"] [data-testid="component-shelf"] {
    grid-column: 1 !important;
  }
}

@media (max-width: 1499px) {
  html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
    grid-template-columns: var(--srd-library-width, 260px) minmax(480px, 1fr) 340px !important;
  }
}

@media (prefers-reduced-motion: no-preference) {
  html.srd-theme-active[data-srd-motion="on"][data-srd-effect="ambient"] body::before {
    will-change: transform;
    animation: srd-background-drift 28s ease-in-out infinite alternate;
  }

  html.srd-theme-active[data-srd-motion="on"] .main-card-card,
  html.srd-theme-active[data-srd-motion="on"] [data-testid="card-container"] {
    transition-duration: 180ms !important;
  }
}

html.srd-theme-active[data-srd-motion="off"] *,
html.srd-theme-active[data-srd-motion="off"] *::before,
html.srd-theme-active[data-srd-motion="off"] *::after {
  scroll-behavior: auto !important;
  animation-duration: 0.001ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.001ms !important;
}

@keyframes srd-background-drift {
  from { transform: translate3d(-1.2%, -0.8%, 0) scale(1.02); }
  to { transform: translate3d(1.2%, 0.8%, 0) scale(1.035); }
}

/* Liquid Glass workspace --------------------------------------------------- */
:root {
  --srd-wallpaper-image: linear-gradient(138deg, #090716, #34235f 52%, #ba8dd8);
  --srd-glass: rgba(12, 13, 19, 0.52);
  --srd-glass-heavy: rgba(8, 9, 14, 0.72);
  --srd-glass-soft: rgba(255, 255, 255, 0.075);
  --srd-glass-border: rgba(255, 255, 255, 0.19);
  --srd-glass-highlight: rgba(255, 255, 255, 0.34);
  --srd-glass-shadow: 0 24px 70px rgba(0, 0, 0, 0.34), inset 0 1px rgba(255, 255, 255, 0.18);
}

html.srd-theme-active body {
  position: relative;
  isolation: isolate;
  background: #050509 !important;
}

.srd-wallpaper-layer,
.srd-starfield {
  position: fixed;
  inset: 0;
  pointer-events: none;
}

.srd-wallpaper-layer {
  z-index: -2;
  background-color: #11111a;
  background-image: var(--srd-wallpaper-image);
  background-position: center;
  background-size: cover;
  filter: saturate(1.04) contrast(1.02);
  transform: scale(1.015);
}

.srd-wallpaper-layer::after {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 52% 42%, transparent 16%, rgba(3, 4, 9, 0.28) 78%),
    linear-gradient(180deg, rgba(3, 4, 9, 0.08), rgba(3, 4, 9, 0.32));
}

.srd-starfield {
  z-index: -1;
  overflow: hidden;
}

.srd-shooting-star {
  --srd-star-top: 4%;
  --srd-star-right: -14%;
  position: absolute;
  top: var(--srd-star-top);
  right: var(--srd-star-right);
  width: clamp(70px, 9vw, 150px);
  height: 1px;
  border-radius: 99px;
  opacity: 0;
  background: linear-gradient(90deg, transparent, rgba(229, 241, 255, 0.92));
  box-shadow: 0 0 10px rgba(207, 225, 255, 0.7);
  transform: translate3d(0, 0, 0) rotate(-38deg);
  animation: srd-starfall 8.4s linear infinite;
  animation-delay: calc(var(--srd-star-index) * -1.73s);
}

.srd-shooting-star::after {
  content: "";
  position: absolute;
  top: 50%;
  right: -2px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: white;
  box-shadow: 0 0 10px 2px rgba(226, 237, 255, 0.9);
  transform: translateY(-50%);
}

.srd-shooting-star:nth-child(2n) { --srd-star-top: 17%; animation-duration: 10.8s; }
.srd-shooting-star:nth-child(3n) { --srd-star-top: 32%; animation-duration: 12.6s; }
.srd-shooting-star:nth-child(4n) { --srd-star-top: 48%; animation-duration: 9.7s; }
.srd-shooting-star:nth-child(5n) { --srd-star-top: 9%; width: 82px; animation-duration: 14.2s; }
.srd-shooting-star:nth-child(7n) { --srd-star-top: 62%; width: 104px; }

html.srd-theme-active[data-srd-motion="off"] .srd-shooting-star {
  display: none;
}

html.srd-theme-active .Root,
html.srd-theme-active #main {
  position: relative;
  z-index: 1;
}

html.srd-theme-active :is(
  .Root__nav-bar,
  .Root__main-view,
  .Root__right-sidebar,
  .main-yourLibraryX-library,
  .main-nowPlayingView-nowPlayingWidget,
  .srd-modal,
  [role="dialog"],
  [role="menu"]
) {
  border-color: var(--srd-glass-border) !important;
  background: var(--srd-glass) !important;
  box-shadow: var(--srd-glass-shadow) !important;
  backdrop-filter: blur(30px) saturate(1.45) !important;
}

html.srd-theme-active .main-globalNav-globalNav,
html.srd-theme-active .main-topBar-container,
html.srd-theme-active .main-topBar-topbarContent,
html.srd-theme-active [data-testid="topbar-content"] {
  background: transparent !important;
  backdrop-filter: none !important;
}

html.srd-theme-active .main-card-card,
html.srd-theme-active [data-testid="card-container"],
html.srd-theme-active [data-testid="shortcut"] {
  border-color: rgba(255, 255, 255, 0.15) !important;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0.045)) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.16), 0 14px 32px rgba(0, 0, 0, 0.2) !important;
  backdrop-filter: blur(22px) saturate(1.35) !important;
}

html.srd-theme-active .main-card-card:hover,
html.srd-theme-active [data-testid="card-container"]:hover,
html.srd-theme-active [data-testid="shortcut"]:hover {
  border-color: color-mix(in srgb, var(--srd-primary) 44%, rgba(255, 255, 255, 0.24)) !important;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.07)) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.22), 0 20px 46px rgba(0, 0, 0, 0.28) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
  grid-template-areas:
    "global-nav global-nav now-playing-bar"
    "left-sidebar main-view now-playing-bar" !important;
  grid-template-columns: var(--srd-library-width, 252px) minmax(520px, 1fr) clamp(350px, 28vw, 470px) !important;
  grid-template-rows: 64px minmax(0, 1fr) !important;
  padding: 12px !important;
  gap: 12px !important;
}

html.srd-theme-active[data-srd-layout="studio"] body .srd-global-nav,
html.srd-theme-active[data-srd-layout="studio"] body .srd-left-sidebar,
html.srd-theme-active[data-srd-layout="studio"] body .srd-main-view {
  border: 1px solid var(--srd-glass-border) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.025)),
    rgba(8, 10, 16, 0.48) !important;
  box-shadow: var(--srd-glass-shadow) !important;
  backdrop-filter: blur(30px) saturate(1.4) !important;
}

html.srd-theme-active[data-srd-layout="studio"] body .srd-global-nav {
  border-radius: 24px !important;
}

html.srd-theme-active[data-srd-layout="studio"] body .srd-left-sidebar,
html.srd-theme-active[data-srd-layout="studio"] body .srd-main-view {
  border-radius: 30px !important;
}

html.srd-theme-active[data-srd-layout="studio"] body .srd-main-view,
html.srd-theme-active[data-srd-layout="studio"] body .srd-main-view :is(.main-view-container, .main-view-container__scroll-node) {
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-right-sidebar {
  display: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone {
  position: relative !important;
  isolation: isolate;
  grid-area: now-playing-bar !important;
  overflow: hidden !important;
  border: 1px solid var(--srd-glass-border) !important;
  border-radius: 34px !important;
  background:
    radial-gradient(circle at 50% 20%, color-mix(in srgb, var(--srd-primary) 26%, transparent), transparent 44%),
    #080910 !important;
  box-shadow: var(--srd-glass-shadow) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::before,
html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::before {
  background: linear-gradient(180deg, rgba(2, 3, 8, 0.02) 18%, rgba(3, 4, 9, 0.22) 48%, #07080d 82%, #07080d 100%);
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::after {
  inset: auto 10% 31% 10%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.44), transparent);
  box-shadow: 0 0 34px color-mix(in srgb, var(--srd-primary) 38%, transparent);
}

.srd-player-artwork {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  background:
    radial-gradient(circle at 28% 20%, color-mix(in srgb, var(--srd-secondary) 30%, transparent), transparent 38%),
    linear-gradient(145deg, #111224, #07080d);
}

.srd-player-artwork img {
  width: 100%;
  height: 72%;
  object-fit: cover;
  object-position: center;
  filter: saturate(1.08) contrast(1.03);
  transform: scale(1.02);
}

.srd-player-artwork::after {
  content: "";
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, transparent 22%, rgba(5, 6, 11, 0.12) 45%, #07080d 72%, #07080d),
    linear-gradient(90deg, rgba(5, 6, 11, 0.1), transparent 30%, transparent 70%, rgba(5, 6, 11, 0.1));
}

html.srd-theme-active[data-srd-layout="studio"] body .srd-player {
  position: absolute !important;
  inset: auto 0 0 !important;
  z-index: 2;
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-end !important;
  gap: 14px !important;
  width: 100% !important;
  height: auto !important;
  min-height: 34% !important;
  padding: 30px 26px 26px !important;
  overflow: visible !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player > * {
  position: relative;
  z-index: 2;
  width: 100% !important;
  max-width: none !important;
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player :is(
  [class*="nowPlayingBar-left"],
  [class*="nowPlayingBar-center"],
  [class*="nowPlayingBar-right"]
) {
  width: 100% !important;
  min-width: 0 !important;
  flex: 0 0 auto !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [class*="nowPlayingBar-left"] {
  order: 1;
  padding: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [class*="nowPlayingBar-center"] {
  order: 2;
  display: flex !important;
  flex-direction: column !important;
  gap: 9px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [class*="nowPlayingBar-right"] {
  order: 3;
  justify-content: center !important;
  opacity: 0.72;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="cover-art-image"] {
  display: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="context-item-info-title"] {
  font-size: clamp(22px, 2vw, 30px) !important;
  font-weight: 760 !important;
  letter-spacing: -0.035em !important;
  line-height: 1.08 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="playback-controls"] {
  width: 100% !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="play-button"] {
  box-shadow: 0 10px 30px color-mix(in srgb, var(--srd-primary) 42%, rgba(0, 0, 0, 0.34)) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="playback-progressbar"] {
  width: 100% !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="progress-bar-background"] {
  height: 5px !important;
  border-radius: 99px !important;
  background: rgba(255, 255, 255, 0.22) !important;
}

html.srd-theme-active[data-srd-layout="studio"] body [data-testid="carousel-scroller"] .e-10451-card,
html.srd-theme-active[data-srd-layout="studio"] body [data-testid="card-container"] {
  border-color: rgba(255, 255, 255, 0.15) !important;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0.045)) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.16), 0 14px 32px rgba(0, 0, 0, 0.2) !important;
  backdrop-filter: blur(22px) saturate(1.35) !important;
}

/* Wallpaper picker */
.srd-wallpaper-section,
.srd-theme-section {
  padding: 20px 0;
  border-bottom: 1px solid var(--srd-border);
}

.srd-wallpaper-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 11px;
}

.srd-wallpaper-choice {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 8px;
  padding: 8px 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.11);
  border-radius: 15px;
  color: var(--srd-text);
  background: rgba(255, 255, 255, 0.045);
  cursor: pointer;
  text-align: left;
  transition: border-color 160ms ease, background 160ms ease, transform 160ms ease;
}

.srd-wallpaper-choice:hover {
  border-color: rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.08);
  transform: translateY(-2px);
}

.srd-wallpaper-choice[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--srd-primary) 68%, white);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--srd-primary) 22%, transparent), 0 12px 28px rgba(0, 0, 0, 0.22);
}

.srd-wallpaper-choice strong {
  overflow: hidden;
  padding-inline: 2px;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.srd-wallpaper-preview {
  position: relative;
  display: block;
  height: 72px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 11px;
  background-color: #13141a;
  background-image: var(--srd-wallpaper-preview);
  background-position: center;
  background-size: cover;
}

.srd-wallpaper-preview-glass {
  position: absolute;
  right: 9px;
  bottom: 8px;
  width: 46%;
  height: 42%;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.2), 0 7px 14px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(7px);
}

.srd-wallpaper-choice--custom .srd-wallpaper-preview {
  display: grid;
  place-items: center;
  background-image:
    linear-gradient(135deg, color-mix(in srgb, var(--srd-primary) 26%, transparent), transparent),
    linear-gradient(145deg, #191a22, #0b0c11);
}

html[data-srd-wallpaper="custom"] .srd-wallpaper-choice--custom .srd-wallpaper-preview {
  background-image: var(--srd-wallpaper-image);
}

.srd-wallpaper-upload-icon {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  color: white;
  background: rgba(5, 6, 10, 0.42);
  font-size: 21px;
  backdrop-filter: blur(8px);
}

.srd-modal {
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.03)),
    rgba(9, 10, 16, 0.78) !important;
  backdrop-filter: blur(38px) saturate(1.45) !important;
}

.srd-theme-live-preview {
  background-image: var(--srd-wallpaper-image);
  background-position: center;
  background-size: cover;
}

.srd-theme-live-preview::after {
  content: "\u2726";
  position: absolute;
  top: 12px;
  right: 42%;
  color: rgba(255, 255, 255, 0.8);
  font-size: 10px;
  text-shadow: -14px 16px 0 rgba(255, 255, 255, 0.3), -30px 38px 0 rgba(255, 255, 255, 0.18);
}

.srd-theme-live-preview .srd-preview-rail,
.srd-theme-live-preview .srd-preview-header,
.srd-theme-live-preview .srd-preview-card,
.srd-theme-live-preview .srd-preview-player {
  border-color: rgba(255, 255, 255, 0.22);
  background: rgba(10, 11, 18, 0.48) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
}

.srd-theme-live-preview .srd-preview-header {
  right: 39%;
}

.srd-theme-live-preview .srd-preview-card {
  width: calc(30.5% - 25px);
}

.srd-theme-live-preview .srd-preview-card--two {
  right: 39%;
}

.srd-theme-live-preview .srd-preview-player {
  top: 8px;
  right: 8px;
  bottom: 8px;
  left: auto;
  width: 34%;
  height: auto;
  border-radius: 12px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--srd-primary) 20%, transparent), transparent 42%, rgba(6, 7, 12, 0.92) 76%),
    rgba(10, 11, 18, 0.46) !important;
}

@media (max-width: 1499px) {
  html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
    grid-template-columns: var(--srd-library-width, 230px) minmax(460px, 1fr) clamp(320px, 27vw, 390px) !important;
  }
}

@media (max-width: 1120px) {
  html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
    grid-template-areas:
      "global-nav global-nav"
      "left-sidebar main-view"
      "now-playing-bar now-playing-bar" !important;
    grid-template-columns: var(--srd-library-width, 220px) minmax(0, 1fr) !important;
    grid-template-rows: 60px minmax(0, 1fr) 116px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone {
    border-radius: 24px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player-artwork {
    width: 32%;
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player-artwork img {
    height: 100%;
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player-artwork::after {
    background: linear-gradient(90deg, transparent, #07080d 94%);
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::before {
    background: linear-gradient(90deg, transparent 12%, rgba(7, 8, 13, 0.86) 32%, #07080d 42%);
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::after {
    display: none;
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player {
    position: relative !important;
    display: grid !important;
    grid-template-columns: minmax(220px, 1fr) minmax(320px, 1.4fr) !important;
    align-items: center !important;
    min-height: 100% !important;
    padding: 14px 22px 14px 34% !important;
  }

  html.srd-theme-active[data-srd-layout="studio"] .srd-player [class*="nowPlayingBar-right"] {
    display: none !important;
  }
}

@media (max-width: 840px) {
  .srd-wallpaper-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@keyframes srd-starfall {
  0%, 10% { opacity: 0; transform: translate3d(0, 0, 0) rotate(-38deg); }
  14% { opacity: 0.95; }
  42% { opacity: 0.82; }
  48%, 100% { opacity: 0; transform: translate3d(-118vw, 112vh, 0) rotate(-38deg); }
}

/* Current Spotify player DOM: rebuild the obfuscated horizontal footer into a real vertical player card. */
html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
  grid-template-columns: var(--srd-library-width, 252px) minmax(600px, 1fr) clamp(300px, 20vw, 360px) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone {
  border-radius: 28px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::before {
  background: linear-gradient(
    180deg,
    rgba(3, 4, 9, 0.01) 0%,
    rgba(3, 4, 9, 0.02) 34%,
    rgba(5, 6, 11, 0.36) 48%,
    #07080d 68%,
    #07080d 100%
  );
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player-zone::after {
  inset: auto 13% 42% 13%;
}

.srd-player-artwork {
  pointer-events: none;
}

.srd-player-artwork img {
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  object-fit: cover;
  object-position: center;
  transform: none;
}

.srd-player-artwork::after {
  background: linear-gradient(
    180deg,
    transparent 44%,
    rgba(7, 8, 13, 0.08) 58%,
    rgba(7, 8, 13, 0.78) 84%,
    #07080d 100%
  );
}

html.srd-theme-active[data-srd-layout="studio"] body .srd-player {
  min-height: 43% !important;
  padding: 52px 24px 24px !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player > :first-child {
  box-sizing: border-box !important;
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  grid-template-rows: auto auto auto !important;
  align-items: center !important;
  gap: 16px !important;
  width: 100% !important;
  height: auto !important;
  min-width: 0 !important;
  padding: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player > :first-child > * {
  box-sizing: border-box !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: none !important;
  margin: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player > :first-child > :nth-child(1) {
  grid-row: 1;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player > :first-child > :nth-child(2) {
  grid-row: 2;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player > :first-child > :nth-child(3) {
  grid-row: 3;
  justify-content: center !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="now-playing-widget"] {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) auto !important;
  align-items: end !important;
  gap: 14px !important;
  width: 100% !important;
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player :is(
  [data-testid="CoverSlotCollapsed__container"],
  [data-testid="cover-art-button"]
) {
  display: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="now-playing-widget"] > :has(
  [data-testid="context-item-info-title"]
) {
  box-sizing: border-box !important;
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) !important;
  gap: 4px !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player :is(
  [data-testid="context-item-info-title"],
  [data-testid="context-item-info-title"] > span,
  [data-testid="context-item-link"]
) {
  display: block !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="context-item-info-title"] {
  font-size: clamp(21px, 1.45vw, 28px) !important;
  line-height: 1.12 !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player :is(
  [data-testid="context-item-info-subtitles"],
  [data-testid="context-item-info-quality"]
) {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="player-controls"] {
  display: flex !important;
  flex-direction: column !important;
  gap: 12px !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="player-controls"] > * {
  box-sizing: border-box !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="general-controls"] {
  display: flex !important;
  justify-content: center !important;
  gap: clamp(6px, 1vw, 13px) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="general-controls"] button {
  width: 38px !important;
  min-width: 38px !important;
  height: 38px !important;
  min-height: 38px !important;
  border-radius: 50% !important;
  background: rgba(255, 255, 255, 0.075) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player [data-testid="general-controls"] button:hover {
  background: rgba(255, 255, 255, 0.15) !important;
}

html.srd-theme-active[data-srd-layout="studio"] .srd-player :is(
  [data-testid="playback-progressbar"],
  [data-testid="playback-progressbar"] > *,
  [data-testid="player-controls"] [role="slider"]
) {
  width: 100% !important;
  min-width: 0 !important;
  max-width: none !important;
}

html.srd-theme-active[data-srd-layout="studio"] #main-view [data-testid="home-page"],
html.srd-theme-active[data-srd-layout="studio"] #main-view [data-testid="home-page"] > * {
  background-color: transparent !important;
}

@media (max-width: 1499px) and (min-width: 1121px) {
  html.srd-theme-active[data-srd-layout="studio"] .srd-app-grid {
    grid-template-columns: var(--srd-library-width, 220px) minmax(500px, 1fr) clamp(290px, 23vw, 340px) !important;
  }
}

/* Unified milky glass material. Keep this block last and more specific than palette themes. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] {
  --srd-glass-blur: 24px;
  --srd-glass-nav-alpha: 0.251;
  --srd-glass-shell-alpha: 0.235;
  --srd-glass-shelf-alpha: 0.229;
  --srd-glass-card-alpha: 0.035;
  --srd-glass-control-alpha: 0.083;
  --srd-glass-modal-alpha: 0.424;
  --srd-glass-player-alpha: 0.383;
  --srd-milk: rgb(226 234 255 / var(--srd-glass-card-alpha));
  --srd-milk-soft: rgb(245 248 255 / var(--srd-glass-card-alpha));
  --srd-milk-hover: rgba(244, 248, 255, 0.145);
  --srd-milk-strong: rgba(18, 22, 34, 0.44);
  --srd-milk-deep: rgba(7, 9, 16, 0.54);
  --srd-milk-border: rgba(255, 255, 255, 0.2);
  --srd-milk-border-soft: rgba(255, 255, 255, 0.115);
  --srd-milk-shine: linear-gradient(145deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.045) 42%, rgba(255, 255, 255, 0.025));
  --srd-panel: rgb(226 234 255 / var(--srd-glass-card-alpha));
  --srd-panel-raised: rgb(235 241 255 / var(--srd-glass-control-alpha));
  --srd-canvas: transparent;
  --srd-border: var(--srd-milk-border-soft);
  --background-base: transparent !important;
  --background-base-min: transparent !important;
  --background-elevated-base: rgba(224, 233, 255, 0.1) !important;
  --background-elevated-highlight: rgba(244, 248, 255, 0.16) !important;
  --background-tinted-base: rgba(232, 239, 255, 0.08) !important;
  --background-tinted-highlight: rgba(247, 250, 255, 0.15) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body {
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body::before,
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body::after {
  opacity: 0.34;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-global-nav,
  .srd-left-sidebar,
  .srd-main-view,
  .srd-right-sidebar,
  .srd-player-zone
) {
  border: 1px solid var(--srd-milk-border) !important;
  background:
    var(--srd-milk-shine),
    var(--srd-milk) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.2),
    inset 0 -1px 0 rgba(255, 255, 255, 0.035),
    0 22px 54px rgba(2, 4, 12, 0.28) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.42) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.42) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav {
  background:
    linear-gradient(110deg, rgba(255, 255, 255, 0.145), rgba(255, 255, 255, 0.045)),
    rgb(22 25 38 / var(--srd-glass-nav-alpha)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar {
  background:
    linear-gradient(165deg, rgba(255, 255, 255, 0.135), rgba(255, 255, 255, 0.035) 38%, rgba(9, 12, 21, 0.24)),
    rgb(18 22 34 / var(--srd-glass-shell-alpha)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view {
  background:
    radial-gradient(circle at 52% -8%, color-mix(in srgb, var(--srd-secondary) 12%, transparent), transparent 42%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.115), rgba(255, 255, 255, 0.025) 45%),
    rgb(13 16 27 / var(--srd-glass-shell-alpha)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone {
  container-type: inline-size;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.135), rgba(255, 255, 255, 0.025) 35%),
    rgb(8 10 18 / var(--srd-glass-shell-alpha)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone::before {
  inset: 0 0 auto !important;
  height: min(68%, 680px);
  background: linear-gradient(
    180deg,
    transparent 28%,
    rgba(5, 7, 13, 0.18) 43%,
    rgba(5, 7, 13, 0.82) 68%,
    rgba(5, 7, 13, 0.48) 86%,
    transparent 100%
  ) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone::after {
  inset: auto 12% clamp(198px, 27%, 244px) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork {
  inset: 0 0 auto !important;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  overflow: hidden;
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork::after {
  background: linear-gradient(
    180deg,
    transparent 42%,
    rgba(5, 7, 13, 0.12) 57%,
    rgba(5, 7, 13, 0.76) 82%,
    rgba(5, 7, 13, 0.94) 100%
  ) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-main-view .main-view-container,
  .srd-main-view .main-view-container__scroll-node,
  .srd-main-view .main-view-container__scroll-node-child,
  .srd-main-view .main-view-container__scroll-node > div:not(.os-scrollbar),
  .srd-left-sidebar > nav,
  .srd-left-sidebar .YourLibraryX,
  [data-testid="home-page"],
  [data-testid="home-page"] > *,
  [data-testid="home-page"] > .contentSpacing
) {
  background: transparent !important;
  background-color: transparent !important;
  box-shadow: none !important;
}

/* Center Spotify's Home filter chips without disturbing playback or card controls. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view :has(
  > button[role="checkbox"][aria-label="All"]
) {
  box-sizing: border-box;
  display: flex !important;
  justify-content: center !important;
  width: max-content !important;
  max-width: 100% !important;
  margin-inline: auto !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view .contentSpacing:has(
  [data-testid="carousel-scroller"][aria-label="Home Filters"]
) {
  justify-content: center !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view .contentSpacing:has(
  [data-testid="carousel-scroller"][aria-label="Home Filters"]
) > * {
  margin-inline: auto !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-spotlight="off"] body [data-testid="home-ad-card"] {
  display: none !important;
}

/* Glass shelves, shortcut tiles, browse tiles and media cards. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] [data-testid="component-shelf"] {
  border: 1px solid var(--srd-milk-border-soft) !important;
  background:
    linear-gradient(150deg, rgba(255, 255, 255, 0.115), rgba(255, 255, 255, 0.025) 52%),
    rgb(18 22 34 / var(--srd-glass-shelf-alpha)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 16px 36px rgba(2, 4, 12, 0.18) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.36) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.36) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] :is(
  [data-testid="shortcut"],
  section[aria-label]:not([data-testid="component-shelf"]) > :first-child > *,
  [data-testid="carousel-scroller"] .e-10451-card,
  .main-card-card,
  [data-testid="card-container"]
) {
  border: 1px solid rgba(255, 255, 255, 0.13) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.115), rgba(255, 255, 255, 0.025) 56%),
    rgb(231 238 255 / var(--srd-glass-card-alpha)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.13),
    0 12px 28px rgba(2, 4, 12, 0.16) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] :is(
  [data-testid="shortcut"],
  section[aria-label]:not([data-testid="component-shelf"]) > :first-child > *,
  [data-testid="carousel-scroller"] .e-10451-card,
  .main-card-card,
  [data-testid="card-container"]
):is(:hover, :focus-within) {
  border-color: rgba(255, 255, 255, 0.26) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.18), rgba(255, 255, 255, 0.055) 56%),
    rgba(238, 243, 255, 0.105) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 18px 38px rgba(2, 4, 12, 0.24) !important;
  transform: translateY(-2px);
}

/* Rows, action bars and identity/detail panels use the same translucent material. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  [data-testid="track-list"] > [role="presentation"]:first-child,
  [data-testid="artist-entity-view"] .contentSpacing,
  [data-testid="home-ad-card"]
) {
  border-color: var(--srd-milk-border-soft) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.018)),
    rgb(20 24 37 / var(--srd-glass-shelf-alpha)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  [data-testid="tracklist-row"],
  .main-trackList-trackListRow
):is(:hover, [aria-selected="true"]) {
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.035)),
    color-mix(in srgb, var(--srd-primary) 11%, rgba(26, 30, 44, 0.3)) !important;
}

/* Navigation controls and Spotify popovers become compact glass, too. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .main-globalNav-searchContainer,
  [data-testid="search-input"],
  [role="dialog"],
  [role="menu"],
  .main-contextMenu-menu
) {
  border: 1px solid var(--srd-milk-border) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0.035)),
    rgb(14 17 28 / var(--srd-glass-modal-alpha)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.15),
    0 18px 44px rgba(2, 4, 12, 0.3) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.4) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.4) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .main-globalNav-globalNav button,
  .main-topBar-container button,
  [data-testid="action-bar-row"] button:not([data-testid="play-button"]),
  .srd-settings-button,
  .srd-update-button
) {
  border-color: rgba(255, 255, 255, 0.15) !important;
  background: rgb(242 246 255 / var(--srd-glass-control-alpha)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.11) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.25) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.25) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .main-globalNav-globalNav button,
  .main-topBar-container button,
  [data-testid="action-bar-row"] button:not([data-testid="play-button"]),
  .srd-settings-button,
  .srd-update-button
):hover {
  border-color: rgba(255, 255, 255, 0.27) !important;
  background: rgba(248, 250, 255, 0.15) !important;
}

/* Tall edge player: information and dependable compact controls stay anchored to the bottom. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player {
  inset: auto 0 0 !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  min-height: 0 !important;
  padding: 28px 20px 18px !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player > :first-child {
  gap: 11px !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="general-controls"],
  [data-testid="playback-controls"]
) {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 8px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="general-controls"],
  [data-testid="playback-controls"]
) button {
  -webkit-appearance: none !important;
  appearance: none !important;
  forced-color-adjust: none;
  color-scheme: dark;
  display: grid !important;
  width: 38px !important;
  min-width: 38px !important;
  height: 38px !important;
  min-height: 38px !important;
  padding: 0 !important;
  border: 1px solid rgba(255, 255, 255, 0.13) !important;
  border-radius: 50% !important;
  background: rgb(244 247 255 / var(--srd-glass-control-alpha)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12) !important;
  cursor: pointer !important;
  pointer-events: auto !important;
  touch-action: manipulation;
  -webkit-app-region: no-drag;
  transition: transform 150ms ease, border-color 150ms ease, background 150ms ease, box-shadow 150ms ease !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="general-controls"],
  [data-testid="playback-controls"]
) button:is(:hover, :focus-visible) {
  border-color: rgba(255, 255, 255, 0.3) !important;
  background: rgba(248, 250, 255, 0.16) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.18), 0 8px 20px rgba(0, 0, 0, 0.22) !important;
  transform: translateY(-1px);
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="general-controls"],
  [data-testid="playback-controls"]
) button:active {
  transform: translateY(0) scale(0.95);
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player [data-testid="play-button"] {
  width: 42px !important;
  min-width: 42px !important;
  height: 42px !important;
  min-height: 42px !important;
  border-color: color-mix(in srgb, var(--srd-primary) 62%, white) !important;
  background: linear-gradient(145deg, color-mix(in srgb, var(--srd-primary) 82%, white), var(--srd-primary)) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.3), 0 8px 24px color-mix(in srgb, var(--srd-primary) 32%, transparent) !important;
}

/* Preserve Spotify's native window actions; only enlarge and modernize their hit targets. */
html.srd-theme-active body .srd-window-controls {
  display: flex !important;
  align-items: center !important;
  gap: 4px !important;
  padding: 4px !important;
  border: 1px solid rgba(255, 255, 255, 0.11) !important;
  border-radius: 15px !important;
  background: rgba(8, 10, 18, 0.38) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.08), 0 10px 28px rgba(0, 0, 0, 0.24) !important;
  -webkit-backdrop-filter: blur(20px) saturate(1.3) !important;
  backdrop-filter: blur(20px) saturate(1.3) !important;
}

html.srd-theme-active body .srd-window-control {
  -webkit-appearance: none !important;
  appearance: none !important;
  forced-color-adjust: none;
  color-scheme: dark;
  position: relative !important;
  z-index: 4 !important;
  display: grid !important;
  width: 40px !important;
  min-width: 40px !important;
  height: 34px !important;
  min-height: 34px !important;
  margin-inline: 2px !important;
  padding: 0 !important;
  place-items: center !important;
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
  border-radius: 11px !important;
  color: rgba(248, 250, 255, 0.82) !important;
  background: rgba(241, 245, 255, 0.065) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.09) !important;
  -webkit-backdrop-filter: blur(18px) saturate(1.25) !important;
  backdrop-filter: blur(18px) saturate(1.25) !important;
  cursor: default !important;
  pointer-events: auto !important;
  touch-action: manipulation;
  -webkit-app-region: no-drag;
  transition: color 140ms ease, background 140ms ease, border-color 140ms ease, transform 140ms ease !important;
}

html.srd-theme-active body .srd-window-control :is(svg, span) {
  width: 14px !important;
  height: 14px !important;
  pointer-events: none !important;
}

html.srd-theme-active body .srd-window-control:is(:hover, :focus-visible) {
  border-color: rgba(255, 255, 255, 0.27) !important;
  color: white !important;
  background: rgba(248, 250, 255, 0.15) !important;
  outline: none !important;
}

html.srd-theme-active body .srd-window-control:focus-visible {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--srd-primary) 58%, transparent) !important;
}

html.srd-theme-active body .srd-window-control:active {
  transform: scale(0.94);
}

html.srd-theme-active body .srd-window-control[data-srd-window-action="close"]:hover {
  border-color: rgba(255, 116, 126, 0.56) !important;
  background: rgba(224, 49, 64, 0.78) !important;
}

/* Redesign settings and Themes: no opaque utility panels remain. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-backdrop {
  background: rgba(4, 6, 12, 0.28) !important;
  -webkit-backdrop-filter: blur(14px) saturate(1.2) !important;
  backdrop-filter: blur(14px) saturate(1.2) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-modal {
  border: 1px solid rgba(255, 255, 255, 0.24) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.035) 42%),
    rgb(10 12 22 / var(--srd-glass-modal-alpha)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.2),
    0 34px 100px rgba(0, 0, 0, 0.45) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.45) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.45) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-theme-studio,
  .srd-effect-control,
  .srd-color-control,
  .srd-segmented,
  .srd-theme-choice,
  .srd-wallpaper-choice,
  .srd-package-card,
  .srd-css-editor
) {
  border-color: rgba(255, 255, 255, 0.15) !important;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.022)),
    rgb(232 238 255 / var(--srd-glass-card-alpha)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-tab,
  .srd-segmented-option,
  .srd-button
) {
  border: 1px solid transparent;
  background: rgba(244, 247, 255, 0.055) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-tab[aria-selected="true"],
  .srd-segmented-option[aria-pressed="true"],
  .srd-theme-choice[aria-pressed="true"],
  .srd-wallpaper-choice[aria-pressed="true"]
) {
  border-color: color-mix(in srgb, var(--srd-primary) 52%, rgba(255, 255, 255, 0.34)) !important;
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--srd-primary) 27%, rgba(255, 255, 255, 0.11)), rgba(255, 255, 255, 0.045)),
    rgba(230, 236, 255, 0.08) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 28px color-mix(in srgb, var(--srd-primary) 20%, transparent) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-theme-choice,
  .srd-wallpaper-choice,
  .srd-package-card,
  .srd-button,
  .srd-tab,
  .srd-segmented-option
):hover {
  border-color: rgba(255, 255, 255, 0.25) !important;
  background: rgba(247, 249, 255, 0.13) !important;
}

.srd-range-control {
  display: grid;
  grid-template-columns: minmax(170px, 250px) 54px;
  align-items: center;
  gap: 12px;
  min-width: 250px;
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 13px;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.02)),
    rgb(232 238 255 / var(--srd-glass-card-alpha, 0.035));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  -webkit-backdrop-filter: blur(var(--srd-glass-blur, 24px)) saturate(1.3);
  backdrop-filter: blur(var(--srd-glass-blur, 24px)) saturate(1.3);
}

.srd-range-input {
  width: 100%;
  height: 5px;
  margin: 0;
  border-radius: 999px;
  outline: none;
  accent-color: var(--srd-primary);
  cursor: pointer;
}

.srd-range-value {
  color: var(--srd-text);
  font: 700 11px/1.2 ui-monospace, SFMono-Regular, Consolas, monospace;
  text-align: right;
}

@media (max-width: 620px) {
  .srd-range-control {
    grid-template-columns: minmax(0, 1fr) 52px;
    width: 100%;
    min-width: 0;
  }
}

/* Home card sizing and text flow are maintained in layout-fixes.css. */

/* Dark liquid glass is intentionally limited to transport controls and page action circles. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] {
  --srd-liquid-control:
    radial-gradient(circle at 26% 16%, rgba(255, 255, 255, 0.13), transparent 34%),
    linear-gradient(
      145deg,
      color-mix(in srgb, var(--srd-primary) 10%, rgba(15, 18, 27, 0.88)),
      color-mix(in srgb, var(--srd-secondary) 5%, rgba(3, 5, 10, 0.94)) 72%
    );
  --srd-liquid-control-hover:
    radial-gradient(circle at 28% 14%, rgba(255, 255, 255, 0.2), transparent 38%),
    linear-gradient(
      145deg,
      color-mix(in srgb, var(--srd-primary) 18%, rgba(19, 23, 34, 0.91)),
      color-mix(in srgb, var(--srd-secondary) 8%, rgba(4, 6, 12, 0.96)) 76%
    );
  --srd-liquid-border: color-mix(in srgb, var(--srd-primary) 22%, rgba(255, 255, 255, 0.22));
  --srd-liquid-border-hover: color-mix(in srgb, var(--srd-primary) 48%, rgba(255, 255, 255, 0.34));
  --srd-liquid-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    inset 0 -7px 16px rgba(0, 0, 0, 0.2),
    0 9px 22px rgba(0, 0, 0, 0.3);
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="playback-controls"] button,
  [data-testid="action-bar-row"] button:not([role="combobox"])
) {
  -webkit-appearance: none !important;
  appearance: none !important;
  position: relative !important;
  isolation: isolate;
  overflow: hidden !important;
  display: grid !important;
  place-items: center !important;
  box-sizing: border-box !important;
  flex: 0 0 44px !important;
  width: 44px !important;
  min-width: 44px !important;
  height: 44px !important;
  min-height: 44px !important;
  padding: 0 !important;
  border: 1px solid var(--srd-liquid-border) !important;
  border-radius: 999px !important;
  color: color-mix(in srgb, var(--srd-primary) 12%, rgba(248, 250, 255, 0.9)) !important;
  background: var(--srd-liquid-control) !important;
  box-shadow: var(--srd-liquid-shadow) !important;
  -webkit-backdrop-filter: blur(24px) saturate(1.5) contrast(1.04) !important;
  backdrop-filter: blur(24px) saturate(1.5) contrast(1.04) !important;
  cursor: pointer !important;
  pointer-events: auto !important;
  touch-action: manipulation;
  -webkit-app-region: no-drag;
  transform: translateZ(0) !important;
  transition:
    color 170ms ease,
    border-color 170ms ease,
    background 170ms ease,
    box-shadow 170ms ease,
    transform 170ms cubic-bezier(0.2, 0.75, 0.25, 1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="playback-controls"] button,
  [data-testid="action-bar-row"] button:not([role="combobox"])
)::after {
  content: "";
  position: absolute;
  z-index: 0;
  inset: 1px 4px auto;
  height: 42%;
  border-radius: 999px 999px 55% 55%;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.16), transparent);
  opacity: 0.72;
  pointer-events: none;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="playback-controls"] button,
  [data-testid="action-bar-row"] button:not([role="combobox"])
) > * {
  position: relative !important;
  z-index: 2 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="playback-controls"] button,
  [data-testid="action-bar-row"] button:not([role="combobox"])
):is(:hover, :focus-visible) {
  border-color: var(--srd-liquid-border-hover) !important;
  color: white !important;
  background: var(--srd-liquid-control-hover) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    inset 0 -8px 18px rgba(0, 0, 0, 0.24),
    0 0 0 1px color-mix(in srgb, var(--srd-primary) 18%, transparent),
    0 12px 28px rgba(0, 0, 0, 0.38) !important;
  outline: none !important;
  transform: translateY(-2px) scale(1.025) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="playback-controls"] button,
  [data-testid="action-bar-row"] button:not([role="combobox"])
):active {
  box-shadow:
    inset 0 2px 8px rgba(0, 0, 0, 0.42),
    inset 0 1px rgba(255, 255, 255, 0.08),
    0 5px 13px rgba(0, 0, 0, 0.28) !important;
  transform: translateY(0) scale(0.94) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="playback-controls"] button,
  [data-testid="action-bar-row"] button:not([role="combobox"])
)[disabled] {
  cursor: default !important;
  filter: saturate(0.45) !important;
  opacity: 0.42 !important;
  transform: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body
  .srd-player [data-testid="playback-controls"] {
  gap: 7px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body
  .srd-player [data-testid="playback-controls"] button {
  flex: 0 0 40px !important;
  width: 40px !important;
  min-width: 40px !important;
  height: 40px !important;
  min-height: 40px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body
  .srd-player [data-testid="playback-controls"] [data-testid="play-button"] {
  flex: 0 0 46px !important;
  width: 46px !important;
  min-width: 46px !important;
  height: 46px !important;
  min-height: 46px !important;
  border-color: color-mix(in srgb, var(--srd-primary) 48%, rgba(255, 255, 255, 0.32)) !important;
  color: white !important;
  background:
    radial-gradient(circle at 28% 15%, rgba(255, 255, 255, 0.23), transparent 34%),
    linear-gradient(
      145deg,
      color-mix(in srgb, var(--srd-primary) 32%, rgba(16, 19, 29, 0.94)),
      color-mix(in srgb, var(--srd-secondary) 13%, rgba(3, 5, 11, 0.98)) 76%
    ) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.23),
    inset 0 -9px 18px rgba(0, 0, 0, 0.25),
    0 0 0 1px color-mix(in srgb, var(--srd-primary) 14%, transparent),
    0 12px 30px color-mix(in srgb, var(--srd-primary) 20%, rgba(0, 0, 0, 0.44)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body
  [data-testid="action-bar-row"] button[data-testid="play-button"] {
  flex: 0 0 52px !important;
  width: 52px !important;
  min-width: 52px !important;
  height: 52px !important;
  min-height: 52px !important;
  border-color: color-mix(in srgb, var(--srd-primary) 48%, rgba(255, 255, 255, 0.32)) !important;
  color: white !important;
  background:
    radial-gradient(circle at 28% 15%, rgba(255, 255, 255, 0.23), transparent 34%),
    linear-gradient(
      145deg,
      color-mix(in srgb, var(--srd-primary) 32%, rgba(16, 19, 29, 0.94)),
      color-mix(in srgb, var(--srd-secondary) 13%, rgba(3, 5, 11, 0.98)) 76%
    ) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.23),
    inset 0 -9px 18px rgba(0, 0, 0, 0.25),
    0 0 0 1px color-mix(in srgb, var(--srd-primary) 14%, transparent),
    0 12px 30px color-mix(in srgb, var(--srd-primary) 20%, rgba(0, 0, 0, 0.44)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"]
  button:not([role="combobox"])[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--srd-primary) 68%, white) !important;
  color: color-mix(in srgb, var(--srd-primary) 36%, white) !important;
  box-shadow:
    inset 0 1px rgba(255, 255, 255, 0.2),
    0 0 0 1px color-mix(in srgb, var(--srd-primary) 28%, transparent),
    0 10px 26px color-mix(in srgb, var(--srd-primary) 18%, rgba(0, 0, 0, 0.38)) !important;
}

/* Theme-aware futuristic caption controls. Native window click handlers stay untouched. */
html.srd-theme-active[data-srd-theme] body .srd-window-controls {
  position: relative !important;
  isolation: isolate;
  display: flex !important;
  align-items: center !important;
  gap: 3px !important;
  box-sizing: border-box !important;
  min-height: 42px !important;
  padding: 4px !important;
  overflow: hidden !important;
  border: 1px solid color-mix(in srgb, var(--srd-primary) 20%, rgba(255, 255, 255, 0.14)) !important;
  border-radius: 16px !important;
  background:
    radial-gradient(circle at 18% 0%, color-mix(in srgb, var(--srd-primary) 16%, transparent), transparent 44%),
    linear-gradient(150deg, rgba(15, 18, 28, 0.86), rgba(3, 5, 10, 0.94)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    inset 0 -10px 22px rgba(0, 0, 0, 0.2),
    0 10px 28px rgba(0, 0, 0, 0.34) !important;
  -webkit-backdrop-filter: blur(26px) saturate(1.55) !important;
  backdrop-filter: blur(26px) saturate(1.55) !important;
}

html.srd-theme-active[data-srd-theme] body .srd-window-controls::before {
  content: "";
  position: absolute;
  z-index: 0;
  inset: 0 12px auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--srd-primary) 58%, white), transparent);
  opacity: 0.72;
  pointer-events: none;
}

html.srd-theme-active[data-srd-theme] body .srd-window-control {
  -webkit-appearance: none !important;
  appearance: none !important;
  position: relative !important;
  z-index: 2 !important;
  display: grid !important;
  place-items: center !important;
  box-sizing: border-box !important;
  width: 40px !important;
  min-width: 40px !important;
  height: 32px !important;
  min-height: 32px !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 1px solid transparent !important;
  border-radius: 11px !important;
  color: color-mix(in srgb, var(--srd-primary) 8%, rgba(244, 247, 255, 0.78)) !important;
  background: rgba(255, 255, 255, 0.025) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.055) !important;
  -webkit-backdrop-filter: blur(18px) saturate(1.35) !important;
  backdrop-filter: blur(18px) saturate(1.35) !important;
  cursor: default !important;
  pointer-events: auto !important;
  touch-action: manipulation;
  -webkit-app-region: no-drag;
  transition:
    color 150ms ease,
    border-color 150ms ease,
    background 150ms ease,
    box-shadow 150ms ease,
    transform 150ms cubic-bezier(0.2, 0.75, 0.25, 1) !important;
}

html.srd-theme-active[data-srd-theme] body .srd-window-control:is(:hover, :focus-visible) {
  border-color: color-mix(in srgb, var(--srd-primary) 42%, rgba(255, 255, 255, 0.2)) !important;
  color: white !important;
  background:
    radial-gradient(circle at 30% 10%, rgba(255, 255, 255, 0.14), transparent 44%),
    color-mix(in srgb, var(--srd-primary) 14%, rgba(255, 255, 255, 0.045)) !important;
  box-shadow:
    inset 0 1px rgba(255, 255, 255, 0.13),
    0 0 0 1px color-mix(in srgb, var(--srd-primary) 12%, transparent),
    0 7px 18px rgba(0, 0, 0, 0.3) !important;
  outline: none !important;
  transform: translateY(-1px) !important;
}

html.srd-theme-active[data-srd-theme] body .srd-window-control:focus-visible {
  box-shadow:
    inset 0 1px rgba(255, 255, 255, 0.13),
    0 0 0 2px color-mix(in srgb, var(--srd-primary) 54%, transparent),
    0 7px 18px rgba(0, 0, 0, 0.3) !important;
}

html.srd-theme-active[data-srd-theme] body .srd-window-control:active {
  background: color-mix(in srgb, var(--srd-primary) 10%, rgba(0, 0, 0, 0.34)) !important;
  box-shadow: inset 0 2px 7px rgba(0, 0, 0, 0.38) !important;
  transform: translateY(0) scale(0.93) !important;
}

html.srd-theme-active[data-srd-theme] body .srd-window-control[data-srd-window-action="close"]:hover {
  border-color: color-mix(in srgb, #ff5b70 70%, var(--srd-primary)) !important;
  background:
    radial-gradient(circle at 30% 10%, rgba(255, 255, 255, 0.18), transparent 42%),
    color-mix(in srgb, #d92e49 78%, var(--srd-primary)) !important;
  box-shadow:
    inset 0 1px rgba(255, 255, 255, 0.18),
    0 0 18px color-mix(in srgb, #e43d58 28%, transparent) !important;
}

@media (prefers-reduced-motion: reduce) {
  html.srd-theme-active[data-srd-theme] body :is(
    .srd-player [data-testid="playback-controls"] button,
    [data-testid="action-bar-row"] button:not([role="combobox"]),
    .srd-window-control
  ) {
    transition: none !important;
  }
}
`;var ba=`/* Remixify: nach core.css laden. Die Nummern entsprechen den acht Grafik-Fixes.
   Nur das aktive Studio-Layout; Farben und Blur bleiben an die Einstellungen gekoppelt. */

/* 8. Design-System: 16/12/8 px Radien, 8/16/24 px Abst\xE4nde, ein Glas-Material. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] {
  --srd-radius-panel: 16px;
  --srd-radius-card: 12px;
  --srd-radius-button: 8px;
  --srd-space-1: 8px;
  --srd-space-2: 16px;
  --srd-space-3: 24px;
  --srd-muted: #b8c2d1;
  --srd-text: #f4f7fc;
  --srd-surface: #101923;
  /* Clarity controls opacity; brightness controls the pale tint; blur stays independent. */
  --srd-glass-surface: rgb(26 36 54 / var(--srd-material-alpha, var(--srd-glass-shell-alpha, 0.235)));
  --srd-glass-fill: linear-gradient(145deg, rgb(230 241 255 / var(--srd-glass-tint-alpha, 0.13)), rgb(230 241 255 / 3%) 65%), var(--srd-glass-surface);
  --srd-glass-control-fill: linear-gradient(145deg, rgb(240 247 255 / var(--srd-glass-tint-alpha, 0.13)), rgb(240 247 255 / 4%)), rgb(30 40 58 / var(--srd-glass-control-alpha, 0.083));
  --srd-caption-width: 138px;
  --srd-readable-accent: color-mix(in srgb, var(--srd-secondary) 55%, white);
  --text-base: var(--srd-text) !important;
  --text-subdued: var(--srd-muted) !important;
  --essential-subdued: var(--srd-muted) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-density="compact"] {
  --srd-space-2: 12px;
  --srd-space-3: 20px;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-global-nav, .srd-left-sidebar, .srd-main-view, .srd-player-zone,
  [data-testid="home-page"] [data-testid="component-shelf"]
) {
  box-sizing: border-box !important;
  min-width: 0 !important;
  min-height: 0 !important;
  border-radius: var(--srd-radius-panel) !important;
  background: var(--srd-glass-fill) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur, 24px)) saturate(1.3) !important;
  backdrop-filter: blur(var(--srd-glass-blur, 24px)) saturate(1.3) !important;
}

/* 1. Die Kopfzeile belegt die ganze Breite. Das Cover beginnt erst darunter. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-app-grid {
  grid-template-areas:
    "global-nav global-nav global-nav"
    "left-sidebar main-view now-playing-bar" !important;
  grid-template-columns: min(var(--srd-library-width, 260px), 26vw) minmax(0, 1fr) clamp(280px, 24vw, 360px) !important;
  grid-template-rows: 64px minmax(0, 1fr) !important;
  gap: var(--srd-space-2) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav {
  --srd-material-alpha: var(--srd-glass-nav-alpha);
  position: relative !important;
  z-index: 400 !important;
  isolation: isolate;
  overflow: visible !important;
  contain: none !important;
  align-items: center !important;
  padding-inline-end: var(--srd-space-1) !important;
}

/* Caption controls sit in their own panel with a 16 px gap from navigation. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme]:is([data-srd-caption="dom"], [data-srd-caption="native"]) body .srd-global-nav {
  margin-inline-end: calc(var(--srd-caption-width) + var(--srd-space-2)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-caption="native"] body .srd-app-grid {
  padding-top: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-caption="native"] body .srd-global-nav {
  margin-inline-start: 48px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-window-controls {
  position: absolute !important;
  inset: -1px calc(-1 * (var(--srd-caption-width) + var(--srd-space-2)) - 1px) auto auto !important;
  flex: 0 0 auto !important;
  align-self: center;
  justify-content: center !important;
  box-sizing: border-box !important;
  width: var(--srd-caption-width) !important;
  height: 64px !important;
  margin: 0 !important;
  border-radius: var(--srd-radius-card) !important;
  background: var(--srd-glass-fill) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur, 24px)) !important;
  backdrop-filter: blur(var(--srd-glass-blur, 24px)) !important;
  -webkit-app-region: no-drag;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-caption-owner {
  position: static !important;
  transform: none !important;
  filter: none !important;
  backdrop-filter: none !important;
}

/* Native Windows hit targets and menus keep their OS handlers. These frames are decorative. */
.srd-native-caption-frame, .srd-native-menu-frame { display: none; }

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-caption="native"] body :is(.srd-native-caption-frame, .srd-native-menu-frame) {
  position: fixed;
  z-index: 1000;
  display: block;
  top: 0;
  right: 0;
  width: var(--srd-caption-width);
  height: 64px;
  box-sizing: border-box;
  border: 1px solid var(--srd-milk-border);
  border-radius: var(--srd-radius-panel);
  background: var(--srd-glass-fill);
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) brightness(1.5);
  backdrop-filter: blur(var(--srd-glass-blur)) brightness(1.5);
  box-shadow: inset 0 1px rgb(255 255 255 / 18%), 0 8px 24px rgb(0 0 0 / 12%);
  pointer-events: none;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-caption="native"] body .srd-native-menu-frame {
  left: 0;
  right: auto;
  width: 48px;
}

/* Search creates a stacking context ABOVE the feed; no ancestor clips the dropdown. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-search-layer {
  overflow: visible !important;
  contain: none !important;
}

@media (min-width: 1121px) {
  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav .srd-nav-search-section {
    position: relative !important;
    inset: auto !important;
    transform: none !important;
    flex: 1 1 0% !important;
    min-width: 0 !important;
    margin: 0 !important;
    justify-content: center !important;
    z-index: 1;
  }
}

/* Keep Spotify's responsive search section in normal flow so its ResizeObserver
   measures the available navigation width instead of collapsing it to an icon. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav form[role="search"],
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav .srd-search-layer:has(> [data-testid="search-input"]) {
  width: 100% !important;
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav [data-testid="search-input"] {
  width: 100% !important;
  color: var(--srd-text) !important;
  caret-color: var(--srd-text) !important;
  padding-inline: 48px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-global-nav [data-testid="search-input"]::placeholder {
  color: var(--srd-muted) !important;
  opacity: 1 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-search-popover {
  z-index: 1000 !important;
  border: 1px solid var(--srd-milk-border) !important;
  border-radius: var(--srd-radius-panel) !important;
  background: linear-gradient(145deg, rgb(230 241 255 / var(--srd-glass-tint-alpha)), transparent), rgb(26 36 54 / var(--srd-glass-modal-alpha, 0.424)) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(.srd-main-view, .srd-left-sidebar, .srd-player-zone) {
  position: relative !important;
  z-index: 0;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-window-control, .srd-settings-button, .srd-update-button
) {
  border-radius: var(--srd-radius-button) !important;
  color: var(--srd-text) !important;
  background: var(--srd-glass-control-fill) !important;
  -webkit-backdrop-filter: blur(var(--srd-glass-blur)) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) !important;
}

/* 2. Nur die Hintergrund-Layer aus Spotifys Home-CSS ersetzen, nie Inhalte maskieren.
   Der Theme-Akzent verhindert fremde Orange-T\xF6ne; Cover-Farben werden nicht erzwungen. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] {
  isolation: isolate;
  background: linear-gradient(180deg, color-mix(in srgb, var(--srd-primary) 20%, transparent), transparent 340px) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view :is(
  .Q7ciR0kAsukiCprc, /* dwp-home-header.css: dekorativer Home-Hintergrund */
  .kRkvH3JcI5sYgH6J  /* dwp-home-chips-row.css: Hintergrund der klebenden Filter */
) {
  background: linear-gradient(180deg, color-mix(in srgb, var(--srd-primary) 14%, transparent), transparent) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view .kRkvH3JcI5sYgH6J {
  bottom: calc(-1 * var(--srd-space-3)) !important;
  pointer-events: none;
}

/* 3. Auch Spotifys neue verschachtelte Home-Shelves verwenden 24 px Zeilenabstand. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] :is(
  .contentSpacing:has([data-testid="component-shelf"]), .dqY3Tbw0iFQKYoz5
) {
  gap: var(--srd-space-3) !important;
  --shelf-gap-vertical: var(--srd-space-3);
  --shelf-gap-horizontal: var(--srd-space-3);
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] [data-testid="component-shelf"] {
  margin: 0 !important;
  padding: var(--srd-space-3) !important;
  height: auto !important;
  max-height: none !important;
  --shelf-fixed-max-height: none;
  --extracted-text-subdued: var(--srd-muted);
  --srd-material-alpha: var(--srd-glass-shelf-alpha);
}

/* Neutralize Spotify's negative carousel bleed so first/last cards retain their gutter. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] :is(
  [data-testid="component-shelf"], [data-testid="component-shelf"] [data-shelf="carousel"]
) {
  --shelf-carousel-margin-start-mul: 0 !important;
  --shelf-carousel-margin-end-mul: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] [data-testid="rich-title-row-shelf-header"] {
  padding-inline: 0 !important;
  margin-bottom: var(--srd-space-2) !important;
}

/* 4. Echte horizontale Scrollfl\xE4che mit sichtbarer, schmaler Scrollbar.
   Keine Maske auf Text oder Fokusrahmen; die letzte Karte ist vollst\xE4ndig erreichbar. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] [data-testid="carousel-scroller"] {
  box-sizing: border-box !important;
  min-width: 0 !important;
  max-width: 100% !important;
  width: 100% !important;
  margin-inline: 0 !important;
  padding: var(--srd-space-1) var(--srd-space-1) var(--srd-space-2) !important;
  overflow-x: auto !important;
  overflow-y: hidden !important;
  scroll-padding-inline: var(--srd-space-1) !important;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
  scrollbar-color: var(--srd-muted) transparent;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] :is([role="grid"], [data-testid="grid-container"]) {
  column-gap: var(--srd-space-2) !important;
  row-gap: var(--srd-space-2) !important;
  padding-inline: 0 !important;
  margin-inline: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] [role="row"] {
  margin-inline: 0 !important;
  column-gap: var(--srd-space-2) !important;
}

/* 4 + 5. Keine festen 276 px: Bild und zwei Textzeilen d\xFCrfen die H\xF6he bestimmen. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] [role="grid"] > [role="row"]:has(.e-10451-card),
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] [role="grid"] > [role="row"]:has(.e-10451-card) > [role="gridcell"] > [role="presentation"] {
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  align-items: stretch !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] :is(.e-10451-card, .main-card-card, [data-testid="card-container"]) {
  box-sizing: border-box !important;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  min-width: 0 !important;
  max-width: 214px !important;
  width: 100% !important;
  padding: var(--srd-space-2) !important;
  gap: var(--srd-space-1) !important;
  overflow: visible !important;
  border-radius: var(--srd-radius-card) !important;
  scroll-snap-align: start;
  background: var(--srd-glass-control-fill) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] :is(.e-10451-card__main, .e-10451-card__column) {
  flex: 0 0 auto !important;
  min-width: 0 !important;
  min-height: min-content !important;
  max-width: 100% !important;
  overflow: visible !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] :is(.e-10451-card, .main-card-card, [data-testid="card-container"])
  :is([data-encore-id="cardTitle"], [data-testid="card-title"], .e-10451-card-title,
      [data-encore-id="cardSubtitle"], .main-card-cardDescription) {
  --encore-line-clamp: 2 !important;
  display: -webkit-box !important;
  -webkit-box-orient: vertical !important;
  -webkit-line-clamp: 2 !important;
  min-width: 0 !important;
  max-width: 100% !important;
  max-height: none !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: normal !important;
  overflow-wrap: anywhere;
  line-height: 1.45 !important;
  padding-bottom: 2px;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] :is([data-encore-id="cardSubtitle"], .main-card-cardDescription),
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player [data-testid="context-item-info-subtitles"] {
  color: var(--srd-muted) !important;
  opacity: 1 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] [data-encore-id="cardSubtitle"] :is(.e-10451-line-clamp, a, span) {
  --encore-line-clamp: 2 !important;
  max-height: none !important;
  white-space: normal !important;
  color: inherit !important;
}

/* 5. Bildfl\xE4che bleibt quadratisch und schrumpft nicht unter Textdruck.
   Hintergrund dient als Fallback; src/srcset, background-image und Lazy Loading bleiben erhalten. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] :is(
  .e-10451-card > .e-10451-image__container, .main-card-imageContainer
) {
  flex-shrink: 0 !important;
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1;
  overflow: hidden !important;
  border-radius: var(--srd-radius-card) !important;
  background-color: var(--srd-surface) !important;
  background-image: linear-gradient(135deg, color-mix(in srgb, var(--srd-primary) 28%, var(--srd-surface)), var(--srd-surface));
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] :is(
  img[data-testid="card-image"], .e-10451-image__container > img, .main-card-imageContainer > img
) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
  border-radius: var(--srd-radius-card) !important;
}

/* Native Platzhalter-Icons nutzen dieselbe lesbare Farbe; Ladezust\xE4nde nicht vort\xE4uschen. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .e-10451-image__placeholder-icon {
  color: var(--srd-muted) !important;
}

/* Nur das zus\xE4tzliche Liked-Songs-Badge innerhalb des Covers versetzen. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"]
  :is(.e-10451-card, [data-testid="card-container"]):has(a[href$="/collection/tracks"])
  .e-10451-image__container :is(.e-10451-image__container, [data-testid="liked-songs-icon"]) {
  position: absolute !important;
  inset: auto auto var(--srd-space-1) var(--srd-space-1) !important;
  width: 40px !important;
  height: 40px !important;
  margin: 0 !important;
  border: 1px solid rgb(255 255 255 / 24%);
  border-radius: var(--srd-radius-button) !important;
  overflow: hidden !important;
  box-shadow: 0 3px 12px rgb(0 0 0 / 30%);
}

/* 6. Der Bibliotheks-Viewport scrollt; die letzte Zeile bekommt 24 px Auslauf. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar > nav {
  display: flex !important;
  flex-direction: column !important;
  min-height: 0 !important;
  padding-top: 64px !important;
  padding-bottom: var(--srd-space-1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar .YourLibraryX {
  flex: 1 1 auto !important;
  min-height: 0 !important;
  overflow: hidden !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar :is(
  .main-yourLibraryX-library, .os-viewport, [data-testid="library-list"]
) {
  min-height: 0 !important;
  overflow-y: auto !important;
  overflow-x: hidden !important;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--srd-muted) transparent;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar :is(
  [role="grid"], [data-testid="library-list"]
) {
  box-sizing: border-box !important;
  padding-bottom: var(--srd-space-3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar :is(
  [role="row"], .main-yourLibraryX-listItem
) {
  min-height: 64px !important;
  gap: var(--srd-space-1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar :is(
  .e-10451-image__container, .e-10451-image, [data-testid="cover-art-image"],
  [data-testid="playlist-image"], .main-yourLibraryX-listItem img
) {
  box-sizing: border-box !important;
  flex: 0 0 48px !important;
  width: 48px !important;
  min-width: 48px !important;
  height: 48px !important;
  min-height: 48px !important;
  object-fit: cover !important;
  border-radius: var(--srd-radius-button) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar :is(
  .main-yourLibraryX-header, .main-yourLibraryX-headerContent
) {
  display: flex !important;
  align-items: center !important;
  gap: var(--srd-space-1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-left-sidebar :is(
  .main-yourLibraryX-header, .main-yourLibraryX-headerContent
) button {
  display: grid !important;
  place-items: center !important;
  flex-shrink: 0;
  min-width: 32px;
  min-height: 32px;
  border-radius: var(--srd-radius-button) !important;
}

/* 7. Cover und Controls flie\xDFen in einer Karte. Kein absoluter Footer mit Leerraum. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone {
  --srd-material-alpha: var(--srd-glass-player-alpha);
  display: flex !important;
  flex-direction: column !important;
  align-self: start;
  height: auto !important;
  max-height: 100% !important;
  overflow-x: hidden !important;
  overflow-y: auto !important;
  scrollbar-width: thin;
  scrollbar-color: var(--srd-muted) transparent;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone::before,
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone::after,
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork::after {
  display: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork {
  position: relative !important;
  inset: auto !important;
  flex: 0 0 auto;
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1;
  border-radius: var(--srd-radius-panel) var(--srd-radius-panel) 0 0;
  -webkit-mask-image: linear-gradient(180deg, black 65%, transparent 100%);
  mask-image: linear-gradient(180deg, black 65%, transparent 100%);
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork--empty img {
  visibility: hidden;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork--empty {
  display: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player {
  position: relative !important;
  inset: auto !important;
  flex: 0 0 auto !important;
  min-height: 0 !important;
  padding: var(--srd-space-2) !important;
  gap: var(--srd-space-2) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="now-playing-widget"], [data-testid="now-playing-header"]
) {
  align-items: center !important;
  gap: var(--srd-space-1) !important;
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="now-playing-widget"] > :last-child:has(button) {
  display: flex !important;
  align-items: center !important;
  gap: var(--srd-space-1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="general-controls"], [class*="nowPlayingBar-right"]
) {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-wrap: wrap;
  gap: var(--srd-space-1) !important;
  opacity: 1 !important;
  color: var(--srd-muted) !important;
}

/* Spotify's current transport is general-controls, with balanced left/right groups. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="player-controls"] [data-testid="general-controls"] {
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) 46px minmax(0, 1fr) !important;
  align-items: center !important;
  width: 100% !important;
  gap: var(--srd-space-1) !important;
  margin: 0 0 var(--srd-space-1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="player-controls"] [data-testid="general-controls"] > :is(:first-child, :last-child) {
  display: flex !important;
  align-items: center !important;
  justify-content: flex-end !important;
  min-width: 0 !important;
  gap: var(--srd-space-1) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="player-controls"] [data-testid="general-controls"] > :last-child {
  justify-content: flex-start !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="player-controls"] [data-testid="general-controls"] button {
  display: grid !important;
  place-items: center !important;
  padding: 0 !important;
  margin: 0 !important;
  color: var(--srd-text) !important;
  background: var(--srd-glass-control-fill) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="player-controls"] [data-testid="control-button-playpause"] {
  width: 46px !important;
  min-width: 46px !important;
  height: 46px !important;
  min-height: 46px !important;
  border-radius: 50% !important;
  justify-self: center !important;
  color: var(--srd-text) !important;
  background: var(--srd-glass-control-fill) !important;
  border: 1px solid var(--srd-readable-accent) !important;
  box-shadow: inset 0 1px rgb(255 255 255 / 25%), 0 5px 20px color-mix(in srgb, var(--srd-primary) 24%, transparent) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="control-button-playpause"] > span {
  display: grid !important;
  place-items: center !important;
  width: 100% !important;
  height: 100% !important;
  padding: 0 !important;
  background: transparent !important;
  color: inherit !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="control-button-playpause"] svg {
  display: block;
  width: 20px;
  height: 20px;
  margin: 0 !important;
  color: var(--srd-text) !important;
  fill: currentColor !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player [data-testid="control-button-playpause"],
  [data-testid="action-bar-row"] [data-testid="play-button"]
) :is(span, svg, path) {
  color: var(--srd-text) !important;
  fill: currentColor !important;
}

/* Neutralize Spotify's opaque card hover and carousel edge scrims. */
/* Recent Spotify builds draw the black hover surface in ::after, above the
   themed background. Keep its hit target/focus outline and clear only the fill. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] :is(.e-10451-card, .main-card-card, [data-testid="card-container"])::after {
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] :is(.e-10451-card, .main-card-card, [data-testid="card-container"]) {
  transition: transform 180ms cubic-bezier(0.2, 0.7, 0.25, 1), border-color 180ms ease, box-shadow 180ms ease !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"]
  [data-testid="component-shelf"] :is(.e-10451-card, .main-card-card, [data-testid="card-container"]):is(:hover, :focus-within) {
  background: var(--srd-glass-control-fill) !important;
  border-color: color-mix(in srgb, var(--srd-secondary) 35%, rgb(255 255 255 / 26%)) !important;
  box-shadow: inset 0 1px rgb(255 255 255 / 22%), 0 8px 20px rgb(0 0 0 / 16%) !important;
  transform: translateY(-2px) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] [data-testid="play-button"] {
  background: transparent !important;
  color: var(--srd-text) !important;
  border: 0 !important;
  box-shadow: none !important;
  transition: opacity 180ms ease, transform 180ms ease !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] [data-testid="play-button"] > span {
  background: var(--srd-glass-control-fill) !important;
  color: var(--srd-text) !important;
  border: 1px solid var(--srd-readable-accent) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) !important;
  box-shadow: 0 4px 16px rgb(0 0 0 / 18%) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] [data-testid="play-button"] :is(span, svg, path) {
  color: var(--srd-text) !important;
  fill: currentColor !important;
}

.srd-update-status {
  display: grid;
  gap: 12px;
  margin: 16px 24px 24px;
  padding: 16px;
  border: 1px solid var(--srd-border);
  border-radius: 12px;
  background: rgb(255 255 255 / 5%);
}

.srd-update-status-label { color: var(--srd-text); overflow-wrap: anywhere; }
.srd-update-status--error { border-color: #fb7185; }
.srd-update-progress { width: 100%; height: 8px; border: 0; border-radius: 8px; overflow: hidden; accent-color: var(--srd-secondary); }
.srd-update-progress::-webkit-progress-bar { background: rgb(255 255 255 / 12%); border-radius: 8px; }
.srd-update-progress::-webkit-progress-value { background: linear-gradient(90deg, var(--srd-primary), var(--srd-secondary)); border-radius: 8px; }

@media (prefers-reduced-motion: reduce) {
  html.srd-theme-active body [data-testid="component-shelf"] :is(.e-10451-card, [data-testid="play-button"]) {
    transition: none !important;
    transform: none !important;
  }
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] {
  --carousel-start-chevron-gradient: transparent !important;
  --carousel-end-chevron-gradient: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="component-shelf"] :is(
  .e-10451-overflow-button, [class*="overflow-button"]
) {
  background: transparent !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-motion="off"] body
  [data-testid="component-shelf"] :is(.e-10451-card, .main-card-card, [data-testid="card-container"]):is(:hover, :focus-within) {
  transform: none !important;
}

/* Detail pages: a horizontal identity header and a full-width track collection.
   Spotify nests the toolbar and tracks together; keep that native structure. */
/* Spotify fades the sticky header background at the page top. Hide its duplicate
   title and play target there too, so they cannot cover the identity card. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-main-view:has([data-testid="playlist-page"], [data-testid="album-page"]) > [data-testid="topbar"]:has(> [style*="opacity: 0;"]) {
  opacity: 0 !important;
  pointer-events: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="topbar-content"] [data-testid="play-button"] > span {
  background: var(--srd-glass-control-fill) !important;
  border: 1px solid var(--srd-readable-accent) !important;
  color: var(--srd-text) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) {
  display: block !important;
  box-sizing: border-box !important;
  width: 100% !important;
  min-width: 0 !important;
  padding: var(--srd-space-3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child {
  position: relative !important;
  top: auto !important;
  width: 100% !important;
  height: auto !important;
  min-height: 0 !important;
  padding: var(--srd-space-3) !important;
  overflow: hidden !important;
  border: 1px solid var(--srd-glass-border) !important;
  border-radius: var(--srd-radius-panel) !important;
  background: var(--srd-glass-fill) !important;
  box-shadow: inset 0 1px rgb(255 255 255 / 12%), 0 8px 24px rgb(0 0 0 / 12%) !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child > .contentSpacing {
  position: relative;
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  gap: var(--srd-space-3) !important;
  width: 100% !important;
  min-height: 0 !important;
  height: auto !important;
  padding: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child > .contentSpacing > :empty { display: none !important; }

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child > .contentSpacing > :has([data-testid="playlist-image"], button[aria-label="View album artwork"]) {
  flex: 0 0 clamp(128px, 16vw, 208px) !important;
  width: clamp(128px, 16vw, 208px) !important;
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child :is([data-testid="playlist-image"], button[aria-label="View album artwork"]) {
  display: block !important;
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1 !important;
  margin: 0 !important;
  overflow: hidden !important;
  border-radius: var(--srd-radius-card) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child :is([data-testid="playlist-image"], button[aria-label="View album artwork"]) img {
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child .contentSpacing > :last-child {
  flex: 1 1 0 !important;
  width: auto !important;
  min-width: 0 !important;
  padding: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="album-page"] > :first-child > .contentSpacing > button[aria-label="View album artwork"] {
  flex: 0 0 clamp(128px, 16vw, 208px) !important;
  width: clamp(128px, 16vw, 208px) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="playlist-page"] > :first-child .contentSpacing > :last-child > div:has(> span > div) > span > div {
  display: -webkit-box !important;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  white-space: normal !important;
  overflow: hidden !important;
  color: var(--srd-muted) !important;
  line-height: 1.5 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child h1 {
  font-size: clamp(28px, 3.2vw, 48px) !important;
  line-height: 1.12 !important;
  white-space: normal !important;
  overflow-wrap: anywhere;
  margin-block: 8px 12px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > div:has([data-testid="action-bar"]) {
  position: relative !important;
  width: 100% !important;
  max-width: 100% !important;
  min-width: 0 !important;
  margin-top: var(--srd-space-2) !important;
  padding: 0 !important;
}

/* Native row heights stay intact so virtualized tracks cannot overlap. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) .contentSpacing {
  min-width: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
}

/* Keep a restrained cover tint without the native rectangular colour block. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child > :not(.contentSpacing) {
  opacity: 0.2;
  mask-image: linear-gradient(to bottom, black, transparent);
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) [data-testid="tracklist-row"] {
  width: 100% !important;
  min-height: 0 !important;
  margin: 0 !important;
  border: 1px solid transparent !important;
  border-radius: var(--srd-radius-button) !important;
  background: transparent !important;
  box-shadow: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) [data-testid="tracklist-row"]:is(:hover, :focus-within, [aria-selected="true"]) {
  background: rgb(255 255 255 / 9%) !important;
  border-color: var(--srd-glass-border) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) [data-testid="action-bar"] {
  min-height: 0 !important;
  padding: var(--srd-space-2) !important;
  margin-bottom: var(--srd-space-2) !important;
  border-radius: var(--srd-radius-panel) !important;
  border: 1px solid var(--srd-glass-border) !important;
  background: var(--srd-glass-fill) !important;
  box-shadow: inset 0 1px rgb(255 255 255 / 12%) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] {
  display: flex !important;
  align-items: center !important;
  flex-wrap: wrap !important;
  gap: 12px !important;
  min-width: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] button:not([role="combobox"]) {
  width: 40px !important;
  min-width: 40px !important;
  height: 40px !important;
  min-height: 40px !important;
  padding: 0 !important;
  color: var(--srd-text) !important;
  border: 1px solid var(--srd-glass-border) !important;
  background: var(--srd-glass-control-fill) !important;
  box-shadow: inset 0 1px rgb(255 255 255 / 12%) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] button[data-testid="play-button"] {
  width: 48px !important;
  min-width: 48px !important;
  height: 48px !important;
  min-height: 48px !important;
  border-color: var(--srd-readable-accent) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] button > span {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  background: transparent !important;
  transform: none !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] button svg {
  width: 20px !important;
  height: 20px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] [data-testid="watch-feed-entity-button"] {
  border-radius: var(--srd-radius-button) !important;
  overflow: hidden !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] [data-testid="watch-feed-entity-button"] img {
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
}

/* Restore the native save/download SVGs instead of font-dependent pseudo-icons. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] :is([data-testid="add-button"], button[aria-label^="Download" i])::before { content: none !important; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="action-bar-row"] :is([data-testid="add-button"], button[aria-label^="Download" i]) svg { display: block !important; }

@media (max-width: 700px) {
  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) { padding: var(--srd-space-2) !important; }
  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is([data-testid="playlist-page"], [data-testid="album-page"]) > :first-child > .contentSpacing { flex-direction: column !important; align-items: flex-start !important; }
}

/* Keep the accent states after applying the shared glass button material. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  [data-testid="player-controls"] [data-testid="general-controls"] :is(
    [data-testid="control-button-shuffle"], [data-testid="control-button-repeat"]
  ):is([aria-checked="true"], [aria-checked="mixed"], [aria-pressed="true"]) {
  color: var(--srd-readable-accent) !important;
  border-color: currentColor !important;
}

/* Helle inaktive Symbole statt multiplizierter Opacity; Aktivzustand bleibt eindeutig. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="control-button-shuffle"], [data-testid="control-button-repeat"]
) {
  opacity: 1 !important;
  color: var(--srd-muted) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="control-button-shuffle"], [data-testid="control-button-repeat"]
):is([aria-checked="true"], [aria-checked="mixed"], [aria-pressed="true"], [data-active="true"]) {
  color: var(--srd-readable-accent) !important;
  border-color: currentColor !important;
  background: color-mix(in srgb, var(--srd-secondary) 20%, var(--srd-surface)) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="control-button-shuffle"], [data-testid="control-button-repeat"]
):is(:disabled, [aria-disabled="true"]) {
  opacity: 0.55 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  .playback-bar, :has(> [data-testid="playback-position"]),
  .main-volumeBar-volumeBar, [data-testid="volume-bar"]
) {
  display: flex !important;
  align-items: center !important;
  gap: var(--srd-space-1) !important;
  min-width: 0 !important;
  min-height: 24px;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
  :has(> [data-testid="playback-position"]) > :has([data-testid="playback-progressbar"]) {
  flex: 1 1 auto;
  min-width: 0;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  [data-testid="playback-position"], [data-testid="playback-duration"]
) {
  flex: 0 0 auto;
  width: auto !important;
  color: var(--srd-muted) !important;
  font-size: 11px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player :is(
  .main-volumeBar-volumeBar, [data-testid="volume-bar"]
) {
  flex: 1 1 96px;
  max-width: 128px;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player [data-testid="progress-bar-background"] {
  height: 4px !important;
  border-radius: 999px !important;
  background: rgb(184 194 209 / 30%) !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player input[type="range"] {
  margin: 0;
  min-width: 0;
  accent-color: var(--srd-readable-accent);
}

/* 8. Fokus bleibt sichtbar; Scrollbars passen auch auf \xE4lteren Chromium-Versionen. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-player, .srd-left-sidebar, [data-testid="component-shelf"]
) :is(button, a, [role="slider"]):focus-visible {
  outline: 2px solid var(--srd-readable-accent) !important;
  outline-offset: 2px;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-left-sidebar *, .srd-player-zone, [data-testid="component-shelf"] [data-testid="carousel-scroller"]
)::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(
  .srd-left-sidebar *, .srd-player-zone, [data-testid="component-shelf"] [data-testid="carousel-scroller"]
)::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: var(--srd-muted);
}

/* Kleine Fenster: Home-Shelves einspaltig, Player im normalen Fluss unter dem Inhalt. */
@container (max-width: 340px) {
  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
    [data-testid="player-controls"] [data-testid="general-controls"] {
    grid-template-columns: minmax(0, 1fr) 42px minmax(0, 1fr) !important;
    gap: 6px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
    [data-testid="player-controls"] [data-testid="general-controls"] > :is(:first-child, :last-child) {
    gap: 6px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
    [data-testid="player-controls"] [data-testid="general-controls"] button {
    width: 32px !important;
    min-width: 32px !important;
    height: 32px !important;
    min-height: 32px !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player
    [data-testid="player-controls"] [data-testid="general-controls"] [data-testid="control-button-playpause"] {
    width: 42px !important;
    min-width: 42px !important;
    height: 42px !important;
    min-height: 42px !important;
  }
}

@media (max-width: 1120px) {
  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-app-grid {
    grid-template-areas: "global-nav global-nav" "left-sidebar main-view" "now-playing-bar now-playing-bar" !important;
    grid-template-columns: min(var(--srd-library-width, 220px), 30vw) minmax(0, 1fr) !important;
    grid-template-rows: 64px minmax(0, 1fr) auto !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body [data-testid="home-page"] > .contentSpacing {
    grid-template-columns: minmax(0, 1fr) !important;
    padding-inline: var(--srd-space-2) !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone {
    width: 100%;
    max-height: 40vh !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-artwork {
    display: none !important;
  }

  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player {
    display: flex !important;
    min-width: 0 !important;
  }
}
`;var ga=`/* Desktop chrome: one outer gutter, custom SVGs, separate button hit targets. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-app-grid {
  padding: 16px !important;
  gap: 16px !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-shell-overlay { grid-column: 1 / -1 !important; }

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme][data-srd-caption="custom"] body .srd-global-nav {
  --srd-caption-width: 136px;
  margin-inline-start: 64px !important;
  margin-inline-end: 152px !important;
  height: 64px !important;
}

.srd-custom-caption, .srd-custom-menu, .srd-desktop-menu, .srd-queue-panel { display: none; }

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(.srd-custom-caption, .srd-custom-menu) {
  position: fixed;
  top: 16px;
  height: 64px;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 4px;
  background: transparent;
  border: 0;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-app-region: no-drag;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-custom-caption { right: 16px; width: 136px; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-custom-menu { left: 16px; width: 48px; }

/* Remove the old decorative slabs, including the Windows fallback. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(.srd-native-caption-frame, .srd-native-menu-frame) { display: none !important; }

.srd-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid rgb(230 241 255 / 18%);
  border-radius: 10px;
  background: rgb(230 241 255 / 7%);
  color: var(--srd-text, #f4f7fc);
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: background 160ms ease, border-color 160ms ease, transform 160ms ease;
}

.srd-icon-button:hover { background: color-mix(in srgb, var(--srd-secondary) 22%, rgb(230 241 255 / 10%)); border-color: var(--srd-readable-accent); }
.srd-icon-button:active { transform: scale(.94); }
.srd-icon-button:focus-visible, .srd-queue-track:focus-visible { outline: 2px solid var(--srd-readable-accent); outline-offset: 2px; }
.srd-icon-button:disabled { opacity: .4; cursor: default; transform: none; }
.srd-custom-caption [data-srd-window-action="minimize"] { color: var(--srd-readable-accent); }
.srd-custom-caption [data-srd-window-action="close"]:hover { background: #df5364; border-color: #ffb9c2; color: white; }

.srd-icon {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex: 0 0 20px !important;
  width: 20px !important;
  min-width: 0 !important;
  height: 20px !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: none !important;
  box-shadow: none !important;
  transform: none !important;
  pointer-events: none;
}

.srd-icon svg { width: 20px !important; height: 20px !important; margin: 0 !important; }
body button[data-srd-icon]:not(.srd-settings-button) > .srd-icon { display: none !important; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body button[data-srd-icon] > .srd-icon { display: inline-flex !important; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-icon :is(svg, path, rect, circle, ellipse),
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body :is(.srd-global-nav, .srd-player) button[data-srd-icon] > .srd-icon :is(svg, path, rect, circle, ellipse) {
  fill: none !important;
  stroke: currentColor !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-icon[data-icon="play"] path,
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player button[data-srd-icon="play"] > .srd-icon path { fill: currentColor !important; stroke: none !important; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-icon:is([data-icon="menu"], [data-icon="grip"]) circle { fill: currentColor !important; stroke: none !important; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body button[data-srd-icon] > :not(.srd-icon) { display: none !important; }
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body button[data-srd-icon] { display: inline-flex !important; align-items: center !important; justify-content: center !important; }

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-desktop-menu {
  position: fixed;
  left: 16px;
  top: 88px;
  z-index: 1300;
  display: grid;
  gap: 4px;
  min-width: 224px;
  padding: 8px;
  border: 1px solid var(--srd-glass-border);
  border-radius: 16px;
  background: var(--srd-glass-fill);
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3);
  box-shadow: 0 12px 28px rgb(0 0 0 / 24%);
}

.srd-desktop-menu .srd-icon-button { justify-content: flex-start; width: 100%; padding-inline: 12px; border-color: transparent; background: transparent; }

/* Player and queue are separate glass surfaces; keep Spotify's DOM in place. */
html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone:has(.srd-queue-panel) {
  background: transparent !important;
  border: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  padding: 0 !important;
  isolation: isolate;
  gap: 0 !important;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-player-zone:has(.srd-queue-panel)::before {
  content: "";
  display: block !important;
  position: absolute !important;
  inset: 0 0 auto !important;
  height: var(--srd-now-playing-height, 640px) !important;
  z-index: -1 !important;
  opacity: 1 !important;
  border: 1px solid var(--srd-glass-border) !important;
  border-radius: 16px !important;
  background: var(--srd-glass-fill) !important;
  filter: none !important;
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3) !important;
  transform: none !important;
  pointer-events: none;
}

html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-queue-panel {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  box-sizing: border-box;
  height: clamp(180px, calc(100dvh - var(--srd-now-playing-height, 640px) - 128px), 400px);
  min-height: 180px;
  min-width: 0;
  margin-top: 16px;
  padding: 12px;
  border: 1px solid var(--srd-glass-border);
  border-radius: 16px;
  background: var(--srd-glass-fill);
  backdrop-filter: blur(var(--srd-glass-blur)) saturate(1.3);
  box-shadow: inset 0 1px rgb(255 255 255 / 12%);
  color: var(--srd-text);
}

.srd-queue-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; flex-shrink: 0; }
.srd-queue-tabs .srd-icon-button { width: 100%; font-size: 13px; font-weight: 650; }
.srd-queue-tabs [aria-selected="true"] { color: var(--srd-readable-accent); background: color-mix(in srgb, var(--srd-secondary) 17%, transparent); border-color: color-mix(in srgb, var(--srd-secondary) 55%, white); }
.srd-queue-hint { margin: 10px 2px 8px; color: var(--srd-muted); font-size: 11px; line-height: 1.5; flex-shrink: 0; }
.srd-queue-list { flex: 1 1 auto; min-height: 0; min-width: 0; margin: 0; padding: 2px 4px 8px 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; scrollbar-width: thin; scrollbar-color: var(--srd-readable-accent) transparent; list-style: none; }
.srd-queue-list::-webkit-scrollbar { width: 5px; }
.srd-queue-list::-webkit-scrollbar-thumb { background: var(--srd-readable-accent); border-radius: 8px; }
.srd-queue-row { display: flex; position: relative; align-items: center; min-width: 0; gap: 4px; margin: 0 0 4px; padding: 4px; border: 1px solid transparent; border-radius: 10px; }
.srd-queue-row:hover, .srd-queue-row:focus-within { background: rgb(240 247 255 / 7%); border-color: rgb(240 247 255 / 12%); }
.srd-queue-row--dragging { opacity: .45; }
.srd-queue-row[data-drop]::after { content: ""; position: absolute; left: 0; right: 0; height: 2px; border-radius: 2px; background: var(--srd-readable-accent); box-shadow: 0 0 8px color-mix(in srgb, var(--srd-secondary) 55%, transparent); }
.srd-queue-row[data-drop="before"]::after { top: -3px; }
.srd-queue-row[data-drop="after"]::after { bottom: -3px; }
.srd-queue-track { display: flex; align-items: center; flex: 1 1 0; min-width: 0; gap: 10px; padding: 0; border: 0; border-radius: 8px; background: none; color: var(--srd-text); text-align: left; cursor: pointer; font: inherit; }
.srd-queue-track:disabled { cursor: progress; }
.srd-queue-artwork { display: grid; place-items: center; position: relative; flex: 0 0 38px; width: 38px; height: 38px; overflow: hidden; border-radius: 8px; background: linear-gradient(135deg, color-mix(in srgb, var(--srd-primary) 30%, transparent), color-mix(in srgb, var(--srd-secondary) 24%, transparent)); color: var(--srd-muted); }
.srd-queue-artwork img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.srd-queue-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.srd-queue-name, .srd-queue-artists { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.4; }
.srd-queue-name { color: var(--srd-text); font-size: 12px; font-weight: 650; }
.srd-queue-artists { color: var(--srd-muted); font-size: 11px; }
.srd-queue-moves { display: flex; flex-direction: column; flex: 0 0 20px; }
.srd-queue-moves .srd-icon-button { width: 20px; height: 20px; border: 0; background: transparent; }
.srd-queue-moves .srd-icon, .srd-queue-drag .srd-icon { flex-basis: 16px !important; width: 16px !important; height: 16px !important; }
.srd-queue-drag { width: 24px; height: 36px; border: 0; background: transparent; cursor: grab; color: var(--srd-muted); }
.srd-queue-drag:active { cursor: grabbing; }
.srd-queue-status { margin: 4px 2px 0; color: var(--srd-readable-accent); font-size: 11px; line-height: 1.4; flex-shrink: 0; overflow-wrap: anywhere; }
.srd-queue-status:empty { display: none; }
.srd-queue-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 20px 8px; text-align: center; color: var(--srd-muted); font-size: 12px; }

@media (max-width: 1120px) {
  html.srd-theme-active[data-srd-layout="studio"][data-srd-theme] body .srd-queue-panel { height: 240px; }
}

@media (prefers-reduced-motion: reduce) {
  .srd-icon-button { transition: none; transform: none; }
}
`;var Rt;function ya(a){if(!a||typeof a.resolveNoThrow!="function")return;let t=a;try{let e=t.resolveNoThrow(Symbol.for("PlayerAPI"));return typeof e?.getQueue!="function"||typeof e.reorderQueue!="function"?void 0:{player:e,history:t.resolveNoThrow(Symbol.for("PlayHistoryAPI")),native:t.resolveNoThrow(Symbol.for("NativeAPI"))}}catch{return}}function kt(){if(Rt)return Rt;let a=document.querySelector("#main-view")||document.querySelector(".Root");if(!a)return;let t=Object.keys(a).find(o=>o.startsWith("__reactFiber$"));if(!t)return;let e=a[t];for(;e?.return;)e=e.return;let i=[e];for(let o=0;i.length&&o<2e4;o++){let d=i.pop();if(!d)continue;for(let n=d.dependencies?.firstContext;n;n=n.next){let l=ya(n.memoizedValue);if(l)return Rt=l}let s=ya(d.memoizedProps?.value);if(s)return Rt=s;d.sibling&&i.push(d.sibling),d.child&&i.push(d.child)}}var Ua={minimize:'<path d="M5 12h14"/>',maximize:'<rect x="5" y="5" width="14" height="14" rx="3"/>',restore:'<path d="M9 5h8a2 2 0 0 1 2 2v8"/><rect x="5" y="9" width="10" height="10" rx="2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',menu:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',back:'<path d="m14 5-7 7 7 7"/>',forward:'<path d="m10 5 7 7-7 7"/>',home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',settings:'<path d="m9 3-.6 3-2.8 1-2.6-1.5-2 3.5 2.3 2v2L1 15l2 3.5L5.6 17l2.8 1L9 21h4l.6-3 2.8-1 2.6 1.5 2-3.5-2.3-2v-2L21 9l-2-3.5L16.4 7l-2.8-1L13 3z"/><circle cx="11" cy="12" r="3"/>',bell:'<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4zM10 20h4"/>',friends:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 4v2"/>',browse:'<path d="M4 8h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM3 4h18M9 12h6"/>',play:'<path d="m8 5 11 7-11 7z"/>',pause:'<path d="M8 5v14M16 5v14"/>',previous:'<path d="M5 5v14m14-1L8 12l11-6z"/>',next:'<path d="M19 5v14M5 18l11-6L5 6z"/>',shuffle:'<path d="M3 6h2c5 0 9 12 14 12h2m-4-4 4 4-4 4M3 18h2c2 0 4-3 6-6m3-4 3-2h4m-4-4 4 4-4 4"/>',repeat:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',history:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m2-4v5l3 2"/>',queue:'<path d="M4 5h13M4 11h13M4 17h7m5-2 5 3-5 3z"/>',grip:'<circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/>',up:'<path d="m5 14 7-7 7 7"/>',down:'<path d="m5 10 7 7 7-7"/>',music:'<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/>',volume:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',muted:'<path d="M3 9h4l5-5v16l-5-5H3zM17 9l5 6m0-6-5 6"/>',lyrics:'<path d="m5 19 7-7m-1-7 1-1a4 4 0 0 1 6 6l-1 1zM3 21h6"/>',device:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6m-3-4v4"/>',fullscreen:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>'};function J(a){let t=document.createElement("span");return t.className="srd-icon",t.dataset.icon=a,t.ariaHidden="true",t.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${Ua[a]}</svg>`,t}function V(a,t){let e=document.createElement("button");return e.type="button",e.className="srd-icon-button",e.ariaLabel=e.title=t,e.append(J(a)),e}var U,St,va=0;function Yt(){return!!U}function At(){return St||(Date.now()-va<4e3?Promise.resolve(!!U):(St=(async()=>{let a=!!U;try{let t=window.__SpotifyRedesignBootstrap?.channelUrl||new URL(window.__SpotifyRedesignConfig?.localChannelUrl||"redesign/channel.json",document.baseURI).href,e=new URL("desktop-control.json",t);e.searchParams.set("t",String(Date.now()));let i=await fetch(e,{cache:"no-store",signal:AbortSignal.timeout(1500)});if(!i.ok)throw Error("Desktop connection is unavailable");let o=await i.json(),d=new URL(o.url);if(d.protocol!=="http:"||d.hostname!=="127.0.0.1"||!/^[a-f0-9]{64}$/.test(o.token))throw Error("Invalid desktop connection");if(!(await fetch(`${o.url}/status`,{headers:{"X-Remixify-Token":o.token},signal:AbortSignal.timeout(1500)})).ok)throw Error("Desktop connection is unavailable");U=o}catch{U=void 0}finally{va=Date.now(),St=void 0,a!==!!U&&window.dispatchEvent(new Event("spotify-redesign:desktop-connected"))}return!!U})(),St))}async function Ct(a){if(!await At()||!U)throw Error("Restart Remixify to reconnect the desktop controls.");let t=await fetch(`${U.url}/action`,{method:"POST",headers:{"Content-Type":"application/json","X-Remixify-Token":U.token},body:JSON.stringify({action:a}),signal:AbortSignal.timeout(5e3)});if(!t.ok)throw Error((await t.text()).trim()||"Desktop action failed")}window.setInterval(()=>{document.hidden||At()},5e3);var Bt=!1,_t=!1,H,Ht;function ja(){return document.documentElement.matches('.srd-theme-active[data-srd-layout="studio"]')}function Fa(a){Ct(`window-${a}`).catch(t=>{console.warn("[Remixify] Window action failed",t),kt()?.native?.setWindowButtonsVisibility(!0),Bt=!1,document.getElementById("srd-custom-caption")?.remove()})}function Oa(a){if(H){Ht?.();return}H=document.createElement("div"),H.className="srd-desktop-menu",H.setAttribute("role","menu");let t=()=>{H?.remove(),H=void 0,Ht=void 0,document.removeEventListener("pointerdown",i,!0),a.ariaExpanded="false",a.focus()};Ht=t;let e=[["back","Go back",()=>document.querySelector('[data-testid="global-nav-bar"] button[aria-label="Go back"], [data-testid="global-nav-bar"] button[aria-label="Back"]')?.click()],["forward","Go forward",()=>document.querySelector('[data-testid="global-nav-bar"] button[aria-label="Go forward"], [data-testid="global-nav-bar"] button[aria-label="Forward"]')?.click()],["history","Song history",()=>document.querySelector("#srd-history-tab")?.click()],["queue","Up next",()=>document.querySelector("#srd-queue-tab")?.click()],["settings","Remixify settings",()=>window.SpotifyRedesign?.openSettings()]];for(let[o,d,s]of e){let n=V(o,d);n.setAttribute("role","menuitem"),n.append(document.createTextNode(d)),n.addEventListener("click",()=>{t(),s()}),H.append(n)}H.addEventListener("keydown",o=>{let d=[...H.querySelectorAll("button")],s=d.indexOf(document.activeElement);o.key==="Escape"&&(o.preventDefault(),t()),(o.key==="ArrowDown"||o.key==="ArrowUp")&&(o.preventDefault(),d[(s+(o.key==="ArrowDown"?1:-1)+d.length)%d.length]?.focus())}),document.body.append(H),a.ariaExpanded="true",H.querySelector("button")?.focus();let i=o=>{H?.contains(o.target)||a.contains(o.target)||(t(),document.removeEventListener("pointerdown",i,!0))};document.addEventListener("pointerdown",i,!0)}function Lt(){let a=kt(),t=!!(window.__SpotifyRedesignConfig?.desktopWindowControls&&a?.native);t&&!Yt()&&At();let i=t&&Yt()&&ja();if(t&&i!==Bt&&!_t&&(_t=!0,a.native.setWindowButtonsVisibility(!i).then(()=>{Bt=i,_t=!1,Lt()}).catch(o=>{_t=!1,console.warn("[Remixify] Native title bar is still available",o)})),!i||!Bt)return document.getElementById("srd-custom-caption")?.remove(),document.getElementById("srd-custom-menu")?.remove(),i||Ht?.(),!1;if(document.documentElement.dataset.srdCaption="custom",document.querySelectorAll(".srd-native-caption-frame, .srd-native-menu-frame").forEach(o=>o.remove()),!document.getElementById("srd-custom-caption")){let o=document.createElement("div");o.id="srd-custom-caption",o.className="srd-custom-caption",o.setAttribute("role","group"),o.ariaLabel="Window controls";for(let[n,l]of[["minimize","Minimize"],["maximize","Maximize or restore"],["close","Close window"]]){let b=V(n,l);b.dataset.srdWindowAction=n,b.addEventListener("click",()=>Fa(n)),o.append(b)}document.body.append(o);let d=document.createElement("div");d.id="srd-custom-menu",d.className="srd-custom-menu";let s=V("menu","Main menu");s.ariaHasPopup="menu",s.ariaExpanded="false",s.addEventListener("click",()=>Oa(s)),d.append(s),document.body.append(d)}return!0}window.addEventListener("spotify-redesign:desktop-connected",()=>Lt());function Kt(){let a=document.querySelectorAll(".srd-global-nav button, .srd-player button");for(let t of a){if(t.closest(".srd-backdrop"))continue;let e=t.dataset.testid||"",i=(t.ariaLabel||t.title||"").toLowerCase(),o;t.classList.contains("srd-settings-button")?o="settings":e==="control-button-playpause"?o=i.includes("pause")?"pause":"play":e.includes("shuffle")||i.includes("shuffle")?o="shuffle":e.includes("repeat")?o="repeat":e==="control-button-skip-back"||/^(previous|previous track)$/.test(i)?o="previous":e==="control-button-skip-forward"||/^(next|next track)$/.test(i)?o="next":/^(go )?back$/.test(i)?o="back":/^(go )?forward$/.test(i)?o="forward":i==="home"?o="home":i.includes("notification")?o="bell":i.includes("friend")?o="friends":i==="search"?o="search":i==="browse"?o="browse":i.includes("queue")?o="queue":i.includes("lyrics")?o="lyrics":i.includes("unmute")?o="muted":i==="mute"||i.includes("mute volume")?o="volume":i.includes("connect to a device")||i.includes("now playing view")||e==="pip-toggle-button"?o="device":(i.includes("full screen")||i.includes("fullscreen"))&&(o="fullscreen"),!(!o||t.dataset.srdIcon===o)&&(t.dataset.srdIcon=o,t.querySelector(":scope > .srd-icon")?.remove(),t.classList.contains("srd-settings-button")?t.replaceChildren(J(o)):t.append(J(o)))}}var Dt=a=>({uri:a.uri,uid:a.uid}),ot=a=>`${a.uri}:${a.uid||""}`,xa=a=>/^spotify:(track|episode|local):/.test(a.uri),Et=(a,t,e)=>{let i=document.createElement(a);return i.className=t,i.textContent=e,i},Vt=class{root=document.createElement("section");tabs=document.createElement("div");list=document.createElement("ol");status=Et("p","srd-queue-status","Connecting to Spotify\u2026");hint=Et("p","srd-queue-hint","Drag the handle to change what plays next.");tab="queue";services;items=[];histories=[];signature="";busy=!1;refreshing=!1;dragging;unsubscribes=[];lastHistory=0;actionError="";restoreFocus;constructor(){this.root.id="srd-playback-panel",this.root.className="srd-queue-panel",this.root.ariaLabel="Playback history and upcoming songs",this.tabs.className="srd-queue-tabs",this.tabs.setAttribute("role","tablist");for(let t of["history","queue"]){let e=V(t,t==="history"?"Song history":"Up next");e.id=`srd-${t}-tab`,e.setAttribute("role","tab"),e.setAttribute("aria-controls","srd-playback-list"),e.append(document.createTextNode(t==="history"?"History":"Up next")),e.addEventListener("click",()=>this.select(t)),e.addEventListener("keydown",i=>{["ArrowLeft","ArrowRight","Home","End"].includes(i.key)&&(i.preventDefault(),this.select(t==="history"?"queue":"history"),this.tabs.querySelector('[aria-selected="true"]')?.focus())}),this.tabs.append(e)}this.list.id="srd-playback-list",this.list.className="srd-queue-list",this.list.setAttribute("role","tabpanel"),this.list.tabIndex=0,this.status.setAttribute("role","status"),this.status.setAttribute("aria-live","polite"),this.root.append(this.tabs,this.hint,this.list,this.status),this.select("queue")}select(t){this.actionError="",this.tab=t,this.signature="",this.list.scrollTop=0;for(let e of this.tabs.querySelectorAll("button")){let i=e.id===`srd-${t}-tab`;e.setAttribute("aria-selected",String(i)),e.tabIndex=i?0:-1}this.list.setAttribute("aria-labelledby",`srd-${t}-tab`),this.hint.textContent=t==="history"?"Choose a song to play it again.":"Drag the handle to change what plays next.",this.render(),this.refresh(!0),t==="history"&&this.root.scrollIntoView({block:"nearest"})}connect(){let t=kt();if(!t)return!1;if(this.services===t)return!0;this.unsubscribes.forEach(e=>e()),this.unsubscribes=[],this.services=t;for(let e of["queue_update","queue_action_complete","update"]){let i=t.player.getEvents().addListener(e,()=>void this.refresh());typeof i=="function"&&this.unsubscribes.push(i)}return!0}async refresh(t=!1){if(!(this.refreshing||this.busy||this.dragging||!this.root.isConnected)){if(!this.connect()){this.status.textContent="Waiting for Spotify\u2019s player\u2026";return}this.refreshing=!0;try{let e=this.services.player.getQueue();if(this.items=[...e.queued,...e.nextUp].filter(xa),this.tab==="history"&&this.services.history&&(t||Date.now()-this.lastHistory>15e3)){let i,o=await Promise.race([this.services.history.getContents(),new Promise((d,s)=>{i=window.setTimeout(()=>s(new Error("History took too long to load. Try the History tab again.")),1e4)})]).finally(()=>window.clearTimeout(i));this.histories=o.items.filter(xa).slice(0,300),this.lastHistory=Date.now()}this.status.textContent=this.actionError||(this.tab==="history"&&!this.services.history?"History is unavailable in this Spotify version.":""),this.render()}catch(e){this.status.textContent=e instanceof Error?e.message:"Could not load playback. Try again shortly."}finally{this.refreshing=!1}}}async run(t,e){if(!(this.busy||!this.services)){this.busy=!0,this.actionError="",this.root.setAttribute("aria-busy","true"),this.status.textContent=e,this.render();try{await t(),this.status.textContent=""}catch(i){this.actionError=`Spotify could not apply that change. ${i instanceof Error?i.message:"Please try again."}`,this.status.textContent=this.actionError}finally{this.busy=!1,this.root.setAttribute("aria-busy","false"),this.signature="",this.render(),this.refresh()}}}move(t,e,i){let o=this.items.find(s=>ot(s)===t),d=this.items.find(s=>ot(s)===e);!o||!d||o===d||this.run(()=>this.services.player.reorderQueue([Dt(o)],i?{after:Dt(d)}:{before:Dt(d)}),`Moving ${o.name}\u2026`)}render(){let t=this.tab==="history"?this.histories:this.items,e=`${this.tab}:${this.busy}:${t.map(d=>ot(d)+d.name).join("|")}`;if(e===this.signature)return;let i=this.restoreFocus||(this.root.contains(document.activeElement)?document.activeElement.dataset.focusKey:void 0);this.busy&&(this.restoreFocus=i);let o=this.list.scrollTop;if(this.signature=e,this.list.replaceChildren(),!t.length){let d=document.createElement("li");d.className="srd-queue-empty",d.append(J(this.tab),document.createTextNode(this.tab==="history"?"Your recent songs will appear here.":"Start playing to see what\u2019s next.")),this.list.append(d)}t.forEach((d,s)=>{let n=ot(d),l=document.createElement("li");l.className="srd-queue-row",l.dataset.trackKey=n;let b=document.createElement("button");b.type="button",b.className="srd-queue-track",b.ariaLabel=`Play ${d.name}`,b.dataset.focusKey=`play:${n}:${s}`,b.disabled=this.busy;let C=document.createElement("div");C.className="srd-queue-artwork",C.append(J("music"));let p=(d.images||d.album?.images)?.[0]?.url;if(p&&/^(https:\/\/|spotify:image:)/.test(p)){let u=document.createElement("img");u.src=p,u.alt="",u.loading="lazy",u.addEventListener("error",()=>u.remove(),{once:!0}),C.append(u)}let y=Et("span","srd-queue-copy","");if(y.append(Et("span","srd-queue-name",d.name),Et("span","srd-queue-artists",d.artists?.map(u=>u.name).join(", ")||"Spotify")),b.append(C,y),b.addEventListener("click",()=>void this.run(()=>this.tab==="history"?this.services.player.playAsNextInQueue([d]):this.services.player.skipTo(Dt(d)),`Playing ${d.name}\u2026`)),l.append(b),this.tab==="queue"){l.draggable=!this.busy;let u=document.createElement("div");u.className="srd-queue-moves";for(let[g,v,T]of[["up","Move up",-1],["down","Move down",1]]){let c=V(g,`${v}: ${d.name}`);c.dataset.focusKey=`${g}:${n}`,c.disabled=this.busy||s+T<0||s+T>=t.length,c.addEventListener("click",()=>this.move(n,ot(t[s+T]),T>0)),u.append(c)}let x=V("grip",`Drag to reorder: ${d.name}`);x.classList.add("srd-queue-drag"),x.dataset.focusKey=`drag:${n}`,x.title="Drag to reorder; Alt + Arrow Up / Down also works",x.disabled=this.busy,x.addEventListener("keydown",g=>{let v=g.key==="ArrowUp"?-1:g.key==="ArrowDown"?1:0;g.altKey&&v&&t[s+v]&&(g.preventDefault(),this.move(n,ot(t[s+v]),v>0))}),l.append(u,x),l.addEventListener("dragstart",g=>{if(this.busy||!g.dataTransfer){g.preventDefault();return}this.dragging=n,g.dataTransfer.effectAllowed="move",g.dataTransfer.setData("application/x-remixify-queue",n),l.classList.add("srd-queue-row--dragging")}),l.addEventListener("dragover",g=>{if(!this.dragging||this.dragging===n||this.busy)return;g.preventDefault(),g.dataTransfer&&(g.dataTransfer.dropEffect="move");let v=l.getBoundingClientRect();l.dataset.drop=g.clientY>v.y+v.height/2?"after":"before";let T=this.list.getBoundingClientRect();g.clientY<T.y+35&&(this.list.scrollTop-=12),g.clientY>T.bottom-35&&(this.list.scrollTop+=12)}),l.addEventListener("dragleave",g=>{l.contains(g.relatedTarget)||delete l.dataset.drop}),l.addEventListener("drop",g=>{g.preventDefault();let v=this.dragging;this.dragging=void 0;let T=l.dataset.drop==="after";delete l.dataset.drop,v&&this.move(v,n,T)}),l.addEventListener("dragend",()=>{this.dragging=void 0,this.root.querySelectorAll("[data-drop]").forEach(g=>delete g.dataset.drop),l.classList.remove("srd-queue-row--dragging")})}this.list.append(l)}),this.list.scrollTop=o,i&&[...this.root.querySelectorAll("[data-focus-key]")].find(d=>d.dataset.focusKey===i)?.focus({preventScroll:!0}),this.busy||(this.restoreFocus=void 0)}},zt,fa,Nt;function wa(a,t){if(zt||=new Vt,zt.root.parentElement!==a&&a.append(zt.root),fa!==a){fa=a,Nt?.disconnect(),Nt=new ResizeObserver(()=>{let i=a.querySelector(":scope > .srd-player-artwork");a.style.setProperty("--srd-now-playing-height",`${t.getBoundingClientRect().height+(i?.getBoundingClientRect().height||0)}px`)}),Nt.observe(t);let e=a.querySelector(".srd-player-artwork");e&&Nt.observe(e)}zt.refresh()}window.setInterval(()=>{document.hidden||zt?.refresh()},5e3);var za="spotify-redesign:settings:v2",ka="spotify-redesign:installed-packages",Sa="spotify-redesign-core-style",Ca="spotify-redesign-theme-style",La="spotify-redesign-custom-style",Tt="spotify-redesign:custom-css:v1",Wa="srd-theme-active",Y="#7c3aed",K="#14b8a6",Ta="nocturne",ta="lunar-bloom",$t=512*1024,Ya=32*1024*1024,Ka="spotify-redesign-assets",st="wallpapers",Ma="custom",Mt=[{id:"lunar-bloom",name:"Lunar Bloom",image:"radial-gradient(circle at 74% 16%, rgba(218,196,255,.92) 0 2%, transparent 24%), radial-gradient(circle at 18% 78%, rgba(45,19,92,.86), transparent 42%), linear-gradient(138deg, #090716 0%, #34235f 48%, #ba8dd8 100%)"},{id:"coral-dusk",name:"Coral Dusk",image:"radial-gradient(circle at 24% 22%, rgba(255,191,159,.76), transparent 32%), radial-gradient(circle at 82% 72%, rgba(92,24,77,.86), transparent 46%), linear-gradient(145deg, #1a1122, #a74467 58%, #ef9b86)"},{id:"pacific-glass",name:"Pacific Glass",image:"radial-gradient(ellipse at 78% 12%, rgba(117,242,229,.8), transparent 30%), radial-gradient(circle at 16% 82%, rgba(9,54,88,.94), transparent 44%), linear-gradient(132deg, #031925, #087f8c 52%, #8be8d8)"},{id:"ember-silk",name:"Ember Silk",image:"radial-gradient(circle at 68% 30%, rgba(255,186,104,.88), transparent 25%), radial-gradient(circle at 15% 88%, rgba(101,18,30,.95), transparent 40%), linear-gradient(150deg, #180b12, #98392d 58%, #f0a35e)"},{id:"alpine-mist",name:"Alpine Mist",image:"radial-gradient(ellipse at 22% 18%, rgba(219,248,238,.82), transparent 34%), radial-gradient(circle at 82% 88%, rgba(20,61,55,.92), transparent 45%), linear-gradient(130deg, #081d20, #397a6a 54%, #bad7be)"},{id:"violet-veil",name:"Violet Veil",image:"radial-gradient(circle at 82% 20%, rgba(241,168,255,.78), transparent 28%), radial-gradient(circle at 16% 72%, rgba(49,13,104,.95), transparent 42%), linear-gradient(142deg, #0c061e, #5c2aa8 55%, #db8fe8)"},{id:"golden-hour",name:"Golden Hour",image:"radial-gradient(circle at 74% 22%, rgba(255,235,169,.95), transparent 25%), radial-gradient(ellipse at 20% 84%, rgba(76,34,16,.95), transparent 42%), linear-gradient(135deg, #25120a, #b46c32 52%, #f4c67c)"},{id:"rosewater",name:"Rosewater",image:"radial-gradient(circle at 18% 20%, rgba(255,224,235,.82), transparent 31%), radial-gradient(circle at 82% 82%, rgba(102,32,68,.9), transparent 42%), linear-gradient(142deg, #210d1a, #a34e78 55%, #e8a3bd)"},{id:"midnight-lake",name:"Midnight Lake",image:"radial-gradient(ellipse at 65% 16%, rgba(105,179,255,.74), transparent 28%), radial-gradient(circle at 18% 88%, rgba(2,22,60,.98), transparent 44%), linear-gradient(140deg, #020817, #123b73 55%, #5b8bb6)"},{id:"sage-stone",name:"Sage Stone",image:"radial-gradient(circle at 78% 18%, rgba(221,232,202,.72), transparent 31%), radial-gradient(circle at 20% 78%, rgba(39,48,39,.94), transparent 43%), linear-gradient(137deg, #101713, #5d6f5c 56%, #aeb79a)"},{id:"neon-rain",name:"Neon Rain",image:"radial-gradient(ellipse at 80% 24%, rgba(0,241,255,.72), transparent 27%), radial-gradient(circle at 20% 78%, rgba(255,29,167,.66), transparent 36%), linear-gradient(145deg, #030616, #26195c 50%, #0a6e80)"},{id:"monochrome-cloud",name:"Cloud Study",image:"radial-gradient(circle at 72% 16%, rgba(255,255,255,.66), transparent 28%), radial-gradient(circle at 18% 82%, rgba(22,25,31,.96), transparent 43%), linear-gradient(135deg, #08090c, #555a63 55%, #b9bdc4)"}],oa,aa="",Z="",Gt=0;function P(a,t){return typeof a=="string"&&/^#[0-9a-f]{6}$/i.test(a)?a.toLowerCase():t}function Xt(a,t,e){return typeof a=="string"&&t.includes(a)?a:e}function dt(a,t,e,i){return typeof a=="number"&&Number.isFinite(a)?Math.min(e,Math.max(t,a)):i}function qa(a,t){try{let e=localStorage.getItem(a);return e?JSON.parse(e):t}catch{return t}}function S(){let a=qa(za,{});return{enabled:a.enabled??!0,autoUpdate:window.__SpotifyRedesignBootstrap?.autoUpdate??!0,primaryColor:P(a.primaryColor,Y),secondaryColor:P(a.secondaryColor,K),theme:typeof a.theme=="string"&&a.theme.trim()?a.theme:Ta,wallpaper:typeof a.wallpaper=="string"&&(a.wallpaper==="custom"||Mt.some(t=>t.id===a.wallpaper))?a.wallpaper:ta,layout:Xt(a.layout,["studio","classic"],"studio"),density:Xt(a.density,["comfortable","compact"],"comfortable"),backgroundEffect:Xt(a.backgroundEffect,["none","ambient","grid"],"ambient"),motion:a.motion??!0,glassClarity:dt(a.glassClarity,0,100,78),glassBlur:dt(a.glassBlur,0,48,24),glassBrightness:dt(a.glassBrightness,0,100,65),showSpotlight:a.showSpotlight??!0}}function Pa(){return new Promise((a,t)=>{let e=indexedDB.open(Ka,1);e.addEventListener("upgradeneeded",()=>{e.result.objectStoreNames.contains(st)||e.result.createObjectStore(st)}),e.addEventListener("success",()=>a(e.result)),e.addEventListener("error",()=>t(e.error||new Error("Could not open wallpaper storage")))})}async function Ra(){let a=await Pa();return new Promise((t,e)=>{let i=a.transaction(st,"readonly"),o=i.objectStore(st).get(Ma);o.addEventListener("success",()=>t(o.result instanceof Blob?o.result:void 0)),o.addEventListener("error",()=>e(o.error||new Error("Could not read wallpaper"))),i.addEventListener("complete",()=>a.close())})}async function Va(a){let t=await Pa();return new Promise((e,i)=>{let o=t.transaction(st,"readwrite");o.objectStore(st).put(a,Ma),o.addEventListener("complete",()=>{t.close(),e()}),o.addEventListener("error",()=>i(o.error||new Error("Could not save wallpaper")))})}function Qt(a){document.documentElement.style.setProperty("--srd-wallpaper-image",a)}function Ga(a){let t=++Gt;if(document.documentElement.dataset.srdWallpaper=a.wallpaper,a.wallpaper!=="custom"){let e=Mt.find(i=>i.id===a.wallpaper)||Mt[0];Z&&URL.revokeObjectURL(Z),Z="",Qt(e.image);return}Ra().then(e=>{if(t===Gt){if(!e)throw new Error("No custom wallpaper is stored");Z&&URL.revokeObjectURL(Z),Z=URL.createObjectURL(e),Qt(`url("${Z}")`)}}).catch(()=>{if(t!==Gt)return;let e={...a,wallpaper:ta};D(e),document.documentElement.dataset.srdWallpaper=ta,Qt(Mt[0].image)})}function Xa(){if(!document.querySelector(".srd-wallpaper-layer")){let a=r("div","srd-wallpaper-layer");a.ariaHidden="true",document.body.prepend(a)}if(!document.querySelector(".srd-starfield")){let a=r("div","srd-starfield");a.ariaHidden="true";for(let t=0;t<16;t+=1){let e=r("i","srd-shooting-star");e.style.setProperty("--srd-star-index",String(t)),a.appendChild(e)}document.body.prepend(a)}}function D(a){localStorage.setItem(za,JSON.stringify(a))}function tt(){return localStorage.getItem(Tt)||""}function G(a=tt(),t=S().enabled){let e=document.querySelector(`#${La}`);e||(e=r("style"),e.id=La,document.head.appendChild(e)),e.textContent=t?a:"",document.head.appendChild(e)}function ea(a=oa){return a?.themes?.length?a.themes:[{id:Ta,name:"Nocturne",description:"The built-in ultra-dark appearance.",entry:"",primaryColor:Y,secondaryColor:K}]}function Qa(a){let t=ea(),e=t.find(l=>l.id===a.theme)||t[0];document.documentElement.dataset.srdTheme=e.id;let i=document.querySelector(`#${Ca}`);if(!e.entry||!aa){i?.remove(),G(tt(),a.enabled);return}let o=new URL(e.entry,aa).href,d=`${oa?.version||"dev"}-${e.integrity||e.id}`,s=`${o}${o.includes("?")?"&":"?"}v=${encodeURIComponent(d)}`;if(i?.dataset.themeId===e.id&&i.href===s){i.disabled=!a.enabled,G(tt(),a.enabled);return}i?.remove();let n=document.createElement("link");n.id=Ca,n.rel="stylesheet",n.href=s,n.dataset.themeId=e.id,n.disabled=!a.enabled,n.addEventListener("load",()=>G(tt(),a.enabled),{once:!0}),document.head.appendChild(n),G(tt(),a.enabled)}function N(a){let t=document.documentElement,e=dt(a.glassClarity,0,100,78),i=dt(a.glassBlur,0,48,24),o=(d,s,n)=>Math.max(n,d-e*s).toFixed(3);t.classList.toggle(Wa,a.enabled),t.style.setProperty("--srd-primary",P(a.primaryColor,Y)),t.style.setProperty("--srd-secondary",P(a.secondaryColor,K)),t.style.setProperty("--srd-glass-blur",`${i}px`),t.style.setProperty("--srd-glass-tint-alpha",(dt(a.glassBrightness,0,100,65)*.002).toFixed(3)),t.style.setProperty("--srd-glass-nav-alpha",o(.54,.0037,.17)),t.style.setProperty("--srd-glass-shell-alpha",o(.5,.0034,.16)),t.style.setProperty("--srd-glass-shelf-alpha",o(.49,.00335,.15)),t.style.setProperty("--srd-glass-card-alpha",o(.16,.0016,.018)),t.style.setProperty("--srd-glass-control-alpha",o(.2,.0015,.05)),t.style.setProperty("--srd-glass-modal-alpha",o(.72,.0038,.34)),t.style.setProperty("--srd-glass-player-alpha",o(.64,.0033,.31)),t.dataset.srdLayout=a.layout,t.dataset.srdDensity=a.density,t.dataset.srdEffect=a.backgroundEffect,t.dataset.srdMotion=a.motion?"on":"off",t.dataset.srdSpotlight=a.showSpotlight?"on":"off",Ga(a),Qa(a),Lt(),Kt()}function ra(a,t){let e=Number.parseFloat(t.style.getPropertyValue("--left-sidebar-width")),i=Array.from(t.querySelectorAll('button, [role="button"]')).find(n=>/your library/i.test(n.getAttribute("aria-label")||"")),o=/^open your library$/i.test(i?.getAttribute("aria-label")||""),d=Number.isFinite(e)?e<=100:o,s=Number.isFinite(e)?Math.min(420,Math.max(72,e)):d?72:260;a.style.setProperty("--srd-library-width",`${s}px`),a.classList.toggle("srd-library-collapsed",d),a.dataset.srdLibrary=d?"collapsed":"expanded"}function Ja(a,t){let e=t.querySelector('[data-testid="cover-art-image"]'),i=(e instanceof HTMLImageElement?e:e?.querySelector("img"))||t.querySelector('img[src*="image"], img'),o=i?.currentSrc||i?.src||"",d=a.querySelector(":scope > .srd-player-artwork");d||(d=r("div","srd-player-artwork"),d.ariaHidden="true",d.appendChild(r("img")),a.prepend(d));let s=d.querySelector("img");s&&o&&s.src!==o&&(s.src=o),d.classList.toggle("srd-player-artwork--empty",!o)}function Aa(){if(Lt())return;let a=new Set;document.querySelectorAll('[data-testid="window-controls"]').forEach(i=>a.add(i));for(let i of document.querySelectorAll('button, [role="button"]')){if(i.closest(".srd-modal, .srd-backdrop"))continue;let o=[i.getAttribute("aria-label"),i.getAttribute("title"),i.getAttribute("data-testid"),typeof i.className=="string"?i.className:""].filter(Boolean).join(" ").toLowerCase(),d="";if(/minimi[sz]e|minimieren|window[-_ ]min/.test(o)?d="minimize":/maximi[sz]e|maximieren|restore down|window[-_ ]max/.test(o)?d="maximize":(/window[-_ ]close|caption[-_ ]close|titlebar[-_ ]close|schlie(?:ß|ss)en/.test(o)||[i.getAttribute("aria-label"),i.getAttribute("title")].some(n=>/^(close|close window)$/i.test(n||"")))&&(d="close"),!d)continue;let s=i.getBoundingClientRect();!i.closest('[data-testid="window-controls"]')&&(s.top>80||s.right<window.innerWidth-400)||(i.classList.add("srd-window-control"),i.dataset.srdWindowAction=d,i.parentElement&&a.add(i.parentElement))}for(let i of a)if(i.querySelectorAll(":scope > .srd-window-control").length>=2||i.matches('[data-testid="window-controls"]')){i.classList.add("srd-window-controls");let o=i.parentElement;for(;o&&!o.matches('[data-testid="global-nav-bar"], .Root');)o.classList.add("srd-caption-owner"),o=o.parentElement}let t=document.querySelector(".srd-window-controls"),e=!t&&/Windows/.test(navigator.userAgent)&&!!window.__SpotifyRedesignConfig&&!document.fullscreenElement&&!document.documentElement.classList.contains("fullscreen");document.documentElement.dataset.srdCaption=t?"dom":e?"native":"none";for(let[i,o,d]of[["srd-native-caption-frame","srd-native-caption-frame",e],["srd-native-menu-frame","srd-native-menu-frame",e]]){let s=document.getElementById(i);d&&!s?(s=r("div",o),s.id=i,s.ariaHidden="true",document.body.appendChild(s)):d||s?.remove()}}function _a(){let a=document.querySelector('[data-testid="global-nav-bar"]');if(a)for(let t of a.querySelectorAll('input, [role="combobox"]')){let e=t.parentElement;for(;e&&e!==a;)e.classList.add("srd-search-layer"),e.parentElement===a&&a.children.length>=3&&!e.querySelector(".srd-window-controls")&&e.classList.add("srd-nav-search-section"),e=e.parentElement;for(let i of(t.getAttribute("aria-controls")||"").split(/\s+/).filter(Boolean))document.getElementById(i)?.classList.add("srd-search-popover")}}function Ba(){let a=document.querySelector(".Root"),t=document.querySelector("#main-view");if(!a||!t)return!1;let e=t.parentElement;if(!e||getComputedStyle(e).display!=="grid")return!1;e.classList.add("srd-app-grid"),document.querySelector('[data-testid="global-nav-bar"]')?.classList.add("srd-global-nav");let i=document.querySelector("#Desktop_LeftSidebar_Id");i?.classList.add("srd-left-sidebar"),i&&ra(e,i),t.classList.add("srd-main-view");let o;for(let s of Array.from(e.children)){if(!(s instanceof HTMLElement))continue;let n=getComputedStyle(s).gridArea.trim(),l=!!s.querySelector('[data-testid="NPV_Panel_OpenDiv"]')||n==="right-sidebar",b=s.matches('[data-testid="now-playing-bar"]')||!!s.querySelector('[data-testid="now-playing-bar"]');s.classList.toggle("srd-right-sidebar",l),s.classList.toggle("srd-player-zone",b),s.classList.toggle("srd-shell-overlay",!l&&(s.classList.contains("srd-shell-overlay")||n.includes("right-sidebar"))),b&&(o=s)}let d=document.querySelector('[data-testid="now-playing-bar"]');return d?.classList.add("srd-player"),o&&d&&(Ja(o,d),wa(o,d)),Aa(),_a(),Kt(),!0}function Za(){return Ba()}function te(){let a,t,e,i,o,d,s,n=()=>{a===void 0&&(a=window.setTimeout(()=>{a=void 0,Ba(),p()},16))},l=()=>{n()},b=()=>{t===void 0&&(t=window.requestAnimationFrame(()=>{t=void 0;let y=document.querySelector("#Desktop_LeftSidebar_Id"),x=document.querySelector("#main-view")?.parentElement;y&&x instanceof HTMLElement&&ra(x,y)}))},C=()=>{let y=performance.now()+1200,u=()=>{let x=document.querySelector("#Desktop_LeftSidebar_Id"),v=document.querySelector("#main-view")?.parentElement;x&&v instanceof HTMLElement&&ra(v,x),performance.now()<y&&window.requestAnimationFrame(u)};window.requestAnimationFrame(u)},p=()=>{let y=document.querySelector("#main-view")?.parentElement;y&&y!==o&&(d?.disconnect(),s?.disconnect(),o=y,d=new MutationObserver(()=>{y.classList.contains("srd-app-grid")||n()}),d.observe(y,{attributes:!0,attributeFilter:["class"]}),s=new ResizeObserver(n),s.observe(y));let u=document.querySelector("#Desktop_LeftSidebar_Id")||void 0;u!==i&&(e?.disconnect(),i=u,u&&(e=new MutationObserver(b),e.observe(u,{attributes:!0,attributeFilter:["style"]})))};Za(),p(),new MutationObserver(()=>l()).observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("focusin",_a),document.addEventListener("fullscreenchange",Aa),document.addEventListener("click",y=>{let u=y.target;!(u instanceof Element)||!u.closest("#Desktop_LeftSidebar_Id")||C()},{capture:!0})}function r(a,t,e){let i=document.createElement(a);return t&&(i.className=t),e!==void 0&&(i.textContent=e),i}function z(a,t=!1){let e=r("div","srd-toast",a);Object.assign(e.style,{position:"fixed",right:"24px",bottom:"116px",zIndex:"30000",padding:"11px 15px",borderRadius:"10px",color:"white",background:t?"#b91c1c":"#292930",boxShadow:"0 12px 40px rgba(0,0,0,.4)",fontSize:"13px"}),document.body.appendChild(e),window.setTimeout(()=>e.remove(),2800)}var ia=class{constructor(t,e){this.channel=t;this.channelUrl=e;this.definitions=new Map(t.packages.map(i=>[i.id,i])),this.installed=new Set([...this.installed].filter(i=>this.definitions.has(i))),this.persist()}definitions;lifecycles=new Map;active=new Set;scripts=new Map;waiters=new Map;installed=new Set(qa(ka,[]));list(){return[...this.definitions.values()]}isInstalled(t){return this.installed.has(t)}register(t,e){if(!this.definitions.has(t)){console.warn(`[Remixify] Ignoring unregistered package: ${t}`);return}this.lifecycles.set(t,e),this.waiters.get(t)?.(e),this.waiters.delete(t)}async activateInstalled(){for(let t of this.installed)try{await this.activate(t)}catch(e){console.error(`[Remixify] Package ${t} failed`,e),z(`Could not start ${this.definitions.get(t)?.name||t}`,!0)}}async install(t){if(!this.definitions.has(t))throw new Error(`Unknown package: ${t}`);this.installed.add(t),this.persist();try{await this.activate(t)}catch(e){throw this.installed.delete(t),this.persist(),e}}async uninstall(t){await this.deactivate(t),this.installed.delete(t),this.persist()}async deactivateAll(){for(let t of[...this.active])await this.deactivate(t)}persist(){localStorage.setItem(ka,JSON.stringify([...this.installed]))}async activate(t){if(this.active.has(t))return;let e=this.lifecycles.get(t);e||(e=await this.load(t)),await e.activate(),this.active.add(t)}async deactivate(t){if(this.active.has(t))try{await this.lifecycles.get(t)?.deactivate()}finally{this.active.delete(t),this.scripts.get(t)?.remove(),this.scripts.delete(t),this.lifecycles.delete(t)}}load(t){let e=this.definitions.get(t);return e?new Promise((i,o)=>{let d=window.setTimeout(()=>{this.waiters.delete(t),o(new Error(`Package ${t} did not register itself`))},1e4);this.waiters.set(t,b=>{window.clearTimeout(d),i(b)});let s=document.createElement("script"),n=new URL(e.entry,this.channelUrl).href,l=`${this.channel.version}-${e.integrity||e.version}`;s.src=`${n}${n.includes("?")?"&":"?"}v=${encodeURIComponent(l)}`,s.dataset.spotifyRedesignPackage=t,e.integrity&&(s.integrity=e.integrity,s.crossOrigin="anonymous"),s.addEventListener("error",()=>{window.clearTimeout(d),this.waiters.delete(t),o(new Error(`Could not download package ${t}`))},{once:!0}),this.scripts.set(t,s),document.body.appendChild(s)}):Promise.reject(new Error(`Unknown package: ${t}`))}};function ae(){if(document.getElementById(Sa))return;let a=r("style");a.id=Sa,a.textContent=`${ha}
${ba}
${ga}`,document.head.appendChild(a)}function Jt(a,t){let e=r("button","srd-toggle");return e.type="button",e.role="switch",e.ariaChecked=String(a),e.addEventListener("click",()=>{let i=e.ariaChecked!=="true";e.ariaChecked=String(i),t(i)}),e}function It(a,t,e){let i=r("label","srd-color-control"),o=r("span","srd-color-name",a),d=r("span","srd-color-value",t.toUpperCase()),s=r("input","srd-color-picker");return s.type="color",s.value=t,s.ariaLabel=`${a} color`,s.addEventListener("input",()=>{let n=P(s.value,t);d.textContent=n.toUpperCase(),e(n)}),i.append(s,o,d),i}function Ut(a,t,e){let i=r("div","srd-segmented");i.role="group";for(let o of t){let d=r("button","srd-segmented-option",o.label);d.type="button",d.ariaPressed=String(o.value===a),d.addEventListener("click",()=>{for(let s of i.querySelectorAll(".srd-segmented-option"))s.ariaPressed=String(s===d);e(o.value)}),i.appendChild(d)}return i}function Zt(a,t,e,i,o){let d=r("div","srd-range-control"),s=r("output","srd-range-value",`${Math.round(a)}${i}`),n=r("input","srd-range-input");return n.type="range",n.min=String(t),n.max=String(e),n.step="1",n.value=String(a),n.addEventListener("input",()=>{let l=Number(n.value);s.textContent=`${Math.round(l)}${i}`,o(l)}),d.append(n,s),d}function ee(a,t,e){let i=r("div","srd-backdrop"),o=r("section","srd-modal"),d=r("header","srd-modal-header"),s=r("h2","srd-modal-title","Remixify"),n=r("button","srd-close","\xD7");n.type="button",n.ariaLabel="Close settings",d.append(s,n);let l=r("nav","srd-tabs"),b=r("button","srd-tab","Settings"),C=r("button","srd-tab","Themes"),p=r("button","srd-tab","Marketplace");b.type=C.type=p.type="button";let y=r("div","srd-content");l.append(b,C,p),o.append(d,l,y),i.appendChild(o);let u=()=>{i.remove(),document.removeEventListener("keydown",x)};n.addEventListener("click",u),i.addEventListener("mousedown",c=>{c.target===i&&u()});let x=c=>{c.key==="Escape"&&(u(),document.removeEventListener("keydown",x))};document.addEventListener("keydown",x);let g=()=>{b.ariaSelected="true",C.ariaSelected="false",p.ariaSelected="false",y.replaceChildren();let c=S(),E=h=>{let W={...S(),...h};D(W),N(W)},w=r("div","srd-row"),f=r("div");f.append(r("h3","","Enable customizations"),r("p","","Turn off every installed package while keeping this settings button available.")),w.append(f,Jt(c.enabled,async h=>{let W={...S(),enabled:h};D(W),N(W),h?await a.activateInstalled():await a.deactivateAll(),z(h?"Customizations enabled":"Customizations disabled")}));let M=r("section","srd-theme-section"),k=r("div","srd-theme-heading");k.append(r("h3","","Visual theme"),r("p","","Themes change only the visual layer; the Studio structure stays consistent."));let j=r("div","srd-theme-grid");for(let h of ea(t)){let W=h.id===c.theme,I=r("button","srd-theme-choice");I.type="button",I.ariaPressed=String(W),I.style.setProperty("--srd-theme-primary",P(h.primaryColor,Y)),I.style.setProperty("--srd-theme-secondary",P(h.secondaryColor,K));let Da=r("span","srd-theme-preview"),ca=r("span","srd-theme-choice-copy");ca.append(r("strong","",h.name),r("small","",h.description)),I.append(Da,ca),I.addEventListener("click",()=>{let ua={...S(),theme:h.id,primaryColor:P(h.primaryColor,Y),secondaryColor:P(h.secondaryColor,K)};D(ua),N(ua),g()}),j.appendChild(I)}M.append(k,j);let $=r("div","srd-row srd-row--colors"),X=r("div","srd-color-copy");X.append(r("h3","","Theme colors"),r("p","","Choose the primary accent and the secondary highlight. Changes appear immediately."));let nt=r("div","srd-color-controls"),lt=(h,W)=>{let I={...S(),[h]:W};D(I),N(I)},Pt=It("Main",c.primaryColor,h=>lt("primaryColor",h)),pt=It("Secondary",c.secondaryColor,h=>lt("secondaryColor",h)),q=r("button","srd-color-reset","Reset");q.type="button",q.addEventListener("click",()=>{let h={...S(),primaryColor:Y,secondaryColor:K};D(h),N(h),g()}),nt.append(Pt,pt,q),$.append(X,nt);let F=r("div","srd-row"),mt=r("div");mt.append(r("h3","","Layout"),r("p","","Liquid Glass rebuilds Spotify around translucent panes and a full-height artwork player.")),F.append(mt,Ut(c.layout,[{value:"studio",label:"Liquid Glass"},{value:"classic",label:"Classic"}],h=>E({layout:h})));let ct=r("div","srd-row"),ut=r("div");ut.append(r("h3","","Glass clarity"),r("p","","Raise this to reveal more of the selected wallpaper through every glass surface."));let ht=Zt(c.glassClarity,0,100,"%",h=>E({glassClarity:h}));ht.querySelector("input")?.setAttribute("aria-label","Glass clarity"),ct.append(ut,ht);let at=r("div","srd-row"),bt=r("div");bt.append(r("h3","","Glass blur"),r("p","","Use a low value for sharper wallpaper detail or a high value for frosted glass."));let et=Zt(c.glassBlur,0,48," px",h=>E({glassBlur:h}));et.querySelector("input")?.setAttribute("aria-label","Glass blur"),at.append(bt,et);let gt=r("div","srd-row"),yt=r("div");yt.append(r("h3","","Glass brightness"),r("p","","Adjust the light tint of panels, cards and controls without changing your theme colors."));let vt=Zt(c.glassBrightness,0,100,"%",h=>E({glassBrightness:h}));vt.querySelector("input")?.setAttribute("aria-label","Glass brightness"),gt.append(yt,vt);let R=r("div","srd-row"),xt=r("div");xt.append(r("h3","","Spotify spotlight"),r("p","","Show or hide the large promotional panel at the top of Home.")),R.append(xt,Jt(c.showSpotlight,h=>E({showSpotlight:h})));let rt=r("div","srd-row"),it=r("div");it.append(r("h3","","Interface density"),r("p","","Compact fits more music on screen without shrinking playback controls.")),rt.append(it,Ut(c.density,[{value:"comfortable",label:"Comfort"},{value:"compact",label:"Compact"}],h=>E({density:h})));let ft=r("div","srd-row"),_=r("div");_.append(r("h3","","Background effect"),r("p","","CSS-only effects add atmosphere without a canvas or continuous rendering loop.")),ft.append(_,Ut(c.backgroundEffect,[{value:"none",label:"None"},{value:"ambient",label:"Ambient"},{value:"grid",label:"Grid"}],h=>E({backgroundEffect:h})));let m=r("div","srd-row"),L=r("div");L.append(r("h3","","Subtle animations"),r("p","","Uses slow compositor-only transforms and pauses when reduced motion is requested.")),m.append(L,Jt(c.motion,h=>E({motion:h})));let B=r("section","srd-custom-css"),Q=r("div","srd-custom-css-heading");Q.append(r("h3","","Custom CSS"),r("p","","Paste CSS or import a .css file. It loads after the selected theme and is stored only on this PC."));let A=r("textarea","srd-css-editor");A.value=tt(),A.placeholder=`/* Your CSS */
html.srd-theme-active {
  --srd-panel: #09090b;
}`,A.spellcheck=!1,A.ariaLabel="Custom CSS code";let wt=r("div","srd-css-actions"),jt=r("button","srd-button","Import .css"),Ft=r("button","srd-button srd-button--primary","Apply CSS"),Ot=r("button","srd-button","Clear"),O=r("input");O.type="file",O.accept=".css,text/css",O.hidden=!0,jt.type=Ft.type=Ot.type="button",jt.addEventListener("click",()=>O.click()),O.addEventListener("change",async()=>{let h=O.files?.[0];if(h){if(h.size>$t){z("CSS file is larger than 512 KB",!0),O.value="";return}A.value=await h.text(),O.value="",z(`${h.name} loaded \u2014 press Apply CSS`)}}),Ft.addEventListener("click",()=>{if(new Blob([A.value]).size>$t){z("Custom CSS is larger than 512 KB",!0);return}localStorage.setItem(Tt,A.value),G(A.value,S().enabled),z("Custom CSS applied")}),Ot.addEventListener("click",()=>{A.value="",localStorage.removeItem(Tt),G("",S().enabled),z("Custom CSS cleared")}),wt.append(jt,Ft,Ot,O),B.append(Q,A,wt);let da=r("div","srd-row"),sa=r("div");sa.append(r("h3","","Automatic downloads"),r("p","",c.autoUpdate?"Updates download in the background. You always choose when to install and restart Spotify.":"A download button appears in the top bar when a release is available.")),da.append(sa,r("div","srd-meta",c.autoUpdate?"Enabled":"Manual"));let na=r("div","srd-row"),la=r("div");la.append(r("h3","",`Runtime ${t.version}`),r("p","",e?"Offline/local runtime is active.":`Updated ${new Date(t.publishedAt).toLocaleString()}.`)),na.appendChild(la);let pa=r("div","srd-row"),ma=r("div");ma.append(r("h3","","Deactivate Remixify"),r("p","","Restore Spotify's original interface and turn off background maintenance."));let Wt=r("button","srd-button srd-button--danger","Deactivate");Wt.type="button",Wt.addEventListener("click",()=>{u(),document.body.appendChild(ie())}),pa.append(ma,Wt),y.append(w,F,ct,at,gt,R,rt,m,da,na,pa)},v=()=>{b.ariaSelected="false",C.ariaSelected="true",p.ariaSelected="false",y.replaceChildren();let c=S(),E=ea(t),w=E.find(m=>m.id===c.theme)||E[0],f=m=>{let L={...S(),...m};D(L),N(L)},M=r("section","srd-theme-studio"),k=r("div","srd-theme-studio-copy");k.append(r("span","srd-eyebrow","THEME STUDIO"),r("h3","",w?.name||"Custom theme"),r("p","","Pair a liquid-glass color atmosphere with a wallpaper, tune the glow, or layer your own CSS."));let j=r("div","srd-theme-live-preview");j.ariaLabel="Live theme preview",j.append(r("span","srd-preview-rail"),r("span","srd-preview-header"),r("span","srd-preview-card srd-preview-card--one"),r("span","srd-preview-card srd-preview-card--two"),r("span","srd-preview-player")),M.append(k,j);let $=r("section","srd-theme-section"),X=r("div","srd-theme-heading");X.append(r("h3","","Atmospheres"),r("p","",`${E.length} lightweight CSS themes are included and switch instantly.`));let nt=r("div","srd-theme-grid");for(let m of E){let L=m.id===c.theme,B=r("button","srd-theme-choice");B.type="button",B.ariaPressed=String(L),B.style.setProperty("--srd-theme-primary",P(m.primaryColor,Y)),B.style.setProperty("--srd-theme-secondary",P(m.secondaryColor,K));let Q=r("span","srd-theme-preview"),A=r("span","srd-theme-choice-copy");A.append(r("strong","",m.name),r("small","",m.description)),B.append(Q,A),B.addEventListener("click",()=>{let wt={...S(),theme:m.id,primaryColor:P(m.primaryColor,Y),secondaryColor:P(m.secondaryColor,K)};D(wt),N(wt),v()}),nt.appendChild(B)}$.append(X,nt);let lt=r("section","srd-wallpaper-section"),Pt=r("div","srd-theme-heading");Pt.append(r("h3","","Wallpapers"),r("p","","12 built-in scenes, plus your own still image or animated GIF. Custom files stay on this PC."));let pt=r("div","srd-wallpaper-grid");for(let m of Mt){let L=r("button","srd-wallpaper-choice");L.type="button",L.ariaPressed=String(c.wallpaper===m.id),L.ariaLabel=`Use ${m.name} wallpaper`,L.style.setProperty("--srd-wallpaper-preview",m.image);let B=r("span","srd-wallpaper-preview");B.appendChild(r("i","srd-wallpaper-preview-glass")),L.append(B,r("strong","",m.name)),L.addEventListener("click",()=>{let Q={...S(),wallpaper:m.id};D(Q),N(Q),v()}),pt.appendChild(L)}let q=r("input");q.type="file",q.accept="image/*,.gif",q.hidden=!0;let F=r("button","srd-wallpaper-choice srd-wallpaper-choice--custom");F.type="button",F.ariaPressed=String(c.wallpaper==="custom"),F.ariaLabel="Use or upload a custom wallpaper";let mt=r("span","srd-wallpaper-preview");mt.append(r("span","srd-wallpaper-upload-icon","+")),F.append(mt,r("strong","","Your wallpaper")),F.addEventListener("click",async()=>{try{if(await Ra()){let m={...S(),wallpaper:"custom"};D(m),N(m),v()}else q.click()}catch{q.click()}}),q.addEventListener("change",async()=>{let m=q.files?.[0];if(m){if(!m.type.startsWith("image/")){z("Choose an image or GIF file",!0),q.value="";return}if(m.size>Ya){z("Wallpaper is larger than 32 MB",!0),q.value="";return}try{await Va(m);let L={...S(),wallpaper:"custom"};D(L),N(L),z(`${m.name} is now your wallpaper`),v()}catch{z("Could not save this wallpaper",!0)}finally{q.value=""}}}),pt.append(F,q),lt.append(Pt,pt);let ct=r("section","srd-theme-customizer"),ut=r("div","srd-theme-heading");ut.append(r("h3","","Palette & atmosphere"),r("p","","Colors update live. Reset returns to the selected atmosphere's original palette."));let ht=r("div","srd-theme-customizer-grid"),at=r("div","srd-color-controls"),bt=(m,L)=>{f({[m]:L})};at.append(It("Main",c.primaryColor,m=>bt("primaryColor",m)),It("Secondary",c.secondaryColor,m=>bt("secondaryColor",m)));let et=r("button","srd-color-reset","Reset selected palette");et.type="button",et.addEventListener("click",()=>{let m={...S(),primaryColor:P(w?.primaryColor,Y),secondaryColor:P(w?.secondaryColor,K)};D(m),N(m),v()}),at.append(et);let gt=r("div","srd-effect-control");gt.append(r("span","srd-control-label","Background effect"),Ut(c.backgroundEffect,[{value:"none",label:"None"},{value:"ambient",label:"Ambient"},{value:"grid",label:"Grid"}],m=>f({backgroundEffect:m}))),ht.append(at,gt),ct.append(ut,ht);let yt=r("section","srd-custom-css"),vt=r("div","srd-custom-css-heading");vt.append(r("h3","","Custom CSS layer"),r("p","","Paste CSS or import a .css file. It loads after the selected theme and stays on this PC."));let R=r("textarea","srd-css-editor");R.value=tt(),R.placeholder=`/* Your CSS */
html.srd-theme-active {
  --srd-panel: #09090b;
}`,R.spellcheck=!1,R.ariaLabel="Custom CSS code";let xt=r("div","srd-css-actions"),rt=r("button","srd-button","Import .css"),it=r("button","srd-button srd-button--primary","Apply CSS"),ft=r("button","srd-button","Clear"),_=r("input");_.type="file",_.accept=".css,text/css",_.hidden=!0,rt.type=it.type=ft.type="button",rt.addEventListener("click",()=>_.click()),_.addEventListener("change",async()=>{let m=_.files?.[0];if(m){if(m.size>$t){z("CSS file is larger than 512 KB",!0),_.value="";return}R.value=await m.text(),_.value="",z(`${m.name} loaded \u2014 press Apply CSS`)}}),it.addEventListener("click",()=>{if(new Blob([R.value]).size>$t){z("Custom CSS is larger than 512 KB",!0);return}localStorage.setItem(Tt,R.value),G(R.value,S().enabled),z("Custom CSS applied")}),ft.addEventListener("click",()=>{R.value="",localStorage.removeItem(Tt),G("",S().enabled),z("Custom CSS cleared")}),xt.append(rt,it,ft,_),yt.append(vt,R,xt),y.append(M,lt,$,ct,yt)},T=()=>{b.ariaSelected="false",C.ariaSelected="false",p.ariaSelected="true",y.replaceChildren();let c=r("div","srd-package-grid"),E=a.list();if(!E.length){y.appendChild(r("div","srd-empty","No packages are published in this channel yet."));return}for(let w of E){let f=r("article","srd-package-card"),M=r("div","srd-package-icon",w.icon==="cat"?"\u{1F408}":"\u2726"),k=r("div","srd-package-copy"),j=a.isInstalled(w.id),$=r("button",j?"srd-button":"srd-button srd-button--primary",j?"Remove":"Install");$.type="button",k.append(r("h3","",w.name),r("p","",w.description),r("div","srd-meta",`${w.type||"extension"} \xB7 ${w.author} \xB7 v${w.version}`),$),$.addEventListener("click",async()=>{$.disabled=!0;try{a.isInstalled(w.id)?(await a.uninstall(w.id),z(`${w.name} removed`)):(await a.install(w.id),S().enabled||await a.deactivateAll(),z(`${w.name} installed`)),T()}catch(X){console.error(X),z(`Could not change ${w.name}`,!0),$.disabled=!1}}),f.append(M,k),c.appendChild(f)}y.appendChild(c)};return b.addEventListener("click",g),C.addEventListener("click",v),p.addEventListener("click",T),g(),i}function re(a){Ct(a).catch(t=>{console.warn("[Remixify] Desktop updater connection is unavailable",t)})}function qt(a){let t=a.progress,e=a.update?.cli?.version||a.update?.version;return t?.version&&e&&t.version!==e?void 0:t}function Ha(a){let t=qt(a);if(!t)return a.ready?"Downloaded and verified \u2014 ready to install":"Update available. Start the download when you are ready.";if(t.stage==="downloading"){let i=t.bytes||0,o=t.totalBytes||0,d=`${(i/1048576).toFixed(1)} MB`;return o>0?`Downloading ${Math.min(100,Math.floor(i/o*100))}% \xB7 ${d} / ${(o/1048576).toFixed(1)} MB`:`Downloading \xB7 ${d}`}return(t.steps?`Step ${t.step} of ${t.steps}: `:"")+(t.message||t.stage)}function Ea(a,t={update:a,ready:!0}){let e=r("div","srd-backdrop"),i=r("section","srd-modal"),o=r("header","srd-modal-header"),d=r("h2","srd-modal-title","Install update?"),s=r("button","srd-close","\xD7");s.type="button",s.ariaLabel="Cancel update",o.append(d,s);let n=r("p","srd-confirm-copy",t.ready?`Version ${a.version} is ready. Spotify will close and reopen to install it.`:`Version ${a.version} is downloading in the background. You can install it once verification finishes.`),l=r("div","srd-confirm-actions"),b=r("div","srd-update-status");b.setAttribute("role","status"),b.setAttribute("aria-live","polite");let C=r("div","srd-update-status-label"),p=r("progress","srd-update-progress");p.max=100,p.ariaLabel="Update progress",b.append(C,p);let y=r("button","srd-button","Not now"),u=r("button","srd-button srd-button--primary","Update now");y.type=u.type="button",l.append(y,u),i.append(o,n,b,l),e.appendChild(i);let x=t,g=0,v=!1,T,c=()=>{C.textContent=Ha(x);let f=qt(x),M=f?.stage==="complete",k=!!(f&&["checking","downloading","verifying"].includes(f.stage));f?.stage==="downloading"&&(f.totalBytes||0)>0?p.value=Math.min(100,(f.bytes||0)/f.totalBytes*100):f?.stage==="complete"?p.value=100:f?.steps?p.value=Math.max(0,((f.step||1)-1)/f.steps*100):x.ready&&!v?p.value=100:p.removeAttribute("value"),b.classList.toggle("srd-update-status--error",f?.stage==="error"),d.textContent=M?"Update complete":v?"Starting updater":x.ready?"Install update?":k?"Downloading update":"Update available",n.textContent=M?`Version ${a.version} is installed.`:x.ready?`Version ${a.version} is ready. Spotify will close and reopen to install it.`:k?`Version ${a.version} is downloading. You can install it once verification finishes.`:`Version ${a.version} is available to download.`,u.disabled=v||k,u.textContent=M?"Done":v?"Starting\u2026":x.ready?"Update now":f?.stage==="error"?"Retry download":k?"Downloading\u2026":"Download update",y.textContent=v?"Hide":"Not now"},E=f=>{let M=f.detail;if(M.update?.version!==a.version&&!(M.progress?.stage==="complete"&&M.progress.version===(a.cli?.version||a.version)))return;let k=qt({...M,update:a});g&&(!k||k.updatedAt<g)||(g&&k&&k.updatedAt>=g&&["checking","downloading","verifying","ready","starting","stopping","installing","restarting","complete","error"].includes(k.stage)&&(window.clearTimeout(T),k.stage==="error"&&(v=!1)),x={...M,update:a,progress:k},k&&["checking","downloading","verifying","ready","complete","error"].includes(k.stage)&&(v=!1),c())};window.addEventListener("spotify-redesign:update-available",E);let w=()=>{window.clearTimeout(T),window.removeEventListener("spotify-redesign:update-available",E),e.remove()};return s.addEventListener("click",w),y.addEventListener("click",w),e.addEventListener("mousedown",f=>{f.target===e&&w()}),u.addEventListener("click",()=>{if(qt(x)?.stage==="complete"){w();return}g=Date.now();let f=!x.ready;v=!0,x={...x,progress:{stage:"starting",message:"Waiting for Windows to start the updater\u2026",updatedAt:g}},c(),re(f?"download-update":"update-now"),T=window.setTimeout(()=>{v=!1,x={...x,progress:{stage:"error",message:"Windows did not respond to the update link. Retry the update; if it still fails, restart Remixify to repair the link. Your downloaded update is still saved.",updatedAt:Date.now()}},c()},9e3)}),c(),e}function ie(){let a=r("div","srd-backdrop"),t=r("section","srd-modal"),e=r("header","srd-modal-header"),i=r("h2","srd-modal-title","Deactivate Remixify?"),o=r("button","srd-close","\xD7");o.type="button",o.ariaLabel="Cancel deactivation",e.append(i,o);let d=r("p","srd-confirm-copy","Spotify will close and reopen with its original interface. Background maintenance will be disabled. You can reactivate the redesign by running installer.ps1 again."),s=r("div","srd-confirm-actions"),n=r("button","srd-button","Cancel"),l=r("button","srd-button srd-button--danger","Deactivate");n.type=l.type="button",s.append(n,l),t.append(e,d,s),a.appendChild(t);let b=()=>a.remove();return o.addEventListener("click",b),n.addEventListener("click",b),a.addEventListener("mousedown",C=>{C.target===a&&b()}),l.addEventListener("click",()=>{l.disabled=!0,l.textContent="Deactivating\u2026",Ct("deactivate").catch(()=>{l.disabled=!1,l.textContent="Connection failed \u2014 retry"})}),a}function oe(a,t,e,i){let o=r("div","srd-topbar-host srd-topbar-host--fallback");o.dataset.spotifyRedesign="topbar";let d=r("button","srd-settings-button","\u2699");d.type="button",d.title="Remixify settings",d.ariaLabel="Open Remixify settings",d.addEventListener("pointerdown",p=>p.stopPropagation()),d.addEventListener("mousedown",p=>p.stopPropagation()),d.addEventListener("click",p=>{p.preventDefault(),p.stopPropagation(),a()},{capture:!0}),o.appendChild(d);let s=p=>{o.querySelector(".srd-update-button")?.remove();let y=p.update;if(!y)return;let u=qt(p);if(u?.stage==="complete")return;let x=u?.stage==="downloading"&&(u.totalBytes||0)>0?` ${Math.min(100,Math.floor((u.bytes||0)/u.totalBytes*100))}%`:"",g=u?.stage==="error",v=!!(u&&["checking","downloading","verifying"].includes(u.stage)),T=p.ready?"Update":g?"Update failed":v?`Downloading${x}\u2026`:"Update available",c=r("button","srd-update-button",T);c.type="button",c.title=p.ready?`Install Remixify ${y.version}`:`Download Remixify ${y.version}`,c.title=Ha(p),c.addEventListener("click",()=>{if(!p.ready){document.querySelector(".srd-backdrop")?.remove(),document.body.appendChild(Ea(y,p));return}document.querySelector(".srd-backdrop")?.remove(),document.body.appendChild(Ea(y,p))}),o.appendChild(c)};s({update:t,ready:e,progress:window.__SpotifyRedesignBootstrap?.updateProgress}),window.addEventListener("spotify-redesign:update-available",p=>{s(p.detail)}),document.body.appendChild(o);let n=()=>{let p=document.querySelector('[data-testid="topbar-content"]');return document.querySelector('[data-testid="global-nav-bar"]')||document.querySelector(".main-topBar-topbarContent")||p?.parentElement||document.querySelector(".main-globalNav-searchSection")?.parentElement||null},l=()=>{let p=n();p?(o.classList.remove("srd-topbar-host--fallback"),(o.parentElement!==p||p.firstElementChild!==o)&&p.prepend(o)):!p&&o.parentElement!==document.body&&(o.classList.add("srd-topbar-host--fallback"),document.body.appendChild(o))};l();let b,C=()=>{b===void 0&&(b=window.requestAnimationFrame(()=>{b=void 0,l()}))};new MutationObserver(()=>{(!o.isConnected||o.classList.contains("srd-topbar-host--fallback"))&&C()}).observe(document.body,{childList:!0,subtree:!0})}async function de(){if(window.SpotifyRedesign)return;let a=window.__SpotifyRedesignBootstrap;if(!a)throw new Error("Bootstrap state is missing");oa=a.channel,aa=a.channelUrl,ae(),Xa(),N(S()),te();let t=new ia(a.channel,a.channelUrl),e=()=>{document.querySelector(".srd-backdrop")?.remove(),document.body.appendChild(ee(t,a.channel,a.usingFallback))};window.SpotifyRedesign={version:a.channel.version,registerPackage:(i,o)=>t.register(i,o),openSettings:e},oe(e,a.availableUpdate,a.updateReady,a.autoUpdate),S().enabled&&await t.activateInstalled(),console.info(`[Remixify] Runtime ${a.channel.version} loaded`)}de().catch(a=>console.error("[Remixify] Runtime failed",a));})();
