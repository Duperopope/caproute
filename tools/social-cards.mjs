import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

// Render the original vehicle drawings at the social preview size, without live map tiles.
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
const browser=await chromium.launch();
try{
 const {VehicleArt}=await server.ssrLoadModule('/src/VehicleArt.jsx');
 const font=(await readFile('public/manrope.woff2')).toString('base64');
 const page=await browser.newPage({viewport:{width:1200,height:630}});
 for(const bus of [false,true]){
   const prefix=bus?'public/tcl/':'public/';
   const icon=await readFile(prefix+'logo.svg','utf8');
   const brand=bus?'LignePilote':'CapRoute';
   const accent=bus?'#c41845':'#1555e9',tint=bus?'#ffe9ef':'#e7f0ff';
   const heading=bus?'Votre ligne,<br>dans les deux<br>sens.':'Une route<br>à votre<br>gabarit.';
   const sub=bus?'Bus et cars du réseau TCL à Lyon':'Camions, bus, cars et véhicules légers';
   const drawing=renderToStaticMarkup(createElement(VehicleArt,{type:bus?'bus':'truck'}));
   await page.setContent(`<!doctype html><html lang="fr"><style>
    @font-face{font-family:Manrope;src:url(data:font/woff2;base64,${font});font-weight:300 850}
    body{font-family:Manrope;background:#f9fbff;color:#0b2449;margin:0;padding:60px 67px}
    header{display:flex;align-items:center;font-size:43px;letter-spacing:-.06em;gap:15px;font-weight:840}
    header svg{width:62px;height:62px}
    h1{font-size:${bus?80:92}px;line-height:1.04;letter-spacing:-.059em;margin:53px 0 42px;font-weight:820}
    p{font-size:26px;font-weight:650;letter-spacing:-.04em}
    .map{position:absolute;right:0;top:0;width:770px;height:630px;z-index:-1}
    .art{position:absolute;bottom:110px;right:27px;width:618px}
   </style><header>${icon}${brand}</header>
   <h1>${heading}</h1><p>${sub}</p>
   <svg viewBox="0 0 770 630" class="map" aria-hidden="true">
     <defs>
      <pattern id="grid" width="172" height="144" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
       <rect width="172" height="144" fill="${tint}"/><path d="M0 0H172V144H0ZM21 0V144M0 96H172M102 97V144M0 46H172" stroke="white" fill="none" stroke-width="5"/>
      </pattern>
      <linearGradient id="fade"><stop stop-color="#f9fbff"/><stop offset="45%" stop-color="#f9fbff" stop-opacity="0"/></linearGradient>
     </defs>
     <rect width="770" height="630" fill="url(#grid)"/>
     <path d="M500 -50 C600 160 390 120 526 310 S730 310 628 735" stroke="#a3d8ff" stroke-width="75" fill="none"/>
     <rect width="770" height="630" fill="url(#fade)"/>
     <path d="M213 273L372 204Q390 196 407 208L477 250Q493 260 508 246L628 110" stroke="white" stroke-width="23" stroke-linejoin="round" fill="none"/>
     <path d="M213 273L372 204Q390 196 407 208L477 250Q493 260 508 246L628 110" stroke="${accent}" stroke-width="13" stroke-linejoin="round" fill="none"/>
     <circle cx="213" cy="273" r="20" fill="#087861" stroke="white" stroke-width="7"/>
     <circle cx="628" cy="110" r="20" fill="${accent}" stroke="white" stroke-width="7"/>
     ${bus?'<g fill="white" stroke="#c41845" stroke-width="5"><circle cx="316" cy="229" r="12"/><circle cx="439" cy="227" r="12"/><circle cx="556" cy="192" r="12"/></g>':''}
   </svg><div class="art">${drawing}</div></html>`);
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:prefix+'preview.png'});
 }
}finally{await browser.close();await server.close();}
