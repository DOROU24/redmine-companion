// ==UserScript==
// @name        Redmine Companion
// @description Add some useful features to Redmine's issue page
// @author      Denis Obukhov
// @namespace   dorou24.redmine-companion
// @downloadURL none
// @updateURL none
// @match       https://redmine.oggettoweb.com/*
// @match       https://redmine.oggetto.dev/*
// @require     https://ajax.googleapis.com/ajax/libs/jquery/1.9.1/jquery.min.js
// @require     https://cdnjs.cloudflare.com/ajax/libs/select2/4.0.0/js/select2.min.js
// @require     https://cdnjs.cloudflare.com/ajax/libs/twitter-bootstrap/3.3.4/js/bootstrap.min.js
// @version     0.5.2
// @resource    select4_CSS  https://cdnjs.cloudflare.com/ajax/libs/select2/4.0.0/css/select2.min.css
// @grant       unsafeWindow
// @grant       GM_getValue
// @grant       GM_setValue
// @grant       GM_addStyle
// @grant       GM_getResourceText
// @grant       GM_registerMenuCommand
// @grant       GM_listValues
// Modified for Redmine Companion: metadata, HTTPS resources and local packaging.
// @run-at document-start
// ==/UserScript==
(function () {
const companionAssets = {"timer_CSS":"/* Deliberately local to the timer, not the Redmine theme or its workflow buttons. */\n#redmine-companion-timer {\n  --ink:#14263b; --muted:#52647a; --accent:#006e66; --soft:#e1f6ee;\n  color:var(--ink); background: white; text-align:left; font:14px/1.4 system-ui,sans-serif;\n  overflow-wrap:anywhere; letter-spacing:normal; text-transform:none; box-sizing:border-box;\n}\n#redmine-companion-timer[hidden] {display:none!important}\n#redmine-companion-timer.rc-dock {\n  position:fixed; right:14px; bottom:14px; max-width:calc(100vw - 28px); z-index:10001;\n  overflow:auto; max-height:calc(100vh - 28px); box-shadow:0 6px 24px #10263f23, 0 0 0 1px #122b411c;\n  border-radius:15px;\n}\n#redmine-companion-timer * {box-sizing:border-box; margin:0; min-width:0}\n#redmine-companion-timer {\n  & [data-phase=paused], & [data-phase=uncertain] {--soft:#fff0d3; --accent:#885007}\n  & [data-phase=ready] {--soft:#e6eeff; --accent:#3459ac}\n  & .rc-window {width:100%; max-width:470px; margin:auto; padding:14px 20px 12px}\n  & .rc-mini {max-width:350px}\n  & svg {width:17px; height:17px; stroke:currentColor; stroke-width:2; stroke-linejoin:round;\n    stroke-linecap:round; fill:none; flex:none}\n  & button, & a.rc-link {\n    display:inline-flex; align-items:center; justify-content:center; gap:7px; cursor:pointer;\n    color:var(--ink); background:#eef2f6; border:none; text-decoration:none; text-shadow:none;\n    padding:9px 10px; min-height:40px; height:auto; border-radius:10px; font:600 14px/1.35 system-ui,sans-serif;\n    white-space:normal; box-shadow:none; text-transform:none; transition:background .12s;\n  }\n  & button:hover {background:#dfe7ef}\n  & button:active {transform:translateY(1px)}\n  & button:focus-visible, & a.rc-link:focus-visible {outline:3px solid #4986ff; outline-offset:2px}\n  & button.rc-primary, & .rc-row a.rc-primary {color:#fff; background:#006e66; min-height:40px; font-size:14px}\n  & button.rc-primary:hover, & .rc-row a.rc-primary:hover {color:#fff; background:#005750}\n  & button.rc-danger {color:white; background:#b62d3e}\n  & button.rc-danger:hover {background:#921a2b}\n  & button.rc-quiet, & a.rc-link {color:var(--muted); font-size:13px; padding:5px 8px; min-height:30px; background:none}\n  & button.rc-quiet:hover, & a.rc-link:hover {background:#f1f5f8; color:var(--ink)}\n  & a.rc-link {color:#305779; padding:3px 4px; gap:5px; font-size:14px; min-height:24px}\n  & a.rc-link svg {order:1; width:14px; height:14px}\n  & .rc-top {display:flex; align-items:center; justify-content:space-between; gap:4px; flex-wrap:wrap}\n  & .rc-status {display:inline-flex; align-items:center; gap:6px; white-space:nowrap; font-size:12px;\n    font-weight:650; color:var(--accent); background:var(--soft); border-radius:30px; padding:4px 10px}\n  & .rc-status::before {content:''; display:block; height:7px; width:7px; background:currentColor; border-radius:50%}\n  & .rc-title {display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;\n    margin:8px 0 0; font-size:15px; font-weight:550; line-height:1.35}\n  & .rc-clock {display:block; text-align:center; font-size:clamp(28px,13vw,48px); font-weight:620;\n    font-variant-numeric:tabular-nums; letter-spacing:-.03em; margin:12px 0 17px; line-height:1.14}\n  & .rc-row {display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px}\n  & .rc-foot:not(:empty) {display:flex; align-items:center; justify-content:center; margin-top:12px;\n    padding-top:7px; border-top:1px solid #e6ecf2}\n  & .rc-help {color:var(--muted); text-align:center; margin:0 0 12px; font-size:13px}\n  & .rc-empty {font-weight:650; font-size:19px; margin:24px 0 7px; text-align:center}\n  & [data-phase=idle]>.rc-secondary {display:flex; margin:20px auto}\n  & .rc-note {display:flex; align-items:center; gap:8px; background:#fff5da; color:#72450a;\n    border-radius:10px; padding:8px 10px 8px 14px; font-size:13px}\n  & .rc-note button {flex:none; color:inherit}\n  & .rc-launch {background:#14263b; color:#fff; gap:12px; width:100%; padding:10px 13px; flex-wrap:wrap}\n  & .rc-launch:hover {background:#233e5d}\n  & .rc-launch:focus-visible {outline-offset:-3px}\n  & .rc-recovery {min-height:28px; padding:4px 10px; font-size:12px; color:var(--muted); background:white; border-radius:11px}\n  & .rc-recovery:disabled {cursor:default; opacity:.72}\n  & .rc-recovery:focus-visible {outline-offset:-3px}\n}\n@media (max-width:320px) {\n  #redmine-companion-timer .rc-window {padding:12px}\n  #redmine-companion-timer .rc-row button {font-size:13px; padding:7px 4px}\n}\n@media (max-width:250px) {\n  #redmine-companion-timer .rc-row {grid-template-columns:1fr}\n}\n\n\n/* PiP only: a compact graphite surface with an Oggetto-inspired yellow accent. */\n.rc-pip-shell {\n  margin:0;\n  background:#1b1a16;\n  color-scheme:dark;\n}\n.rc-pip-shell #redmine-companion-timer {\n  --pip-bg:#1b1a16;\n  --pip-text:#f9f7ee;\n  --pip-muted:#c6c1af;\n  --pip-brand:#ffde00;\n  --pip-line:#504c3d;\n  --pip-button:#343126;\n  --pip-button-hover:#454031;\n  background:var(--pip-bg);\n  color:var(--pip-text);\n\n  & .rc-window {\n    padding:9px 10px 10px;\n    max-width:440px;\n  }\n  & .rc-top {\n    display:grid;\n    grid-template-columns:max-content minmax(0,1fr) 28px;\n    gap:6px;\n  }\n  & .rc-top .rc-issue {\n    min-height:28px;\n    color:var(--pip-text);\n    background:var(--pip-button);\n    border-radius:6px;\n    padding:3px 6px;\n    gap:3px;\n    font-size:12px;\n    font-weight:700;\n    line-height:1;\n    white-space:nowrap;\n  }\n  & .rc-top .rc-issue svg {width:11px;height:11px}\n  & .rc-top .rc-issue:hover {background:var(--pip-button-hover)}\n  & .rc-title {\n    display:block;\n    margin:0;\n    overflow:hidden;\n    text-overflow:ellipsis;\n    white-space:nowrap;\n    color:var(--pip-muted);\n    font-size:12px;\n    font-weight:550;\n    line-height:1.3;\n  }\n  & .rc-top .rc-quiet {\n    width:28px;\n    height:28px;\n    min-height:28px;\n    padding:0;\n    border-radius:6px;\n    background:transparent;\n    color:var(--pip-muted);\n  }\n  & .rc-top .rc-quiet:hover {color:var(--pip-text);background:var(--pip-button-hover)}\n  & .rc-top .rc-quiet svg {width:14px;height:14px}\n  & .rc-metric {\n    display:flex;\n    align-items:center;\n    justify-content:space-between;\n    gap:5px;\n    min-height:56px;\n  }\n  & .rc-clock {\n    margin:0;\n    color:var(--pip-text);\n    font-size:clamp(23px,13vw,38px);\n    font-weight:650;\n    line-height:1;\n    letter-spacing:-.03em;\n    white-space:nowrap;\n  }\n  & .rc-status {\n    padding:0;\n    flex-shrink:0;\n    color:var(--pip-muted);\n    background:none;\n    gap:5px;\n    font-size:11px;\n    font-weight:630;\n  }\n  & .rc-status::before {width:6px;height:6px;flex:none}\n  & [data-phase=running] .rc-status::before {background:var(--pip-brand)}\n  & [data-phase=paused] .rc-status::before {background:#a69f8b}\n  & [data-phase=ready] .rc-status::before {background:#dfc363}\n  & [data-phase=uncertain] .rc-status::before {background:#f3a156}\n  & .rc-row {\n    grid-template-columns:repeat(2,minmax(0,1fr));\n    gap:6px;\n  }\n  & .rc-row :is(button,a.rc-link) {\n    background:var(--pip-button);\n    color:var(--pip-text);\n    border:1px solid var(--pip-line);\n    border-radius:7px;\n    min-height:32px;\n    padding:4px 5px;\n    font-size:12px;\n    font-weight:660;\n    line-height:1.15;\n    gap:4px;\n  }\n  & .rc-row :is(button,a.rc-link):hover {background:var(--pip-button-hover)}\n  & .rc-row :is(button,a.rc-link) svg {width:14px;height:14px}\n  & .rc-row :is(button,a.rc-link).rc-primary {\n    border-color:var(--pip-brand);\n    background:var(--pip-brand);\n    color:#211b00;\n  }\n  & .rc-row :is(button,a.rc-link).rc-primary:hover {background:#ffe64c}\n  & .rc-row button.rc-danger {background:#692e2d;border-color:#985250;color:#fff4ed}\n  & .rc-row button.rc-danger:hover {background:#833a36}\n  & :is(button,a.rc-link):focus-visible {\n    outline:2px solid #fff3a0;\n    outline-offset:2px;\n  }\n  & :is([data-review=discard],[data-phase=uncertain]) .rc-metric {min-height:33px}\n  & :is([data-review=discard],[data-phase=uncertain]) .rc-clock {font-size:clamp(20px,10vw,31px)}\n  & .rc-help {color:var(--pip-muted);margin:0 0 6px;text-align:left;font-size:12px;line-height:1.23}\n  & .rc-empty {margin:10px 0 6px;text-align:left;font-size:16px}\n  & [data-phase=idle]>.rc-secondary {\n    margin:10px 0 0;\n    min-height:30px;\n    background:var(--pip-button);\n    color:var(--pip-text);\n    font-size:12px;\n  }\n  & .rc-note {margin:8px 0 0;background:#302c1c;color:#f9e4a5;padding:4px 6px 4px 8px;line-height:1.25;font-size:12px}\n  & .rc-note .rc-quiet {padding:2px 6px;color:inherit;min-height:26px}\n}\n@media (max-width:250px) {\n  .rc-pip-shell #redmine-companion-timer .rc-window {padding-inline:7px}\n  .rc-pip-shell #redmine-companion-timer .rc-clock {font-size:clamp(20px,12vw,32px)}\n  .rc-pip-shell #redmine-companion-timer .rc-status {font-size:10px}\n  .rc-pip-shell #redmine-companion-timer .rc-row :is(button,a.rc-link) {font-size:11px}\n}\n@media (forced-colors:active) {\n  .rc-pip-shell #redmine-companion-timer :is(button,a.rc-link) {border:1px solid ButtonText}\n  .rc-pip-shell #redmine-companion-timer :is(button,a.rc-link):focus-visible {outline-color:Highlight}\n}\n\n#redmine-companion-hours[hidden], #redmine-companion-hours button[hidden] {display:none!important}\n#redmine-companion-hours {display:inline-flex; align-items:center; flex-wrap:wrap; gap:4px 8px; margin-inline-start:8px; max-width:100%}\n#redmine-companion-hours button {\n  background:#e1f6ee; color:#075952; padding:4px 8px; min-height:26px;\n  border:1px solid #b4e1d3; border-radius:6px; cursor:pointer; font:600 13px/1.35 system-ui,sans-serif;\n}\n#redmine-companion-hours button:hover {background:#c9eee1}\n#redmine-companion-hours button:focus-visible {outline:3px solid #4986ff; outline-offset:2px}\n#redmine-companion-hours [role=status] {font:13px/1.35 system-ui,sans-serif}\n","comment_CSS":".rc-comment{border:1px solid #cbd9e4;border-radius:10px;padding:12px;margin:8px 0;background:#f8fafc;color:#182b3d;max-width:100%;font:14px/1.45 system-ui,sans-serif}\n.rc-comment p{margin:4px 0;font:inherit;color:#45596e}\n.rc-comment [hidden]{display:none!important}\n.rc-comment-actions,.rc-comment-columns{display:flex;flex-wrap:wrap;gap:8px}\n.rc-comment-columns>div{flex:1 1 200px;min-width:0}\n.rc-comment pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;background:white;color:#182b3d;border:1px solid #dfe7ef;padding:8px;border-radius:6px}\n.rc-comment button{padding:6px 10px;border:1px solid #acc9c5;border-radius:6px;background:#e4f4ef;color:#07534c;cursor:pointer;font:600 13px/1.4 system-ui,sans-serif}\n.rc-comment button:focus-visible{outline:2px solid #276cca;outline-offset:2px}\n.rc-comment button:disabled{opacity:.5;cursor:default}\n","report_CSS":"/* Scope all styling to the report composer. */\nbutton.rc-report-open {\n  min-height:30px; padding:4px 11px; border-radius:8px; background:#006e66; color:white; font:600 13px system-ui;\n}\nbutton.rc-report-floater {position:fixed; right:14px; top:14px; z-index:9999}\ndialog.rc-report {\n  width:min(820px,calc(100vw - 28px)); max-height:calc(100vh - 28px); overflow:auto;\n  padding:22px; background:#fff; border:1px solid #d5e0e9; border-radius:16px; box-shadow:0 12px 48px #10263f35;\n  color:#14263b; font:14px/1.45 system-ui,sans-serif;\n}\ndialog.rc-report::backdrop {background:#13263c65}\ndialog.rc-report {\n  & * {box-sizing:border-box}\n  & [hidden] {display:none!important}\n  & header, & .rc-report-date, & .rc-report-actions {\n    display:flex; gap:8px 14px; align-items:center; flex-wrap:wrap;\n  }\n  & header {justify-content:space-between}\n  & h2, & h3, & h4, & h5 {margin:0; color:#14263b; line-height:1.35}\n  & h2 {font-size:23px}\n  & h3 {font-size:18px}\n  & h4 {font-size:15px; padding-block:8px}\n  & h5 {font-size:14px}\n  & button {\n    border:none; min-height:34px; padding:6px 11px; border-radius:8px; background:#eef2f6; color:#14263b;\n    font:600 13px/1.35 system-ui; cursor:pointer;\n  }\n  & button.rc-report-primary {background:#006e66; color:#fff}\n  & button:disabled {opacity:.55;cursor:not-allowed}\n  & :focus-visible {outline:3px solid #4986ff;outline-offset:2px}\n  & a {color:#265d9c}\n  & input[type=date], & textarea {\n    padding:6px 8px; border:1px solid #d5e0e9; border-radius:6px; background:#fff; color:#14263b;\n  }\n  & .rc-report-status {min-height:1.45em;color:#364f69}\n  & .rc-report-warnings {background:#fff3dc;border-radius:8px;padding:8px 14px 8px 32px;color:#693f0e}\n  & .rc-report-list {max-height:270px;overflow:auto; padding:7px 12px; border:1px solid #d5e0e9; border-radius:10px}\n  & .rc-report-task {padding:8px 0;border-top:1px solid #e8eef4}\n  & .rc-report-row {display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; margin-top:5px}\n  & .rc-report-row label {display:flex; align-items:baseline; gap:6px; overflow-wrap:anywhere; cursor:pointer}\n  & .rc-report-row input {accent-color:#006e66; flex:none}\n  & .rc-report-total {font-weight:650; padding:10px 0}\n  & .rc-report-draft {display:block;width:100%;margin:5px 0 10px;resize:vertical;font:13px/1.5 monospace}\n}\n@media (max-width:480px) {dialog.rc-report {padding:14px}}\n","zen2_CSS":"@font-face {\n  font-family: 'redmineicons';\n  src: url('data:application/octet-stream;base64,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') format('woff'),\n       url('data:application/octet-stream;base64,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') format('truetype');\n}\n/* Chrome hack: SVG is rendered more smooth in Windozze. 100% magic, uncomment if you need it. */\n/* Note, that will break hinting! In other OS-es font will be not as sharp as it could be */\n/*\n@media screen and (-webkit-min-device-pixel-ratio:0) {\n  @font-face {\n    font-family: 'redmineicons';\n    src: url('../font/redmineicons.svg?87734680#redmineicons') format('svg');\n  }\n}\n*/\n\n [class^=\"icon-\"]:before, [class*=\" icon-\"]:before {\n  font-family: \"redmineicons\";\n  font-style: normal;\n  font-weight: normal;\n  speak: none;\n\n  display: inline-block;\n  text-decoration: inherit;\n  width: 1em;\n  margin-right: .2em;\n  text-align: center;\n  /* opacity: .8; */\n\n  /* For safety - reset parent styles, that can break glyph codes*/\n  font-variant: normal;\n  text-transform: none;\n\n  /* fix buttons height, for twitter bootstrap */\n  line-height: 1em;\n\n  /* Animation center compensation - margins should be symmetric */\n  /* remove if not needed */\n  margin-left: .2em;\n\n  /* you can be more comfortable with increased icons size */\n  /* font-size: 120%; */\n\n  /* Uncomment for 3D effect */\n  /* text-shadow: 1px 1px 1px rgba(127, 127, 127, 0.3); */\n}\n.icon-play:before { content: '\\e803'; } /* '' */\n.icon-good:before { content: '\\e810'; } /* '' */\n.icon-bad:before { content: '\\e811'; } /* '' */\n.icon-froze:before { content: '\\f2dc'; }\n.icon-ok:before { content: '\\e80d'; }\n.icon-time-add:not(:has(svg)):before {content: '\\e805';}\n.icon-user:not(:has(svg)),.icon-time-add:not(:has(svg)),.icon-ok:not(:has(svg)) {\n    background-image: none;\n}\n.icon-user:not(:has(svg)):before {content: '\\e812';}\n\n\nbody, html{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,sans-serif;font-size:14px;word-spacing:1px;-ms-text-size-adjust:100%;-webkit-text-size-adjust:100%;-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;box-sizing:border-box;\ncolor: #333333;}\na, a:link, a:visited { color: #169;}\nh1 {color:#fff;font-weight:normal;}\nh1, h2, h3, h4, h5 {font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,sans-serif; }\nh2, .wiki h1 {\n    line-height: 2em;\n}\n#top-menu {\n    background: #2d3646;\n    padding:4px 10px;\n    font-weight:normal;\n}\n#top-menu li {\n   margin-right: 10px;\n}\n#header {\n    background:#354052;\n    min-height: 7em;\n    box-shadow: 0 0 2rem 0 rgba(53,64,82,.1);\n}\n#header a {\n     color: #5b7dff;\n}\n#main-menu {\n    margin-top:15px;\n}\n#main-menu li>a.new-object {\n    background: transparent;\n}\n#main-menu li>a {\n    color: hsla(0,0%,100%,.7);\n    display:block;\n    padding: 15px 10px 15px 10px;\n\n}\n#main-menu li>a:hover {\n    border-bottom: 2px solid #47bac1;\n    color: #fff;\n    background: #2d3646;\n\n}\n#main-menu li a.selected {\n    color: #fff;\n    border-bottom: 2px solid #5b7dff;\n    background-color: #2d3646;\n}\n#main-menu li a.selected:hover {\n    background:#222;\n    color:#fff;\n}\n#main-menu li a.selected:before {\n    color: #fff;\n    opacity: 0.3;\n}\n#main-menu li a:before {\n    font-family: 'redmineicons';\n    margin-right: 5px;\n    color: #fff;\n    opacity: 0.3;\n    font-weight:normal;\n}\n#main-menu li a.overview:before {\n    content: '\\f1e5';\n}\n#main-menu li a.activity:before {\n    content: '\\e807';\n}\n#main-menu li a.roadmap:before {\n    content: '\\f278';\n}\n#main-menu li a.issues:before {\n    content: '\\e808';\n    font-size: 16px;\n}\n#main-menu li a.time-entries:before {\n    content: '\\e805';\n    font-size: 16px;\n}\n#main-menu li a.news:before {\n    content: '\\f1ea';\n    font-size: 16px;\n}\n#main-menu li a.wiki:before,#main-menu li a.documents:before {\n    content: '\\e80a';\n    font-size: 16px;\n}\n#main-menu li a.files:before {\n    content: '\\f15b';\n    font-size: 16px;\n}\n#main-menu li a.settings:before {\n    content: '\\f1de';\n    font-size: 16px;\n}\n#main-menu li a.calendar:before {\n    content: '\\f133';\n    font-size: 16px;\n}\n#main-menu li a.gantt:before {\n    content: '\\e809';\n    font-size: 16px;\n}\n#main-menu li a.projects:before {\n    content: '\\f114';\n    font-size: 16px;\n}\n#main-menu .menu-children li a:hover {\n    background-color: #2d3646;\n    border: none;\n}\n#main-menu .menu-children {\n\tbox-shadow: 0 0 10px 10px rgba(53,64,82,.15);\n    border:none !important;\n}\n#main {\n    border-top: 2px solid #f6f6f6;\n}\n#main, #content {\n    background-color: #f5f9fc;\n}\n#content {\n    border: none;\n}\n.context-menu-selection,.context-menu-selection:hover {\n    background-color: #2d3646 !important;\n}\n#context-menu, #context-menu ul li ul {background-color: #fff !important; border: none !important; border-radius: 3px !important; box-shadow: 0 0 .875rem 0 rgba(53,64,82,.5) !important;}\n#context-menu ul {\n    padding: 2px 0 !important;\n    border: none !important;\n    width: 200px !important;\n}\n#context-menu li {padding: 5px 2px !important; border:none !important;}\n#context-menu li:hover {border:none !important;border-left:1px solid #6d7a91 !important;border-right:1px solid #6d7a91 !important; color:#fff !important; border-radius:0 !important; background: #2d3646 !important; padding:5px 1px !important;}\n#context-menu a {padding-left: 32px !important;}\n#context-menu a.icon, #context-menu a.icon-checked {padding-left: 10px !important;}\n#context-menu li:hover>a {color: #fff !important;}\n#context-menu li.folder > ul {\n    left: 198px !important;\n}\n#context-menu.reverse-x li.folder>ul { right:198px !important; left:auto !important;}\n#context-menu li a.icon::before,#context-menu li a.icon-checked::before {\n    margin-right: .6em !important;\n}\n#context-menu li a.icon-checked::before {color: #47bac1;}\n#context-menu a.icon-checked { background-image:none !important;}\n\ndiv.issue {\n    border:none;\n    background: #fff;\n    padding: 20px;\n    box-shadow: 0 0 .875rem 0 rgba(53,64,82,.05);\n}\n\ndiv.issue .subject h3 {\n    font-size: 20px;\n}\ndiv.issue p.author {\n    font-size:12px;\n}\ndiv.attributes {\n\tborder: 1px solid #f6f6f6;\n    padding: 20px;\n}\n#history  {\n  border: none;\n}\n#sidebar {\n    background: none !important;\n    border: none !important;\n}\n#sidebar h3 {\n    text-transform:uppercase;\n    color: #8ea2e1;\n    font-size: 12px;\n}\n\n#sidebar a, #sidebar a:link, #sidebar a:visited {color: #6b6b6b;}\n#sidebar a.selected { background-color: #c8d5ff;}\n#sidebar div.contextual>a {color: #5b7dff;}\n\n.journal {\n    background: #fff;\n    border: 1px solid #e6f0f9;\n    margin: 15px 0;\n    position:relative;\n}\n.journal h4 {\n    border-bottom: 1px dotted #e6f0f9;\n    padding:10px;\n}\n.journal>div:before {\n    content: '';\n    display: block;\n    width: 15px;\n    height: 15px;\n    position: absolute;\n    left: -8px;\n    top: 15px;\n    border-bottom: 1px solid #e6f0f9;\n    border-left: 1px solid #e6f0f9;\n    background-color: #fff;\n    -webkit-transform:translateY(-50%) rotate(45deg);\n            -ms-transform:translateY(-50%) rotate(45deg);\n            transform:translateY(-50%) rotate(45deg);\n            -webkit-transition:all .2s ease-in-out;\n            -o-transition:all .2s ease-in-out;\n            transition:all .2s ease-in-out;\n            -webkit-transform-origin:center;\n            -ms-transform-origin:center;\n            transform-origin:center\n}\n#history div:target:before {\n    background-color: #DDEEFF;\n}\ndiv.journal.private-notes>div:before {\n    border-bottom-color:#d22;\n    border-left-color:#d22;\n}\ndiv.journal .contextual {\n    margin: 10px;\n}\ndiv.journal .wiki {\n    padding: 0 10px;\n}\n\ndiv.journal.private-notes .wiki {\n    padding: 0 10px;\n    margin: 0;\n    border:none;\n}\n.journal.private-notes {\n    border: 1px solid #d22;\n}\ndiv.journal ul.details i{\n    color: #47bac1;\n}\n#history .tab-content {\n    border:none !important;\n}\ndiv.journal h4 img.gravatar {\n   margin-left: 0px !important;\n}\ntable.list {\n    font-size:13px;\n    border: none;\n}\ntable.list thead tr{\n    border-bottom: 2px solid #ccc;\n}\ntable.list tbody tr {\n    border-bottom: 1px solid #efefef;\n}\ntable.list th, .table-list-header {\n    background: #fff;\n    padding: 17px 5px;\n}\ntable.list th a{\n    color: #6b6b6b;\n}\ntable.list td {\n    padding: 10px 10px 10px 0;\n}\ntable.list:not(.odd-even) tbody tr:nth-child(2n+1), .odd, #issue-changesets div.changeset:nth-child(2n+1) {\n    background: #fff;\n}\ntable.list tr.issue.tracker-1 td.id a { display:block; border: 1px solid #f44455; color: #f44455; border-radius: 3px; padding: 3px;}\ntable.list tr.issue.tracker-2 td.id a { display:block; border: 1px solid #5fc27e; color: #5fc27e; border-radius: 3px; padding: 3px;}\ntable.list tr.issue.tracker-3 td.id a,table.list tr.issue.tracker-4 td.id a { display:block; border: 1px solid  #5b7dff; color:  #5b7dff; border-radius: 3px; padding: 3px;}\ntable.list tr.issue.tracker-5 td.id a { display:block; border: 1px solid #333; color: #333; border-radius: 3px; padding: 3px;}\n\n#main-menu .menu-children li.issue a {color: #169; padding: 11px 10px;}\n#main-menu .menu-children li.issue a:hover {color: #fff;}\n#main-menu .menu-children li.issue a:hover span {color: #fff;}\n\nli.issue a span.id,li.issue a span.project {display: inline-block !important; font-size:12px;padding: 2px 0px; margin-top: 3px; color:#6b6b6b;}\nli.issue a span.id:before {content: \"#\";}\nli.issue a span.project {margin-left:5px;}\nli.issue a span.project:before {content: \"·\"; padding-right:4px; display:inline-block;}\n\ntable.list tr.issue td.priority, .priority .value { content: ''; font-size:0; padding-right: 10px; line-height: 1.5em;}\ntable.list tr.issue td.priority:before, .priority .value:before {display:inline-block; font-size:12px; text-transform:uppercase; border-radius:3px; padding: 5px; width: 70px; text-align: center; line-height: 1.5em;}\n.priority .value:before {line-height: 1em; }\ntable.list tr.issue.priority-3 td.priority:before, .issue.priority-3 .priority .value:before { content: 'Low'; display:block; background-color:#d3f4e9; color:#2a8;}\ntable.list tr.issue.priority-4 td.priority:before, .issue.priority-4 .priority .value:before { content: 'Normal'; display:block; background-color:#f4f4f4; color:#9f9f9f;}\ntable.list tr.issue.priority-5 td.priority:before, .issue.priority-5 .priority .value:before { content: 'High'; display:block; background-color:#fff1e2; color:#f1a454;}\ntable.list tr.issue.priority-6 td.priority:before, .issue.priority-6 .priority .value:before { content: 'Urgent'; display:block; background-color:#fee4ed; color:#f0437b;}\ntable.list tr.issue.priority-7 td.priority:before, .issue.priority-7 .priority .value:before { content: 'Immediate'; display:block; background-color:#f4ecff; color:#ba7df4;}\n.autoscroll {margin-bottom: 0px;}\ntable.list:not(.odd-even) tbody tr:nth-child(2n+1):hover, .odd:hover, #issue-changesets div.changeset:nth-child(2n+1):hover, table.list:not(.odd-even) tbody tr:nth-child(2n):hover, .even:hover, #issue-changesets div.changeset:nth-child(2n):hover{background-color: #cdd2db;}\ndiv.issue table.list tr.issue td {padding: 5px 10px 5px 0;}\ndiv.issue table.list tr.issue.idnt-1 td.subject {padding-left: 24px;}\n\nspan.pagination {background-color: #fff; margin:0; padding: 15px; margin-top: -5px;}\n.pagination ul.pages li {border-radius: 3px; margin-right: 5px; padding:5px; background-color: #f7f7f7;display: inline-block;border:none;}\n.pagination ul.pages li a {color: #bbb;}\n.pagination ul.pages li.current {background-color: #bbb;}\n.box,.mypage-box,#projects-index ul.projects li.root {background-color: #fff; border: none; padding: 15px; box-shadow: 0 0 .875rem 0 rgba(53,64,82,.05)}\n\ndiv.contextual>a.icon, input[type=submit], button {\n    display: inline-block;\n    border-radius: 3px;\n    background-color: #428cb9;\n    color: #fff;\n    padding: 10px 10px 10px 25px;\n    background-position: 10% 50%;\n    border: none;\n}\ninput[type=submit], button {\n    padding: 0px 10px 0 10px;\n    font-size: 14px;\n}\nbody.controller-issues.action-show #content > div:nth-child(1) > span.drdn {display: none;}\ndiv.contextual > a.icon {padding-left: 10px;}\ndiv.contextual > a.icon:hover, input[type=submit]:hover, button:hover {\n    opacity: .8;\n    text-decoration: none;\n}\ndiv.contextual > a.icon.icon-add, div.contextual > a.icon.icon-user {background-color:#47bac1;}\ndiv.contextual > a.icon.icon-del,div.contextual > a.icon.icon-bad {background-color:#f44455; color:#fff;}\ndiv.contextual > a.icon.icon-good {background-color:#5fc27e; color:#fff;}\ndiv.contextual > a.icon svg {\n    stroke: #fff;\n}\n\n.icon-only {font-family:'redmineicons'; line-height: 1.4em; font-size: 1em; width: 15px; padding-left:0px;}\n.icon-del,.icon-copy, .icon-fav-off, .icon-time-add, .icon-edit, .icon-comment, .icon-add, .icon-lock, .icon-checked,.icon-reload,.icon-save,.icon-user, .icon-fav, .icon-ok{background:none;}\na.icon-time-add.timer {width:70px;}\n\nh3 .icon-only {line-height:1em; width: 1.5em;}\n\n.fancybox-inner .splitcontentleft,.fancybox-inner .splitcontentright {width: 100%;}\na.js-contextmenu {font-size: 0;}\n\n#rtfbfq {padding-left: 0px; cursor:pointer;}\n\n#content .jstTabs.tabs, .jstTabs.tabs {\n    overflow: visible;\n}\n.jstEditor textarea {\n    padding: 15px;\n}\n.jstBlock .jstTabs {\n    margin-bottom: -6px !important;\n}\n#content .jstTabs.tabs {\n    margin-bottom: -5px !important;\n}\n.jstTabs ul {\n    margin: 0;\n    margin-left: 0.5em;\n    padding:0;\n}\n.jstTabs ul li {\n    display: inline-block;\n    list-style-type: none;\n}\n#content .jstTabs.tabs li a, .jstTabs.tabs li a {\n    display: inline-block;\n    vertical-align: bottom;\n    line-height: 19px;\n    border-bottom: 1px solid transparent;\n    font-size: 1em;\ntext-decoration: none;\nline-height: 1.3em;\npadding: 5px 9px 8px 9px;\n    border: 1px solid #bdd1db;\n    border-bottom-color: rgb(204, 204, 204);\n    border-bottom-style: solid;\n    border-bottom-width: 1px;\nborder-bottom: 1px solid #bbbbbb;\ncolor: #7793a2;\n    font-weight: bold;\n    border-radius:0;\n\n}\n#content .jstTabs.tabs li.tab-elements {\n    padding-bottom: 12px;\nheight: 35px;\n}\n#content .jstTabs.tabs ul li a.selected, .jstTabs.tabs ul li a.selected {\n    background-color: #fff;\n    border: 1px solid #bdd1db;\n    border-bottom-color: rgb(187, 187, 187);\n    border-bottom-style: solid;\n    border-bottom-width: 1px;\n\tborder-bottom: 1px solid #fff;\n\tcolor:#5b7dff;\n    border-top: 2px solid #5b7dff;\n}\n\n\nselect, input[type=text],input[type=date], textarea {\n display:inline-block;\n height:calc(1.8125rem + 2px);\n padding:.25rem .7rem;\n font-size:.875rem;\n font-weight:400;\n line-height:1.5;\n color:#495057;\n background-color:#fff;\n background-clip:padding-box;\n border:1px solid #ced4da;\n border-radius:.2rem;\n -webkit-transition:border-color .15s ease-in-out,box-shadow .15s ease-in-out;\n transition:border-color .15s ease-in-out,box-shadow .15s ease-in-out\n              box-sizing:border-box;\n    box-sizing:border-box;\n}\ninput[type=radio],input[type=checkbox] { margin-top: 0;}\ntextarea, select[multiple] {\n    height: auto;\n}\nselect[multiple] {\n    resize: vertical;\n}\ninput.string_cf {\n    width:92%;\n}\n.check_box_group{\n     padding:.25rem .7rem;\n font-size:.875rem;\n font-weight:400;\n    width: 90%;\n line-height:1.5;\n color:#495057;\n background-color:#fff;\n background-clip:padding-box;\n border:1px solid #ced4da;\n border-radius:.2rem;\n -webkit-transition:border-color .15s ease-in-out,box-shadow .15s ease-in-out;\n transition:border-color .15s ease-in-out,box-shadow .15s ease-in-out\n}\n\nselect {\n background:#fff url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='5'%3E%3Cpath fill='%23343a40' d='M2 0L0 2h4zm0 5L0 3h4z'/%3E%3C/svg%3E\") no-repeat right .7rem center/8px 10px;\n    padding-right: 17px;\n -webkit-appearance:none;\n -moz-appearance:none;\n appearance:none\n}\nselect::-ms-expand, input::-ms-expand, textarea::-ms-expand {\n background-color:transparent;\n border:0\n}\nselect:-moz-focusring, input:-moz-focusring, textarea:-moz-focusring {\n color:#6c757d;\n text-shadow:0 0 0 #495057\n}\nselect:focus, input:focus, textarea:focus{\n color:#495057;\n background-color:#fff;\n border-color:#a6dee1;\n outline:0;\n box-shadow:0 0 0 .2rem rgba(71,186,193,.25)\n}\nselect::-webkit-input-placeholder,input::-webkit-input-placeholder,textarea::-webkit-input-placeholder {\n color:#6c757d;\n opacity:1\n}\nselect:-ms-input-placeholder,input:-ms-input-placeholder,textarea:-ms-input-placeholder {\n color:#6c757d;\n opacity:1\n}\ninput::-ms-input-placeholder {\n color:#6c757d;\n opacity:1\n}\ninput::placeholder,text::placeholder,textarea::placeholder {\n color:#6c757d;\n opacity:1\n}\nselect:disabled,\nselect[readonly],text:disabled,\ntext[readonly],textarea:disabled,\ntextarea[readonly] {\n background-color:#e9ecef;\n opacity:1\n}\nselect:focus::-ms-value {\n color:#495057;\n background-color:#fff\n}\nfieldset div.attributes {\n    border: none;\n    padding: 20px 0;\n}\nfieldset#filters td.values input { height:auto;}\n.select2-container .select2-selection--single .select2-selection__rendered {padding-left: 15px !important; font-size:.875rem !important; font-weight:400  !important; color:#495057 !important; }\n.select2-container--default .select2-selection--single {\n    background-color:#fff;\n background-clip:padding-box;\n border:1px solid #ced4da !important;\n border-radius:.2rem !important;\n -webkit-transition:border-color .15s ease-in-out,box-shadow .15s ease-in-out;\n transition:border-color .15s ease-in-out,box-shadow .15s ease-in-out\n              box-sizing:border-box !important;\n    box-sizing:border-box; background:#fff url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='5'%3E%3Cpath fill='%23343a40' d='M2 0L0 2h4zm0 5L0 3h4z'/%3E%3C/svg%3E\") no-repeat right .7rem center/8px 10px !important;\n}\n.select2-container--default .select2-results__option--highlighted[aria-selected] {background-color:#2d3646 !important;}\n.select2-container--default .select2-selection--single .select2-selection__arrow b {border:none !important;}\n\n\n\n.popover {\n  position: absolute;\n  top: 0;\n  left: 0;\n  z-index: 1060;\n  display: none;\n  max-width: 276px;\n  padding: 1px;\n  font-size: 14px;\n  text-align: left;\n  white-space: normal;\n  background-color: #fff;\n  -webkit-background-clip: padding-box;\n          background-clip: padding-box;\n  border-radius: 3px;\n  -webkit-box-shadow: 0 0 .875rem 0 rgba(53,64,82,.5);\n          box-shadow: 0 0 .875rem 0 rgba(53,64,82,.5);\n}\n.popover.top {\n  margin-top: -10px;\n}\n.popover.right {\n  margin-left: 10px;\n}\n.popover.bottom {\n  margin-top: 10px;\n}\n.popover.left {\n  margin-left: -10px;\n}\n.popover-title {\n  padding: 8px 14px;\n  margin: 0;\n  font-size: 14px;\n  background-color: #f7f7f7;\n  border-bottom: 1px solid #ebebeb;\n  border-radius: 5px 5px 0 0;\n}\n.popover-content {\n  padding: 9px 14px;\n}\n.popover > .arrow,\n.popover > .arrow:after {\n  position: absolute;\n  display: block;\n  width: 0;\n  height: 0;\n  border-color: transparent;\n  border-style: solid;\n}\n.popover > .arrow {\n  border-width: 11px;\n}\n.popover > .arrow:after {\n  content: \"\";\n  border-width: 10px;\n}\n.popover.top > .arrow {\n  bottom: -11px;\n  left: 50%;\n  margin-left: -11px;\n  border-top-color: #999;\n  border-top-color: rgba(0, 0, 0, .25);\n  border-bottom-width: 0;\n}\n.popover.top > .arrow:after {\n  bottom: 1px;\n  margin-left: -10px;\n  content: \" \";\n  border-top-color: #fff;\n  border-bottom-width: 0;\n}\n.popover.right > .arrow {\n  top: 50%;\n  left: -11px;\n  margin-top: -11px;\n  border-right-color: #999;\n  border-right-color: rgba(0, 0, 0, .25);\n  border-left-width: 0;\n}\n.popover.right > .arrow:after {\n  bottom: -10px;\n  left: 1px;\n  content: \" \";\n  border-right-color: #fff;\n  border-left-width: 0;\n}\n.popover.bottom > .arrow {\n  top: -11px;\n  left: 50%;\n  margin-left: -11px;\n  border-top-width: 0;\n  border-bottom-color: #999;\n  border-bottom-color: rgba(0, 0, 0, .25);\n}\n.popover.bottom > .arrow:after {\n  top: 1px;\n  margin-left: -10px;\n  content: \" \";\n  border-top-width: 0;\n  border-bottom-color: #fff;\n}\n.popover.left > .arrow {\n  top: 50%;\n  right: -11px;\n  margin-top: -11px;\n  border-right-width: 0;\n  border-left-color: #999;\n  border-left-color: rgba(0, 0, 0, .25);\n}\n.popover.left > .arrow:after {\n  right: 1px;\n  bottom: -10px;\n  content: \" \";\n  border-right-width: 0;\n  border-left-color: #fff;\n}\n.caret {\n  display: inline-block;\n  width: 0;\n  height: 0;\n  margin-left: 2px;\n  vertical-align: middle;\n  border-top: 4px dashed;\n  border-top: 4px solid \\9;\n  border-right: 4px solid transparent;\n  border-left: 4px solid transparent;\n}\n\n.tabular label {\n\tfont-weight: normal !important;\n    font-size: 13px;\n}\n#update .tabular p {\n    padding-left: 120px !important;\n}\n#update #issue-form {\n    background-color: #eaf2f7;\n}\n#update #issue-form .box {\n    background-color: #eaf2f7;\n}\n\n#update .jstElements {\n    padding-left: 5px !important;\n}\n#update .jstElements button {\n    border-color: #bdd1db;\n    background-color: transparent;\n}\n#update fieldset, #update select, #update input[type=\"text\"], #update input[type=\"date\"], #update textarea, #update .check_box_group {\n    border: 1px solid #bdd1db;\n}\n#update .select2-container--default .select2-selection--single {\n    border: 1px solid #bdd1db !important;\n}\n\n.fancybox-inner .jstTabs ul {\n    position: relative;\n}\n.fancybox-inner .jstTabs ul li.tab-elements {\n    position: absolute;\n    top: 38px;\n    left: 0;\n}\n.fancybox-inner #issue_notes {\n    padding-top: 40px;\n}\n.fancybox-inner .jstBlock .jstTabs {\n    margin-bottom: -1px !important;\n}\n.ui-menu.ui-widget-content {\n    z-index:10000 !important;\n}\n","configForm_HTML":"<div id=\"configFormContainer\">\n    <div id=\"config_form_block\">\n        <h3>Configuration</h3>\n        <form id=\"config_form\">\n            <div class=\"box\">\n                <fieldset class=\"tabular\">\n                    <p><label for=\"user_role\">Treat me like a</label>\n                        <select id=\"user_role\">\n                            <option value=\"back_dev\" data-activity=\"12\">Backend Developer</option>\n                            <option value=\"front_dev\" data-activity=\"13\">Frontend Developer</option>\n                            <option value=\"qa\" data-activity=\"11\">QA</option>\n                            <option value=\"pm\" data-activity=\"16\">PM</option>\n                            <option value=\"designer\" data-activity=\"8\">Designer</option>\n                            <option value=\"admin\" data-activity=\"35\">System Administrator/Superhero</option>\n                        </select>\n                    </p>\n                    <p class=\"reviewer\"><label for=\"reviewer\">I'm also a reviewer</label><input id=\"reviewer\" value=\"1\" type=\"checkbox\"></p>\n                    <p><label for=\"activity\">Default value for Activity</label>\n                        <select id=\"activity\">\n                            <option value=\"8\">Design</option>\n                            <option value=\"11\">Testing</option>\n                            <option value=\"12\" selected=\"selected\">Backend development</option>\n                            <option value=\"13\">Frontend development</option>\n                            <option value=\"16\">Project management</option>\n                            <option value=\"35\">System Administration</option>\n                        </select>\n                    </p>\n                </fieldset>\n                <input class=\"btn btn-success\" type=\"submit\" value=\"Apply\"/>\n            </div>\n        </form>\n    </div>\n    <script type=\"text/javascript\">\n        $('#user_role').change(function(){\n            var value = $(this).val();\n            if (value == \"back_dev\" || value == \"front_dev\") {\n                $('.reviewer').show();\n            } else {\n                $('#reviewer').prop('checked', false);\n                $('.reviewer').hide();\n            }\n            $('#activity').val($(\"#user_role option:selected\").data('activity'));\n        });\n    </script>\n</div>\n","version_HTML":"<div id=\"versionPopup\">\n<h2>Welcome to Oggetto Redmine Improvements Version 3</h2>\n\n<p>What's new:</p>\n<ul>\n<li>Redmine version 4 compatibility</li>\n<li>New clean look and feel</li>\n</ul>\n\n<div class=\"contextual\">\n\t<a class=\"icon icon-save\" onclick=\"saveVersion();\">Got it!</a>\n</div>\n\n<p style=\"font-size: 0.8em;\">Kindly Brought to You by Denis Obukhov, Vladislav Slesarenko.</p>\n</div>"};
const companionResource = name => Object.hasOwn(companionAssets,name) ? companionAssets[name] : GM_getResourceText(name);
// Pure state machine and serialized, per-account persistence.
const CompanionTimer = (() => {
  const validId = id => typeof id === 'string' && /^[1-9]\d*$/.test(id);
  const pendingPhases=['ready','filled'];
  const validFillId=id=>typeof id==='string' && /^[a-z0-9-]{1,80}$/i.test(id);
  const validMs = ms => Number.isSafeInteger(ms) && ms >= 0;
  const valid = s => s && s.v === 1 && validId(s.issue) && typeof s.title === 'string' &&
    (s.location===undefined || (typeof s.location==='string' && s.location.length<=1200)) &&
    s.title.length <= 180 && typeof s.id === 'string' && s.id.length <= 80 && validMs(s.ms) &&
    ['running','paused','ready','filled','uncertain'].includes(s.phase) &&
    (s.fillId===undefined ? s.phase!=='filled' : validFillId(s.fillId) && ['filled','uncertain'].includes(s.phase)) &&
    (s.phase === 'running' ? validMs(s.since) : s.since === null);
  const elapsed = (s, now) => s.ms + (s.phase === 'running' ? Math.max(0, now - s.since) : 0);
  function hourUnits(value) {
    if (typeof value!=='number' && typeof value!=='string') return null;
    const text=String(value).trim().replace(',','.');
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(text)) return null;
    const units=Math.round(Number(text)*100);
    return Number.isSafeInteger(units) && units>0 ? units : null;
  }
  function confirmedTimeEntry(before,after,{issue,user,hours,activity,comments}) {
    const units=hourUnits(hours);
    if (!Array.isArray(before) || !Array.isArray(after) || !validId(issue) || !validId(user) || units===null) return null;
    const seen=new Set(before.map(row=>String(row?.id)));
    const newOwn=after.filter(row=>validId(String(row?.id)) && !seen.has(String(row.id)) &&
      String(row.issue?.id)===issue && String(row.user?.id)===user);
    // More than one new entry is ambiguous even if one of them matches hours.
    if (newOwn.length!==1) return null;
    const row=newOwn[0];
    if (hourUnits(row.hours)!==units ||
        (activity && String(row.activity?.id)!==String(activity)) ||
        String(row.comments ?? '').trim()!==String(comments ?? '').trim()) return null;
    return String(row.id);
  }
  function issueLocation(raw,issue,origin) {
    if (!validId(issue) || typeof raw!=='string' || raw.length>1200 || /[\u0000-\u001f\u007f\\]/u.test(raw)) return null;
    try {
      const url=new URL(raw,origin);
      const path='/issues/'+issue;
      if (!['http:','https:'].includes(url.protocol) || url.origin!==origin || url.username || url.password ||
          ![path,path+'/',path+'/edit',path+'/edit/'].includes(url.pathname)) return null;
      // Do not store credentials or redirect destinations from a URL.
      if ([...url.searchParams.keys()].some(k=>/(?:token|password|session|secret|credential|api.?key|^key$|back_url|return_to)/i.test(k)) ||
          /(?:token|secret|password|api.?key)=/i.test(url.hash)) return null;
      return url.pathname+url.search+url.hash;
    } catch { return null; }
  }
  function step(s, op, now, item) {
    if (!validMs(now)) throw Error('Некорректное время');
    if (op === 'start') {
      if (s || !validId(item?.issue) || typeof item.id !== 'string') throw Error('Уже есть активный таймер или задача недоступна');
      return { v: 1, issue: item.issue, title: String(item.title ?? '').trim().slice(0,180), id: item.id, ...(typeof item.location==='string' ? {location:item.location} : {}), phase: 'running', ms: 0, since: now };
    }
    if (!s || s.id !== item?.id) throw Error('Таймер уже изменился в другой вкладке');
    if (op === 'resume' && s.phase === 'paused') return { ...s, phase: 'running', since: now };
    if (op === 'retryAfterReview' && s.phase === 'uncertain') return { ...s, phase: s.fillId ? 'filled' : 'ready' };
    if (op === 'pause' && s.phase === 'running') return { ...s, phase: 'paused', ms: elapsed(s, now), since: null };
    if (op === 'finish' && ['running','paused'].includes(s.phase)) return { ...s, phase: 'ready', ms: elapsed(s, now), since: null };
    if (op==='fill' && ['running','paused',...pendingPhases].includes(s.phase) &&
        validFillId(item.fillId) && validMs(item.ms) && item.ms>0 && item.ms<=elapsed(s,now) &&
        (s.phase==='running' || item.ms===s.ms)) {
      return {...s,phase:'filled',ms:item.ms,since:null,fillId:item.fillId};
    }
    if (op === 'uncertain' && pendingPhases.includes(s.phase)) return { ...s, phase: 'uncertain' };
    if (op === 'saved' && s.phase === 'uncertain') return null;
    if (op === 'discard' && pendingPhases.includes(s.phase)) return null;
    throw Error('Действие недоступно для этого таймера');
  }
  function store(storage, locks, user, { now = Date.now, emit = () => {} } = {}) {
    if (!validId(user)) throw Error('Войдите в Redmine');
    const key = 'redmine-companion:timer:v1:' + user;
    function snapshot() {
      const raw = storage.getItem(key);
      if (raw === null) return {active:null,recovery:null};
      const value = JSON.parse(raw);
      if (valid(value)) return {active:value,recovery:null}; // v0.5.1 and earlier
      if (value?.v===2 && (value.active===null || valid(value.active)) &&
          valid(value.recovery) && value.recovery.phase==='ready' && value.active?.id!==value.recovery.id) {
        return {active:value.active,recovery:value.recovery};
      }
      throw Error('Состояние таймера повреждено; данные не перезаписаны');
    }
    function lock(fn) {
      if (!locks?.request) throw Error('Для синхронизации нужен Chromium с Web Locks');
      return locks.request(key, async () => {
        let {active,recovery} = snapshot();
        const persist = () => {
          if (recovery) storage.setItem(key,JSON.stringify({v:2,active,recovery}));
          else if (active) storage.setItem(key,JSON.stringify(active));
          else storage.removeItem(key);
          emit();
        };
        const update = (op, item) => {
          active = step(active, op, now(), item);
          persist();
          return active;
        };
        const parkAfterReview = (item,newId) => {
          const {fillId, ...rest} = step(active,'retryAfterReview',now(),item);
          if (recovery && (!validFillId(newId) || newId===recovery.id || newId===active.id)) {
            throw Error('Не удалось отложить замер; данные сохранены.');
          }
          // If the slot is occupied, make the older measurement available first.
          // Exchange both states atomically; there is never a third saved timer.
          active=recovery ? {...recovery,id:newId} : null;
          recovery={...rest,phase:'ready'};
          persist();
        };
        const restoreRecovery = (id,newId) => {
          if (active || !recovery || recovery.id!==id || !validFillId(newId) || id===newId) {
            throw Error('Замер изменился или уже запущен другой таймер.');
          }
          active={...recovery,id:newId}; // Ignore stale form links from before parking.
          recovery=null;
          persist();
          return active;
        };
        return fn({ get: () => active, update, parkAfterReview, restoreRecovery });
      });
    }
    return { key, read: () => snapshot().active, snapshot, lock };
  }

  const clock = ms => {
    const sec = Math.floor(ms / 1000);
    return [Math.floor(sec/3600), Math.floor(sec/60)%60, sec%60].map(x => String(x).padStart(2,'0')).join(':');
  };
  return { valid, elapsed, issueLocation, hourUnits, confirmedTimeEntry, step, store, clock, hours: ms => ms > 0 ? Math.max(0.01, ms / 3600000).toFixed(2) : '' };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CompanionTimer;

// Browser bridge. No automatic time entries, all requests same-origin.
const companionBrowser = (() => {
  const C = CompanionTimer;
  let storage, mount, pip, pipMount, account, beginning, syncHours, note = '';
  let startLink, starting = false, opening, shownState, lastState;
  const quiet=s=>s && ['filled','uncertain'].includes(s.phase);
  const waiting=s=>s && ['ready','filled'].includes(s.phase);
  const unavailable = 'Chrome не открыл окно поверх остальных. Замер не потерян: попробуй «Показать таймер» ещё раз.';
  const noPip = 'Этот браузер не поддерживает окно поверх остальных. Замер сохранён в этом браузере.';
  function stylePanel(d) {
    const style = d.createElement('style');
    style.textContent = companionResource('timer_CSS');
    d.head.append(style);
  }
  function closePip() {
    const opened=pip;
    pip=null; pipMount=null; shownState=null;
    if (opened && !opened.closed) opened.close();
  }
  function sameView(before,after) {
    return before?.id===after?.id && before?.phase===after?.phase && before?.fillId===after?.fillId;
  }
  async function openPip(explicitRecovery=false) {
    if (pip && !pip.closed) { pip.focus(); return; }
    if (opening) return opening;
    const api = window.documentPictureInPicture;
    if (!api) throw Error(noPip);
    const task = async () => {
      // requestWindow must run in the same gesture, before waiting for storage.
      let opened;
      const before=storage?.read();
      if (quiet(before) && !explicitRecovery) return;
      try { opened = await api.requestWindow({width:288,height:150,preferInitialWindowPlacement:true}); }
      catch { throw Error(unavailable); }
      const after=storage?.read();
      const startingFresh=!before && starting && (!after || after.phase==='running');
      if (!(startingFresh || (after && sameView(before,after)))) { opened.close(); return; }
      pip=opened;
      shownState=after;
      const d = opened.document;
      d.title = 'Таймер Redmine';
      d.documentElement.lang = 'ru';
      d.body.classList.add('rc-pip-shell');
      stylePanel(d);
      pipMount=d.createElement('main');
      pipMount.id='redmine-companion-timer';
      pipMount.setAttribute('aria-label','Таймер Redmine');
      d.body.append(pipMount);
      opened.addEventListener('pagehide',()=>{
        if (pip===opened) {pip=null; pipMount=null; shownState=null; render();}
      },{once:true});
      if (note === unavailable || note === noPip) note = '';
      render();
    };
    opening = task();
    try { await opening; } finally { opening = null; }
  }
  const issuePath = id => '/issues/' + id;
  const trackedLocation = id => C.issueLocation(location.href,id,location.origin);
  const timePath = id => issuePath(id) + '/time_entries/new';
  function userLinkId(link) {
    const href=link?.getAttribute('href');
    if (!href) return null;
    const url=new URL(href,location.origin);
    return url.origin===location.origin ? url.pathname.match(/^\/users\/([1-9]\d*)\/?$/)?.[1] || null : null;
  }
  function userId(d) {
    for (const selector of ['#loggedas a[href]', '#account a.user[href]', '#top-menu .user-menu a.user[href]']) {
      const ids=[...new Set([...d.querySelectorAll(selector)].map(userLinkId).filter(Boolean))];
      if (ids.length===1) return ids[0];
      if (ids.length>1) return null;
    }
    return null;
  }
  async function resolveAccount() {
    const linked = userId(document);
    if (linked) return linked;
    // Standard HTML profile is tied to the current session, not the current issue or assignee.
    // The REST endpoint in recent Redmine uses a separate API session; never read an API key here.
    const response = await fetch('/users/current', {
      credentials:'same-origin', mode:'same-origin', cache:'no-store', signal:AbortSignal.timeout(6000),
      headers:{Accept:'text/html'}
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return null;
    const url=new URL(response.url);
    if (url.origin!==location.origin || !/^\/users\/(?:current|[1-9]\d*)\/?$/.test(url.pathname)) return null;
    const page=new DOMParser().parseFromString(await response.text(),'text/html');
    if (errors(page)) return null;
    if (url.pathname !== '/users/current' && url.pathname !== '/users/current/') {
      const id=url.pathname.match(/^\/users\/([1-9]\d*)\/?$/)?.[1];
      if (id) return id;
    }
    const headerId=userId(page);
    if (headerId) return headerId;
    const ids=[...new Set([...page.querySelectorAll('#content table.issue-report a[href]')].map(link=>{
      const target=new URL(link.getAttribute('href'),location.origin);
      if (target.origin!==location.origin || target.pathname!=='/issues') return null;
      const author=target.searchParams.get('author_id');
      return author && /^[1-9]\d*$/.test(author) ? author : null;
    }).filter(Boolean))];
    return ids.length===1 ? ids[0] : null;
  }
  const assignee = d => userLinkId(d.querySelector('div.assigned-to > div.value a[href]'));
  function statusId(d) {
    const cls=d.querySelector('#content div.issue')?.className || '';
    const id=cls.match(/(?:^|\s)status-(\d+)(?:\s|$)/)?.[1] ||
      d.querySelector('select#issue_status_id option[selected]')?.value;
    if (id && /^\d+$/.test(id)) return Number(id);
    const label=d.querySelector('div.status > div.value')?.textContent?.trim().toLowerCase();
    return ({new:1,'открыто':1,'новая':1,'новый':1,'in progress':2,'в работе':2,'в процессе':2})[label] || null;
  }
  const user = () => account;
  function ready() {
    if (!beginning) beginning = (async () => {
      try { account = await resolveAccount(); } catch { account = null; }
      if (!account) {
        if (/^\/issues\/[1-9]\d*\/?$/.test(location.pathname)) {
          mountPanel();
          notify('Companion не смог определить текущего пользователя. Обнови страницу после входа в Redmine.');
        }
        return null;
      }
      init();
      return account;
    })();
    return beginning;
  }
  function mountPanel() {
    if (mount) return;
    stylePanel(document);
    mount = document.createElement('section');
    mount.id = 'redmine-companion-timer';
    mount.setAttribute('aria-label','Таймер Redmine');
    mount.className = 'rc-dock';
    document.body.append(mount);
  }
  function bindStart(link) {
    startLink = link;
    render();
  }
  function init() {
    if (storage || !user()) return;
    storage=C.store(localStorage,navigator.locks,user(),{emit:render});
    mountPanel();
    window.addEventListener('storage', e => { if (e.key === storage.key || e.key === null) render(); });
    window.addEventListener('pageshow',render);
    setInterval(() => {
      const clock=pipMount?.querySelector('[data-companion-clock]');
      if (clock) refreshClock(clock);
    },250);
    syncHours = prepareIssueHours();
    prepareTimeForm();
    render();
  }
  function refreshClock(el) {
    try {
      const s = storage.read();
      if (s) {
        const value = C.clock(C.elapsed(s, Date.now()));
        if (el.textContent !== value) el.textContent = value;
      }
    } catch { el.textContent = '—'; }
  }
  function notify(message) { note = message; render(); }
  function safe(action) {
    return async event => {
      if (!event.isTrusted) return;
      try { await action(event); } catch (error) { notify(error.message || 'Операция не выполнена'); }
    };
  }
  function render() {
    if (!mount) return;
    let s,recovery;
    try {
      const snapshot=storage?.snapshot();
      s=snapshot?.active; recovery=snapshot?.recovery;
      if (lastState?.id && lastState.id!==s?.id) note='';
      lastState=s;
    } catch { note = 'Не удалось прочитать состояние таймера; данные не удалены.'; }
    if (startLink) startLink.style.display = s ? 'none' : '';
    syncHours?.();
    const done=!s && !starting;
    const replaced=shownState && s?.id!==shownState.id;
    const parked=quiet(s) && !sameView(shownState,s);
    if (pip && (done || replaced || parked)) closePip();
    const floating=Boolean(pipMount && pip && !pip.closed);
    mount.hidden=floating || (!s && !recovery && !note);
    renderPanel(mount,s,false,recovery);
    if (floating) {
      shownState=s;
      renderPanel(pipMount,s,true);
    }
  }

  const glyphs = {
    pause:'M8 5v14M16 5v14', play:'M6 4l13 8-13 8Z', finish:'M5 12l5 5L20 6',
    open:'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5',
    popup:'M3 5h18v14H3ZM12 11h6v5h-6Z', close:'M6 6l12 12M18 6L6 18', hide:'M5 12h14'
  };
  function renderPanel(root,s,floating,recovery) {
    const d = root.ownerDocument;
    const hadFocus = root.contains(d.activeElement);
    root.replaceChildren();
    function add(parent,tag,cls,text) {
      const el = d.createElement(tag);
      el.className='rc-'+cls;
      if (text) el.textContent=text;
      parent.append(el);
      return el;
    }
    function icon(parent,key) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg=d.createElementNS(ns,'svg'), path=d.createElementNS(ns,'path');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      path.setAttribute('d',glyphs[key]);
      svg.append(path);
      parent.prepend(svg);
    }
    function btn(to,text,action,cls='secondary',glyph) {
      const b=add(to,'button',cls,text);
      b.type='button';
      if (glyph) icon(b,glyph);
      b.addEventListener('click',safe(action));
      return b;
    }
    function link(to,text,path,cls='link') {
      const a=add(to,'a',cls,text);
      a.href=location.origin+path;
      a.target='_blank';
      a.rel='noopener';
      return a;
    }
    function change(op) {
      return () => {
        note='';
        return storage.lock(t => t.update(op,s));
      };
    }
    function confirmDiscard(show) {
      root.dataset.discard=show ? s.id : '';
      render();
      root.querySelector(show ? '.rc-back' : '.rc-skip')?.focus();
    }
    if (!waiting(s)) delete root.dataset.discard;
    const confirming=waiting(s) && root.dataset.discard===s.id;
    root.onkeydown=e=>{
      if (e.key==='Escape') {
        if (confirming) { e.preventDefault(); confirmDiscard(false); }
        else if (floating) { e.preventDefault(); closePip(); render(); }
      }
    };
    const card=add(root,'div',floating ? 'window' : 'mini');
    const label={running:'Отсчёт идёт',paused:'Пауза',ready:'Готово к списанию',filled:'Время подставлено',uncertain:'Проверь списание'}[s?.phase];
    card.dataset.phase=s?.phase || 'idle';
    if (!floating) {
      if (s) {
        const buttonText=s.phase==='filled' ? 'Вернуть замер' : s.phase==='uncertain' ? 'Проверить списание' : 'Показать таймер';
        const launch=btn(card,buttonText,()=>openPip(true),quiet(s)?'recovery':'launch',quiet(s)?undefined:'popup');
        launch.title=label+' · #'+s.issue;
      }
      if (recovery) {
        const recover=btn(card,s ? 'Отложенный замер #'+recovery.issue : 'Вернуть замер',
          ()=>storage.lock(t=>t.restoreRecovery(recovery.id,crypto.randomUUID())),'recovery');
        recover.disabled=Boolean(s);
        recover.title=(s ? 'Доступен после завершения текущего таймера. ' : '')+
          'Отложенный замер #'+recovery.issue+' · '+C.clock(recovery.ms);
      }
    } else if (s) {
      const top=add(card,'div','top');
      const source=C.issueLocation(s.location,s.issue,location.origin) ?? issuePath(s.issue);
      const issue=link(top,'#'+s.issue,source,'link rc-issue');
      issue.setAttribute('aria-label','Открыть задачу #'+s.issue);
      issue.title='Открыть задачу #'+s.issue+' в новой вкладке'+(s.title ? ': '+s.title : '');
      icon(issue,'open');
      const title=add(top,'div','title',s.title);
      if (s.title) title.title=s.title;
      const hide=btn(top,'',()=>{closePip();render();},'quiet','close');
      hide.setAttribute('aria-label','Скрыть');
      hide.title='Скрыть таймер, не сбрасывая время';
      const metric=add(card,'div','metric');
      const timer=add(metric,'div','clock',C.clock(C.elapsed(s,Date.now())));
      timer.dataset.companionClock='';
      timer.setAttribute('role','timer');
      add(metric,'span','status',label);
      if (confirming) card.dataset.review='discard';
      if (confirming) {
        add(card,'div','help','Удалить замер? Время не спишется, статус задачи не изменится.').setAttribute('role','alert');
      } else if (s.phase==='uncertain') {
        add(card,'div','help','Сначала проверь журнал трудозатрат в Redmine.');
      }
      const row=add(card,'div','row');
      if (s.phase==='running' || s.phase==='paused') {
        if (s.phase==='running') btn(row,'Пауза',change('pause'),'primary','pause');
        else btn(row,'Продолжить',change('resume'),'primary','play');
        btn(row,'Завершить',change('finish'),'secondary','finish');
      } else if (confirming) {
        btn(row,'Назад',()=>confirmDiscard(false),'back');
        btn(row,'Удалить замер',change('discard'),'danger');
      } else if (waiting(s)) {
        const entry=link(row,'К списанию',timePath(s.issue),'link rc-primary');
        entry.title='Открыть форму списания в новой вкладке';
        icon(entry,'open');
        btn(row,'Не списывать',()=>confirmDiscard(true),'skip');
      } else if (s.phase==='uncertain') {
        btn(row,'Уже списано',change('saved')).title='Запись есть в журнале. Убрать местный замер';
        btn(row,'Нет записи',()=>{
          note='';
          closePip();
          render();
          return storage.lock(t=>t.parkAfterReview(s,crypto.randomUUID()));
        }).title='Записи нет в журнале. Скрыть и отложить замер без отправки';
      }
      if (hadFocus && !confirming) row.querySelector('button,a')?.focus();
    } else if (starting && !note) {
      add(card,'div','empty','Запускаем таймер…');
      btn(card,'Скрыть',()=>{closePip();render();},'secondary','close');
    } else {
      add(card,'div','empty','Таймер остановлен');
      add(card,'div','help','Новый отсчёт можно начать из задачи в Redmine.');
      btn(card,'Закрыть окно',()=>{closePip();render();},'secondary','close');
    }
    if (note) {
      const message=add(card,'div','note',note);
      message.setAttribute('role','status');
      btn(message,'',()=>notify(''),'quiet','close').setAttribute('aria-label','Закрыть уведомление');
    }
  }
  function checkSubmit(form,path) {
    if (!form) throw Error('Форма редактирования Redmine недоступна. Проверь права на задачу.');
    const url=new URL(form.action,location.href);
    if (url.origin!==location.origin || url.username || url.password || form.method.toLowerCase()!=='post' || !path.test(url.pathname)) {
      throw Error('Неожиданный адрес формы Redmine; запрос не отправлен');
    }
    return url;
  }
  async function submit(form, opts = {}) {
    const url=checkSubmit(form,opts.path);
    const original=opts.body ?? (opts.submitter ? new FormData(form,opts.submitter) : new FormData(form));
    const body=opts.issueFields ? new FormData() : original;
    if (opts.issueFields) {
      for (const key of ['_method','authenticity_token','utf8','lock_version','issue[lock_version]']) {
        for (const value of original.getAll(key)) body.append(key,value);
      }
      if (!body.has('authenticity_token')) {
        const csrf = document.querySelector('meta[name=csrf-token]')?.content;
        if (csrf) body.set('authenticity_token',csrf);
      }
      for (const [key,value] of Object.entries(opts.issueFields)) body.set(key,value);
    }
    const response = await fetch(url,{method:'POST',body,credentials:'same-origin',mode:'same-origin',signal:AbortSignal.timeout(18000)});
    const html = await response.text();
    const page = new DOMParser().parseFromString(html, 'text/html');
    return { response, page };
  }
  function errors(page) { return Boolean(page.querySelector('#errorExplanation, .flash.error, #flash_error')); }
  let assigning = false;
  async function assign(form,issue,id) {
    if (assigning) return;
    assigning = true;
    try {
      await ready();
      if (!/^[1-9]\d*$/.test(issue) || user() !== id || !id) throw Error('Не удалось определить задачу или пользователя');
      const {response,page}=await submit(form,{path:new RegExp('^'+issuePath(issue)+'/?$'),issueFields:{'issue[assigned_to_id]':id}});
      if (!response.ok || !response.redirected || new URL(response.url).pathname !== issuePath(issue) ||
        errors(page) || assignee(page) !== id) {
        throw Error('Redmine не подтвердил назначение. Проверь исполнителя в карточке и права на редактирование.');
      }
      location.assign(issuePath(issue));
    } catch (error) { notify(error.message || 'Не удалось назначить задачу'); }
    finally { assigning = false; }
  }
  function progressTarget(form) {
    const select = form?.querySelector('#issue_status_id, select[name="issue[status_id]"]');
    if (!select || select.matches(':disabled')) return null;
    const matches = [...select.options].filter(o =>
      !o.matches(':disabled') && /^[1-9]\d*$/.test(o.value) &&
      /^(in progress|в работе|в процессе)$/iu.test(o.textContent.trim()));
    return matches.length === 1 ? matches[0].value : null;
  }
  async function take(form, issue, title) {
    if (starting) return false;
    starting = true;
    const wasOpen = pip && !pip.closed;
    let display;
    try {
      if (!storage || !/^[1-9]\d*$/.test(issue)) throw Error('Проверь задачу и вход в Redmine');
      const target = progressTarget(form);
      if (!target || statusId(document) === Number(target)) throw Error('Redmine не предлагает переход «В работе» из текущего состояния.');
      const prior=storage.read();
      if (prior && prior.issue!==issue) throw Error('Сначала заверши таймер по задаче #'+prior.issue);
      const oldStatus = statusId(document);
      const lockVersion = form.querySelector('input[name="issue[lock_version]"], input[name=lock_version]');
      const oldLock = lockVersion?.value;
      note = '';
      if (!quiet(prior)) display = openPip().then(()=>null,error=>error);
      await storage.lock(async t => {
        const current=t.get();
        if (current && current.issue!==issue) throw Error('В другой вкладке уже запущен таймер по задаче #'+current.issue);
        const {response,page}=await submit(form,{
          path:new RegExp('^'+issuePath(issue)+'/?$'),issueFields:{'issue[status_id]':target}
        });
        if (!response.ok || !response.redirected || new URL(response.url).pathname!==issuePath(issue) ||
            errors(page) || !page.querySelector('#content div.issue') || statusId(page)!==Number(target)) {
          throw Error('Redmine не подтвердил переход «В работе». Проверь статус задачи. Новый таймер не запущен.');
        }
        // Keep the original document and any unsent comment. Refresh only the
        // displayed status and the unchanged status input/optimistic lock.
        const actual=page.querySelector('div.status > div.value')?.textContent?.trim();
        const label=document.querySelector('div.status > div.value');
        if (label && actual) label.textContent=actual;
        const card=document.querySelector('#content div.issue');
        if (card?.classList.contains('status-'+oldStatus)) card.classList.replace('status-'+oldStatus,'status-'+target);
        const field=form.querySelector('select[name="issue[status_id]"], #issue_status_id');
        if (field && field.value===String(oldStatus)) field.value=target;
        const newLock=page.querySelector('form#issue-form input[name="issue[lock_version]"], form#issue-form input[name=lock_version]')?.value;
        if (lockVersion?.value===oldLock && /^\d+$/.test(oldLock ?? '') && Number(newLock)===Number(oldLock)+1) {
          lockVersion.value=newLock;
        }
        if (!current) {
          try { t.update('start',{issue,title,id:crypto.randomUUID(),location:trackedLocation(issue)}); }
          catch { throw Error('Статус изменён, но таймер не сохранён. Проверь локальное хранилище браузера.'); }
        }
      });
      const error=await display;
      if (error) notify(error.message);
      return true;
    } catch (error) {
      if (display && !wasOpen) await display;
      if (!wasOpen && pip && !pip.closed) {
        try { if (!storage.read()) pip.close(); } catch {}
      }
      notify(error.message || 'Не удалось взять задачу в работу');
      return false;
    } finally { starting=false; render(); }
  }
  async function start(issue, title) {
    if (starting) return;
    starting = true;
    try {
      if (!storage || !/^[1-9]\d*$/.test(issue)) throw Error('Проверь задачу и вход в Redmine');
      const prior = storage.read();
      if (prior?.issue === issue) { await openPip(); return; }
      if (prior) throw Error('Сначала заверши таймер по задаче #' + prior.issue);
      note = '';
      // Capture activation immediately; a blocked window must not stop the clock.
      const display = openPip().then(()=>null, error=>error);
      try {
        await storage.lock(t => t.update('start',{issue,title,id:crypto.randomUUID(),location:trackedLocation(issue)}));
      } catch (error) {
        void display.then(()=>{ if (!storage.read() && pip && !pip.closed) pip.close(); }).catch(()=>{});
        throw error;
      }
      const error = await display;
      if (error) notify(error.message);
    } catch (error) {
      notify(error.message || 'Не удалось начать работу');
    } finally { starting = false; render(); }
  }
  function prepareIssueHours() {
    const issue=location.pathname.match(/^\/issues\/([1-9]\d*)(?:\/edit)?\/?$/)?.[1];
    if (!issue) return ()=>{};
    const fieldSelector='input[name="time_entry[hours]"]';
    const find=()=>{
      const field=document.querySelector('form#issue-form')?.querySelector(fieldSelector);
      return field && ['text','number','search','tel'].includes(field.type) ? field : null;
    };
    const tools=document.createElement('span');
    tools.id='redmine-companion-hours'; tools.hidden=true;
    const fill=document.createElement('button');
    fill.type='button'; fill.textContent='Заполнить';
    fill.title='Подставить часы, остановить отсчёт и скрыть окно; форма не отправляется';
    const message=document.createElement('span');
    message.setAttribute('role','status');
    tools.append(fill,message);
    const tracked=new WeakMap();
    let attached;
    const sync=()=>{
      const field=find();
      if (field!==attached || (field && field.nextElementSibling!==tools)) {
        attached=field; message.textContent='';
        if (field) field.after(tools); else tools.remove();
      }
      const active=current(issue);
      tools.hidden=!(field && !field.matches(':disabled') && !field.readOnly &&
        (tracked.has(field) || (active && active.phase!=='uncertain')));
      fill.hidden=!active || active.phase==='uncertain';
    };
    fill.addEventListener('click',safe(async ()=>{
      try {
        await storage.lock(t=>{
          const field=find(), s=t.get();
          if (!field || field!==attached || field.matches(':disabled') || field.readOnly || s?.issue!==issue || s.phase==='uncertain') return;
          if (field.validity.badInput || field.value.trim()) throw Error('Поле уже заполнено. Чтобы подставить время, сначала очисти его.');
          const ms=C.elapsed(s,Date.now()), hours=C.hours(ms);
          if (!hours) throw Error('Таймер ещё не накопил время.');
          field.value=hours;
          if (field.value!==hours || !field.validity.valid) {
            field.value='';
            throw Error('Поле Redmine не приняло значение. Таймер не изменён.');
          }
          try {
            // Associate only a form actually populated by the explicit gesture.
            const fillId=crypto.randomUUID();
            tracked.set(field,{id:s.id,fillId});
            t.update('fill',{id:s.id,ms,fillId});
          } catch (error) {
            tracked.delete(field);
            field.value='';
            throw error;
          }
          field.focus();
          message.textContent='Подставлено: '+hours+' ч. Замер остановлен; форма не отправлена.';
        });
      } catch (error) { message.textContent=error.message || 'Не удалось подставить часы.'; }
    }));

    document.addEventListener('submit',event=>{
      if (event.defaultPrevented) return;
      const field=find(), form=field?.form;
      if (!field || event.target!==form || field.matches(':disabled') || (!field.value.trim() && !field.validity.badInput)) return;
      const linked=tracked.get(field), active=current(issue);
      if (!linked && !active?.fillId) return; // Normal Redmine submission without an attached timer.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.isTrusted) return;
      if (!linked || linked.id!==active?.id || linked.fillId!==active.fillId || active.phase!=='filled') {
        message.textContent=active?.phase==='uncertain'
          ? 'Сначала проверь журнал трудозатрат; повторная отправка может создать дубль.'
          : 'Замер изменился. Очисти часы и при необходимости снова нажми «Заполнить».';
        tools.hidden=false;
        return;
      }
      const submitter=event.submitter;
      let body;
      try {
        if (submitter && ['formaction','formmethod','formtarget','formenctype'].some(name=>submitter.hasAttribute(name))) {
          throw Error('Нестандартная кнопка отправки. Часы не отправлены.');
        }
        checkSubmit(form,new RegExp('^'+issuePath(issue)+'/?$'));
        body=submitter ? new FormData(form,submitter) : new FormData(form);
        if (body.getAll('time_entry[hours]').length!==1 || C.hourUnits(body.get('time_entry[hours]'))===null) {
          throw Error('Укажи ненулевое время десятичным числом.');
        }
      } catch (error) { message.textContent=error.message; return; }
      let edited=false;
      const laterEdit=()=>{edited=true;};
      form.addEventListener('input',laterEdit,{capture:true});
      form.addEventListener('change',laterEdit,{capture:true});
      storage.lock(async t=>{
        const s=t.get();
        if (s?.id!==linked.id || s.fillId!==linked.fillId || s.phase!=='filled') throw Error('Замер изменился. Списание не отправлено.');
        message.textContent='Проверяю журнал перед отправкой…';
        const baseline=await entryBaseline(issue);
        if (edited || !form.isConnected) throw Error('Черновик изменился. Проверь его и нажми отправку снова.');
        t.update('uncertain',s);
        let result;
        try {
          result=await submit(form,{path:new RegExp('^'+issuePath(issue)+'/?$'),body});
        } catch {
          throw Error('Ответ не получен. Перед повтором обязательно проверь журнал Redmine.');
        }
        const {response,page}=result;
        const validationFailed=!response.redirected && ((response.status===422 && errors(page)) ||
          (response.status===200 && page.querySelector('form#issue-form #errorExplanation')));
        if (validationFailed) {
          t.update('retryAfterReview',s);
          throw Error('Redmine отклонил форму. Черновик и замер сохранены.');
        }
        const savedIssue=response.ok && response.redirected && !errors(page) &&
          C.issueLocation(response.url,issue,location.origin) && page.querySelector('#content div.issue');
        if (!savedIssue) throw Error('Списание не подтверждено. Проверь журнал Redmine перед повтором.');
        const proof=await proveTimeEntry(baseline,issue,body);
        if (proof) t.update('saved',s);
        if (edited) {
          throw Error(proof ? 'Время списано. Новые правки остались в форме; перед новой отправкой очисти поле часов.'
            : 'Redmine ответил, но списание не подтверждено. Новые правки сохранены; проверь журнал.');
        }
        location.assign(C.issueLocation(response.url,issue,location.origin) ?? issuePath(issue));
      }).catch(error=>{
        message.textContent=error.message || 'Списание не подтверждено.';
        tools.hidden=false;
      }).finally(()=>{
        form.removeEventListener('input',laterEdit,true);
        form.removeEventListener('change',laterEdit,true);
      });
    },true);

    sync();
    const observer=new MutationObserver(records=>{
      if (records.some(record=>record.target===attached || [...record.addedNodes,...record.removedNodes]
        .some(node=>node.nodeType===1 && (node===tools || node.matches('#issue-form,'+fieldSelector) || node.querySelector('#issue-form,'+fieldSelector))))) sync();
    });
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','readonly']});
    return sync;
  }
  async function issueTimeEntries(json,issue) {
    // Limit to one complete page; an incomplete baseline cannot prove a new row.
    const all=await json('/time_entries.json',{issue_id:issue,user_id:user(),limit:100,offset:0});
    const rows=all?.time_entries;
    if (!Array.isArray(rows) || rows.length>100 || all.offset!==0 || all.total_count!==rows.length ||
        rows.some(x=>!/^[1-9]\d*$/.test(String(x?.id))) || new Set(rows.map(x=>String(x.id))).size!==rows.length) {
      throw Error('Неполный журнал трудозатрат.');
    }
    return rows;
  }
  async function entryBaseline(issue) {
    try {
      const reader=await CompanionReportData.openReader({origin:location.origin,user:user(),signal:AbortSignal.timeout(10000)});
      return {reader,before:await issueTimeEntries(reader.json,issue)};
    } catch { return null; } // A deliberately submitted form may proceed, but don't assume it succeeded.
  }
  async function proveTimeEntry(baseline,issue,body) {
    if (!baseline) return false;
    try {
      const after=await issueTimeEntries(baseline.reader.json,issue);
      return Boolean(C.confirmedTimeEntry(baseline.before,after,{
        issue,user:user(),hours:body.get('time_entry[hours]'),activity:body.get('time_entry[activity_id]'),
        comments:body.get('time_entry[comments]')
      }));
    } catch { return false; }
  }
  function prepareTimeForm() {
    const id = location.pathname.match(/^\/issues\/([1-9]\d*)\/time_entries\/new\/?$/)?.[1];
    if (!id) return;
    const form = document.querySelector('form#new_time_entry');
    if (!form) return;
    const field = form.querySelector('#time_entry_hours');
    let original;
    try { original = storage.read(); } catch { return; }
    if (original?.issue !== id || !field || !['ready','filled','uncertain'].includes(original.phase)) return;
    if (waiting(original) && !field.value) field.value=C.hours(original.ms);
    const message=document.createElement('p');
    message.setAttribute('role','status');
    form.append(message);
    form.addEventListener('submit', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.isTrusted) return;
      const submitter = event.submitter;
      const path=new RegExp('^(?:'+issuePath(id)+'/time_entries|/time_entries)/?$');
      let body;
      try {
        if (submitter && ['formaction','formmethod','formtarget','formenctype'].some(name=>submitter.hasAttribute(name))) {
          throw Error('Нестандартная кнопка отправки. Часы не отправлены.');
        }
        checkSubmit(form,path);
        body=submitter ? new FormData(form,submitter) : new FormData(form);
        if (body.getAll('time_entry[hours]').length!==1 || C.hourUnits(body.get('time_entry[hours]'))===null) throw Error('Укажи ненулевое время');
      } catch (error) {
        message.textContent=error.message;
        return;
      }
      let edited=false;
      const laterEdit=()=>{edited=true;};
      form.addEventListener('input',laterEdit,{capture:true});
      form.addEventListener('change',laterEdit,{capture:true});
      storage.lock(async t => {
        const s = t.get();
        if (s?.id !== original.id || !waiting(s)) throw Error('Списание недоступно: проверь состояние таймера');
        message.textContent='Проверяю журнал перед отправкой…';
        const baseline=await entryBaseline(id);
        if (edited || !form.isConnected) throw Error('Черновик изменился. Проверь его и нажми отправку снова.');
        // If the tab is closed mid-request, another tab sees uncertain and cannot resubmit.
        t.update('uncertain',s);
        let result;
        try {
          result = await submit(form,{path,body});
        } catch { throw Error('Ответ не получен. Перед повтором обязательно проверь журнал Redmine.'); }
        const { response,page }=result;
        if (errors(page) && !response.redirected) {
          t.update('retryAfterReview',s);
          throw Error('Redmine отклонил списание. Проверь обязательные поля; время сохранено.');
        }
        const target = new URL(response.url);
        if (!response.ok || !response.redirected || errors(page) || target.origin!==location.origin ||
            !(path.test(target.pathname) || C.issueLocation(target.href,id,location.origin))) {
          throw Error('Списание не подтверждено. Перед повтором проверь журнал Redmine.');
        }
        const proof=await proveTimeEntry(baseline,id,body);
        if (proof) t.update('saved',s);
        if (edited) {
          throw Error(proof ? 'Время списано. Новые правки остались в форме.'
            : 'Redmine ответил, но списание не подтверждено. Новые правки сохранены; проверь журнал.');
        }
        location.assign(target.href);
      }).catch(error=>{message.textContent=error.message;})
        .finally(()=>{
          form.removeEventListener('input',laterEdit,true);
          form.removeEventListener('change',laterEdit,true);
        });
    },true);
  }
  function current(issue) {
    try { const s=storage?.read(); return s?.issue===issue ? s : null; } catch { return null; }
  }
  function pause(issue) {
    const s = current(issue);
    if (s?.phase === 'running') storage.lock(t=>t.update('pause',s)).catch(error=>notify(error.message));
  }
  async function finish(issue) {
    const s=current(issue);
    if (!s) return;
    if (['paused','running'].includes(s.phase)) await storage.lock(t=>t.update('finish',s));
  }
  document.addEventListener('DOMContentLoaded',ready,{once:true});
  if (document.readyState !== 'loading') ready();
  return {bindStart,init,ready,start,assign,take,progressTarget,userId,assignee,statusId,current,pause,finish,notify};
})();

// Conservative deterministic demo. A provider receives {mode,text,markup} and returns text.
const CompanionComment = (() => {
  const modes = new Set(['grammar','phrasing','format']);
  function demo(text, mode) {
    return text.split(/(\r?\n)/).map(line => {
      // Only edit simple prose. Leave structured lines, code, identifiers and technical references intact.
      if (!/^[\p{L} ,.!?]+$/u.test(line) || /[A-Za-z]/.test(line) || !/\p{L}/u.test(line)) return line;
      if (mode === 'grammar') return line.replace(/ {2,}(?=\p{L})/gu,' ').replace(/ +([,.!?])/g,'$1').replace(/, *(?=\p{L})/gu,', ');
      if (mode === 'phrasing') return line.replace(/^На данный момент(?= )/,'Сейчас').replace(/^В настоящий момент(?= )/,'Сейчас');
      // A Markdown hard break is two or more trailing spaces; never remove it.
      return line.replace(/(?<=\S) $/,'');
    }).join('');
  }
  const demoProvider = Object.freeze({async process({text,mode}) {
    // Preserve multiline code/preformatted blocks (including unclosed ones).
    let fenced = '', pre = false;
    return text.split(/(\r?\n)/).map(line => {
      const fence=line.match(/^\s*(\x60{3,}|~{3,})/);
      if (fence) {
        if (!fenced) fenced=fence[1];
        else if (fenced[0]===fence[1][0] && fence[1].length>=fenced.length && !line.trim().slice(fence[1].length).trim()) fenced='';
        return line;
      }
      if (/<(?:pre|code)\b/i.test(line)) pre=true;
      const out = fenced || pre || /^\s/.test(line) ? line : demo(line,mode);
      if (/<\/(?:pre|code)>/i.test(line)) pre=false;
      return out;
    }).join('');
  }});
  async function process(text, mode, provider=demoProvider, markup='redmine') {
    if (!modes.has(mode) || typeof text!=='string' || !text.trim() || text.length>20000) throw Error('Нужен комментарий от 1 до 20 000 символов.');
    const result=await provider.process({text,mode,markup});
    if (typeof result!=='string' || !result.trim() || result.length>20000) throw Error('Обработчик вернул неподходящий текст.');
    return result;
  }
  return {process,demoProvider};
})();
if (typeof module!=='undefined' && module.exports) module.exports=CompanionComment;

// No network, form submission, or Redmine-side preview. Preview is literal text.
(() => {
  if (!/^\/issues\/[1-9]\d*(?:\/edit)?\/?$/.test(location.pathname)) return;
  const selector='form#issue-form textarea[name="issue[notes]"], form#issue-form textarea#issue_notes';
  const initialized=new WeakSet(), bindings=new Map();
  function add(parent,tag,text) {
    const n=document.createElement(tag); if (text) n.textContent=text; parent.append(n); return n;
  }
  function setup(field) {
    initialized.add(field);
    let revision=0, pending, undo, sequence=0;
    const widget=document.createElement('section');
    widget.className='rc-comment';
    widget.setAttribute('aria-label','Демо-редактор комментария');
    field.after(widget);
    bindings.set(field,widget);
    add(widget,'strong','Редактор комментария · демо');
    add(widget,'p','Локальные правила, без языковой модели. Ничего не отправляется.');
    const actions=add(widget,'div'); actions.className='rc-comment-actions';
    let status, comparison, apply;
    function button(parent,label,click) {
      const b=add(parent,'button',label); b.type='button';
      b.addEventListener('click',e=>{ if(e.isTrusted) click(); }); return b;
    }
    const modes=[['Грамматика','grammar'],['Формулировки','phrasing'],['Разметка','format']]
      .map(([label,mode])=>button(actions,label,()=>preview(mode)));
    const revert=button(actions,'Отменить правку',()=>{
      if (!undo || revision!==undo.revision || field.value!==undo.result) {
        status.textContent='Черновик изменился. Новые правки сохранены.'; return;
      }
      field.value=undo.original; revision++; undo=null; pending=null;
      revert.disabled=true; comparison.hidden=true;
      status.textContent='Исходный текст восстановлен.'; field.focus();
    });
    revert.disabled=true;
    status=add(widget,'p'); status.setAttribute('role','status');
    comparison=add(widget,'div'); comparison.hidden=true;
    add(comparison,'strong','Предпросмотр · исходная разметка');
    const columns=add(comparison,'div'); columns.className='rc-comment-columns';
    const a=add(columns,'div'); add(a,'strong','Исходный текст'); const original=add(a,'pre');
    const b=add(columns,'div'); add(b,'strong','Результат'); const result=add(b,'pre');
    apply=button(comparison,'Применить к черновику',()=>{
      if (!pending || revision!==pending.revision || field.value!==pending.original) {
        status.textContent='Черновик изменился. Запусти обработку снова.'; return;
      }
      field.value=pending.result; revision++;
      undo={...pending,revision}; pending=null; comparison.hidden=true;
      revert.disabled=false; status.textContent='Применено к черновику. Комментарий не отправлен.'; field.focus();
    });
    field.addEventListener('input',()=>{
      revision++;
      if (pending) {
        pending=null; comparison.hidden=true;
        status.textContent='Черновик изменился. Запусти обработку снова.';
      }
      if (undo) { undo=null; revert.disabled=true; }
    });
    async function preview(mode) {
      const input=field.value, rev=revision, id=++sequence;
      pending=null; comparison.hidden=true;
      status.textContent='Обработка…'; widget.setAttribute('aria-busy','true');
      modes.forEach(b=>b.disabled=true);
      try {
        await new Promise(resolve=>setTimeout(resolve,80));
        const output=await CompanionComment.process(input,mode);
        if (!field.isConnected || id!==sequence) return;
        if (revision!==rev || field.value!==input) {
          status.textContent='Черновик изменился. Запусти обработку снова.'; return;
        }
        original.textContent=input; result.textContent=output;
        pending={original:input,result:output,revision:rev}; comparison.hidden=false;
        apply.disabled=input===output;
        status.textContent=input===output ? 'Демо не нашло безопасных правок.' : 'Сравни текст и подтверди применение.';
      } catch {
        status.textContent=!input.trim() || input.length>20000
          ? 'Нужен комментарий от 1 до 20 000 символов.' : 'Обработка не удалась. Исходный текст не изменён.';
      } finally {
        if(id===sequence) { widget.removeAttribute('aria-busy'); modes.forEach(b=>b.disabled=false); }
      }
    }
  }
  function init() {
    const style=add(document.head,'style'); style.textContent=companionResource('comment_CSS');
    const scan=()=>{
      for(const [field, widget] of bindings) {
        if(!field.isConnected || !field.matches(selector)) {
          widget.remove(); bindings.delete(field); initialized.delete(field);
        } else if(field.nextElementSibling!==widget) field.after(widget);
      }
      document.querySelectorAll(selector).forEach(f=>{if(!initialized.has(f))setup(f);});
    };
    scan();
    new MutationObserver(records=>{
      if (records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1 &&
        (n.matches('textarea, #issue-form') || n.querySelector('textarea, #issue-form'))))) scan();
    }).observe(document.body,{subtree:true,childList:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();

// Deterministic report model. Nothing here reads the network or persists records.
const CompanionReport = (() => {
  const numericId=value=>/^[1-9]\d*$/.test(String(value ?? '')) ? String(value) : null;
  const clean=value=>String(value ?? '').replace(/\s+/gu,' ').trim();
  const day=date=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map((n,i)=>String(n).padStart(i?2:4,'0')).join('-');
  function asDay(input) {
    if (typeof input!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
    const date=new Date(input+'T12:00:00');
    return Number.isFinite(+date) && day(date)===input ? date : null;
  }
  function shiftDay(input,n) {
    const date=asDay(input);
    if (!date) return null;
    date.setDate(date.getDate()+n);
    return day(date);
  }
  function period(from,to) {
    if (!asDay(from) || !asDay(to) || from>to) throw Error('Выбери корректный период: начало не позже конца.');
    if (to>shiftDay(from,30)) throw Error('За один раз можно собрать не больше 31 дня.');
    if (to>day(new Date())) throw Error('Конец периода не может быть позже сегодня.');
    return {from,to};
  }
  function inPeriod(value,{from,to},timestamp=false) {
    let candidate=value;
    if (timestamp) {
      if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}T[^ ]+(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return false;
      const date=new Date(value);
      if (!Number.isFinite(+date)) return false;
      candidate=day(date);
    }
    return Boolean(asDay(candidate) && candidate>=from && candidate<=to);
  }
  function excerpt(value,size=200) {
    const text=clean(value);
    if (text.length<=size) return text;
    const start=text.slice(0,size);
    const boundary=start.lastIndexOf(' ');
    return start.slice(0,boundary>size/2 ? boundary : size).trimEnd()+'…';
  }
  const projectOf=(project)=>({projectId:numericId(project?.id),project:clean(project?.name) || 'Проект не указан'});
  function rowsOf({user,range,time=[],issues=[],details=[],anchors={},statuses={}}) {
    user=numericId(user);
    if (!user) return [];
    const rows=new Map();
    const meta=new Map();
    for (const data of [...issues,...details]) {
      const issueId=numericId(data?.id);
      if (issueId && data.project) meta.set(issueId,{...projectOf(data.project),title:excerpt(data.subject,180)});
    }
    function add(row) { if (!rows.has(row.key)) rows.set(row.key,row); }
    for (const entry of time) {
      const id=numericId(entry?.id), issueId=numericId(entry?.issue?.id);
      if (!id || numericId(entry.user?.id)!==user || !inPeriod(entry.spent_on,range)) continue;
      if (typeof entry.hours!=='number' && (typeof entry.hours!=='string' || !/^\d+(?:\.\d+)?$/.test(entry.hours))) continue;
      const units=Math.round(Number(entry.hours)*1000000);
      if (!Number.isSafeInteger(units) || units<0) continue;
      const title=meta.get(issueId)?.title || '';
      add({key:'time:'+id,kind:'time',issueId,...projectOf(entry.project ?? (meta.has(issueId) ? {id:meta.get(issueId).projectId,name:meta.get(issueId).project} : null)),
        title,date:entry.spent_on,units,text:excerpt(entry.comments) || excerpt(entry.activity?.name) || 'Трудозатраты'});
    }
    for (const issue of [...issues,...details]) {
      const issueId=numericId(issue?.id);
      if (!issueId) continue;
      const group=meta.get(issueId) ?? {...projectOf(null),title:excerpt(issue.subject,180)};
      if (numericId(issue.author?.id)===user && inPeriod(issue.created_on,range,true)) {
        add({key:'create:'+issueId,kind:'creation',issueId,...group,date:day(new Date(issue.created_on)),text:'Зарегистрирована задача'});
      }
      const journals=Array.isArray(issue.journals)?issue.journals:[];
      for (const journal of journals) {
        const journalId=numericId(journal?.id);
        if (!journalId || numericId(journal.user?.id)!==user || !inPeriod(journal.created_on,range,true)) continue;
        const key=issueId+':'+journalId, date=day(new Date(journal.created_on));
        const anchor=/^#(?:note|change)-\d+$/.test(anchors[key] ?? '') ? anchors[key] : '';
        const text=excerpt(journal.notes);
        if (text) add({key:'comment:'+key,kind:'comment',issueId,...group,date,text,anchor,private:journal.private_notes===true});
        (Array.isArray(journal.details)?journal.details:[]).forEach((detail,i)=>{
          const after=numericId(detail?.new_value), before=numericId(detail?.old_value);
          if (detail?.property!=='attr') return;
          const other={assigned_to_id:'Изменён исполнитель',priority_id:'Изменён приоритет',done_ratio:'Изменена готовность'};
          if (detail.name!=='status_id') {
            if (Object.hasOwn(other,detail.name) && String(detail.old_value)!==String(detail.new_value)) {
              add({key:'change:'+key+':'+i,kind:'change',issueId,...group,date,text:other[detail.name],anchor});
            }
            return;
          }
          if (!after || after===before) return;
          const name=id=>clean(statuses[id]) || '#'+id;
          add({key:'status:'+key+':'+i,kind:'status',issueId,...group,date,
            text:before ? 'Изменён статус: '+name(before)+' → '+name(after) : 'Установлен статус: '+name(after),anchor});
        });
      }
    }
    return [...rows.values()].sort((a,b)=>a.project.localeCompare(b.project,'ru') ||
      Number(a.issueId ?? 0)-Number(b.issueId ?? 0) || a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  }
  const hours=units=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:6,useGrouping:false}).format(units/1000000);
  const esc=value=>clean(value).replace(/[\\*\[\]()<>_#\x60~|]/gu,'\\$&');
  function reportText({rows,range,origin,excluded=new Set(),partial=false,timeKnown=true}) {
    const url=new URL(origin).origin;
    const included=rows.filter(row=>!excluded.has(row.key));
    const groups=new Map();
    let total=0;
    for (const row of included) {
      total+=row.units ?? 0;
      const pk=row.projectId ?? row.project;
      if (!groups.has(pk)) groups.set(pk,{name:row.project,issues:new Map()});
      const issues=groups.get(pk).issues;
      const key=row.issueId ?? '';
      if (!issues.has(key)) issues.set(key,[]);
      issues.get(key).push(row);
    }
    const label=range.from===range.to ? range.from : range.from+' — '+range.to;
    const lines=['Отчёт о смене • '+label,''];
    for (const {name,issues} of groups.values()) {
      lines.push('**'+esc(name)+'**','');
      for (const [id,entries] of issues) {
        const title=entries.find(x=>x.title)?.title;
        const head=id ? '[#'+id+']('+url+'/issues/'+id+')' : 'Без привязки к задаче';
        lines.push('- '+head+(title ? ' '+esc(title) : ''));
        for (const row of entries) {
          const label=row.kind==='comment' ? (row.private ? 'Внутренний комментарий: ' : 'Комментарий: ') : row.kind==='time' ? hours(row.units)+' ч · ' : '';
          const labelLink=row.kind==='comment' ? 'К комментарию' : 'К изменению';
          const note=row.anchor ? ' ['+labelLink+']('+url+'/issues/'+id+row.anchor+')' : '';
          lines.push('  - '+row.date+' · '+label+esc(row.text)+note);
        }
      }
      lines.push('');
    }
    if (!included.length) lines.push('Нет включённых подтверждённых действий.','');
    if (!timeKnown) lines.push('Итого списано: источник трудозатрат недоступен.');
    else lines.push((partial ? 'Итого по доступным включённым записям: ' : 'Итого списано: ')+hours(total)+' ч.');
    if (partial) lines.push('Внимание: данные доступны не полностью. Проверь ограничения источников.');
    return lines.join('\n');
  }
  return {numericId,clean,day,shiftDay,period,inPeriod,excerpt,rowsOf,hours,reportText};
})();
if (typeof module !== 'undefined' && module.exports) module.exports=CompanionReport;

// Read-only Redmine transport; no unbounded scans, external requests or storage.
const CompanionReportData = (() => {
  const M=CompanionReport;
  const PAGE=50, MAX_PAGES=4, ACTIVITIES=5, MAX_ISSUES=24;
  function endpoint(origin,path,params={}) {
    if (!/^\/(?:my\/api_key|users\/current\.json|time_entries\.json|issue_statuses\.json|issues(?:\/[1-9]\d*)?\.json|issues\/[1-9]\d*|activity)$/.test(path)) {
      throw Error('Недопустимый источник отчёта.');
    }
    const url=new URL(path,origin);
    url.search=new URLSearchParams(params);
    return url;
  }
  async function fetchData(url,type,signal,apiKey) {
    const headers={Accept:type==='json'?'application/json':'text/html'};
    if (apiKey) headers['X-Redmine-API-Key']=apiKey;
    let response;
    try {
      response=await fetch(url,{
        method:'GET',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',
        signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),headers
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw Error('Нет ответа или требуется вход в Redmine.');
    }
    if (!response.ok) {
      if ([401,403].includes(response.status)) throw Error('Нет доступа. Проверь вход в Redmine и разрешения.');
      throw Error('Источник недоступен (HTTP '+response.status+').');
    }
    if (!response.headers.get('Content-Type')?.toLowerCase().includes(type==='json'?'application/json':'text/html')) {
      throw Error('Redmine вернул неожиданный тип страницы.');
    }
    if (type==='json') {
      try { return await response.json(); } catch { throw Error('Redmine вернул некорректный JSON.'); }
    }
    // A disconnected template is inert: no scripts or rendered remote media.
    const parsing=document.createElement('template');
    parsing.innerHTML=await response.text();
    return parsing.content;
  }
  function paginationValue(value) {
    return Number.isSafeInteger(value) && value>=0 ? value : null;
  }
  async function pages(get,field,path,params) {
    const data=[], keys=new Set();
    let offset=0;
    for (let i=0;i<MAX_PAGES;i++) {
      let payload;
      try { payload=await get(path,{...params,limit:PAGE,offset}); }
      catch (error) { return {data,ok:i>0,warning:error.message}; }
      const batch=payload?.[field];
      if (!Array.isArray(batch)) return {data,ok:i>0,warning:'Не получен список '+field+'.'};
      for (const entry of batch) {
        const id=M.numericId(entry?.id);
        if (!id || keys.has(id)) continue;
        keys.add(id);
        data.push(entry);
      }
      const total=paginationValue(payload.total_count), receivedOffset=paginationValue(payload.offset);
      if (receivedOffset!==null && receivedOffset!==offset) {
        return {data,ok:true,warning:'Redmine не подтвердил смещение страницы.'};
      }
      offset+=batch.length;
      if (total!==null && offset>=total) return {data,ok:true};
      if (!batch.length) return {data,ok:true,warning:total ? 'Redmine завершил выдачу раньше ожидаемого.' : 'Размер списка не подтверждён.'};
      if (total===null) return {data,ok:true,warning:'Redmine не вернул сведения о полноте списка.'};
    }
    return {data,ok:true,warning:'Достигнут предел '+MAX_PAGES+' страниц на источник.'};
  }
  function exactHref(anchor,origin,path) {
    const href=anchor?.getAttribute('href');
    if (!href) return null;
    try {
      const url=new URL(href,new URL(path,origin));
      return url.origin===origin ? url : null;
    } catch { return null; }
  }
  async function activity(readHtml,origin,user,range) {
    const ids=new Set(), links={};
    let from=M.shiftDay(range.to,2), warning;
    for (let i=0;i<ACTIVITIES;i++) {
      let html;
      try { html=await readHtml('/activity',{user_id:user,from,show_issues:'1'}); }
      catch (error) { warning=error.message; break; }
      const activity=html.querySelector('#activity');
      if (!activity) { warning='Лента активности не распознана.'; break; }
      for (const dt of activity.querySelectorAll('dt')) {
        const dd=dt.nextElementSibling;
        const author=dd?.matches('dd') && exactHref(dd.querySelector('.author a[href]'),origin,'/activity');
        if (author?.pathname!=='/users/'+user && !dt.classList.contains('me')) continue;
        for (const a of dt.querySelectorAll('a[href]')) {
          const url=exactHref(a,origin,'/activity');
          const issueId=url?.pathname.match(/^\/issues\/([1-9]\d*)\/?$/)?.[1];
          if (!issueId) continue;
          ids.add(issueId);
          const journal=url.hash.match(/^#change-([1-9]\d*)$/)?.[1];
          if (journal) links[issueId+':'+journal]=url.hash;
        }
      }
      const previous=exactHref(html.querySelector('li.previous.page a[href], a[rel=prev][href]'),origin,'/activity');
      const earlier=previous?.searchParams.get('from');
      if (previous?.pathname!=='/activity' || !earlier || M.shiftDay(earlier,0)!==earlier || earlier>=from) {
        warning='Не удалось подтвердить, какой период покрывает лента.';
        break;
      }
      if (earlier<M.shiftDay(range.from,-2)) return {ids,links};
      from=earlier;
    }
    return {ids,links,warning:warning || 'Достигнут предел страниц ленты активности.'};
  }
  async function parallel(items,handler) {
    let next=0;
    await Promise.all(Array.from({length:Math.min(3,items.length)},async ()=>{
      while (next<items.length) await handler(items[next++]);
    }));
  }
  async function openReader({origin,user,signal}) {
    if (!M.numericId(user)) throw Error('Не удалось определить текущий аккаунт Redmine.');
    const make=(key=null)=>({
      html:(path,params)=>fetchData(endpoint(origin,path,params),'html',signal),
      json:(path,params)=>fetchData(endpoint(origin,path,params),'json',signal,key)
    });
    let key;
    try {
      const page=await make().html('/my/api_key');
      const matches=[...new Set([...page.querySelectorAll('pre')].map(e=>e.textContent.trim()).filter(v=>/^[a-z0-9]{40}$/i.test(v)))];
      if (matches.length!==1) throw Error('Redmine не показал API-ключ в настройках аккаунта.');
      key=matches[0];
    } catch (error) { throw Error('Нужен доступ к REST API текущего аккаунта. '+error.message); }
    const {html,json}=make(key);
    const identity=await json('/users/current.json');
    if (M.numericId(identity?.user?.id)!==user) throw Error('Сессия или аккаунт изменились. Обнови страницу Redmine.');
    return {html,json};
  }
  async function collect({origin,user,range,signal}) {
    const {html,json}=await openReader({origin,user,signal});
    // The creation query uses a two-day margin in either timezone. The actual
    // inclusion check below uses browser-local days and an exact author id.
    const [time, created, feed] = await Promise.all([
      pages(json,'time_entries','/time_entries.json',{user_id:user,from:range.from,to:range.to}),
      pages(json,'issues','/issues.json',{author_id:user,status_id:'*',
        created_on:'><'+M.shiftDay(range.from,-2)+'|'+M.shiftDay(range.to,2),sort:'created_on:desc'}),
      activity(html,origin,user,range)
    ]);
    const warnings=[];
    if (time.warning) warnings.push('Трудозатраты: '+time.warning);
    if (created.warning) warnings.push('Созданные задачи: '+created.warning);
    if (feed.warning) warnings.push('Лента активности: '+feed.warning+' Комментарии и статусы могут быть неполными.');
    const ownTime=time.data.filter(e=>M.numericId(e?.user?.id)===user && M.inPeriod(e.spent_on,range));
    const ownCreates=created.data.filter(e=>M.numericId(e?.author?.id)===user && M.inPeriod(e.created_on,range,true));
    const keys=new Set([...feed.ids]);
    for (const e of [...ownCreates.map(it=>it.id),...ownTime.map(it=>it.issue?.id)]) {
      const id=M.numericId(e);
      if (id) keys.add(id);
    }
    if (keys.size>MAX_ISSUES) warnings.push('Истории задач: проверено не больше '+MAX_ISSUES+' карточек. Комментарии и статусы могут быть неполными.');
    const details=[], anchors={...feed.links};
    let historyMissing=0, noteAnchorMissing=0;
    await parallel([...keys].slice(0,MAX_ISSUES),async id=>{
      let value;
      try { value=(await json('/issues/'+id+'.json',{include:'journals'}))?.issue; }
      catch { historyMissing++; return; }
      if (M.numericId(value?.id)!==id || !Array.isArray(value.journals)) { historyMissing++; return; }
      details.push(value);
      const notes=value.journals.filter(j=>M.numericId(j?.user?.id)===user && M.inPeriod(j.created_on,range,true) && M.clean(j.notes));
      if (!notes.length) return;
      let page;
      try { page=await html('/issues/'+id,{tab:'history'}); } catch {}
      for (const note of notes) {
        const journalId=M.numericId(note.id);
        if (!journalId) continue;
        const key=id+':'+journalId;
        const wrapper=page?.getElementById('change-'+journalId);
        const child=wrapper?.querySelector('[id^="note-"]');
        if (/^note-\d+$/.test(child?.id ?? '')) anchors[key]='#'+child.id;
        else if (wrapper) anchors[key]='#change-'+journalId;
        else if (!anchors[key]) noteAnchorMissing++;
      }
    });
    if (signal.aborted) throw Error('Сбор отменён.');
    if (historyMissing) warnings.push('История '+historyMissing+' задач недоступна или не содержит журналов.');
    if (noteAnchorMissing) warnings.push('Для '+noteAnchorMissing+' комментариев не удалось проверить адрес; оставлена ссылка на задачу.');
    const statuses={};
    if (details.some(i=>i.journals.some(j=>Array.isArray(j?.details) && j.details.some(d=>d?.name==='status_id')))) {
      try {
        const result=await json('/issue_statuses.json');
        for (const status of (Array.isArray(result?.issue_statuses)?result.issue_statuses:[])) {
          const id=M.numericId(status.id);
          if (id) statuses[id]=status.name;
        }
      } catch {
        warnings.push('Имена статусов недоступны; показаны их номера.');
      }
    }
    const rows=M.rowsOf({user,range,time:ownTime,issues:ownCreates,details,anchors,statuses});
    return {rows,range,origin,warnings,partial:warnings.length>0,timeKnown:time.ok};
  }
  return {collect,openReader};
})();

// An explicit, local report composer. Nothing runs in the background.
(() => {
  const M=CompanionReport;
  function install() {
    const style=document.createElement('style');
    style.textContent=companionResource('report_CSS');
    document.head.append(style);
    const add=(parent,tag,text,cls)=>{
      const child=document.createElement(tag);
      if(text) child.textContent=text;
      if(cls) child.className=cls;
      parent.append(child);
      return child;
    };
    function button(parent,text,action,cls) {
      const b=add(parent,'button',text,cls);
      b.type='button';
      b.addEventListener('click',event=>{ if(event.isTrusted) action(event); });
      return b;
    }
    const bar=document.querySelector('#top-menu');
    const launch=button(bar || document.body,'Отчёт о смене',show,bar?'rc-report-open':'rc-report-open rc-report-floater');
    const dialog=add(document.body,'dialog',null,'rc-report');
    dialog.setAttribute('aria-labelledby','rc-report-title');
    const head=add(dialog,'header');
    add(head,'h2','Отчёт о смене').id='rc-report-title';
    button(head,'Закрыть',()=>dialog.close());
    add(dialog,'p','Чтение доступных данных Redmine от твоего имени. Отчёт не отправляется и не сохраняется автоматически.');
    const form=add(dialog,'form',null,'rc-report-date');
    function input(label) {
      const group=add(form,'label',label+' ');
      const el=add(group,'input');
      el.type='date'; el.required=true;
      return el;
    }
    const from=input('С'),to=input('По');
    const load=add(form,'button','Получить данные','rc-report-primary');
    load.type='submit';
    const status=add(dialog,'p','Выбери период.','rc-report-status');
    status.setAttribute('role','status');
    const warnings=add(dialog,'ul',null,'rc-report-warnings');
    warnings.hidden=true;
    const output=add(dialog,'section',null,'rc-report-output');
    output.hidden=true;
    add(output,'h3','Доступные записи');
    add(output,'p','Сними галочки с записей, которые не нужны. Внутренние комментарии по умолчанию не отмечены.');
    const list=add(output,'div',null,'rc-report-list');
    const total=add(output,'div',null,'rc-report-total');
    total.setAttribute('aria-live','polite');
    const title=add(output,'label','Предпросмотр · можно редактировать');
    title.htmlFor='rc-report-draft';
    const draft=add(output,'textarea',null,'rc-report-draft');
    draft.id='rc-report-draft'; draft.rows=12; draft.spellcheck=false;
    const actions=add(output,'div',null,'rc-report-actions');
    const copy=button(actions,'Скопировать',async ()=>{
      try {
        await navigator.clipboard.writeText(draft.value);
        status.textContent='Готовый отчёт скопирован.';
      } catch {
        draft.focus(); draft.select();
        status.textContent='Chrome не дал доступ к буферу. Текст выделен, скопируй вручную.';
      }
    },'rc-report-primary');
    button(actions,'Пересобрать текст',()=>{
      if (!dirty || window.confirm('Заменить ручные правки отчётом по отмеченным записям?')) rebuild();
    });
    let job, model, excluded=new Set(), dirty=false, stale=false;
    draft.addEventListener('input',()=>{
      dirty=true;
      copy.disabled=stale || !draft.value.trim();
    });
    function updateTotal() {
      const units=model.rows.filter(row=>!excluded.has(row.key)).reduce((sum,row)=>sum+(row.units??0),0);
      total.textContent=model.timeKnown ? 'Включено трудозатрат: '+M.hours(units)+' ч' : 'Трудозатраты недоступны.';
    }
    function rebuild() {
      if (!model) return;
      draft.value=M.reportText({...model,excluded});
      dirty=false; stale=false; copy.disabled=!draft.value.trim();
      updateTotal();
      status.textContent='Черновик готов. Проверь текст и источники.';
    }
    const types={time:'Трудозатраты',creation:'Регистрация',comment:'Комментарий',status:'Статус',change:'Изменение'};
    function direct(parent,text,href) {
      const anchor=add(parent,'a',text);
      anchor.href=location.origin+href; anchor.target='_blank'; anchor.rel='noopener';
    }
    function display(data) {
      model=data;
      excluded=new Set(data.rows.filter(r=>r.private).map(r=>r.key));
      list.replaceChildren(); warnings.replaceChildren();
      for (const warning of data.warnings) add(warnings,'li',warning);
      warnings.hidden=!data.warnings.length;
      let project, issue, projectRows, task;
      for (const row of data.rows) {
        const pk=row.projectId ?? row.project;
        if (project!==pk) {
          project=pk; issue=undefined;
          projectRows=add(list,'section'); add(projectRows,'h4',row.project);
        }
        const id=row.issueId ?? null;
        if (issue!==id) {
          issue=id;
          task=add(projectRows,'div',null,'rc-report-task');
          const line=add(task,'h5');
          if (id) {
            direct(line,'#'+id,'/issues/'+id);
            if(row.title) line.append(' '+row.title);
          } else line.textContent='Без задачи';
        }
        const item=add(task,'div',null,'rc-report-row');
        const label=add(item,'label');
        const select=add(label,'input'); select.type='checkbox'; select.checked=!excluded.has(row.key);
        select.addEventListener('change',()=>{
          select.checked ? excluded.delete(row.key) : excluded.add(row.key);
          if (!dirty) rebuild();
          else {
            stale=true; copy.disabled=true; updateTotal();
            status.textContent='Выбор изменился. «Пересобрать текст» обновит черновик; ручные правки нужно будет внести снова.';
          }
        });
        const labelText=row.private ? 'Внутренний комментарий' : types[row.kind];
        add(label,'span',row.date+' · '+labelText+(row.kind==='time' ? ' · '+M.hours(row.units)+' ч':'')+' · '+row.text);
        if (id && row.anchor) direct(item,row.kind==='comment'?'К комментарию':'К изменению','/issues/'+id+row.anchor);
      }
      if (!data.rows.length) add(list,'p','За период не найдено подтверждённых действий в доступных источниках.');
      output.hidden=false;
      rebuild();
    }
    function show() {
      if(dialog.open) return;
      const today=M.day(new Date());
      from.value=to.value=today; from.max=to.max=today;
      status.textContent='Выбери период.';
      dialog.showModal();
    }
    dialog.addEventListener('close',()=>{
      job?.abort(); job=undefined; model=undefined; excluded.clear(); list.replaceChildren();
      draft.value=''; warnings.replaceChildren(); warnings.hidden=true;
      output.hidden=true; load.disabled=false; stale=false; dirty=false;
      launch.focus();
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if (!event.isTrusted || job) return;
      let range;
      try { range=M.period(from.value,to.value); } catch(error) { status.textContent=error.message; return; }
      if (dirty && !window.confirm('Начать новый отчёт вместо отредактированного черновика?')) return;
      model=undefined; warnings.replaceChildren(); warnings.hidden=true; draft.value=''; list.replaceChildren();
      output.hidden=true; dirty=false; stale=false; load.disabled=true;
      const request=new AbortController(); job=request;
      status.textContent='Читаю трудозатраты и историю задач…';
      try {
        const user=await companionBrowser.ready();
        if (request.signal.aborted) return;
        const data=await CompanionReportData.collect({origin:location.origin,user,range,signal:request.signal});
        if (!request.signal.aborted) display(data);
      } catch(error) {
        if (!request.signal.aborted) status.textContent=error.message || 'Не удалось получить отчёт.';
      } finally {
        if(job===request) { job=undefined; load.disabled=false; }
      }
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',install,{once:true}); else install();
})();


var exportBridge = typeof exportFunction === 'function' ? exportFunction :
    (fn, target, opts) => { target[opts.defineAs] = fn; };
var cloneBridge = typeof cloneInto === 'function' ? cloneInto : value => value;
var zen_CssSrc = companionResource("zen2_CSS");
GM_addStyle(zen_CssSrc);
var select4_CssSrc = companionResource("select4_CSS");
GM_addStyle(select4_CssSrc);

GM_addStyle(".select2-container--open{ z-index:10000;} .fancybox-content .select2-container--below {width: 90% !important;}");
GM_addStyle("#fancybox-content .tabular p{padding-left:100px;} #config_form p {padding-left:200px !important;}");
GM_addStyle("#fancybox-content .tabular p{padding-left:100px;} #config_form p {padding-left:200px !important;}");
GM_addStyle("table.rtfbfq {text-align:right; border:1px solid #fff;} .rtfbfqHeader {font-weight:bold; text-align:center; color: #DDD; min-width: 20px;}");

// variables

var STATUS = {
    'NEW': {"VALUE": 1, 'TEXT': "New"},
    'IN_PROGRESS': {"VALUE": 2, "TEXT": "In Progress"},
    'RESOLVED': {"VALUE": 3, "TEXT": "Resolved"},
    'FEEDBACK': {"VALUE": 4, "TEXT": "Feedback"},
    'FROZEN': {"VALUE": 8, "TEXT": "Frozen"},
    'REVIEW_FAILED': {"VALUE": 18, "TEXT": "Review failed"},
    'VERIFY_FAILED': {"VALUE": 17, "TEXT": "Verify failed"},
    'READY_FOR_STAGE': {"VALUE": 14, "TEXT": "Ready for Stage"},
    'CLOSED': {"VALUE": 5, "TEXT": "Closed"},
    'CODE_REVIEW': {"VALUE":25, "TEXT": "Code review"}
};

var RU_TEXT = {
    START_REVIEW: 'Начать ревью',
    REVIEW_PASSED: 'Ревью пройдено…',
    REVIEW_FAILED: 'Потрачено…',
    TEST_PASSED: 'Успешно…',
    TEST_FAILED: 'Нашлись баги…',
    CLOSE_ISSUE: 'Закрыть',
    START_TESTING: 'Начать тестирование',
    CONTINUE_PROGRESS: 'Продолжить работу',
    START_PROGRESS: 'Начать работу',
    RESOLVE_ISSUE: 'Завершить…',
    FROZE_ISSUE: 'Заморозить',
    ASSIGN_TO_ME: 'Назначить на меня',
    SPENT_BY_ME: 'Затрачено мной',
    LOADING: 'загрузка...',
    MORE: 'Ещё ',
    ROLE_SETTINGS: 'Настройки роли',
    ONLY_WF_FIELDS: 'Только workflow',
    USER_SETTINGS: 'Настройки пользователя'
};

var EN_TEXT = {
    START_REVIEW: 'Start Review',
    REVIEW_PASSED: 'Review passed…',
    REVIEW_FAILED: 'Review failed…',
    TEST_PASSED: 'Test passed…',
    TEST_FAILED: 'Test failed…',
    CLOSE_ISSUE: 'Close',
    START_TESTING: 'Start Testing',
    CONTINUE_PROGRESS: 'Continue Progress',
    START_PROGRESS: 'Start Progress',
    RESOLVE_ISSUE: 'Resolve…',
    FROZE_ISSUE: 'Freeze',
    ASSIGN_TO_ME: 'Assign to Me',
    SPENT_BY_ME: 'Spent by me',
    LOADING: 'loading...',
    MORE: 'More ',
    ROLE_SETTINGS: 'Role Settings',
    ONLY_WF_FIELDS: 'Only workflow fields',
    USER_SETTINGS: 'User Settings'
};
var isAssignedToMe = false;
var myUserLink = '';
var myID = '';
var issueID = location.pathname.match(/(\d*)$/i)[0];
var currentStatus = '';
var timeKey = issueID + '_startTime';
var token = '';
var isIssuePage = location.pathname.match(/\/issues\/[\d]{1,}$/i) !== null;
var isLogTimePage = location.pathname.match(/\/time_entries\/new$/i) !== null;
var time = {"total": 0, "types": {}, "me": {"total": 0, "r": 0, "f": 0}, "regular": 0, "inited": false, "loading": false};


var $buttonsContainer = '';
var TEXT = EN_TEXT;($('a.my-account').text() == 'My account') ? EN_TEXT : RU_TEXT;

var FIELDS;

var ROLES = {
    'BACKEND_DEVELOPER': 'back_dev',
    'FRONTEND_DEVELOPER': 'front_dev',
    'QA': 'qa',
    'PM': 'pm',
    'DESIGNER': 'designer',
    'ADMIN': 'admin'
};

var ACTIVITIES = {
    'BACKEND_DEVELOPMENT': 12,
    'FRONTEND_DEVELOPMENT': 13,
    'TESTING': 11,
    'PROJECT_MANAGEMENT': 16,
    'DESIGN': 8,
    'ADMIN': 35
};

var TIME_TYPE = {
    'REGULAR': 'Regular',
    'FUCKUP': 'Fuc%up',
    'TEAM_FUCKUP': 'Team Fuc%up'
};


var defaultLightBoxOptions = {
    'src': '#update',
    'width': '800',
    'height': '200',
    'type': 'inline'
};


//functions

/**
 * Init form elements
 *
 * @return void
 */
function initFormElements() {
    FIELDS = {
        'TRACKER': $('#issue_tracker_id'),
        'PROJECT': $('#issue_project_id'),
        'SUBJECT': $('#issue_subject'),
        'PRIORITY': $('#issue_priority_id'),
        'PARENT': $('#issue_parent_issue_id'),
        'ESTIMATE': $('#issue_estimated_hours'),
        'VERSION': $('#issue_fixed_version_id'),
        'ACTIVITY': $('#time_entry_activity_id'),
        'STATUS': $('#issue_status_id'),
        'ASSIGNEE': $('#issue_assigned_to_id'),
        'TIME_TYPE': $('#time_entry_custom_field_values_12'),
        'ISSUE_START_DATE': $('#issue_start_date'),
        'ISSUE_DUE_DATE': $('#issue_due_date'),
        'ORDER': $('#issue_custom_field_values_16'),
        'CATEGORY_ID': $('#issue_category_id'),
        'TAG': $('#issue_custom_field_values_1'),
        'DESIGN_ESTIMATE': $('#issue_custom_field_values_17'),
        'BE_ESTIMATE': $('#issue_custom_field_values_18'),
        'FE_ESTIMATE': $('#issue_custom_field_values_19'),
        'TST_ESTIMATE': $('#issue_custom_field_values_20'),
        'BA_ESTIMATE': $('#issue_custom_field_values_22'),
        'SA_ESTIMATE': $('#issue_custom_field_values_23'),
        'PM_ESTIMATE': $('#issue_custom_field_values_26'),
        'REVIEW_ESTIMATE': $('#issue_custom_field_values_37'),
        'DESCRIPTION': $('#issue_description_and_toolbar'),
        'SPENT_TIME': $('#time_entry_hours'),
        'TIME_COMMENT': $('#time_entry_comments'),
        'NOTES': $('#issue_notes'),
        'PRIVATE_NOTES': $('#issue_private_notes'),
        'PRIVATE_FLAG': $('#issue_is_private'),
        'PAID': $('#time_entry_custom_field_values_32')
    };
    if ( document.getElementById('issue_status_id')) {
        document.getElementById('issue_status_id').onchange = undefined;

    }

    FIELDS.ACTIVITY.val(getDefaultActivity()); // set default activity
    FIELDS.TIME_TYPE.val(TIME_TYPE.REGULAR); //type: regular
    FIELDS.ASSIGNEE.css('width', '60%');
    FIELDS.ASSIGNEE.select2(
    );

    // hide fields
    hideFields();
}

/**
 * Hide form fields
 *
 * @return void
 */
function hideFields(force) {
    if (typeof(force) === 'undefined') {
        force = false;
    }
    if (!canHideFields() && !force) {
        return;
    }
    FIELDS.ISSUE_START_DATE.parent().hide();
    FIELDS.ISSUE_DUE_DATE.parent().hide();
    FIELDS.ORDER.parent().hide();
    FIELDS.PROJECT.parent().hide();
    FIELDS.PRIVATE_FLAG.parent().hide();
    FIELDS.CATEGORY_ID.parent().hide();
    FIELDS.TAG.parent().hide();
    FIELDS.DESCRIPTION.parent().hide();
    FIELDS.TRACKER.parent().hide();
    FIELDS.SUBJECT.parent().hide();
    FIELDS.PRIORITY.parent().hide();
    FIELDS.VERSION.parent().hide();
    FIELDS.PARENT.parent().hide();
    FIELDS.ESTIMATE.parent().hide();
    FIELDS.BE_ESTIMATE.parent().hide();
    FIELDS.FE_ESTIMATE.parent().hide();
    FIELDS.TST_ESTIMATE.parent().hide();
    FIELDS.PM_ESTIMATE.parent().hide();
    FIELDS.REVIEW_ESTIMATE.parent().hide();
    FIELDS.BA_ESTIMATE.parent().hide();
    FIELDS.SA_ESTIMATE.parent().hide();
    FIELDS.DESIGN_ESTIMATE.parent().hide();
}

/**
 * Show form fields
 *
 * @return void
 */
function showFields() {
    if (canHideFields()) {
        return;
    }
    FIELDS.ISSUE_START_DATE.parent().show();
    FIELDS.ISSUE_DUE_DATE.parent().show();
    FIELDS.ORDER.parent().show();
    FIELDS.PROJECT.parent().show();
    FIELDS.PRIVATE_FLAG.parent().show();
    FIELDS.CATEGORY_ID.parent().show();
    FIELDS.TAG.parent().show();
    FIELDS.DESCRIPTION.parent().show();
    FIELDS.TRACKER.parent().show();
    FIELDS.SUBJECT.parent().show();
    FIELDS.PRIORITY.parent().show();
    FIELDS.VERSION.parent().show();
    FIELDS.PARENT.parent().show();
    FIELDS.ESTIMATE.parent().show();
    FIELDS.BE_ESTIMATE.parent().show();
    FIELDS.FE_ESTIMATE.parent().show();
    FIELDS.TST_ESTIMATE.parent().show();
    FIELDS.PM_ESTIMATE.parent().show();
    FIELDS.REVIEW_ESTIMATE.parent().show();
    FIELDS.BA_ESTIMATE.parent().show();
    FIELDS.SA_ESTIMATE.parent().show();
    FIELDS.DESIGN_ESTIMATE.parent().show();
}

/**
 * Add hide fields element and add observers
 *
 * @return void
 */
function addHideFormFieldsControl() {
    $('#update h3').after('<label style="line-height: 16px; font-size:12px;" for="conf-hide_fieds"><input style="margin: 0px 4px 4px 20px;" id="conf-hide_fieds" value="1" type="checkbox"> ' + TEXT.ONLY_WF_FIELDS + '</label>');
    var $checkbox = $('#conf-hide_fieds');
    $checkbox.prop('checked', canHideFields());
    $checkbox.change(function () {
        GM_setValue('conf_hide_fields', $(this).prop('checked'));
        if (canHideFields()) {
            hideFields();
        } else {
            showFields();
        }
    });
}

/**
 * Can hide fields
 *
 * @returns {boolean}
 */
function canHideFields() {
    return GM_getValue('conf_hide_fields', true);
}

/**
 * Get my role
 *
 * @returns {string}
 */
function getMyRole() {
    return GM_getValue('user_role', ROLES.BACKEND_DEVELOPER);
}

/**
 * Get reviewer flag
 * @returns {boolean}
 */
function isReviewer() {
    return GM_getValue('is_reviewer', false);
}
/**
 * Is Project Manager
 *
 * @returns {boolean}
 */
function isPM() {
    return (getMyRole() == ROLES.PM);
}

/**
 * Get default activity
 * @returns {numeric}
 */
function getDefaultActivity() {
    return GM_getValue('def_activity', ACTIVITIES.BACKEND_DEVELOPMENT);
}

/**
 *  Add button function
 */
function addButton(text, handler, className = 'btn-default') {
    if (!$buttonsContainer.length || typeof handler !== 'function') return;
    if (!$('.manage-issue-buttons').length) {
        $('<div class="contextual manage-issue-buttons"></div>').insertAfter($buttonsContainer.first());
    }
    const link = document.createElement('a');
    link.className = 'icon ' + className;
    link.href = '#';
    link.textContent = text;
    link.setAttribute('aria-label', text); // Exclude the legacy icon font from the accessible name.
    link.addEventListener('click', event => {
        event.preventDefault();
        if (event.isTrusted) handler();
    });
    $('.manage-issue-buttons').first().append(link);
    return link;
}

/**
 * Add "More" button
 *
 * @return void
 */
function addMoreButton() {
    var url = '/issues/context_menu?utf8=✓&&authenticity_token=' + token + '&ids[]=' + issueID +
        '&back_url=/issues/' + issueID;
    var buttonHtml =
        '<form data-cm-url="' + url + '"><a href="#" class="icon" onclick="contextMenuShow(event);" type="button"  id="moreMenu" data-toggle="dropdown" aria-haspopup="true" aria-expanded="true">' +
        TEXT.MORE +
        '<span class="caret"></span>' +
        '</a></form>';
    $('#content').children().filter('.contextual').first().append(buttonHtml);
    if ($('a.icon-del')) {
        $('a.icon-del').first().detach();
    }
    if ($('a.icon-copy')) {
        $('a.icon-copy').first().detach();
    }
}

/**
 * get start progress button text
 *
 * @returns {string}
 */
function getStartProgressText() {
    if (isTimerStarted()) {
        return TEXT.CONTINUE_PROGRESS;
    }
    if (getMyRole() == ROLES.QA) {
        return TEXT.START_TESTING;
    }
    if (canDoReview()) {
        return TEXT.START_REVIEW;
    }
    return TEXT.START_PROGRESS;
}

/**
 * get start progress button text
 *
 * @returns {string}
 */
function getStartProgressFunction() {
    if (isTimerStarted()) return continueProgress;
    if (getMyRole() == ROLES.QA) return startTesting;
    if (canDoReview()) return startReview;
    return startProgress;
}

/**
 * Show config popup
 */
var showConfigLightBoxOnComplete = function () {
    setTimeout(function () {
        $('#user_role').val(getMyRole());
        $('#reviewer').prop('checked', isReviewer());
        var $activityEl = $('#activity');
        var defaultActivity = getDefaultActivity();
        $activityEl.val(defaultActivity)
        apiQuery('/enumerations/time_entry_activities.json', {}, function(response) {
            $activityEl.empty();
            response.time_entry_activities.forEach(activity => {
                if (activity.active) {
                    $activityEl.append($('<option>', {
                        value: activity.id,
                        text: activity.name,
                    }));
                }
            });
            $activityEl.val(defaultActivity);
        });
        $('#config_form').on('submit.save_config', function (e) {
            GM_setValue('user_role', $('#user_role').val());
            GM_setValue('is_reviewer', $('#reviewer').prop('checked'));
            GM_setValue('def_activity', $('#activity').val());
            FIELDS.ACTIVITY.val(getDefaultActivity());
            unsafeWindow.jQuery.fancybox.close();
        });
    }, 0);
};
exportBridge(showConfigLightBoxOnComplete, unsafeWindow, {defineAs: "showConfigLightBoxOnComplete"});
var showConfigLightBoxOnClosed = function () {
    $('#config_form').off('.save_config');
    $('#configFormContainer').hide();
};
exportBridge(showConfigLightBoxOnClosed, unsafeWindow, {defineAs: "showConfigLightBoxOnClosed"});
var showConfigLightBox = {
    'src': '#config_form_block',
    'width': '600',
    'height': '300',
    'type': 'inline',
    'caption': TEXT.USER_SETTINGS
};
unsafeWindow.showConfigLightBox = cloneBridge(showConfigLightBox, unsafeWindow);
unsafeWindow.showConfigLightBox.afterShow = unsafeWindow.showConfigLightBoxOnComplete;
unsafeWindow.showConfigLightBox.afterClose = unsafeWindow.showConfigLightBoxOnClosed;
function showConfig() {

    if (typeof(unsafeWindow.jQuery.fancybox) == "undefined") {
        var s = document.createElement("script");
        s.type = "text/javascript";
        s.src = "/assets/plugin_assets/redmine_lightbox/jquery.fancybox-3.5.7.min-ef461421.js";
        $("head").append(s);

        var l = document.createElement('link');
        l.setAttribute('rel', 'stylesheet');
        l.setAttribute('type', 'text/css');
        l.setAttribute('href', '/assets/plugin_assets/redmine_lightbox/jquery.fancybox-3.5.7.min-4229e66e.css');
        $("head").append(l);
    }
    setTimeout(function () { // to allow inserted content be handled by browser
        if (unsafeWindow.jQuery('#configFormContainer').length < 1) {
            unsafeWindow.jQuery('body').append(companionResource("configForm_HTML"));
        } else {
            unsafeWindow.jQuery('#configFormContainer').show();
        }
        unsafeWindow.jQuery.fancybox.open(unsafeWindow.showConfigLightBox);
    }, 500);
}
exportBridge(showConfig, unsafeWindow, {defineAs: "showConfig"});

var showVersionLightBox = {
    'src': '#versionPopup',
    'width': '600',
    'height': '200',
    'type': 'inline'
};
unsafeWindow.showVersionLightBox = cloneBridge(showVersionLightBox, unsafeWindow);

function showVersion() {
    setTimeout(function () { // to allow inserted content be handled by browser
        if (unsafeWindow.jQuery('#versionPopup').length < 1) {
            unsafeWindow.jQuery('body').append(companionResource("version_HTML"));
        } else {
            unsafeWindow.jQuery('#versionPopup').show();
        }
        unsafeWindow.jQuery.fancybox.open(unsafeWindow.showVersionLightBox);
    }, 500);
}

function saveVersion() {
    GM_setValue('version_4', 1);
    unsafeWindow.jQuery.fancybox.close();
}
exportBridge(saveVersion, unsafeWindow, {defineAs: "saveVersion"});
exportBridge(showVersion, unsafeWindow, {defineAs: "showVersion"});




/**
 * Can start progress flag
 *
 * @returns {boolean}
 */
function canStartProgress() {
    return (currentStatus == STATUS.NEW.TEXT ||
        currentStatus == STATUS.FEEDBACK.TEXT ||
        currentStatus == STATUS.REVIEW_FAILED.TEXT ||
        currentStatus == STATUS.VERIFY_FAILED.TEXT ||
        currentStatus == STATUS.FROZEN.TEXT);
}

/**
 * Can start test
 *
 * @returns {boolean}
 */
function canStartTest() {
    return (currentStatus == STATUS.RESOLVED.TEXT && getMyRole() == ROLES.QA)
}

/**
 * Can start test
 *
 * @returns {boolean}
 */
function canClose() {
    return (currentStatus == STATUS.RESOLVED.TEXT && isPM())
}

/**
 * Can do issue review
 */
function canDoReview() {
    return ((currentStatus == STATUS.RESOLVED.TEXT || currentStatus == STATUS.CODE_REVIEW.TEXT) && isReviewer());
}

/**
 * Camel case string formatter
 *
 * @param str
 * @returns {string}
 */
function camelCase(str) {
    var camelCased = str.toLowerCase().replace(/[-_ .]+(.)?/g, function (match, p) {
        if (p) {
            return p.toUpperCase();
        }
        return '';
    }).replace(/[^\w]/gi, '');
    return camelCased;
}

/**
 * issue on review flag
 *
 * @returns {boolean}
 */
function isOnReview() {
    return localStorage.getItem(issueID + '_review');
}

/**
 * issue on testing flag
 *
 * @returns {boolean}
 */
function isOnTesting() {
    return GM_getValue(issueID + '_testing');
}

/**
 * is Timer started
 * @return bool
 */
function isTimerStarted() { return Boolean(companionBrowser.current(issueID)); }
function isTimerShown() { return isTimerStarted(); }
function getTimeDiff() {
    const state = companionBrowser.current(issueID);
    return state ? CompanionTimer.elapsed(state, Date.now()) : 0;
}
function startTimer() { return startProgress(); }
function showTimer() { companionBrowser.init(); }
function getTimerTime() { return CompanionTimer.hours(getTimeDiff()); }
function pauseTimer() { companionBrowser.pause(issueID); }
function stopTimer() { pauseTimer(); }

function startProgress() {
    if (!navigator.userActivation?.isActive) return;
    return companionBrowser.start(issueID, document.querySelector('.subject h3')?.textContent);
}

/**
 * Continue issue progress
 */
function continueProgress() {
    startProgress();
}

/**
 * Start issue review
 */
function startReview() {
    setTimeout(function () {
        localStorage.setItem(issueID + '_review', true);
    }, 0);
    startProgress();
}

/**
 * Start issue testing
 */
function startTesting() {
    setTimeout(function () {
        GM_setValue(issueID + '_testing', true);
    }, 0);

    startProgress();
}

function formPrepareToShowInPopup() {
    setTimeout(function () {
        hideFields(true);
    }, 0);

    $('#attachments_fields').parents('fieldset').hide();
    $('#update').show();
    $('#update h3').hide();
    $('.form-preview-btn').hide();
}

function formReturnToPreviousStateAfterPopupClose() {
    setTimeout(function () {
        showFields();
    }, 0);
    $('#attachments_fields').parents('fieldset').show();
    $('#update').hide();
    $('.form-preview-btn').show();
    $('#update h3').show().parent().parent().css({'width': 'auto', 'height': 'auto'});
    FIELDS.SPENT_TIME.val('');
    FIELDS.TIME_COMMENT.val('');
    FIELDS.PRIVATE_NOTES.prop('checked', false);
    FIELDS.NOTES.val('');
    FIELDS.ASSIGNEE.val(myID);
    FIELDS.ACTIVITY.val(getDefaultActivity());
}
/**
 * Resolve issue
 */
var resolveIssueOnComplete = function () {
    setTimeout(function () {
        FIELDS.STATUS.val(STATUS.RESOLVED.VALUE);
        $('#issue-form').on('submit.resolve', function () {
            stopTimer();
        });
        $('#update').on('click', 'div.jstTabs a.tab-preview', function(event){
            var tab = $(event.target);

            var url = tab.data('url');
            var form = tab.parents('form');
            var jstBlock = tab.parents('.jstBlock');

            var element = encodeURIComponent(jstBlock.find('.wiki-edit').val());
            var attachments = form.find('.attachments_fields input').serialize();

            unsafeWindow.jQuery.ajax({
                url: url,
                type: 'post',
                data: "text=" + element + '&' + attachments,
                success: function(data){
                    jstBlock.find('.wiki-preview').html(data);
                }
            });
        });
    }, 0);
};
exportBridge(resolveIssueOnComplete, unsafeWindow, {defineAs: "resolveIssueOnComplete"});
var resolveIssueOnClosed = function () {
    formReturnToPreviousStateAfterPopupClose();
    $('#issue-form').off('.resolve');
};
exportBridge(resolveIssueOnClosed, unsafeWindow, {defineAs: "resolveIssueOnClosed"});
var resolveIssueLightBox = defaultLightBoxOptions;
resolveIssueLightBox.height = 600;
unsafeWindow.resolveIssueLightBox = cloneBridge(resolveIssueLightBox, unsafeWindow);
unsafeWindow.resolveIssueLightBox.onComplete = unsafeWindow.resolveIssueOnComplete;
unsafeWindow.resolveIssueLightBox.onClosed = unsafeWindow.resolveIssueOnClosed;
function resolveIssue() {
    formPrepareToShowInPopup();
    // Managed timer time is logged via the dedicated Redmine form.
    unsafeWindow.jQuery.fancybox.open(unsafeWindow.resolveIssueLightBox);
};

/**
 * Show review result form
 *
 * @private
 */
var _showReviewResultPopupOnComplete = function () {
    $('#issue-form').on('submit.reviewResult', function () {
        localStorage.removeItem(issueID + '_review');
    });
    $('#update').on('click', 'div.jstTabs a.tab-preview', function(event){
        var tab = $(event.target);

        var url = tab.data('url');
        var form = tab.parents('form');
        var jstBlock = tab.parents('.jstBlock');

        var element = encodeURIComponent(jstBlock.find('.wiki-edit').val());
        var attachments = form.find('.attachments_fields input').serialize();

        unsafeWindow.jQuery.ajax({
            url: url,
            type: 'post',
            data: "text=" + element + '&' + attachments,
            success: function(data){
                jstBlock.find('.wiki-preview').html(data);
            }
        });
    });
};
exportBridge(_showReviewResultPopupOnComplete, unsafeWindow, {defineAs: "_showReviewResultPopupOnComplete"});
var _showReviewResultPopupOnClosed = function () {
    $('.jstEditor>.jstElements').hide();
    formReturnToPreviousStateAfterPopupClose();
    $('#issue-form').off('.reviewResult');
};
exportBridge(_showReviewResultPopupOnClosed, unsafeWindow, {defineAs: "_showReviewResultPopupOnClosed"});
var _showReviewResultPopupLightBox = defaultLightBoxOptions;
unsafeWindow._showReviewResultPopupLightBox = cloneBridge(_showReviewResultPopupLightBox, unsafeWindow);
unsafeWindow._showReviewResultPopupLightBox.afterShow = unsafeWindow._showReviewResultPopupOnComplete;
unsafeWindow._showReviewResultPopupLightBox.afterClose = unsafeWindow._showReviewResultPopupOnClosed;
function _showReviewResultPopup(status) {
    // Managed timer time is logged via the dedicated Redmine form.
    FIELDS.PRIVATE_NOTES.prop('checked', true);
    formPrepareToShowInPopup();
    FIELDS.STATUS.val(status);
    unsafeWindow.jQuery.fancybox.open(unsafeWindow._showReviewResultPopupLightBox);

}
/**
 * Review Passed
 */
function reviewPassed() {
    FIELDS.NOTES.val('Ревью пройдено');
    FIELDS.TIME_COMMENT.val('Проверка кода по пул-реквесту');
    _showReviewResultPopup(STATUS.RESOLVED.VALUE);
}

/**
 * Review failed
 */
function reviewFailed() {
    FIELDS.NOTES.val('Комментарии к пулл-реквесту');
    FIELDS.TIME_COMMENT.val('Проверка кода по пул-реквесту');
    _showReviewResultPopup(STATUS.REVIEW_FAILED.VALUE);
}

/*
 * Test failed
 */
function testFailed() {
    FIELDS.TIME_COMMENT.val('Тестирование');
    _showReviewResultPopup(STATUS.VERIFY_FAILED.VALUE);
}

/*
 * Test passed
 */
function testPassed() {
    FIELDS.TIME_COMMENT.val('Тестирование');
    _showReviewResultPopup(STATUS.READY_FOR_STAGE.VALUE);
}

/**
 * Froze issue progress
 */
function frozeProgress() {
    FIELDS.STATUS.val(STATUS.FROZEN.VALUE);
    pauseTimer();
    $('#issue-form').submit();
}

/**
 * Assign issue to me
 */
function assignToMe() {
    return companionBrowser.assign(document.querySelector('form#issue-form'), issueID, myID);
}

/**
 * Log time from timer
 */
function logTimerTime() {
    companionBrowser.finish(issueID).catch(error => companionBrowser.notify(error.message));
}
function _showLogTimePopup() { return logTimerTime(); }

/**
 * Close issue
 */
function closeIssue() {
    FIELDS.STATUS.val(STATUS.CLOSED.VALUE);
    $('#issue-form').submit();
}

/**
 * Show issue total regular time
 */
function showTotalRegularTime() {
    var url = getTimeTrackerUrl(TIME_TYPE.REGULAR);
    getTimeData().then(function(time) {
        $("div.spent-time>div.value").append(' (R: <a href="' + url + '">' + time.regular.toFixed(2) + '</a>)');
    });
}

/**
 * Show issue total regular time
 */
function showMyTime() {
    $('<div class="spent-by-me attribute"><div class="label">' + TEXT.SPENT_BY_ME +
        ':</div><div class="value value-spent-by-me">' + TEXT.LOADING + '</div>').insertAfter($('div.spent-time'));
    getTimeData().then(function(time) {
        var tUrl = getTimeTrackerUrl(false, false, true);
        var rUrl = getTimeTrackerUrl(TIME_TYPE.REGULAR, false, true);
        var fUrl = getTimeTrackerUrl(TIME_TYPE.FUCKUP, false, true);

        $('div.value-spent-by-me').html('<a href="' + tUrl + '">' + time.me.total.toFixed(2) + ' hours</a> (R: <a href="' + rUrl + '">'
            + time.me.r.toFixed(2) + '</a>, F: <a href="' + fUrl + '">' + time.me.f.toFixed(2) + '</a>)');
    });
    addRtfBfqTime();
}

/**
 * Show table with Regular, Team-fuckup, Fuckup time for Back, Front, Testing
 */
function addRtfBfqTime() {

    if ($('div.spent-time>div.value').length > 0) {
        $('div.spent-time>div.value').prepend('<span id="rtfbfq" class="icon icon-time-add" aria-hidden="true" data-html="true" data-trigger="click" data-toggle="popover" data-content="' + TEXT.LOADING + '"></span>');

        $(function () {
            $('[data-toggle="popover"]').popover();
        });
        getTimeData().then(function (time) {
            insertRtfBfqTable(time);
        });
    }
}
function prepareTimeData(resp) {
    for (let i = 0; i < resp.time_entries.length; i++) {
        let entry = resp.time_entries[i];
        time.total += entry.hours;
        let type = entry.custom_fields[0]["value"];
        if (!time.types.hasOwnProperty(type)) {
            time.types[type] = {"id": entry.custom_fields[0]["id"], "name": entry.custom_fields[0]["value"], "hours": 0, "activities": {}};
        }
        time.types[type]["hours"] += entry.hours;
        if (!time.types[type]["activities"].hasOwnProperty(entry.activity.id)) {
            time.types[type]["activities"][entry.activity.id] = {"id": entry.activity.id, "name": entry.activity.name, "hours": 0};
        }
        time.types[type]["activities"][entry.activity.id]["hours"] += entry.hours;
        if (entry.custom_fields[0].value == TIME_TYPE.REGULAR) {
            time.regular += entry.hours;
        }
        if (entry.user.id == myID) {
            time.me.total += entry.hours;
            if (entry.custom_fields[0].value == TIME_TYPE.REGULAR) {
                time.me.r += entry.hours;
            }
            if (entry.custom_fields[0].value == TIME_TYPE.FUCKUP) {
                time.me.f += entry.hours;
            }
        }
    }
}

async function getTimeData() {
    return new Promise(function(resolve, reject) {
        if (time.inited) {
            resolve(time);
            return;
        }
        if (!time.loading) {
            time.loading = true;
            getApiKey().then(function(apiKey) {
                $.ajax({
                    url: '/time_entries.json',
                    data: {"f": ['issue_id'], "op": {"issue_id": "~"}, "v": {"issue_id": [issueID]}, "limit": 1000},
                    headers: {"X-Redmine-API-Key": apiKey},
                    complete: function (response) {
                        let resp = JSON.parse(response.responseText);
                        prepareTimeData(resp);
                        time.inited = true;
                        time.loading = false;
                    }
                });
            });
        }
        let timerId = setInterval(function() {
            if (time.inited) {
                resolve(time);
                clearInterval(timerId);
            }
        }, 100);
    });


}
function apiQuery(url, data, callback) {
    getApiKey().then(function(apiKey) {
                $.ajax({
                    url: url,
                    data: data,
                    headers: {"X-Redmine-API-Key": apiKey},
                    complete: function (response) { callback(JSON.parse(response.responseText)); }
                });
            });
}

/**
 * Insert RtfBfq table
 */
function insertRtfBfqTable(time) {

    let content = '<table class="rtfbfq">';
    for (var typeId in time.types) {
        if (time.types.hasOwnProperty(typeId)) {
            let type = time['types'][typeId];
            content += "<tr><th align='left'>" + type.name + "</th><th>" + type.hours.toFixed(2) + "</th></tr>";

            for (var activity in type.activities) {
                if (type.activities.hasOwnProperty(activity)) {
                    let act = type['activities'][activity];
                    content += "<tr><td align='left' style=\"font-size: 12px;padding-left: 15px;\">" + act.name + '</td><td style=\"font-size: 12px;\"><a href="' + getTimeTrackerUrl(type.name, act.id) + '" target="_blank">' + act.hours.toFixed(2) + '</a></td>';

                }
            }


        }
    }
    content += '</table>';
    document.getElementById('rtfbfq').dataset.content = content;
}

/**
 * Get time tracker URL
 *
 * @param tracker string
 * @param activity string
 *
 * @return sting
 */
function getTimeTrackerUrl(tracker, activity, filterByMe) {
    var baseUrl = location.origin + '/time_entries';
    var uri = '?utf8=✓&set_filter=1&sort=spent_on:desc&f[]=spent_on&op[spent_on]=*&f[]=issue_id&op[issue_id]=~&v[issue_id][]=' + issueID;
    if (typeof(filterByMe) !== 'undefined' && filterByMe) {
        uri += '&f[]=user_id&op[user_id]==&v[user_id][]=me';
    }
    if (typeof(tracker) !== 'undefined' && tracker) {
        uri += '&f[]=cf_12&op[cf_12]==&v[cf_12][]=' + tracker.replace('%', '%25');
    }
    if (typeof(activity) !== 'undefined' && activity) {
        uri += '&f[]=activity_id&op[activity_id]==&v[activity_id][]=' + activity;
    }
    uri += '&f[]=&c[]=project&c[]=spent_on&c[]=user&c[]=activity&c[]=issue&c[]=comments&c[]=hours&group_by=&t[]=hours&t[]=';
    return baseUrl + uri;
}

/**
 * Parse redmine hours data
 * @param data string
 * @returns string
 * @private
 */
function _parseRedmineHours(data) {
    var content = $($.parseHTML(data)).filter('.query-totals').text();
    var result = content.match(/\:\s([\.\d]{1,})/i);
    if (result) {
        return result[1];
    }
    return 0;
}

let companionApiKey;
async function getApiKey() {
    if (companionApiKey) return companionApiKey;
    let resp = await unsafeWindow.jQuery.ajax({
        url: '/my/api_key',

    });
    const apiKey = resp.match(/<pre>([a-z0-9]{40})<\/pre>/i);
    if (!apiKey) throw Error('Redmine API key unavailable');
    return companionApiKey = apiKey[1];
}

function logIssueHistory() {
    const key = 'companion_recent_issue_ids';
    const ids = GM_getValue(key, []).filter(id => id !== issueID && /^[1-9]\\d*$/.test(id));
    GM_setValue(key, [issueID, ...ids].slice(0,10));
}
function addHistoryToMenu() {
    const list = $('<ul class="menu-children">');
    for (const id of GM_getValue('companion_recent_issue_ids', [])) {
        if (id !== issueID && /^[1-9]\\d*$/.test(id)) {
            list.append($('<li>').append($('<a>').attr('href','/issues/'+id).text('#'+id)));
        }
    }
    if (list.children().length) $('#main-menu a.issues').parent().append(list);
}



if (isIssuePage) {
    $(function() {
      companionBrowser.ready().then(function(accountId) {
        myID = accountId;
        if (!myID) return;
        isAssignedToMe = companionBrowser.assignee(document) === myID;
        myUserLink = '/users/' + myID;
        currentStatus = companionBrowser.statusId(document) ? (Object.values(STATUS).find(s => s.VALUE === companionBrowser.statusId(document))?.TEXT || '') : ($('div.status>div.value').text() || '').trim();
        token = $('meta[name="csrf-token"]').attr('content');
        $buttonsContainer = $('#content .contextual').first();
        if (!$buttonsContainer.length && $('#content').length) {
            $buttonsContainer = $('<div class="contextual companion-actions-anchor"></div>').prependTo('#content');
        }
        TEXT = ($('a.my-account').text() == 'My account') ? EN_TEXT : RU_TEXT;


        const timerLink = addButton(TEXT === EN_TEXT ? 'Start timer' : 'Запустить таймер', startProgress, 'icon-play');
        if (timerLink) companionBrowser.bindStart(timerLink);
        const issueForm=document.querySelector('form#issue-form');
        const target=companionBrowser.progressTarget(issueForm);
        if (target && Number(target)!==companionBrowser.statusId(document)) {
            const takeLink=addButton(TEXT===EN_TEXT ? 'Take into progress' : 'Взять в работу', async () => {
                if (await companionBrowser.take(issueForm, issueID, document.querySelector('.subject h3')?.textContent)) {
                    takeLink.remove();
                    currentStatus = STATUS.IN_PROGRESS.TEXT;
                }
            }, 'icon-play');
            if (takeLink) takeLink.title='Перевести задачу в работу и запустить таймер без назначения и списания';
        }
        if (isAssignedToMe) {
            if (currentStatus == STATUS.IN_PROGRESS.TEXT) {
                if (isOnReview()) {
                    addButton(TEXT.REVIEW_PASSED, reviewPassed, 'icon-good');
                    showTimer();
                    addButton(TEXT.REVIEW_FAILED, reviewFailed, 'icon-bad');
                } else if (isOnTesting()) {
                    addButton(TEXT.TEST_PASSED, testPassed, 'icon-good');
                    showTimer();
                    addButton(TEXT.TEST_FAILED, testFailed, 'icon-bad');
                } else {
                    addButton(TEXT.RESOLVE_ISSUE, resolveIssue, 'icon-ok');
                    showTimer();
                    addButton(TEXT.FROZE_ISSUE, frozeProgress, 'icon-froze');
                }
            } else if (canClose()) {
                addButton(TEXT.CLOSE_ISSUE, closeIssue, 'icon-lock');
            }
        } else {
            addButton(TEXT.ASSIGN_TO_ME, assignToMe, 'icon-user');
        }

        addMoreButton();
        showTotalRegularTime();
        showMyTime();
        addHideFormFieldsControl();
        initFormElements();
        logIssueHistory();
      }).catch(error => companionBrowser.notify(error.message));
    });

}
$(function() {
    if (document.getElementById('main-menu')) {
        addHistoryToMenu();

    }
});
if (isLogTimePage) {
    $(function() {
        $('#time_entry_activity_id').val(getDefaultActivity());
        $('#time_entry_custom_field_values_12').val(TIME_TYPE.REGULAR);
    });
}

if (!GM_getValue('user_role')) {
    unsafeWindow.showConfig();
}

if (!GM_getValue('version_4') && isIssuePage) {
    unsafeWindow.showVersion();
}

GM_registerMenuCommand("Preferences…", unsafeWindow.showConfig, "C");
exportBridge(assignToMe, unsafeWindow, {defineAs: "assignToMe"});
exportBridge(startProgress, unsafeWindow, {defineAs: "startProgress"});
exportBridge(startTesting, unsafeWindow, {defineAs: "startTesting"});
exportBridge(testFailed, unsafeWindow, {defineAs: "testFailed"});
exportBridge(testPassed, unsafeWindow, {defineAs: "testPassed"});
exportBridge(frozeProgress, unsafeWindow, {defineAs: "frozeProgress"});
exportBridge(continueProgress, unsafeWindow, {defineAs: "continueProgress"});
exportBridge(resolveIssue, unsafeWindow, {defineAs: "resolveIssue"});
exportBridge(startReview, unsafeWindow, {defineAs: "startReview"});
exportBridge(reviewPassed, unsafeWindow, {defineAs: "reviewPassed"});
exportBridge(reviewFailed, unsafeWindow, {defineAs: "reviewFailed"});
exportBridge(_showReviewResultPopup, unsafeWindow, {defineAs: "_showReviewResultPopup"});
exportBridge(startTimer, unsafeWindow, {defineAs: "startTimer"});
exportBridge(stopTimer, unsafeWindow, {defineAs: "stopTimer"});
exportBridge(isTimerStarted, unsafeWindow, {defineAs: "isTimerStarted"});
exportBridge(isTimerShown, unsafeWindow, {defineAs: "isTimerShown"});
exportBridge(getTimerTime, unsafeWindow, {defineAs: "getTimerTime"});
exportBridge(getTimeDiff, unsafeWindow, {defineAs: "getTimeDiff"});
exportBridge(logTimerTime, unsafeWindow, {defineAs: "logTimerTime"});
exportBridge(_showLogTimePopup, unsafeWindow, {defineAs: "_showLogTimePopup"});
exportBridge(formPrepareToShowInPopup, unsafeWindow, {defineAs: "formPrepareToShowInPopup"});
exportBridge(formReturnToPreviousStateAfterPopupClose, unsafeWindow, {defineAs: "formReturnToPreviousStateAfterPopupClose"});
exportBridge(insertRtfBfqTable, unsafeWindow, {defineAs: "insertRtfBfqTable"});
exportBridge(showVersion, unsafeWindow, {defineAs: "showVersion"});


unsafeWindow.STATUS = cloneBridge(STATUS, unsafeWindow);
unsafeWindow.ACTIVITIES = cloneBridge(ACTIVITIES, unsafeWindow);
unsafeWindow.ROLES = cloneBridge(ROLES, unsafeWindow);
unsafeWindow.FIELDS = cloneBridge(FIELDS, unsafeWindow);

})();
