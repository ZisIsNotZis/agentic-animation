// Use the disposable study project, keeping the installed set intact.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {stageStudy} from '../stage-study.mjs';
import {pathToFileURL} from 'node:url';

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  installBar(stageStudy(process.argv[2],'bar'));

export function installBar(root,{axial=false}={}) {
  const set=join(root,'library/set/outdoor_bar');
  const field=readFileSync(join(set,'scene.svg'),'utf8').split('<!-- the standing datum')[0];
  if(axial) {
    // The camera looks down the rail. The gymnast's existing profile plane is
    // now the plane of rotation; the two uprights sit at slightly different
    // apparent depths and the rail is seen as its round end, not as a span.
    writeFileSync(join(set,'scene.svg'),field+`
      <path id="standing" data-support-top="918" d="M140 918H1780" stroke="#f6deb0" stroke-width="5"/>
    </g>
    <g id="apparatus" stroke="#424e46" stroke-width="4">
      <path d="M810 966L1088 594H1432L1710 966Z" fill="#477c7b"/>
      <path d="M1090 594H1430L1688 942H832Z" fill="#80b4a2" stroke="#d8dec0" stroke-width="4"/>
      <path d="M1100 918L1248 529H1272L1420 918H1390L1260 570L1130 918Z" fill="#b96247"/>
      <path d="M1120 900L1258 540L1400 900" fill="none" stroke="#f6c27e" stroke-width="6"/>
      <path d="M1084 900H1146V918H1084ZM1374 900H1436V918H1374Z" fill="#565850"/>
      <path d="M1258 529L1020 918M1262 529L1500 918" stroke="#7c7764" stroke-width="3"/>
      <path id="rail" data-support-top="529" d="M1260 529V529" stroke-width="16"/>
      <circle cx="1260" cy="529" r="13" fill="#424e46" stroke="#eadcbb" stroke-width="5"/>
      <circle cx="1260" cy="529" r="4" fill="#b96a55" stroke="none"/>
    </g>
  </svg>`);
    writeFileSync(join(set,'manifest.json'),JSON.stringify({
      source:'scene.svg',coordinateSpace:'1920x1080',layers:['backdrop','ground','apparatus'],
      safeActorArea:{x:140,y:0,width:1640,height:1050},
      supports:[{name:'ground',x:[140,1780],y:918,actorScale:.58,paint:'standing'},
        {name:'bar',x:[1260,1260],y:529,paint:'rail',kind:'hanging',grip:{x:[1260,1260],y:529},rotationLimit:{forward:360,back:360}}],
      provenance:{artwork:'Axial end-on projection of the bar and its depth-aligned supports.'}
    },null,2));
  } else {
  const posts=[1040,1480].map(x=>`
    <g transform="translate(${x} 0)" stroke="#424e46" stroke-width="4">
      <path d="M0 555L-84 897M0 555L106 897" stroke-width="3"/>
      <rect x="-32" y="887" width="64" height="18" rx="5" fill="#706d61"/>
      <rect x="-12" y="508" width="24" height="383" rx="6" fill="#b96a55"/>
      <path d="M-5 518V882" stroke="#edb579"/>
      <rect x="-16" y="516" width="32" height="26" rx="4" fill="#eadcbb"/>
      <circle cy="529" r="5" fill="#424e46"/>
    </g>`).join('');
  writeFileSync(join(set,'scene.svg'),field+`
      <path id="standing" data-support-top="918" d="M140 918H1780" stroke="#f6deb0" stroke-width="5"/>
    </g>
    <g id="apparatus" stroke="#424e46" stroke-width="4">
      <path d="M1040 894H1480L1690 960H1250Z" fill="#565850" stroke="none" opacity=".22"/>
      <path d="M932 852H1610L1716 942H926Z" fill="#80b4a2"/>
      <path d="M926 942H1716V966H926Z" fill="#477c7b"/>
      <path d="M951 866H1609L1674 928H950Z" fill="none" stroke="#d8dec0" stroke-width="3"/>
      <path id="rail" data-support-top="529" d="M1040 529H1480" stroke-width="16"/>
      <path d="M1040 527H1480" stroke="#ebd7ae" stroke-width="6"/>
      ${posts}
    </g>
  </svg>`);
  writeFileSync(join(set,'manifest.json'),JSON.stringify({
    source:'scene.svg',coordinateSpace:'1920x1080',layers:['backdrop','ground','apparatus'],
    safeActorArea:{x:140,y:0,width:1640,height:1050},
    supports:[{name:'ground',x:[140,1780],y:918,actorScale:.58,paint:'standing'},
      {name:'bar',x:[1040,1480],y:529,paint:'rail',kind:'hanging',grip:{x:[1040,1480],y:529},rotationLimit:{forward:360,back:360}}],
    provenance:{artwork:'Study using the repository outdoor_bar field with a new mat and apparatus.'}
  },null,2));
  }

  // Re-register the two drawn side arms to one projected chain. Keep the
  // painted shoulder, elbow and palm centres coincident with the IK anchors.
  const path=join(root,'library/figure/gymnast_b/artwork.json');
  const art=JSON.parse(readFileSync(path,'utf8'));
  const side=art.views.side;
  side.parts.torso=side.parts.torso.replaceAll('#d6cbb7','#673563').replaceAll('#f2ece0','#ac7199');
  for (const [s,x,dx] of [['l',195.88,-2.6],['r',211.12,2.6]]) {
    const shear=(10-dx)/80;
    const register=svg=>svg.replace(/^(<svg[^>]*>)(.*)<\/svg>$/s,
      `$1<g transform="matrix(1 0 ${shear} 1 ${200-x-208*shear} 0)">$2</g></svg>`);
    for(const k of ['arm_u','arm_l','hand']) side.parts[k+'_'+s]=register(side.parts[k+'_'+s]);
    for(const k of Object.keys(side.hands[s])) side.hands[s][k]=register(side.hands[s][k]);
    for(const [i,joint] of ['shoulder','elbow','hand'].entries())
      side.skeleton.joints[joint+'_'+s]=[200+10*i,208+80*i];
  }
  // Shade the far glove separately at the same registered palm.
  side.hands.l.fist=side.hands.l.fist.replace(/(<svg[^>]*>).*<\/svg>/s,`$1
    <g id="bar-knuckles" transform="translate(220 368)" stroke="#372f3c" stroke-width="2" stroke-linejoin="round">
      <path d="M-10 -17L-15 -3Q-19 14 -9 16H10Q17 16 16 4L10 -17Z" fill="#f6efe0"/>
      <path d="M-13 -7L11 -7L10 -14H-11Z" fill="#b78aa4"/>
      <path d="M-15 4Q-16 0 -9 2L12 4Q17 5 15 13Q13 18 8 16Q4 19 0 17Q-4 19 -8 16Q-16 17 -15 4Z" fill="#fff9ec"/>
      <path d="M-8 16L-9 8M0 17L-1 8M8 16V9" stroke="#897963" stroke-width="1.7"/>
      <path d="M-14 -4Q-21 1 -15 8L-4 10Q2 9 0 4L-8 0" fill="#e6d8bc"/>
    </g></svg>`);
  side.hands.r.fist=side.hands.l.fist.replaceAll('#fff9ec','#d9cdb9').replaceAll('#f6efe0','#c8bda9');
  // Both knees in this right-facing profile bend toward the toes. Register
  // the pivots inside the painted joint discs, independent of the front view.
  for (const [s,x] of [["l",185],["r",207]]) {
    side.skeleton.joints["hip_"+s]=[x,338];
    side.skeleton.joints["knee_"+s]=[x+6,508];
    side.skeleton.joints["foot_"+s]=[x,658];
  }
  writeFileSync(path,JSON.stringify(art));

  // Only the spectator gets dizzy. Keep the two spirals in the eye layer so
  // the blink can hide the change from wide eyes to spinning pupils.
  const observer=join(root,'library/figure/athlete_a/artwork.json');
  const figure=JSON.parse(readFileSync(observer,'utf8'));
  const front=figure.views.front;
  const eyes=[185,215].map(x=>`
    <g transform="translate(${x} 104)" data-face-role="eye" data-style="spiral">
      <circle r="13" fill="#fff5dc" stroke="#382836" stroke-width="1.8"/>
      <path d="M0 0C0 -3 4 -3 4 0C4 6 -5 7 -6 0C-7 -10 8 -11 9 -1Q10 7 3 10" fill="none" stroke="#382836" stroke-width="2.6"/>
    </g>`).join('');
  front.expressions.confused=front.expressions.confused
    .replace(/<(?:path|ellipse) [^>]*data-face-role="eye"[^>]*\/>/g,'')
    .replace('</g></svg>',eyes+'</g></svg>');
  front.emotionMouths.confused=front.emotionMouths.confused.replace(/<path [^>]*\/>/,
    '<path d="M185 141Q190 131 195 139T205 138T215 141" fill="none" stroke="#602d33" stroke-width="3"/>');
  writeFileSync(observer,JSON.stringify(figure));
}
