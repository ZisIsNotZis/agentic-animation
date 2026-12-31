import {cpSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {matronHead} from './matron.mjs';

export function installSupervisor(library,{matron,silver=false}){
  const write=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2));
  const boss=join(library,'figure/supervisor');
  cpSync(join(library,'figure/lin_b_draft'),boss,{recursive:true});
  write(join(boss,'manifest.json'),{notes:['Disposable supervisor costume on the repository lin_b_draft rig.']});
  const art=join(boss,'artwork.json');
  const figure=JSON.parse(readFileSync(art,'utf8').replaceAll('#477c7b','#873b46')
    .replaceAll('#355f63','#52293b').replaceAll('#587f7a','#a94f50').replaceAll('#648f82','#b34947'));
  const front=figure.views.front;
  front.parts.head=front.parts.head.replace('</g></svg>',`
    <g stroke="#3e2631" stroke-width="2">
      <path d="M98 51L105 7L120 16L144 1L168 16L185 7L191 51Z" fill="#482e42"/>
      <path d="M97 46Q142 30 192 46L193 59Q144 44 97 59Z" fill="#dba553"/>
      <path d="M145 16L158 38L145 53L132 38Z" fill="#f9d877"/>
      <circle cx="145" cy="36" r="6" fill="#bf3542"/>
      <path d="M100 56L93 99M188 55L194 99" stroke="#edbb62" stroke-width="4"/>
      <circle cx="93" cy="104" r="5" fill="#b93540"/><circle cx="194" cy="104" r="5" fill="#b93540"/>
    </g></g></svg>`);
  if(silver){
    front.parts.head=front.parts.head.replaceAll('#344545','#f1e7ce').replace('</g></svg>',`
      <g id="silver-beard" stroke-linejoin="round">
        <path d="M114 106Q119 123 135 132L146 136L158 132Q175 123 182 105L179 131L172 128Q175 152 160 167L159 159Q154 176 142 184L145 174Q130 166 124 144L121 148Z"
          fill="#efe4c8" stroke="#48473e" stroke-width="2"/>
        <path d="M129 137Q132 152 142 162M149 144Q153 155 148 169M162 137L161 148"
          fill="none" stroke="#bca987" stroke-width="2"/>
        <path d="M122 119L126 125M171 122L176 114" stroke="#fff9df" stroke-width="3"/>
      </g></g></svg>`);
  }
  if(matron) front.parts.head=matronHead;
  front.expressions.desperate=front.expressions.shock.replace('</g></svg>',`
    <path d="M110 65V84M116 65V76M122 64V73" stroke="#523c55" stroke-width="3"/>
    <path d="M179 77Q160 107 181 108Q198 107 179 77" fill="#90d4e0" stroke="#38303b" stroke-width="2"/>
  </g></svg>`);
  front.emotionMouths.desperate=front.emotionMouths.shock;
  write(art,figure);
  const prop=join(library,'prop/scroll');
  const scroll=JSON.parse(readFileSync(join(prop,'manifest.json')));
  scroll.placement.stageWidth=148;
  scroll.placement.grip={at:[150,52],radius:2,depth:"front"};
  write(join(prop,'manifest.json'),scroll);
}
