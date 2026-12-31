import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,readFileSync,renameSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {repo,studyDestination,editDraft} from '../stage-study.mjs';
import {prepareResale} from '../comedy-study/resale.mjs';
import {installFoley} from '../comedy-study/foley.mjs';
import {cards} from './sets.mjs';

const root=studyDestination(process.argv[2]);
// Stage K's court, axial bar, tea and counter assets before installing the single new script.
execFileSync(process.execPath,[join(repo,'tools/club-study/prepare.mjs'),root,'--savor']);
prepareResale(repo,root,true,undefined,'--pass');
installFoley(root);
const episodes=join(root,'episodes');
unlinkSync(join(episodes,'club/episode.yml'));
rmdirSync(join(episodes,'club'));
renameSync(join(episodes,'resale'),join(episodes,'quota'));
copyFileSync(join(import.meta.dirname,'episode.yml'),join(episodes,'quota/episode.yml'));
const cfg=join(root,'anim.config.json');
const config=JSON.parse(readFileSync(cfg));
config.tts={...config.tts,speed:1};
config.render.concurrency=3;
writeFileSync(cfg,JSON.stringify(config,null,2));
const sets=join(root,'library/set');
// Keep the sign clear of the customer when he moves into the centre.
const counter=join(sets,'canteen_counter_m3/scene.svg');
editDraft(counter,[['<path d="M830 45','<g transform="translate(-650 0)"><path d="M830 45'],
  ['青云小卖部','青云球馆'],['今日供应','全场免费'],
  ['<circle cx="1134" cy="120" r="4" fill="#424e46" opacity="0.6"/>',
   '<circle cx="1134" cy="120" r="4" fill="#424e46" opacity="0.6"/></g>']]);
// Broaden the silhouette for dialogue without stretching the joint, eyes or mouth.
const path=join(root,'library/figure/athlete_a/artwork.json');
const figure=JSON.parse(readFileSync(path));
for(const view of Object.values(figure.views)){
  const head=view.parts.head;
  const face=head.split('<path d="').slice(0,3).join('<path d="').length;
  if(!head.endsWith('</g></svg>') || face>=head.length)throw Error('Unexpected athlete head');
  view.parts.head=head.slice(0,face)+'<g transform="translate(200 0) scale(1.45 1) translate(-200 0)">'+
    head.slice(face,-10)+'</g></g></svg>';
}
writeFileSync(path,JSON.stringify(figure));
editDraft(join(sets,'resale_stock/scene.svg'),[
  ['#a54130','#3f7fd0'],['#e1b682','#eaf5ff'],
  ['font-size="222" letter-spacing="15" fill="#b13a28">百元券','font-size="145" letter-spacing="4" fill="#b13a28">满200减100'],
]);
// The deposit is settled at checkout, not charged again on top of the coupon.
for(const id of ['tea_bill','tea_extra']){
  editDraft(join(sets,id,'scene.svg'),[['已扣款','已记账']]);
}
const thermos=readFileSync(join(root,'library/prop/thermos/art.svg'),'utf8');
for(const [name,svg] of Object.entries(cards(thermos))){
  const dest=join(sets,name);
  mkdirSync(dest);
  writeFileSync(join(dest,'scene.svg'),svg);
  const manifest=JSON.parse(readFileSync(join(sets,'tea_bill/manifest.json')));
  manifest.provenance.artwork='Original club counter chalkboard, portrait and combined bill.';
  writeFileSync(join(dest,'manifest.json'),JSON.stringify(manifest,null,2));
}
