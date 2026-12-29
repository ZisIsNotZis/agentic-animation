import {animateGift} from "./pass.mjs";
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {shiftRecording} from './voices.mjs';
import {cpSync,copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Move 260 and 200 ms from the two measured quiet gaps to the
// opening look and the beat before “给”. Only the archived take matches.
export function paceOpening(input,output) {
  const pcm=execFileSync('ffmpeg',['-v','error','-i',input,'-f','s16le','-']);
  const at=ms=>Math.round(ms*44.1)*2;
  const paced=Buffer.concat([
    Buffer.alloc(at(330)),pcm.subarray(0,at(880)),
    pcm.subarray(at(1140),at(2000)),pcm.subarray(at(2200)),Buffer.alloc(at(130)),
  ]);
  execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','44100','-ac','1','-i','-',output],{input:paced});
}

// The original mono 44.1 kHz syllable has 10929 samples. Spend the
// time saved by speeding it up on a breath before the handoff. Hold the caption
// for six more frames at 24 fps as the clerk takes the cup.
export function shapeHandoff(input,output,reply=false) {
  execFileSync('ffmpeg',['-v','error','-y','-i',input,'-af',
    'asetrate=52500,aresample=44100,volume=0.56,adelay=42,apad,atrim=end_sample=10929,apad=pad_len=11025'+(reply?',volume=3dB':''),output]);
}

// Reflect the knee across the hip–ankle line. Rotate each painted bone
// about its fixed endpoint so lengths, planted feet and seams agree.
function openRightKnee({skeleton:{joints},parts}) {
  const {hip_r:hip,knee_r:knee,foot_r:foot}=joints;
  const dx=foot[0]-hip[0],dy=foot[1]-hip[1];
  const offset=((knee[0]-hip[0])*dy-(knee[1]-hip[1])*dx)/(dx*dx+dy*dy);
  if(offset>=0) return;
  const next=[knee[0]-2*dy*offset,knee[1]+2*dx*offset];
  for(const [part,pivot] of [['leg_u_r',hip],['leg_l_r',foot]]){
    const angle=p=>Math.atan2(p[1]-pivot[1],p[0]-pivot[0]);
    const turn=(angle(next)-angle(knee))*180/Math.PI;
    parts[part]=parts[part].replace(/^(<svg[^>]*>)(.*)<\/svg>$/s,
      `$1<g transform="rotate(${turn} ${pivot.join(' ')})">$2</g></svg>`);
  }
  joints.knee_r=next;
}

export function prepareResale(repo,target,record=false,recordings=join(repo,'episodes/showcase-props/audio'),cut,short=false,reply=false) {
  const finePrint=cut==='--fine-print' || cut==='--gift' || cut==='--pass';
  const coupon=finePrint || cut==='--coupon';
  const src = join(repo,'tools/comedy-study/resale');
  const episode = join(target,'episodes/resale');
  const set = join(target,'library/set/resale_stock');
  const cupPath=join(target,'library/prop/thermos/manifest.json');
  const cup=JSON.parse(readFileSync(cupPath,'utf8'));
  cup.placement.stageWidth=180;
  writeFileSync(cupPath,JSON.stringify(cup,null,2));
  mkdirSync(join(episode,record?'voice':'audio'),{recursive:true});
  mkdirSync(set,{recursive:true});
  copyFileSync(join(src,'episode.yml'),join(episode,'episode.yml'));
  if (!record) for (let i=0;i<3;i++) {
    const file = 'yaml-props.'+i+'.0.wav';
    const take = join(recordings,file);
    // Two opening pauses occupy statement IDs 0 and 1 in the resale script.
    const output=join(episode,'audio','yaml-props.'+(i+2)+'.0.wav');
    if(i===0 && createHash('sha256').update(readFileSync(take)).digest('hex')===
      '2aa2a2b0407bc2a4f57657f9790149b4f91f146c08ef5d266d2ac81395d850e8') {
      paceOpening(take,output);
    } else if(i===2) shiftRecording(take,output,.76);
    else if(i===1 && createHash('sha256').update(readFileSync(take)).digest('hex')===
      '959eb02c3334666a1fb76d4f8fccdc8b899b0752a2f16a2efc9b23243d03bd35') {
      shapeHandoff(take,output,reply);
    } else copyFileSync(take,output);
    if(short && i!==1){
      // Quiet gaps in the paced opening and the pitch-shifted reply, respectively.
      const expected=i===0 ? '2aa2a2b0407bc2a4f57657f9790149b4f91f146c08ef5d266d2ac81395d850e8'
        : 'de9d9a5e96765500f40a9c3ca79aa78bd77580b5576d45920b095b8fb201d2d4';
      if(createHash('sha256').update(readFileSync(take)).digest('hex')!==expected)
        throw Error('Short dialogue needs the original takes or --record: '+file);
      const bytes=execFileSync('ffmpeg',['-v','error','-i',output,'-af',i===0?'volume=0:enable=gte(t\\,2.04)':'atrim=end=0.73'+(reply?',volume=9dB':''),'-f','s16le','-']);
      execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','44100','-ac','1','-i','-',output],{input:bytes});
    }
  }
  const finder = join(target,'library/figure/finder');
  cpSync(join(repo,'library/figure/lin_b_draft'),finder,{recursive:true});
  writeFileSync(join(finder,'manifest.json'),JSON.stringify({
    notes:['Unapproved colour study of figure/lin_b_draft for the finder. Front right knee opens outward. Original license.'],
  },null,2));
  const art = join(finder,'artwork.json');
  const cloth = {'#477c7b':'#ae523f','#355f63':'#793c34','#587f7a':'#a14b38','#648f82':'#b85e43'};
  writeFileSync(art,readFileSync(art,'utf8').replace(/#[0-9a-f]{6}/gi,key=>cloth[key]??key));
  const finderArt=JSON.parse(readFileSync(art,'utf8'));
  openRightKnee(finderArt.views.front);
  writeFileSync(join(finder,'skeleton.json'),JSON.stringify(finderArt.views.front.skeleton));
  const faces=finderArt.views.front.expressions;
  // On reopening, both eyes drop toward the price slip.
  const frontLayer=body=>`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="720" viewBox="0 0 400 720"><g transform="translate(22.4 44.64) scale(1.2)" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  finderArt.views.front.emotionMouths.embarrassed=frontLayer(`
    <path data-reaction="wince" d="M134 126Q136 118 141 119L146 121L150 118Q156 117 159 125L151 124L145 126L140 124Z" fill="#79483c" stroke="#613d36" stroke-width="1.45"/>
    <path d="M138 121L145 123L151 120L155 121" fill="none" stroke="#fff3d0" stroke-width="2"/>`);
  faces.embarrassed=frontLayer(`
    <g fill="none" stroke="#343c35" stroke-width="3" data-face-role="brow">
      <path d="M115 76Q130 76 137 65"/><path d="M153 65Q162 76 176 75"/>
    </g>
    <g data-face-role="eye">
      ${[128,162].map(x=>`<ellipse cx="${x}" cy="89" rx="11" ry="10" fill="#fff6da" stroke="#454335" stroke-width="1.6"/>
      <circle cx="${x+(x<145?2:-2)}" cy="94" r="2.8" fill="#282f2a" data-gaze-pupil="true"/>`).join('')}
    </g>
    <g data-reaction="cold-sweat">
      <path d="M183 68C182 75 171 84 178 91C184 97 192 92 191 85Q190 78 183 68Z" fill="#9ad9dc" stroke="#37585b" stroke-width="1.6"/>
      <path d="M180 83Q177 88 181 89" stroke="#fff" fill="none" stroke-width="2"/>
    </g>
    ${finePrint ? `<g transform="rotate(-4 145 179)">
      <rect x="17" y="146" width="256" height="65" rx="6" fill="#542d21"/>
      <rect x="17" y="142" width="256" height="65" rx="6" fill="#fff5d2" stroke="#602d20" stroke-width="3"/>
      <path d="M25 150H265V199H25Z" fill="none" stroke="#cc8953" stroke-width="1.5"/>
      ${couponLine('满一亿可用',37,154,1.48,'#a52923')}
    </g>` : `    <g transform="rotate(-5 146 192)" stroke-linejoin="round">
      <rect x="82" y="169" width="128" height="35" rx="4" fill="#582a24"/>
      <rect x="82" y="166" width="128" height="35" rx="4" fill="#fff5d2" stroke="#602d20" stroke-width="2"/>
      ${coupon ? couponLine('满一亿可用',88,173,.8,'#482922') : `<g data-title="进货价 ¥0" transform="translate(88 173)" stroke="#482922" stroke-width="2" fill="none">
        <path d="M2 1L5 4M1 9H5V16L1 19M5 16Q7 19 20 19M7 5H19M7 11H20M11 1V10L9 16M16 1V16"/>
        <path transform="translate(24 0)" d="M7 1L1 6M5 3V8M10 1V6Q10 7 12 7H18L19 5M10 5L18 2M4 16V10H16V16M10 13Q10 18 2 19M11 16L18 19"/>
        <path transform="translate(48 0)" d="M6 1L1 10M4 6V19M7 9L13 1L20 9M11 9V13Q11 17 8 19M16 9V19"/>
        <path stroke="#b73722" stroke-width="3" d="M77 1L84 10L91 1M77 10H91M77 14H91M84 10V20M106 1C96 1 96 20 106 20S116 1 106 1Z"/>
      </g>`}
    </g>
    <g data-reaction="me" transform="translate(211 78) rotate(-5)">
      <path d="M2 12Q2 1 14 1H128Q140 1 140 13V69Q140 80 128 80H13Q2 80 2 69V52L-14 49L2 38Z" fill="#fff7df" stroke="#472d27" stroke-width="3"/>
      ${coupon ? couponLine('我得先',26,7,1,'#482922') + couponLine('花一亿？',12,43,1,'#af3826') : `<g data-title="你掉的" transform="translate(26 7)" fill="none" stroke="#482922" stroke-width="2.5">
        <path d="M8 1L1 14M5 9V26M15 1L10 11M13 6H26L24 11M18 10V25H14M13 14L9 22M23 14L27 22"/>
        <path transform="translate(31 0)" d="M1 8H10M6 1V25H3M1 18L10 14M17 1V8M17 4H26M12 8H25V18H12ZM12 13H25M9 22H27M18 18V27"/>
        <path transform="translate(62 0)" d="M8 1L5 6M2 24V6H11V23H2M2 14H11M18 1L14 10M17 6H26L25 25H20M16 13L20 17"/>
      </g>
      <g data-title="你还卖？" transform="translate(15 43)" fill="none" stroke="#af3826" stroke-width="2.5">
        <path d="M8 1L1 14M5 9V26M15 1L10 11M13 6H26L24 11M18 10V25H14M13 14L9 22M23 14L27 22"/>
        <path transform="translate(31 0)" d="M3 2L6 6M2 12H6V22L2 25M6 22Q11 26 26 25M10 4H26M20 4L10 16M18 8V21M21 11L26 16"/>
        <path transform="translate(62 0)" d="M4 4H24M14 1V9M2 9H26L23 14M8 11L12 14M4 14L8 17M17 11Q17 24 3 26M1 19H27M15 20L25 26"/>
        <path d="M95 8C95 0 109 0 109 8Q109 11 105 13Q102 14 102 18M102 24V25" stroke-width="4"/>
      </g>`}
    </g>`}`);
  if(finePrint) {
    faces.excited=frontLayer(`
      <path data-face-role="brow" d="M114 72Q125 61 136 67M154 67Q165 61 176 72" fill="none" stroke="#343c35" stroke-width="3"/>
      <path data-face-role="eye" d="M115 92Q126 72 138 91M152 91Q164 72 175 92" fill="none" stroke="#343c35" stroke-width="4"/>`);
    finderArt.views.front.emotionMouths.excited=frontLayer(`
      <g data-reaction="grin">
        <path d="M122 113Q145 120 168 113Q146 156 122 113Z" fill="#862f2e" stroke="#532f26" stroke-width="2"/>
        <path d="M125 115Q145 121 165 115L160 122Q145 126 130 122Z" fill="#fff8d8"/>
      </g>`);
  }
  writeFileSync(art,JSON.stringify(finderArt));
  // The owner faces front throughout this shot. Keep the apron on the torso
  // layer so that the hands and the real held thermos pass in front of it.
  const owner = join(target,'library/figure/lin_b_draft/artwork.json');
  const artwork = JSON.parse(readFileSync(owner,'utf8'));
  const parts = artwork.views.front.parts;
  const cap = `<g data-role="shop-cap" stroke="#424e46" stroke-width="2">
    <path d="M93 50Q85 7 139 8Q189 2 194 50Z" fill="#fff0cb"/>
    <path d="M93 45Q148 31 194 45L202 59Q139 53 93 61Z" fill="#b83e29"/>
    <circle cx="146" cy="26" r="10" fill="#b83e29"/>
    <path d="M140 22L146 28L152 22M141 29H151M146 29V34" stroke="#fff0cb" fill="none"/></g>`;
  parts.head=parts.head.replace('</g></svg>',cap+'</g></svg>');
  const apron = `<path d="M114 165L126 163L137 211H151L165 161L177 166L169 215L174 285L190 364Q145 379 105 365L114 287L116 216Z" fill="#fff0cb" stroke="#424e46" stroke-width="3"/><path d="M120 298H174V338Q147 348 120 338Z" fill="#deb17b" stroke="#754939" stroke-width="3"/><rect x="116" y="228" width="56" height="37" rx="5" fill="#a43528"/><path d="M132 234L144 246L156 234M132 246H156M132 253H156M144 246V259" stroke="#fff0cb" stroke-width="4" fill="none"/>`;
  parts.torso = parts.torso.replace('</g></svg>',apron+'</g></svg>');
  writeFileSync(owner, JSON.stringify(artwork));
  if(cut==='--gift' || cut==='--pass') {
    const manifest=JSON.parse(readFileSync(join(src,'manifest.json'),'utf8'));
    manifest.provenance.artwork='Original coupon exchange insert with shop and finder cuffs.';
    writeFileSync(join(set,'manifest.json'),JSON.stringify(manifest,null,2));
    if(cut==='--pass') animateGift(src,set,manifest);
    else copyFileSync(join(src,'gift.svg'),join(set,'scene.svg'));
    return;
  }
  copyFileSync(join(src,'manifest.json'),join(set,'manifest.json'));
  const inventory = Array.from({length:12},(_,i)=>{
    const x=12+320*(i%6), y=60+514*Math.floor(i/6);
    return `<g transform="translate(${x} ${y}) scale(3.2)" stroke="#272331" stroke-width="6" stroke-linejoin="round">
      <path d="M69 49Q98 49 98 71T69 94" fill="none" stroke-width="12"/>
      <path d="M69 49Q98 49 98 71T69 94" fill="none" stroke="#d95d4f" stroke-width="5"/>
      <rect x="6" y="30" width="64" height="100" rx="12" fill="#277e83"/>
      <rect x="16" y="14" width="44" height="23" rx="5" fill="#d1e4df"/>
      <path d="M22 13V5H54V13Z" fill="#e5bd56"/>
      <path d="M12 57H64M12 78H64" stroke="#a6e7d9"/></g>`;
  }).join('');
  writeFileSync(join(set,'scene.svg'),readFileSync(join(src,'scene.svg'),'utf8').replace('<!-- inventory -->',inventory));
}

// The face layer uses strokes in figure space so the punchline needs no browser font.
function couponLine(text,x,y,scale,color) {
  const strokes={
    满:'M2 3L5 6M1 11L5 14M2 26L5 19M8 5H27M13 1V8M22 1V8M8 10H27M9 26V14H26V26H23M15 10V17L12 23M15 17L17 21M21 10V17L18 23M21 17L23 21',
    一:'M2 14H26',
    亿:'M9 1L2 14M6 9V26M12 5H24L12 21Q10 25 15 25H24L26 20',
    可:'M1 4H27M22 4V26H17M5 19V10H15V19H5',
    用:'M2 26Q5 22 5 14V3H24V26H20M5 10H24M5 17H24M14 4V25',
    我:'M3 5L13 2M1 10H26M9 5V26H5M2 20L14 15M16 1Q17 22 24 26L26 21M24 13Q21 20 13 24M21 3L25 6',
    得:'M8 1L2 7M9 8L1 17M6 13V26M12 3H24V11H12ZM12 7H24M11 15H26M10 19H27M22 16V26H18M13 21L16 24',
    先:'M7 3L3 11M6 7H24M14 1V14M2 14H26M10 14Q10 23 2 26M17 14V23Q17 25 20 25H25L26 21',
    花:'M1 6H27M9 2V9M19 2V9M11 11L2 20M7 16V26M16 11V23Q16 25 19 25H25L26 21M24 12L11 21',
    '？':'M3 8C3 0 19 0 19 8Q19 11 14 14Q11 15 11 18M11 24V26',
  };
  return `<g data-title="${text}" transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${[...text].map((c,i)=>`<path transform="translate(${30*i} 0)" d="${strokes[c]}"/>`).join('')}</g>`;
}
