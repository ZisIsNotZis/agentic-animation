import {installCharge,installTrap} from "./charge.mjs";
import {installCourt} from "./court.mjs";
import {cpSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {stageStudy,editDraft} from '../stage-study.mjs';
import {installRally} from '../rally-study/prepare.mjs';
import {installBar} from '../bar-study/prepare.mjs';
import {installTea} from '../tea-study/prepare.mjs';

const root=stageStudy(process.argv[2],'club');
if(process.argv.slice(3).includes('--trial')) editDraft(join(root,'episodes/club/episode.yml'),[
  ['{recover: true}','{recover: true, returnInFront: true}'],
]);
// Copy the opponent before giving the main player the dizzy reaction.
installRally(root);
const pair=process.argv.slice(3).includes("--pair");
const server=process.argv.slice(3).includes("--server");
const takeaway=process.argv.slice(3).includes("--takeaway");
const savor=process.argv.slice(3).includes("--savor");
const cork=savor || takeaway || server || pair || process.argv.slice(3).includes("--cork");
const stung=cork || process.argv.includes("--stung");
const trap=stung || process.argv.slice(3).includes("--trap");
const follow=trap || process.argv.slice(3).includes("--follow");
const landing=follow || process.argv.slice(3).includes("--landing");
const flight=landing || process.argv.slice(3).includes("--flight");
const cheer=flight || process.argv.slice(3).includes("--cheer");
const oblique=cheer || process.argv.includes("--oblique");
const encore=oblique || process.argv.includes("--encore");
const court=encore || process.argv.includes("--court");
if(court) installCourt(root,flight,landing,follow);
installBar(root,{axial:court});
installTea(root);
const player=join(root,'library/figure/athlete_a/artwork.json');
const art=JSON.parse(readFileSync(player,'utf8'));
for(const view of Object.values(art.views)) view.expressions.relief=view.eyes.closed;
// The blink hides the switch from the open gasp to sealed lips.
// Keep cheeks on the idle mouth layer so dialogue can still articulate.
const front=art.views.front;
// Paths run from the air towards the face. The head carries them through a nod.
const intake=(cue,paths)=>[-1,1].map(side=>
  `<g transform="translate(200 0) scale(${side} 1)" fill="none" stroke-linecap="round" data-intake="${cue}" opacity="0">
    ${paths.map(d=>`<path d="${d}" stroke="#327f91" stroke-width="5"/><path d="${d}" stroke="#f4ffff" stroke-width="3"/>`).join('')}
  </g>`).join('');
if (encore || process.argv.includes('--intake')) front.parts.head=front.parts.head.replace('</svg>',
  intake('sniff',['M95 148 Q64 130 7 121','M79 166 Q55 140 13 127'])+
  intake('gasp',['M118 101 Q70 134 14 136','M120 151 Q62 142 15 140','M98 192 Q63 155 17 145'])+'</svg>');
const faceLayer=body=>`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="720" viewBox="0 0 400 720"><g stroke="#302327" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
function alarm(holding) {
  const eyes=[187,213].map(x=>`<g data-face-role="eye">
    <ellipse cx="${x}" cy="104" rx="11.8" ry="12.6" fill="#fff8df" stroke-width="1.7"/>
    <circle cx="${x+(x<200?2:-2)}" cy="${holding?100:105}" r="3.4" fill="#28202a" data-gaze-pupil="1"/>
  </g>`).join('');
  return faceLayer(`<g id="wide-eyes">${eyes}</g>
    <path d="M198 114Q202 118 198 120" stroke="#a3703f" stroke-width="1.4" fill="none"/>
    <g stroke-width="3" fill="none" data-face-role="brow">
      <path d="M176 88Q187 ${holding?89:77} 195 82" data-brow-index="1"/>
      <path d="M205 82Q214 ${holding?89:77} 224 88" data-brow-index="0"/>
    </g>
    ${holding?'<path d="M232 82C230 92 216 105 231 108C245 109 236 92 232 82Z" fill="#9ddbe3" stroke-width="1.6"/><path d="M229 98L228 101" stroke="white" stroke-width="3"/>':''}`);
}
front.expressions.shock=alarm(false);
front.expressions.embarrassed=alarm(true);
front.emotionMouths.shock=faceLayer(`
  <ellipse cx="200" cy="138" rx="9" ry="12" fill="#592532" stroke-width="2"/>
  <path d="M193 144Q200 137 207 144Q200 154 193 144" fill="#df8270" stroke="none"/>`);
front.emotionMouths.embarrassed=faceLayer(`
  <g id="puffed-cheeks" fill="#e59772" stroke-width="2">
    <path d="M181 118C152 119 159 160 189 149Q199 151 211 149C241 160 248 119 219 118" />
    <path d="M178 117Q200 125 222 117L219 133H181Z" fill="#dda87a" stroke="none"/>
    <path d="M167 131Q169 125 174 125M226 125Q231 125 233 131" stroke="#ffd4a8" fill="none" stroke-width="3"/>
    <path d="M191 136L198 139L202 136L209 139" fill="none" stroke-width="3"/>
  </g>`);
// One beat later the guest is still trying not to breathe.
front.expressions.fear=alarm(true).replaceAll('cy="100"','cy="96"')
  .replace('</g></svg>',`
  <path d="M165 90Q150 115 164 114Q176 114 165 90" fill="#9ddbe3" stroke-width="1.5"/>
  <path d="M185 69V76M190 70V81M195 71V77" fill="none" stroke="#7b4751" stroke-width="2"/>
  </g></svg>`);
front.emotionMouths.fear=front.emotionMouths.embarrassed
  .replace('#e59772','#d35e57').replace('152 119 159 160','144 117 150 164')
  .replace('241 160 248 119','250 164 256 117')
  .replace('M191 136L198 139L202 136L209 139','M189 137L196 135L201 139L211 136');
writeFileSync(player,JSON.stringify(art));

function dress(name,change){
  const file=join(root,'library/set',name,'scene.svg');
  const source=readFileSync(file,'utf8');
  const result=change(source);
  if(result===source) throw Error('Missing sign in '+name);
  writeFileSync(file,result);
}
dress('badminton_hall',s=>s.replace('<!-- club banner:',landing ? `
    <g transform="translate(650 148)" font-family="Noto Sans CJK SC,sans-serif" font-weight="900">
      <rect width="880" height="114" rx="12" fill="#982e26" stroke="#522e27" stroke-width="7"/>
      <rect x="9" y="9" width="862" height="96" rx="8" stroke="#f7c15c" stroke-width="3" fill="none"/>
      <text x="197" y="82" text-anchor="middle" font-size="71" letter-spacing="7" fill="#fff2ca">羽毛球馆</text>
      <path d="M385 26V88" stroke="#f7c15c" stroke-width="4"/>
      <text x="633" y="88" text-anchor="middle" font-size="84" letter-spacing="10" fill="#ffdc78">全场免费</text>
    </g>
    <!-- club banner:` : `
    <g transform="translate(138 166) rotate(-3 291 78)">
      <rect width="582" height="156" rx="14" fill="#982e26" stroke="#522e27" stroke-width="7"/>
      <rect x="10" y="10" width="562" height="136" rx="10" fill="none" stroke="#f7c15c" stroke-width="4"/>
      <text x="291" y="116" text-anchor="middle" font-family="Noto Sans CJK SC,sans-serif"
        font-size="106" font-weight="900" letter-spacing="12" fill="#fff2ca">全场免费</text>
    </g>
    <!-- club banner:`));
dress('tea_room',s=>s.replace('一 茶 一 会','免费茶歇'));
for(const set of ['tea_bill','tea_extra']) dress(set,s=>s
  .replace('一 茶 一 会 · 账 单','免费体验 · 账单')
  .replace('茶水','运动和茶水').replace('闻香 × 2','呼吸 × 2'));

const meter=join(root,'library/set/tea_meter');
cpSync(join(root,'library/set/tea_room'),meter,{recursive:true});
dress('tea_meter',s=>s.replace('</svg>',`
  <g id="meter" transform="translate(1306 115) rotate(3)" font-family="Noto Sans CJK SC,sans-serif" font-weight="900">
    <rect x="1" y="3" width="112" height="65" rx="6" fill="#503320"/>
    <rect width="112" height="65" rx="6" fill="#fff3d4" stroke="#503320" stroke-width="2"/>
    <text x="56" y="23" text-anchor="middle" font-size="18" fill="#503320">呼吸计费</text>
    <rect x="5" y="29" width="102" height="31" rx="4" fill="#17695b"/>
    <path d="M14 36V53M21 36V53" stroke="#fff3d4" stroke-width="4"/>
    <text x="64" y="53" text-anchor="middle" font-size="22" fill="#fff3d4">已暂停</text>
  </g></svg>`));
const file=join(meter,'manifest.json');
const manifest=JSON.parse(readFileSync(file,'utf8'));
manifest.layers.push({id:'meter',foreground:true});
writeFileSync(file,JSON.stringify(manifest));
if(court){
  dress('outdoor_bar',s=>s.replace('<g id="apparatus" stroke="#424e46" stroke-width="4">',`
    <g id="apparatus" stroke="#424e46" stroke-width="4">
    <g stroke="none" transform="translate(440 116) rotate(-3 230 100)" font-family="Noto Sans CJK SC,sans-serif" font-weight="900" text-anchor="middle">
      <rect width="460" height="216" rx="16" fill="#982e26" stroke="#522e27" stroke-width="7"/>
      <rect x="10" y="10" width="440" height="196" rx="12" fill="none" stroke="#f7c15c" stroke-width="4"/>
      <text x="230" y="92" font-size="73" letter-spacing="12" fill="#fff2ca">单杠表演</text>
      <text x="230" y="184" font-size="85" letter-spacing="10" fill="#ffdc78">免费围观</text>
    </g>
    `));
  installCharge(root);
}

if(encore){
  // The front-view icon identifies the apparatus before the axial demonstration.
  dress('outdoor_bar',s=>s.replace('<rect width="460" height="216"',`
      <g id="bar-pictogram" stroke="#522e27" stroke-width="7" fill="none" stroke-linecap="round">
        <rect x="-218" y="0" width="206" height="216" rx="14" fill="#fff2ca"/>
        <path d="M-190 184V34H-40V184M-204 184H-176M-54 184H-26"/>
        <path d="M-148 36L-140 77L-115 99L-90 77L-82 36M-115 99V132L-142 174M-115 132L-88 174" stroke-width="14" stroke="#673563"/>
        <circle cx="-115" cy="62" r="17" fill="#673563" stroke="none"/>
      </g><rect width="460" height="216"`));
  editDraft(join(root,'episodes/club/episode.yml'),[
    ['sound.sniff()','sound.sniff(player)'],
    ['sound.gasp()','sound.gasp(player)'],
    ['zoom: 2.15' ,'zoom: 2.65'],
    ['zoom: 2.3','zoom: 3.0'],
    ['{...emotion.calm(player), mode: "nonblock"}','{...emotion.relief(player), mode: "nonblock"}'],
    ["- host: '…'", `- player: '{...emotion.calm(player), mode: "nonblock"}…'`],
  ]);
  // Hand-lettered strokes keep figure layers independent of installed fonts.
  const glyph={
    再:'M2 3H26M5 26V9H23V26H19M14 3V20M6 14H22M1 20H27',
    来:'M4 6H24M14 2V26M7 10L9 13M21 10L19 13M2 15H26M14 15Q9 22 2 25M14 15Q20 22 26 25',
    一:'M2 14H26',
    圈:'M2 2H26V26H2ZM8 6L9 8M19 6L18 8M14 5Q13 12 6 16M7 9H21M6 12H22M17 12L22 16M10 15H18V18H14M10 16V22H19L20 20',
    了:'M4 4H24L14 13V24Q14 27 8 24',
    0:'M14 3C3 3 3 25 14 25S25 3 14 3Z',
    元:'M5 4H23M2 11H26M10 11Q10 22 2 26M17 11V23Q17 26 25 24L26 20',
    花:'M2 5H26M9 2V8M19 2V8M10 10L2 18M7 14V26M15 10V24Q15 26 24 25L26 21M24 12L12 20',
  };
  const label=(text,thought)=>`<g transform="${thought?'translate(400 0) scale(-1 1)':''}">
    <g transform="translate(18 37) rotate(-5 68 35)">
      <rect x="1" y="5" width="134" height="58" rx="14" fill="#482827"/>
      <rect width="134" height="58" rx="14" fill="#fff3ce" stroke-width="3"/>
      ${thought?'<circle cx="143" cy="63" r="5" fill="#fff3ce" stroke-width="2"/><circle cx="151" cy="69" r="2.5" fill="#fff3ce"/>':'<path d="M107 57L146 83L127 53" fill="#fff3ce" stroke-width="3"/>'}
      <g id="${text}" transform="translate(7 14)" stroke="#972c22" stroke-width="2.6" fill="none">
        ${[...text].map((ch,i)=>`<path transform="translate(${31*i} 0)" d="${glyph[ch]}"/>`).join('')}
      </g>
    </g></g>`;
  front.expressions.excited=faceLayer(`<g fill="none" stroke-width="3.8" data-face-role="eye">
    <path d="M177 109Q186 89 195 107M205 107Q214 89 223 109"/></g>
    <path d="M178 91L190 85M210 85L222 91" stroke-width="3" fill="none"/>
    ${label('再来一圈',false)}`);
  front.emotionMouths.excited=faceLayer('<path d="M182 127Q200 134 218 127Q202 167 182 127" fill="#882c36" stroke-width="2"/><path d="M187 130Q200 133 213 130L210 135H190Z" fill="#fff9df" stroke="none"/>');
  front.expressions.relief=front.eyes.closed.replace('</svg>',faceLayer(label('花了0元',true)).replace(/^<svg[^>]+>/,''));
  front.emotionMouths.relief=faceLayer('<path d="M184 128Q201 146 218 123Q207 152 184 128" fill="#fff7d3" stroke-width="2"/>');
  if(savor){
    front.expressions.proud=front.expressions.relief;
    front.emotionMouths.proud=front.emotionMouths.relief;
    front.expressions.relief=front.eyes.closed;
    front.emotionMouths.relief=faceLayer('<path d="M190 131Q200 134 210 131" fill="none" stroke-width="2.5"/>');
    editDraft(join(root,'episodes/club/episode.yml'),[
      [`- player: '{...emotion.relief(player), mode: "nonblock"}…'`,
       `- player: '{...emotion.proud(player), mode: "nonblock"}…'`],
    ]);
  }
  writeFileSync(player,JSON.stringify(art));
}

if(oblique){
  const dir=join(root,'library/set/outdoor_bar');
  const file=join(dir,'manifest.json');
  const set=JSON.parse(readFileSync(file,'utf8'));
  const rail=set.supports.find(s=>s.kind==='hanging');
  const yaw=30,elevation=12;
  const slope=Math.tan(elevation*Math.PI/180)/Math.tan(yaw*Math.PI/180);
  const x=1260,y=529,half=100,h=half*slope;
  rail.x=[x-half,x+half];
  rail.grip={x:rail.x,y,oblique:{yaw,elevation}};
  set.provenance.artwork='Oblique view with a foreground upright, a central grip and a receding mat.';
  set.layers.push({id:'near-post',foreground:true});
  const post=(u,v,color)=>`<g transform="translate(${u} ${v})">
    <path d="M-88 389L0 38L92 389" fill="none" stroke="#66594b" stroke-width="3"/>
    <rect x="-32" y="374" width="64" height="15" rx="5" fill="#45424a"/>
    <rect x="-10" y="-11" width="20" height="387" rx="5" fill="${color}"/>
    <path d="M-4 23V370" stroke="#f2bd79" stroke-width="4"/>
    <rect x="-15" y="-12" width="30" height="29" rx="5" fill="#efcb87"/>
    <circle r="6" fill="#4b454b"/>
  </g>`;
  dress('outdoor_bar',s=>s.slice(0,s.indexOf('<path d="M810 966'))+`
    <path d="M842 916L1420 842L1678 944L1068 1018Z" fill="#88b9a5"/>
    <path d="M842 916V934L1068 1036L1678 962V944L1068 1018Z" fill="#477c7b"/>
    <path d="M887 920L1416 854L1635 940L1072 1005Z" fill="none" stroke="#fff0c8" stroke-width="3"/>
    ${post(x-half,y-h,'#97644b')}
    <path id="rail" data-support-top="529" d="M${x-half} ${y-h}L${x+half} ${y+h}" stroke="#342936" stroke-width="14"/>
    <path d="M${x-half} ${y-h-2}L${x+half} ${y+h-2}" stroke="#f1d59e" stroke-width="6"/>
  </g>
  <g id="near-post" stroke="#46393a" stroke-width="4">${post(x+half,y+h,'#bc5938')}</g></svg>`);
  writeFileSync(file,JSON.stringify(set,null,2));
}

if(cheer) {
  const beat="      - player: '…'\n";
  const answer="      - player: '{...action.raise_hand(player), mode: \"nonblock\"}…'\n";
  const lift="action.raise_hand(player, {sweep: true})";
  editDraft(join(root,"episodes/club/episode.yml"),[
    ["action.raise_hand(player)",lift],
    [beat.repeat(3),beat+answer.replace("action.raise_hand(player)",lift)+beat],
  ]);
}
if(trap){
  // Hold the stunned stare between the two bills, with a drained lower lip.
  front.expressions.desperate=faceLayer(`
    <g data-face-role="eye" fill="#fffbea" stroke-width="1.8">
      <ellipse cx="187" cy="104" rx="11.6" ry="12"/>
      <ellipse cx="213" cy="104" rx="11.6" ry="12"/>
      <g fill="#231e23" stroke="none"><circle cx="185" cy="104" r="1.6"/><circle cx="211" cy="104" r="1.6"/></g>
    </g>
    <path d="M175 90Q186 90 195 82M205 82Q214 90 225 90" stroke-width="3" fill="none"/>
    <path d="M184 113Q187 116 190 113L189 149L184 145ZM210 113Q214 116 216 113L216 145L211 149Z" fill="#b8ebf4" stroke="#4f8f9f" stroke-width="1"/>
    <path d="M184 68V78M191 65V75M198 64V73" stroke="#654658" stroke-width="2" fill="none"/>`);
  front.emotionMouths.desperate=stung?front.emotionMouths.fear:faceLayer('<path d="M191 139Q200 124 209 139L204 137L200 139L196 137Z" fill="#643442" stroke-width="2"/>');
  if(stung){
    const tears='<path d="M184 114L190 114L189 158L186 163L183 157ZM210 114L216 114L217 157L214 163L211 158Z" fill="#b8ebf4" stroke="#4f8f9f" stroke-width="1"/>';
    front.emotionMouths.desperate=front.emotionMouths.fear.replace('</g></svg>',tears+'</g></svg>');
  }
  writeFileSync(player,JSON.stringify(art));
  installTrap(root,stung,takeaway);
}
if(cork) editDraft(join(root,'episodes/club/episode.yml'),[
  ['sound.shuttle(shuttle)','sound.shuttle(shuttle, {landing: true})'],
]);
if(pair) editDraft(join(root,'episodes/club/episode.yml'),[
  ['racket: racket, returnInFront: true','racket: racket, returnInFront: true, serveAccent: true'],
]);
if(server) editDraft(join(root,'episodes/club/episode.yml'),[
  ['{sound.shuttle(shuttle, {landing: true})}','{camera.cut(shuttle, {shot: "close", zoom: 2.3})}{sound.shuttle(shuttle, {landing: true})}'],
  ['{...camera.punch_in(player, 1.06), mode: "nonblock"}……','…{camera.cut(player, {shot: "pair", zoom: 1.06})}…'],
]);
