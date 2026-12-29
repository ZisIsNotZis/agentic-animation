import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

function escape(value) {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

export function listeningPage(sheet) {
  const paths=new Set();
  const lines=sheet.trimEnd().split(/\r?\n/);
  const count=lines.pop()?.match(/^check: OK .+ \(\d+ scene\(s\), (\d+) spoken take\(s\)\)$/)?.[1];
  const cards=lines.filter(line=>line.startsWith('voice/')).map((line,i)=>{
    const [path,actor,words,...extra]=line.split('\t');
    if(!/^voice\/yaml-[\w.-]+\.wav$/.test(path)||paths.has(path)||!actor||extra.length)
      throw Error('Invalid recording row '+(i+1));
    paths.add(path);
    return `<article><b>${i+1}　${escape(actor)}</b><small>${path}</small>
<p>${escape(JSON.parse(words))}</p>
<audio controls preload="metadata" src="${path}"></audio><output></output></article>`;
  });
  if(!cards.length||cards.length!==Number(count)) throw Error('Need complete check --recording-sheet output with spoken takes');
  return `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>对白校听</title><style>
body{background:#f6f3eb;color:#172d32;font:16px/1.5 system-ui;max-width:42rem;margin:auto;padding:1rem}
header{position:sticky;top:0;background:#f6f3eb;padding:12px 0;z-index:1}
button{background:#135d57;color:white;font:inherit;border:0;border-radius:2rem;padding:.5rem 1rem;margin-right:1rem}
article{background:white;border-radius:1rem;padding:1rem;margin:.75rem 0;scroll-margin-top:6rem}
article.on{outline:3px solid #148479}b{color:#135d57}small{display:block;color:#546267;overflow-wrap:anywhere}
p{white-space:pre-wrap;font-size:1.28rem;overflow-wrap:anywhere;margin:.55rem 0}
audio{width:100%}output{color:#a5361b}
</style><h1>对白校听</h1>
按清单顺序听原声，核对角色、字句和停顿。重叠对白分开播放，成片节奏以预览为准。换录音后刷新，改稿后重新生成本页。
<header><button>从头连听</button>${cards.length} 段</header>
${cards.join('\n')}
<script>
const takes=[...document.querySelectorAll('audio')], button=document.querySelector('button');
let queue=null;
function stop(){
  queue=null;
  button.textContent='从头连听';
  takes.forEach(a=>a.pause());
}
function fail(a){
  a.nextElementSibling.textContent='找不到或无法播放，请核对文件和格式';
  if(queue===a) stop();
}
function play(a){
  if(!a) return stop();
  queue=a;
  button.textContent='停止连听';
  a.parentElement.scrollIntoView({block:'nearest'});
  a.currentTime=0;
  a.play().catch(()=>{if(queue===a) fail(a)});
}
button.onclick=()=>queue?stop():play(takes[0]);
takes.forEach((a,i)=>{
  if(a.error) fail(a);
  a.onerror=()=>fail(a);
  a.onplay=()=>{
    if(a.paused) return;
    if(queue!==a){queue=null;button.textContent='从头连听'}
    takes.forEach(other=>{if(other!==a)other.pause()});
    a.parentElement.classList.add('on');
  };
  a.onpause=()=>a.parentElement.classList.remove('on');
  a.onended=()=>{if(queue===a)play(takes[i+1])};
});
</script></html>`;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  process.stdout.write(listeningPage(readFileSync(0,'utf8')));
