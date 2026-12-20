"use strict";(Array.isArray(globalThis.webpackChunkwww)?globalThis.webpackChunkwww:globalThis.webpackChunkwww=[]).push([[7889],{55864(e,t,n){var l=n(19232);const s=l.Ay.div`
  flex: 1;
  max-width: 980px;
  padding: 20px 20px 30px 20px;
`;l.Ay.div`
  display: flex;
  flex: 1;
`;n.d(t,["zu",0,s])},27889(e,t,n){n.r(t);var l=n(80905),s=n(28169),a=n(1190),o=n(13529),r=n(9632),c=n(19232),d=n(31597),h=n(94458),i=n(55864),m=n(98557);const u=c.Ay.div`
  padding: 0 0 23px 0;
`,x=()=>{const e={};Object.keys(o).filter(e=>"function"!==typeof o[e]).filter(e=>!/^(defaultSettings)/.test(e)).forEach(t=>{e[t]=o[t]});const[t,n]=(0,l.useState)(),c=(0,h.D)(),x=e[t]?e[t]:c.theme,p=(0,l.useContext)(d.pX);return(0,m.jsxs)(i.zu,{children:[(0,m.jsx)(a.Ay,{value:p.mdstr,theme:x,height:"300px !important",style:{margin:"0 0 23px 0"},extensions:[r.cg.markdown()]}),(0,m.jsxs)(u,{children:["Select Theme:",(0,m.jsxs)("select",{value:t,onChange:e=>{n(e.target.value)},children:[(0,m.jsx)("option",{children:"Select Theme"}),Object.keys(e).map((e,t)=>(0,m.jsx)("option",{children:e},t))]}),(0,m.jsx)("br",{}),(0,m.jsx)(s.N_,{to:"/theme/home",children:"All Theme Example"})]})]})};n.d(t,["Component",0,()=>(0,m.jsx)(d.lN,{path:()=>n.e(7363).then(()=>n(77363)),children:(0,m.jsx)(x,{})}),"ThemesAllExample",0,x])},94458(e,t,n){n.d(t,{D:()=>s});var l=n(80905);function s(e="light"){const t=document.documentElement.getAttribute("data-color-mode"),[n,s]=(0,l.useState)("dark"===t?"dark":e);return(0,l.useEffect)(()=>{s("dark"===document.documentElement.getAttribute("data-color-mode")?"dark":"light"),document.addEventListener("colorschemechange",e=>{s(e.detail.colorScheme)})},[]),{theme:n,setTheme:s}}}}]);
//# sourceMappingURL=7889.671f33aa.chunk.js.map