import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Reuse the static insert. Promote each painted group to its own layer,
// inheriting the pen and rotation that previously came from its ancestors.
export function animateGift(src,set,manifest){
  const artwork=readFileSync(join(src,'gift.svg'),'utf8');
  const [paperStart,offer,collect,paperEnd]=[[0,-310],[.32,0],[.78,0],[1.1,315]];
  const paper=[paperStart,offer,collect,paperEnd];
  const clerk=[paperStart,offer,[.59,0],[.84,-660]];
  const finder=[[.31,670],[.55,0],collect,paperEnd];
  const parts=[
    ['shadow',paper],['clerk-cuff',clerk],['finder-cuff',finder],
    ['ticket',paper],['clerk-thumb',clerk],['finder-thumb',finder],
  ];
  const pen=artwork.match(/<g id="stock" ([^>]+)>/)?.[1];
  const angle=artwork.match(/<g (transform="rotate[^"]+")>/)?.[1];
  const split=artwork.indexOf('  <g transform="rotate');
  if(!pen || !angle || split<0) throw Error('Missing gift insert frame');
  const layers=parts.map(([id,offsetX])=>({id,foreground:true,offsetX}));
  // Close the counter before the insert. Keep nested lettering groups intact.
  let svg=artwork.replace('<g '+angle+'>','</g>').replace(/<\/g>\s*<\/g>\s*<\/svg>\s*$/, '</svg>\n');
  for(const {id} of layers){
    const tag='<g id="'+id+'">';
    if(!svg.includes(tag)) throw Error('Missing gift insert group: '+id);
    svg=svg.replace(tag,'<g id="'+id+'" '+pen+' '+angle+'>');
  }
  manifest.layers.push(...layers);
  writeFileSync(join(set,'scene.svg'),svg);
  writeFileSync(join(set,'manifest.json'),JSON.stringify(manifest,null,2));
}

export function returnGift(root){
  const source=join(root,'library/set/resale_stock');
  const target=join(root,'library/set/resale_return');
  mkdirSync(target);
  const manifest=JSON.parse(readFileSync(join(source,'manifest.json'),'utf8'));
  const push=[[0,315],[.13,315],[.33,30],[.57,30],[.71,-345],[.82,-310]];
  const dodge=[[0,-115],[.12,0],[.17,0],[.31,-650],[.57,-650],[.69,-990]];
  for(const layer of manifest.layers){
    if(layer.offsetX) layer.offsetX=layer.id.startsWith('clerk-')?dodge:push;
  }
  const svg=readFileSync(join(source,'scene.svg'),'utf8')
    .replace(/<path d="M606 475[^]*?<\/g>/, `<text x="960" y="607" text-anchor="middle" font-family="'Noto Sans CJK SC',sans-serif" font-weight="900" font-size="168" fill="#b13a28" stroke="none">满一亿可用</text>`)
    .replace('M2040 659L1704 611L1664 904L2055 982Z','M2420 712L1704 611L1664 904L2435 1058Z');
  writeFileSync(join(target,'scene.svg'),svg);
  writeFileSync(join(target,'manifest.json'),JSON.stringify(manifest,null,2));
}

// A comic insert. Portraits use the staged wardrobe and face layers, so
// the giver and receiver stay recognizable without names on the coupon.
export function pairGift(root){
  const set=join(root,'library/set/resale_stock');
  const portrait=(id,x,direction)=>{
    const view=JSON.parse(readFileSync(join(root,'library/figure',id,'artwork.json'),'utf8')).views.front;
    const gaze=view.expressions.calm.replace(/<(ellipse|circle) cx="(\d+)" cy="(\d+)"/g,
      (_,tag,cx,cy)=>`<${tag} cx="${Number(cx)+direction*2}" cy="${Number(cy)+1}"`);
    const parts=['arm_u_l','arm_u_r','torso','head'].map(key=>view.parts[key]);
    parts.push(gaze,view.emotionMouths[direction===1?'relief':'calm']);
    return `<g data-portrait="${id}" stroke="none" transform="translate(${x} -74) scale(2.45) translate(-196 0)">${parts.map(part=>part.replace(/^<svg[^>]*>|<\/svg>$/g,'')).join('')}</g>`;
  };
  const manifest=JSON.parse(readFileSync(join(set,'manifest.json'),'utf8'));
  const motion=manifest.layers.filter(layer=>layer.offsetX);
  if(motion.length!==6) throw Error('Expected six exchange layers');
  for(const layer of motion){
    if(layer.id.startsWith('finder-')) layer.offsetX[0][1]=780;
    if(layer.id.startsWith('clerk-')) layer.offsetX.at(-1)[1]=-780;
  }
  const panels=`
    <path d="M-20 -20H580L360 1100H-20Z" fill="#9dc8b9"/>
    <path d="M1940 -20H1340L1560 1100H1940Z" fill="#edb28a"/>
    ${portrait('lin_b_draft',246,1)}
    ${portrait('finder',1674,-1)}
    <path d="M-20 558H1940V1100H-20Z" fill="#c08e69"/>
    <path d="M0 802H1920M0 1020H1920" stroke="#996443" stroke-width="6"/>`;
  const svg=readFileSync(join(set,'scene.svg'),'utf8')
    .replace('  </g>',panels+'</g>')
    .replaceAll('transform="rotate(-5 960 540)"','transform="translate(192 322) scale(.8) rotate(-5 960 540)"')
    .replace('M-120 295L204 350L158 663L-120 641Z','M-420 244L204 350L158 663L-420 617Z')
    .replace('M2040 659L1704 611L1664 904L2055 982Z','M2340 701L1704 611L1664 904L2355 1042Z');
  if(!svg.includes('data-portrait="finder"')||!svg.includes('scale(.8) rotate')) throw Error('Gift artwork changed');
  writeFileSync(join(set,'scene.svg'),svg);
  writeFileSync(join(set,'manifest.json'),JSON.stringify(manifest,null,2));
}
