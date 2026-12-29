import {costume} from '../comedy-study/costume.mjs';
// Use the disposable study project, keeping installed sets intact.
import {cpSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {stageStudy} from '../stage-study.mjs';
import {pathToFileURL} from 'node:url';

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  installTea(stageStudy(process.argv[2],'tea'));

export function installTea(root) {
  cpSync(new URL('library',import.meta.url),join(root,'library'),{recursive:true});

  // The host and apprentice use the same rig, with distinct costume and age.
  const host=join(root,'library/figure/tea_host');
  cpSync(join(root,'library/figure/lin_b_draft'),host,{recursive:true});
  const artPath=join(host,'artwork.json');
  const art=JSON.parse(readFileSync(artPath,'utf8').replaceAll('#477c7b','#884f40').replaceAll('#355f63','#653832'));
  writeFileSync(artPath,JSON.stringify(costume(art,"master")));
  writeFileSync(join(host,'manifest.json'),JSON.stringify({notes:['Disposable older host costume derived from lin_b_draft.']}));

  // Reuse the drawn eyelids for the guest's eyes-closed nod.
  const guest=join(root,'library/figure/tea_visitor');
  cpSync(join(root,'library/figure/lin_b_draft'),guest,{recursive:true});
  const guestPath=join(guest,'artwork.json');
  const guestArt=JSON.parse(readFileSync(guestPath,'utf8'));
  for(const view of Object.values(guestArt.views)) view.expressions.relief=view.eyes.closed;
  writeFileSync(guestPath,JSON.stringify(guestArt));
  writeFileSync(join(guest,'manifest.json'),JSON.stringify({notes:['Tea guest closes eyes to acknowledge the host.']}));

  // A second print of the same receipt, now including the startled breath.
  const bill=join(root,'library/set/tea_bill');
  const extra=join(root,'library/set/tea_extra');
  cpSync(bill,extra,{recursive:true});
  const print=join(extra,'scene.svg');
  // Keep both charges and the total above mobile playback controls.
  const template=readFileSync(print,'utf8');
  const printed=template.replace(/<path d="M380 294[\s\S]*?(?=\n    <\/g>)/,`<path d="M380 424H1540M380 708H1540" stroke="#c19d72" stroke-width="8" stroke-dasharray="27 17"/>
        <g font-size="118">
          <text x="426" y="228">闻香 × 2</text><text x="1490" y="228" text-anchor="end">¥ 98</text>
          <text x="426" y="380" fill="#ad3824">倒吸凉气</text><text x="1490" y="380" text-anchor="end" fill="#ad3824">+ ¥ 49</text>
        </g>
        <g fill="#ad3824" font-size="155">
          <text x="420" y="610">已扣款</text><text x="1500" y="610" text-anchor="end">¥ 147</text>
        </g>
        <text x="960" y="893" text-anchor="middle" font-size="98" fill="#56654c">一 茶 一 会 · 账 单</text>`);
  if(printed===template) throw new Error('Missing tea receipt lines');
  writeFileSync(print,printed);
}
