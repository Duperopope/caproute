import React, { useId } from 'react';

/** Original side elevations. The cab faces left in every vehicle family. */
export function VehicleArt({ type = 'truck', equipment }) {
  const uid = useId().replace(/:/g, '');
  const id = name => uid + '-' + name;
  const fill = name => 'url(#' + id(name) + ')';
  const wheels = positions => positions.map((x, i) => <g key={i} transform={'translate(' + x + ' 108)'}>
    <circle r="13.8" fill="#12243a"/><circle r="11.5" fill="#26394e"/>
    <circle r="8.5" fill={fill('wheel')}/><circle r="5.6" fill="#586e85"/>
    <circle r="2.4" fill="#dbe6f0"/>
    {[0, 60, 120, 180, 240, 300].map(a => <circle key={a} cx={Math.cos(a * Math.PI / 180) * 4.1} cy={Math.sin(a * Math.PI / 180) * 4.1} r=".7" fill="#eaf1f7"/>)}
    <path d="M-9-6a11 11 0 0 1 17-2" fill="none" stroke="#60738a" strokeWidth="1.2"/>
  </g>);
  const windows = (positions, height = 28, top = 41) => positions.map(([x, w], i) => <g key={i}>
    <rect x={x} y={top} width={w} height={height} rx="2.3" fill={fill('glass')}/>
    <path d={'M' + (x + 3) + ' ' + (top + 2) + 'h' + (w - 6) + 'l-9 ' + (height - 5) + 'h-' + Math.max(2, w - 17) + 'z'} fill="#b9eaff" opacity=".14"/>
    <path d={'M' + (x + 2) + ' ' + (top + height - 3) + 'h' + (w - 4)} stroke="#7ab6d0" opacity=".3"/>
  </g>);
  const isBus = ['bus', 'articulated', 'coach'].includes(type);
  const articulated = type === 'articulated';
  const coach = type === 'coach';
  const light = ['car','van','camper','motorcycle'].includes(type);
  const rigid = type === 'rigid';
  return <svg viewBox="0 0 340 142" width="100%" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id={id('blue')} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#3476ff"/><stop offset=".48" stopColor="#1b55eb"/><stop offset="1" stopColor="#1741ae"/>
      </linearGradient>
      <linearGradient id={id('white')} x1="0" y1="0" x2=".15" y2="1">
        <stop stopColor="#fff"/><stop offset=".6" stopColor="#f4f8fc"/><stop offset="1" stopColor="#cbd8e5"/>
      </linearGradient>
      <linearGradient id={id('glass')} x1="0" y1="0" x2=".7" y2="1">
        <stop stopColor="#476c8a"/><stop offset=".35" stopColor="#193b5c"/><stop offset="1" stopColor="#0d243d"/>
      </linearGradient>
      <radialGradient id={id('wheel')}><stop stopColor="#eff6fc"/><stop offset=".72" stopColor="#c2d0df"/><stop offset="1" stopColor="#70859b"/></radialGradient>
      <linearGradient id={id('bellows')}><stop stopColor="#283d50"/><stop offset=".45" stopColor="#7b8998"/><stop offset="1" stopColor="#31475e"/></linearGradient>
    </defs>
    <ellipse cx="172" cy="124" rx="153" ry="5" fill="#102a50" opacity=".09"/>
    <ellipse cx="172" cy="123" rx="128" ry="2.3" fill="#102a50" opacity=".10"/>
    {light ? <>
      {type === 'motorcycle' ? <g transform="translate(340 0) scale(-1 1)">
        {wheels([82,258])}
        <g transform="translate(0 -10)" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M82 118 128 69 178 118H82L153 77h57l48 41" stroke="#1b55eb" strokeWidth="9"/>
          <path d="M244 55 221 51 258 118" stroke="#879fb8" strokeWidth="7"/>
          <path d="M122 68h65l13 9h-68" stroke="#102a50" strokeWidth="10"/>
          <path d="M166 78q18-35 47-14l-11 20Z" fill="#1b55eb" stroke="#1b55eb" strokeWidth="6"/>
          <path d="M151 94h38v20h-38Z" fill="#61778e" stroke="#102a50" strokeWidth="5"/>
          <path d="M188 111h42" stroke="#92a8bd" strokeWidth="6"/>
          <path d="M224 59h18v10h-18Z" fill="#eaffff" stroke="#102a50" strokeWidth="3"/>
        </g>
      </g> : <>
        <path d={type === 'car' ? 'M27 92 44 79 87 73 124 43h87l43 31 51 9 10 13v13H25Z' : type === 'van' ? 'M27 99V76l37-39q5-7 17-7h214q19 0 19 18v61H27Z' : 'M25 108V75l35-33h62V24h184q12 0 12 14v70Z'} fill={fill(type === 'camper' ? 'white':'blue')} stroke="#7895b6" strokeWidth="1"/>
        <path d={type === 'car' ? 'M100 72 129 48h30v24Zm66-24h42l34 24h-76Z' : 'M42 75 72 42h41v33Z'} fill={fill('glass')}/>
        {type !== 'car' && windows(type === 'camper' ? [[153,49],[226,49]]:[[137,49],[198,49]],26,42)}
        <path d={type === 'car' ? 'M161 76v26m-61-27-6 28m158-28 7 28' : 'M121 40v63M285 42v61'} stroke="#94b7e7" fill="none"/>
        {type === 'camper' && <path d="M123 91 205 72h112v14H213l-65 17Z" fill="#1b55eb"/>}
        <path d="M27 103h289v7H27Z" fill="#102a50"/><path d="M29 88h15v6H29Z" fill="#e8ffff"/>
        <path d="M305 87h8v9h-8Z" fill="#f35b66"/><path d="M114 81h10m54 0h10" stroke="#c3d9f4" strokeWidth="2"/>
        {wheels([76,266])}
        <path d="M60 106a16 16 0 0 1 32 0m158 0a16 16 0 0 1 32 0" fill="none" stroke="#8eb2e4" strokeWidth="2"/>
      </>}
    </> : isBus ? <>
      {equipment === 'trolley' && <g>
        <path d="M124 31v-5h39v5" fill="#8095a8" stroke="#455d73" strokeWidth="1"/>
        <path d="M132 26 269 8M150 26 286 8" fill="none" stroke="#263f53" strokeWidth="2.1" strokeLinecap="round"/>
        <path d="M134 25 176 20M152 25 194 20" fill="none" stroke="#a3b6c4" strokeWidth=".8"/>
        <path d="M266 8h9m8 0h9" fill="none" stroke="#bd3652" strokeWidth="2.4" strokeLinecap="round"/>
        <circle cx="132" cy="27" r="2.6" fill="#c5d0da"/><circle cx="150" cy="27" r="2.6" fill="#c5d0da"/>
        <path d="M215 31v-4h39v4" fill="#d0dbe4" stroke="#9badbd" strokeWidth=".8"/>
      </g>}
      {equipment === 'electric' && <g>
        <path d="M58 31v-9q0-3 4-3h69q4 0 4 3v9M203 31v-9q0-3 4-3h70q4 0 4 3v9" fill={fill('white')} stroke="#96aabd" strokeWidth=".8"/>
        <path d="M64 22h64m81 0h64" stroke="#bd3652" strokeWidth="2"/>
        <path d="M71 25v4m9-4v4m9-4v4m9-4v4m9-4v4m9-4v4M219 25v4m9-4v4m9-4v4m9-4v4m9-4v4m9-4v4" stroke="#7f93a5"/>
      </g>}
      {equipment === 'gas' && <g>
        <path d="M66 31v-4q0-13 13-13h60q13 0 13 13v4M206 31v-4q0-13 13-13h60q13 0 13 13v4" fill={fill('white')} stroke="#96aabd" strokeWidth=".8"/>
        <path d="M77 18h63m77 0h63" stroke="#fff" strokeWidth="1.6"/>
        <path d="M73 27h72m68 0h72" stroke="#bd3652" strokeWidth="1.6"/>
        <path d="M83 16v14m51-14v14m89-14v14m51-14v14" stroke="#bdcbd6" strokeWidth="1"/>
      </g>}
      {equipment === 'hybrid' && <g>
        <path d="M79 31v-7q0-4 5-4h43q5 0 5 4v7" fill={fill('white')} stroke="#96aabd" strokeWidth=".8"/>
        <path d="M85 23h41" stroke="#bd3652" strokeWidth="2"/>
        <path d="M213 31v-6q0-5 5-5h45q5 0 5 5v6" fill="#c4d0db" stroke="#96aabd" strokeWidth=".8"/>
        <path d="M221 24h39m-39 3h39" stroke="#627b91"/>
      </g>}
      {equipment === 'diesel' && <g>
        <path d="M85 31v-3q0-6 7-6h37q7 0 7 6v3" fill={fill('white')} stroke="#96aabd" strokeWidth=".8"/>
        <path d="M94 26h34m-34 2h34" stroke="#6b849a"/>
        <path d="M303 31V20h-3v11" fill="#60768a"/>
      </g>}
      <path d="M21 100V53Q21 34 39 31H308Q321 31 321 45V102Q321 110 314 110H27Q21 110 21 100Z" fill={fill(coach ? 'blue' : 'white')} stroke="#8299af" strokeWidth=".7"/>
      <path d="M34 32H307Q316 32 319 38H27Q29 34 34 32Z" fill="#fff" opacity=".7"/>
      <path d="M21 77H321V88H21Z" fill={coach && !equipment ? '#143d8a' : '#bd3652'}/>
      <path d="M21 98H321V109H21Z" fill="#102a50"/>
      {coach ? <>
        <path d="M34 40H309V75H25V54Q25 45 34 40Z" fill={fill('glass')}/>
        {windows([[44, 37],[84, 37],[124, 37],[164, 37],[204, 37],[244, 37],[284, 25]],30,42)}
        <path d="M70 87H298M92 88v13m52-13v13m54-13v13m52-13v13" stroke="#83a6ef" strokeWidth=".8" opacity=".7"/>
        <path d="M102 95Q176 66 284 82L316 87V94Q205 73 123 99Z" fill="#d5f2ff" opacity=".9"/>
        <path d="M102 98Q206 73 315 91" stroke="#36c8e8" strokeWidth="2" fill="none"/>
      </> : <>
        {windows(articulated ? [[42,30],[76,30],[110,29],[176,28],[208,28],[268,23],[295,19]] : [[42,31],[77,32],[113,32],[179,32],[215,32],[276,37]])}
        {[articulated ? 144 : 149, articulated ? 240 : 250].map(x => <g key={x}>
          <rect x={x} y="40" width="23" height="62" rx="2" fill="#1c3550"/>
          <path d={'M'+(x+2)+' 43h19v50h-19z'} fill={fill('glass')}/><path d={'M'+(x+11.5)+' 42v59'} stroke="#8098ac" strokeWidth="1"/>
          <path d={'M'+(x+2)+' 96h19'} stroke="#d7e1eb"/>
        </g>)}
        <path d="M42 86H118M46 89H113M285 90h24m-24 3h24m-24 3h24" stroke="#a9b9c9" strokeWidth="1"/>
      </>}
      <path d="M26 44q-3 5-3 16v14h15V40h-4q-5 0-8 4Z" fill={fill('glass')}/>
      <path d="M26 45v20" stroke="#bce9ff" strokeWidth="1.5" opacity=".65"/>
      <path d="M20 55h-6v15h4V57h3" stroke="#102a50" strokeWidth="2" fill="none"/>
      <rect x="22" y="88" width="10" height="4" rx="1" fill="#eaffff"/><rect x="315" y="87" width="4" height="7" rx="1" fill="#ee5e5e"/>
      {articulated && <g>
        <rect x="166" y="33" width="25" height="76" rx="2" fill={fill('bellows')}/>
        {Array.from({length:10},(_,i)=><path key={i} d={'M'+(168+i*2.2)+' 36v70'} stroke={i%2 ? '#a4afbb' : '#253c51'} strokeWidth="1.1"/>)}
        <path d="M166 33h25m-25 76h25" stroke="#21344c" strokeWidth="2"/>
      </g>}
      {wheels(articulated ? [57,139,282] : [58,279])}
      <path d="M41 106a17 17 0 0 1 34 0m187 0a17 17 0 0 1 34 0" fill="none" stroke={coach ? '#4381e7' : '#dae4ed'} strokeWidth="3"/>
    </> : <>
      <path d="M36 100H317V108H36Z" fill="#102a50"/>
      <path d={rigid ? 'M99 31H314V98H99Z' : 'M97 26H317V96H97Z'} fill={fill('white')} stroke="#9eb1c5" strokeWidth=".8"/>
      <path d={rigid ? 'M102 34H311' : 'M100 29H314'} stroke="#fff" strokeWidth="2"/>
      <path d="M115 96 197 51h117v12H205L146 96Z" fill="#1b55eb"/>
      <path d="M168 96 222 66h92v6H227L185 96Z" fill="#48cce9"/>
      <path d="M309 35v57M103 35v57" stroke="#c1cedc" strokeWidth="1"/>
      <path d="M109 98h187v5H109z" fill="#8298ad"/><path d="M124 103v10h54v-10" fill="none" stroke="#677e95" strokeWidth="3"/>
      <path d="M20 96V73L29 46Q31 40 39 40H78Q87 40 88 49L93 96V108H20Z" fill={fill('blue')} stroke="#244d94" strokeWidth=".8"/>
      <path d="M33 42 39 32h32q7 0 10 10" fill="#2969ed"/>
      <path d="M32 48H54V73H24Z" fill={fill('glass')}/><path d="M59 48H79L83 72H59Z" fill={fill('glass')}/>
      <path d="M35 49h13L32 69h-5Z" fill="#b2def4" opacity=".38"/>
      <path d="M58 76H85v23H71M58 76v15" fill="none" stroke="#8eb8fc" strokeWidth=".7"/>
      <rect x="64" y="79" width="9" height="2" rx="1" fill="#bcd4f8"/>
      <path d="M22 76h28v6H21Z" fill="#143a80"/><path d="M22 78h24" stroke="#789dca"/>
      <rect x="20" y="88" width="11" height="5" rx="1" fill="#e4faff"/>
      <path d="M20 97h20v7H20Z" fill="#102a50"/><path d="M75 100h17v6H75" fill="#163a6a"/>
      <path d="M24 55h-7v17h4V58h4" stroke="#102a50" strokeWidth="2" fill="none"/>
      <rect x="314" y="91" width="4" height="6" rx="1" fill="#e74a58"/>
      {wheels(rigid ? [51,267] : [51,111,270,300])}
      <path d="M34 106a17 17 0 0 1 34 0" fill="none" stroke="#3b7bed" strokeWidth="3"/>
      {!rigid && <path d="M253 101q0-12 17-12h30q17 0 17 12" fill="none" stroke="#f4f8fb" strokeWidth="3"/>}
      <path d="M191 103h12v8h-12" fill="#5c748a"/><rect x="223" y="99" width="4" height="3" rx="1" fill="#f3af43"/>
    </>}
  </svg>;
}
