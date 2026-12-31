// Coordinates are local to the 1920-wide inserts. The fingertip is the origin.
function sleeve(x,y,scale,red=false){
  return `<g transform="translate(${x} ${y}) scale(${scale} ${Math.abs(scale)})" stroke="#402738" stroke-width="11" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-380 -61L-268 -67Q-238 -84 -189 -70L-41 -37Q6 -29 0 0Q-6 24 -39 18L-143 -1Q-105 15 -126 53Q-117 88 -153 103Q-167 133 -206 127Q-256 128 -304 92L-380 102Z" fill="#f4c79c"/>
  <path d="M-144 0L-195 -9Q-224 10 -208 31L-130 53M-209 35Q-238 56 -218 75L-157 99M-220 76Q-248 92 -226 119" fill="none" stroke="#9a5646" stroke-width="8"/>
  <path d="M-1240 -165L-314 -126L-337 174L-1240 242Z" fill="${red?'#a94f50':'#477c7b'}"/>
  <path d="M-1240 105L-450 79L-511 42L-333 93L-337 174L-1240 242Z" fill="${red?'#873b46':'#355f63'}" stroke="none"/>
  <path d="M-398 -127L-421 175M-370 -126L-392 175" stroke="${red?'#edbb62':'#9bc9b8'}" stroke-width="14"/>
  </g>`;
}
export const wake=svg=>svg.replace('</svg>',`<g id="reach">${sleeve(948,743,.86)}</g></svg>`);

const leaf=(id,origin)=>`<g id="${id}"><g transform="translate(${origin} 0)">
<rect width="640" height="1080" fill="#853741" stroke="#331e35" stroke-width="20"/>
<path d="M160 0V1080M320 0V1080M480 0V1080" stroke="#502339" stroke-width="13"/>
<g transform="translate(${origin===320?475:165} 576)">
<circle r="97" fill="#c17b47" stroke="#542737" stroke-width="16"/>
<circle cy="97" r="88" fill="none" stroke="#ffc96d" stroke-width="29"/></g></g></g>`;

// The eyes stay behind both sliding doors. No speaking mouth in the dark.
const eyes=`<g id="page"><rect width="1920" height="1080" fill="#343454"/>
<rect x="320" width="1280" height="1080" fill="#210f22"/>
${[1,-1].map(direction=>`<g transform="translate(960 578) scale(${direction} 1)">
<path d="M14 2Q59 -91 169 -63Q165 69 21 42Z" fill="#fff6d8"/>
<ellipse cx="65" cy="4" rx="23" ry="34" fill="#25152b"/><circle cx="74" cy="-11" r="7" fill="#fff"/>
<path d="M15 -7L34 -66L145 -137L178 -119L120 -85L183 -93Q105 -31 15 -7" fill="#eee1c3"/>
<path d="M52 78L148 55L127 74Z" fill="#b27e74"/></g>`).join('')}</g>`;
export function reveal(door){
  const sign=door.slice(door.indexOf('<rect x="494"'),door.indexOf('<circle cx="795"'));
  if(!sign.trim().endsWith('</text>'))throw Error('Unexpected door sign');
  return door.slice(0,door.indexOf('<g id="page">'))+eyes+leaf('west',320)+leaf('east',960)+
    `<g id="sign">${sign}</g><g id="master">${sleeve(752,650,.84,true)}</g><g id="pupil">${sleeve(1168,647,-.84)}</g>`+
    door.slice(door.indexOf('<g id="drift">'));
}

const slide=[[0,0],[1.04,0],[1.16,28],[1.29,142],[1.4,186],[1.55,177],[4.02,177],[4.23,272],[4.35,255]];
export const gestures={
  wake_up:{reach:[[0,-980],[.78,-980],[1,-211],[1.11,0],[1.24,-88],[1.34,0],[1.43,-67],[1.54,0]]},
  impatient:{
    west:slide.map(([t,x])=>[t,-x]),east:slide,sign:[],
    master:[[0,-812],[.32,-250],[.59,-98],[.78,-185],[1,-56],[1.15,-62],[1.34,-812]],
    pupil:[[0,812],[.19,812],[.44,140],[.56,53],[.72,98],[.98,40],[1.13,68],[1.31,812]]
  }
};
