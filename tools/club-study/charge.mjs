import {cpSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

/** Add the final pause-fee receipt to a prepared, disposable club draft. */
export function installCharge(root) {
  const episode=join(root,'episodes/club/episode.yml');
  let yaml=readFileSync(episode,'utf8');
  if(!/  - id: freeze\n[\s\S]*?location: meter/.test(yaml) || /  - id: pause_fee\n/.test(yaml))
    throw new Error('Expected the prepared club ending without an existing pause-fee scene');
  const location='  pause_fee: {use: set/tea_pause_fee}\n';
  if(!yaml.includes('  surcharge: {use: set/tea_extra}\n'))
    throw new Error('Missing prepared surcharge set');
  yaml=yaml.replace('  surcharge: {use: set/tea_extra}\n',match=>match+location);
  yaml=yaml.replace(/\s*$/, '\n')+`  - id: pause_fee
    location: pause_fee
    actors:
      player: {facing: audience}
    objects: {}
    script:
      - player: '{sound.till()}………'
`;

  const source=join(root,'library/set/tea_extra');
  const target=join(root,'library/set/tea_pause_fee');
  cpSync(source,target,{recursive:true});
  const artPath=join(target,'scene.svg');
  const art=readFileSync(artPath,'utf8');
  const revised=art
    .replace(/<g font-size="118">[\s\S]*?<\/g>/,`<g font-size="118">
        <text x="426" y="228">呼吸费</text><text x="1490" y="228" text-anchor="end">¥ 147</text>
        <text fill="#ad3824" x="426" y="380">暂停费</text><text x="1490" y="380" text-anchor="end">+ ¥ 49</text>
      </g>`)
    .replace(/<g fill="#ad3824" font-size="155">[\s\S]*?<\/g>/,`<g fill="#ad3824" font-size="155">
        <text x="420" y="610">已扣款</text><text x="1500" y="610" text-anchor="end">¥ 196</text>
      </g>`);
  if(revised===art || !revised.includes('暂停费') || !revised.includes('¥ 196'))
    throw new Error('Could not make the concise pause-fee receipt');
  writeFileSync(artPath,revised);
  writeFileSync(episode,yaml);
}

// Keep the two meter readings in the shot, outside the guest's cheeks.
export function installTrap(root,stung=false,takeaway=false) {
  const episode=join(root,'episodes/club/episode.yml');
  const yaml=readFileSync(episode,'utf8');
  const start=yaml.indexOf('  - id: pause_fee\n');
  if(start<0)throw Error('Expected pause fee ending');
  const card=(id,x,label,total)=>`<g id="${id}" transform="translate(${x} 114)" text-anchor="middle" font-weight="900" font-family="Noto Sans CJK SC,sans-serif">
    <rect x="1" y="3" width="111" height="95" rx="7" fill="#4f3024"/>
    <rect width="111" height="95" rx="7" fill="#fff3d4" stroke="#503320" stroke-width="2"/>
    <rect x="5" y="5" width="101" height="27" rx="4" fill="#9c3024"/>
    <text x="55" y="26" font-size="${label.length>4?17:20}" fill="#fff3d4">${label}</text>
    <text x="55" y="60" font-size="28" fill="#9c3024">+ ¥49</text>
    <text x="55" y="84" font-size="16" fill="#513228">${total ? '合计 ¥'+total : '已扣款'}</text>
  </g>`;
  const room=join(root,'library/set/tea_room');
  for(const resume of (stung?[false]:[false,true])){
    const target=join(root,'library/set',resume?'tea_resume':'tea_stopped');
    cpSync(room,target,{recursive:true});
    const manifest=join(target,'manifest.json'),scene=join(target,'scene.svg');
    const set=JSON.parse(readFileSync(manifest,'utf8'));
    const slide=dir=>({offsetX:[[0,dir*145],[.16,0]]});
    set.layers.push({id:'paused',foreground:true,...(resume?{}:slide(1))});
    if(resume)set.layers.push({id:'resumed',foreground:true,...slide(-1)});
    const overlay=card('paused',1307,takeaway?'空气打包费':'暂停费',resume?null:196)+(resume?card('resumed',1077,'恢复费',245):'');
    writeFileSync(scene,readFileSync(scene,'utf8').replace('</svg>',overlay+'</svg>'));
    writeFileSync(manifest,JSON.stringify(set,null,2));
  }
  const shot=(id,face)=>`  - id: ${id}
    location: ${id}
    actors:
      host: {lane: left, facing: player}
      player: {lane: right, facing: host}
    objects: {pot: held-by(host)}
    script:
      - player: '{camera.cut(player, {shot: "close", zoom: 3.4}), sound.till(), {...emotion.${face}(player), mode: "nonblock"}}`;
  if(stung){
    writeFileSync(episode,yaml.slice(0,start).replace('set/tea_pause_fee}', 'set/tea_stopped}')+
      shot('pause_fee','fearful')+`…'
      - player: '{...emotion.desperate(player), mode: "nonblock"}……'
`);
    return;
  }
  writeFileSync(episode,yaml.slice(0,start).replace('set/tea_pause_fee}', 'set/tea_stopped}\n  resume_fee: {use: set/tea_resume}')+
    shot('pause_fee','fearful')+`……'
      - player: '{sound.gasp(player), {...emotion.shocked(player), mode: "nonblock"}}…'
`+shot('resume_fee','desperate')+"………'\n");
}
