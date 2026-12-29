import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function installCourt(root,flight=false,landing=false,follow=false){
  const lib=join(root,'library');
  function change(name,edit){
    const path=join(lib,name,'manifest.json');
    const data=JSON.parse(readFileSync(path,'utf8'));
    edit(data);
    writeFileSync(path,JSON.stringify(data,null,2));
  }
  change('set/badminton_hall',data=>{
    data.safeActorArea={x:200,y:100,width:1520,height:800};
    data.supports=data.supports.filter(s=>s.name!=='ready');
    data.supports[0].actorScale=.50;
  });
  change('prop/racket',data=>Object.assign(data.placement,{
    // The flight study waits for the cork to reach the central strings.
    aim:[100,37],body:flight ? [91,28,109,46] : [76,13,124,61],stageWidth:166,
  }));
  change('prop/shuttle',data=>{
    data.placement.stageWidth=flight?48:84;
    if(flight) data.placement.projectile.restitution=.125;
  });
  // Both players keep the side head and use the registered open stance.
  for(const id of ['athlete_a','returner']){
    const path=join(lib,'figure',id,'artwork.json');
    const figure=JSON.parse(readFileSync(path,'utf8'));
    const {side,front}=figure.views;
    for(const key of Object.keys(front.parts)) if(key!=='head') side.parts[key]=front.parts[key];
    side.hands=front.hands;
    writeFileSync(path,JSON.stringify(figure));
  }
  const scene=join(lib,'set/badminton_hall/scene.svg');
  let svg=readFileSync(scene,'utf8');
  if(landing){
    const left=svg.indexOf('<!-- club banner:'),right=svg.indexOf('<!-- lower wall:',left);
    if(left<0 || right<left) throw Error('Missing hall signs');
    svg=svg.slice(0,left)+'<!-- club banner: centred for the full rally -->'+svg.slice(right);
    // Lift the middle pendant clear of the new sign.
    const lamp='<g>\n      <rect x="877.5"';
    if(!svg.includes(lamp)) throw Error('Missing middle lamp');
    svg=svg.replace(lamp,'<g transform="translate(0 -128)">\n      <rect x="877.5"');
  }
  const a=svg.indexOf('<g id="net">'),b=svg.indexOf('<g id="furniture">',a);
  if(a<0||b<a)throw Error("Missing court layers");
  writeFileSync(scene,svg.slice(0,a)+`<g id="net" stroke="#35443e" stroke-width="3">
    <ellipse cx="956" cy="691" rx="59" ry="8" fill="#293a3840" stroke="none"/>
    <rect x="912" y="388" width="10" height="272" fill="#758a89"/>
    <path d="M917 388L1003 409V538L917 506Z" fill="#29454d" fill-opacity=".48"/>
    <path d="M941 394V515M964 400V523M985 405V531M917 421L1003 442M917 450L1003 474M917 480L1003 507" stroke-width="1.5"/>
    <path d="M917 388L1003 409" stroke="#fff8dc" stroke-width="10"/>
    <rect x="996" y="402" width="13" height="286" rx="4" fill="#f4b943"/>
    <path d="M978 691L985 679H1021L1029 691Z" fill="#4b5351"/>
  </g>`+svg.slice(b));
  const file=join(root,'episodes/club/episode.yml');
  const recovery=follow ? ", recover: true" : "";
  const script=readFileSync(file,'utf8').replace('  racket: {use: prop/racket}','  racket: {use: prop/racket}\n  spare: {use: prop/racket}');
  const start=script.indexOf('        entrance: background'),end=script.indexOf('  - id: giant_swing');
  if(start<0||end<start)throw Error("Missing opening exchange");
  const rest=script.slice(end)
    .replace("      - player: '{...action.raise_hand(player), mode: \"nonblock\"}…'", "      - player: '…'")
    .replace(/      - player: '\{camera.cut\(player, \{shot: "close", zoom: 4\}\).*?\n/,
      `      - player: '{camera.cut(player, {shot: "close", zoom: 2.15}), {...action.raise_hand(player), mode: "nonblock"}, {...emotion.excited(player), mode: "nonblock"}}……'\n`);
  const force=flight ? 4/3 : 1;
  writeFileSync(file,script.slice(0,start)+`        facing: right
    objects:
      shuttle: held-by(player)
      racket: held-by(player, left)
      spare: held-by(receiver, left)
    script:
      - player: '{sound.shuttle(shuttle)}{pose.orient(player, "left")}{pose.orient(receiver, "right")}'
      - player: '{...action.push(player, shuttle, ${force}, 0.29, {racket: racket, returnInFront: true${recovery}}), mode: "nonblock"}…'
      - receiver: '{...camera.punch_in(player, ${landing ? 1.06 : 1.45}), mode: "nonblock"}……'
      - player: '{...prop.release(player, shuttle), mode: "nonblock"}{...action.push(receiver, shuttle, ${force}, ${landing ? 0.27 : 0.265}, {racket: spare${recovery}}), mode: "nonblock"}…${landing ? '{...action.bow(player), mode: "nonblock"}' : ''}…'
      - receiver: '${landing ? '…{camera.cut(shuttle, {shot: "close", zoom: 3.5})}……' : '{camera.cut()}………'}'
`+rest);
}
