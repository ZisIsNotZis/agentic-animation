/** Original, disposable art study. Never writes into the installed library. */
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, relative, isAbsolute, sep, join} from 'node:path';
import {fileURLToPath} from 'node:url';

export function courtyardSvg() {
  const tiles = Array.from({length:19}, (_, i) => `<path d="M${1080+i*44} 238l-25 49"/><path d="M${1063+i*47} 272l-25 40"/>`).join('');
  const slats = Array.from({length:13}, (_,i) => `<path d="M${1250+i*43} 344v196"/>`).join('');
  const floor = [580,640,720,840,1010].map(y=>`<path d="M0 ${y}H1920"/>`).join('') + [80,400,730,1070,1450,1880].map(x=>`<path d="M${890+(x-890)*.14} 490L${x} 1080"/>`).join('');
  const leaves = [
    'M-80 122Q18 16 127 59Q181-13 286 43Q359 17 418 92Q495 119 459 185Q385 229 316 192Q245 251 165 208Q39 250-80 189Z',
    'M12 210Q44 112 158 135Q220 91 294 139Q350 126 389 193Q437 258 346 287Q264 323 213 275Q98 327 12 271Z',
    'M-43 324Q25 265 84 298Q146 259 213 303Q286 289 318 343Q356 395 269 422Q180 449 128 406Q32 436-43 388Z',
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<g id="backdrop"><defs>
 <linearGradient id="sky" x2="0" y2="1" color-interpolation="linearRGB"><stop stop-color="#c1d4cc"/><stop offset=".35" stop-color="#dfdfc9"/><stop offset=".7" stop-color="#f0e6ca"/><stop offset="1" stop-color="#e0cbaa"/></linearGradient>
</defs>
 <path fill="url(#sky)" d="M0 0H1920V1080H0Z"/>
 <path d="M0 377L152 259l89 49 118-186 95 148 103-52 117 104 146-210 137 198 81-68 104 94 144-179 93 137 174-124 269 201V602H0Z" fill="#b0c0b2"/>
 <path d="M0 437l157-77 104 27 145-106 116 112 107-32 179 91 161-153 129 77 103-34 160 120 191-146 168 115 200-50v230H0Z" fill="#93aaa0"/>
 <path d="M0 474q303-56 588-8t529-12 803 25v103H0Z" fill="#c7cdb7"/>
 <path d="M222 172q82-24 168 0m198 40q94-22 166-3m96-98q72-18 147 1" fill="none" stroke="#f1ecdb" stroke-width="12" opacity=".65"/>
</g>
<g id="midground" stroke="#52605a" stroke-linejoin="round">
 <defs>
 <clipPath id="roofClip"><path d="M1154 195q169 33 307-64 145 93 312 53 19 83 123 116-245 18-436 3-236 19-449 2 106-32 143-110Z"/></clipPath>
 <linearGradient id="plaster" x2="1" y2=".6" color-interpolation="linearRGB"><stop stop-color="#eee2bf"/><stop offset=".35" stop-color="#e0cfaa"/><stop offset=".7" stop-color="#c4b38e"/><stop offset="1" stop-color="#b3a07d"/></linearGradient>
 <linearGradient id="roof" x2="0" y2="1" color-interpolation="linearRGB"><stop stop-color="#78857c"/><stop offset=".35" stop-color="#5c6c66"/><stop offset=".7" stop-color="#3f5350"/><stop offset="1" stop-color="#344542"/></linearGradient>
 </defs>
 <path d="M0 410L1920 404V590L0 590Z" fill="#c6c6ae" stroke-width="3"/>
 <path d="M0 407L1920 401v19L0 427Z" fill="#76847a" stroke-width="3"/>
 <path d="M0 573H1920v36H0Z" fill="#9da58f" stroke-width="2"/>
 <path d="M1130 297L1845 293V591H1130Z" fill="url(#plaster)" stroke-width="4"/>
 <path d="M1162 309H1815v41H1162Z" fill="#6d6251" stroke-width="4"/>
 <path d="M1195 343h558v207h-558Z" fill="#505d55" stroke-width="4"/>
 <path d="M1225 352h502v181h-502Z" fill="#9b9f83" stroke-width="3"/>
 <g fill="none" stroke="#536258" stroke-width="7">${slats}<path d="M1224 410h506M1224 467h506"/></g>
 <path d="M1315 329h322v226h-322Z" fill="#59675c" stroke="#655b48" stroke-width="8"/>
 <path d="M1326 341h142v200h-142Zm161 0h139v200h-139Z" fill="#747c65" stroke="#a19570" stroke-width="3"/>
 <path d="M1439 432v33m75-33v33" stroke="#dbc898" stroke-width="5"/>
 <path d="M1116 297L1080 597h67l28-300M1783 296l27 303h69l-36-303" fill="#79674e" stroke="#4c554c" stroke-width="4"/>
 <path d="M1137 314l-21 260m705-260 21 260" stroke="#ad9972" stroke-width="5"/>
 <path d="M1154 195q169 33 307-64 145 93 312 53 19 83 123 116-245 18-436 3-236 19-449 2 106-32 143-110Z" fill="url(#roof)" stroke-width="6"/>
 <path d="M1154 195q169 33 307-64 145 93 312 53" fill="none" stroke="#aab19b" stroke-width="7"/>
 <path d="M1020 295q202 25 437 5 238 22 426-4" fill="none" stroke="#b8b69c" stroke-width="6"/>
 <g fill="none" stroke="#9aa18d" stroke-width="2" opacity=".58" clip-path="url(#roofClip)">${tiles}<path d="M1090 262q380 26 730-3"/></g>
 <path d="M1378 258h164v50h-164Z" fill="#555c4b" stroke="#c6b890" stroke-width="4"/>
 <path d="M1144 588h710l62 33h-826Z" fill="#bcbba1" stroke-width="3"/>
 <path d="M1089 622h829v18h-829Z" fill="#909c89" stroke-width="3"/>
 <path d="M1220 638h553l39 20h-634Z" fill="#aaa88f" stroke-width="3"/>
</g>
<g id="floor">
 <defs><clipPath id="floorClip"><path d="M0 588L1920 617V1080H0Z"/></clipPath>
 <linearGradient id="stone" x2=".25" y2="1" color-interpolation="linearRGB"><stop stop-color="#c5c2aa"/><stop offset=".3" stop-color="#d6c6a5"/><stop offset=".7" stop-color="#baad92"/><stop offset="1" stop-color="#a69d88"/></linearGradient></defs>
 <path d="M0 588L1920 617V1080H0Z" fill="url(#stone)"/>
 <g fill="none" stroke="#827f6d" stroke-width="2" opacity=".32" clip-path="url(#floorClip)">${floor}</g>
 <path d="M0 592L436 551 884 1080H0Z" fill="#e9d4a9" opacity=".32"/>
 <path d="M1212 612l686 5 22 122-1032-20Z" fill="#5d756c" opacity=".19"/>
 <path d="M0 719l339-21 386 382H331Z" fill="#576e60" opacity=".16"/>
 <path d="M0 974l191-22m-55 25 75-16m1433-214 88 3m-1064 190 66-2m481-105 53 5" stroke="#747e69" stroke-width="3" fill="none" opacity=".3"/>
</g>
<g id="garden" stroke-linecap="round" stroke-linejoin="round">
 <path d="M112 649q51-89 133-75l86 80-59 28H109Z" fill="#86957d" stroke="#596b5b" stroke-width="4"/>
 <path d="M182 602l63-28 29 56-46 17" fill="none" stroke="#b7b798" stroke-width="3"/>
 <path d="M194 644Q207 398 154 163L191 117q62 249 47 528Z" fill="#79745c" stroke="#4b6051" stroke-width="5"/>
 <path d="M207 469Q314 348 360 207M201 359Q89 292 53 181" stroke="#5c6d55" stroke-width="20" fill="none"/>
 ${leaves.map((d,i)=>`<path d="${d}" fill="${['#52755e','#638469','#769477'][i]}" stroke="#456654" stroke-width="3"/>`).join('')}
 <path d="M19 166q96-45 183-9m-143 97q105-36 204-6m-230 104q84-30 182 0" fill="none" stroke="#9aad83" stroke-width="4" opacity=".55"/>
 <path d="M0 661q53-32 87 7 46-35 89 12 52-28 78 15H0Z" fill="#6b8667"/>
 <path d="M1836 615q23-150 19-275m18 273q36-137 28-237m-18 104-48-39m20-25 43-46" stroke="#668369" stroke-width="8" fill="none"/>
 <path d="M1839 433q-57-66-68-47 17 48 68 47m17-51q34-61 46-52 1 42-46 52m17 131q-56-41-63-23 26 36 63 23m17-52q40-49 49-32-9 34-49 32" fill="#6b8a6e"/>
</g>
</svg>`;
}

export const manifest = {
  source:'scene.svg', coordinateSpace:'1920x1080', layers:['backdrop','midground','floor','garden'],
  safeActorArea:{x:300,y:120,width:1320,height:780},
  provenance:{artwork:'Original vector courtyard study, built for the comedy-checkin probe; no third-party artwork.',license:'Repository license',styleAnchor:'Warm restrained B-direction palette, thin coloured outlines; provisional outdoor interpretation.'},
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Pass an explicit disposable asset directory');
  const target=resolve(process.argv[2]);
  const installed=resolve(fileURLToPath(new URL('../../library',import.meta.url)));
  const rel=relative(installed,target);
  if (rel==='' || (!isAbsolute(rel) && !rel.startsWith('..'+sep) && rel!=='..')) throw new Error('Refusing to write into the installed library');
  mkdirSync(target,{recursive:true});
  writeFileSync(join(target,'scene.svg'),courtyardSvg());
  writeFileSync(join(target,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(target);
}
