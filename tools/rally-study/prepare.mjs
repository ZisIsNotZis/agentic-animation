// Use the disposable study project, keeping installed sets intact.
import {cpSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {stageStudy} from '../stage-study.mjs';
import {pathToFileURL} from 'node:url';

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  installRally(stageStudy(process.argv[2],'rally'));

export function installRally(root) {
  const set=join(root,'library/set/badminton_hall');
  const path=join(set,'manifest.json');
  const data=JSON.parse(readFileSync(path,'utf8'));
  data.safeActorArea={x:676,y:200,width:944,height:600};
  data.supports.push({name:"ready",x:[480,1260],y:650,actorScale:.88,paint:"ready_line"});
  writeFileSync(path,JSON.stringify(data,null,2));
  const scene=join(set,'scene.svg');
  writeFileSync(scene,readFileSync(scene,'utf8').replace('<path id="court_floor_surface"',`<path id="ready_line" data-support-top="650" d="M480 650H1260" stroke="#fcf5dd" stroke-width="3" opacity=".7"/>
      <path id="court_floor_surface"`));
  // Use a low practice net so the far player's forearm clears the top tape.
  const svg=readFileSync(scene,'utf8');
  const net=svg.indexOf('<g id="net">'), end=svg.lastIndexOf('</g>',svg.indexOf('<g id="furniture">'));
  if(net<0 || end<=net) throw new Error('Check court layer boundaries');
  writeFileSync(scene,svg.slice(0,net)+svg.slice(net,end).replace('<g id="net">','<g id="net"><g transform="translate(0 248) scale(1 .6)">')+'</g>'+svg.slice(end));
  const receiver=join(root,'library/figure/returner');
  cpSync(join(root,'library/figure/athlete_a'),receiver,{recursive:true});
  const art=join(receiver,'artwork.json');
  const figure=JSON.parse(readFileSync(art,'utf8').replaceAll('#3f7fd0','#b34631'));
  for(const view of Object.values(figure.views)) {
    for(const key of Object.keys(view.hands.r))
      view.hands.r[key]=view.hands.r[key].replaceAll('#dda87a','#943e2f').replaceAll('#a3703f','#4b2528');
  }
  // The seam stays on the wrist in every hand shape, including rest.
  const glove=figure.views.front.hands.r;
  for(const key of Object.keys(glove)){
    glove[key]=glove[key].replace('</g></g></svg>',`
      <g data-role="glove-cuff" stroke="#50252a" stroke-width="1.2">
        <rect x="-13" y="-12" width="26" height="12" rx="3" fill="#aa4538"/>
        <path d="M-11 -8H11" stroke="#ffcd91" stroke-width="2"/>
      </g></g></g></svg>`);
  }
  writeFileSync(art,JSON.stringify(figure));
  writeFileSync(join(receiver,'manifest.json'),JSON.stringify({notes:['Receiver colour study based on athlete_a. Same joints and painted contours.']}));

  // The server's profile has a frontal skeleton. An open stance lets the
  // shoulders, hands and grip use the original matching frontal ink while
  // the profile head still watches the returner.
  const server=join(root,'library/figure/athlete_a/artwork.json');
  const player=JSON.parse(readFileSync(server,'utf8'));
  const {front,side}=player.views;
  for(const key of ['torso','arm_u_l','arm_u_r','arm_l_l','arm_l_r','hand_l','hand_r'])
    side.parts[key]=front.parts[key];
  side.hands=front.hands;
  writeFileSync(server,JSON.stringify(player));
  const racket=join(root,'library/prop/racket/manifest.json');
  const gear=JSON.parse(readFileSync(racket,'utf8'));
  gear.placement.stageWidth=216;
  writeFileSync(racket,JSON.stringify(gear,null,2));

  // A return must meet the cork. The full skirt still participates in pickup.
  const shuttle=join(root,'library/prop/shuttle/manifest.json');
  const bird=JSON.parse(readFileSync(shuttle,'utf8'));
  bird.placement.projectile.strikeBody=[84,111,116,145];
  writeFileSync(shuttle,JSON.stringify(bird,null,2));
}
