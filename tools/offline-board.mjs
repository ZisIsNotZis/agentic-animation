import {installAudioChoice} from './screening-audio.mjs';
import {editions} from './screening-editions.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function pack(html, read = readFileSync) {
  const notes = [];
  return html.replace(/(poster|src)="([^"]+)"/g, (_, attr, path) => {
    const bytes = read(path);
    const film = attr === 'src' && !path.endsWith('.jpg');
    if (attr === 'src') verifyMedia(path,bytes,read);
    return attr + '="data:' + (film ? 'video/mp4' : 'image/jpeg') + ';base64,' + bytes.toString('base64') + '"';
  }).replace(/href="([^"#]+)"/g, (_, path) => {
    const link=path.match(/^\.\.\/agentic-animation-evidence\/screening-([a-z])\.html$/);
    if (link && Object.hasOwn(editions,link[1].toUpperCase())) {
      const page=screening(html,read,link[1].toUpperCase());
      return 'href="data:text/html;base64,'+Buffer.from(page).toString('base64')+'"';
    }
    const archive = path.match(/^\.\.\/agentic-animation-evidence\/([a-f0-9]{16})\/cpu-reference\.zip$/);
    if (archive) {
      const bytes = read(path);
      if (!verifyMedia(path,bytes,read).startsWith(archive[1])) throw Error('Archive directory mismatch: ' + path);
      return 'href="data:application/zip;base64,' + bytes.toString('base64') + '"';
    }
    if (!/^[\w./-]+\.(md|yml)$/.test(path) || path.includes('..')) throw Error(path);
    const id = 'doc' + notes.length;
    notes.push('<aside id="' + id + '"><a href="#cut">返回放映页 ↑</a><h2>' +
      escape(basename(path)) + '</h2><pre>' + escape(read(path).toString()) + '</pre></aside>');
    return 'href="#' + id + '"';
  }).replace('</style>', 'aside{display:none}aside:target{display:block;padding:2em 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>')
    .replace('播放器读取本机仓库旁的证据目录，单独复制网页时可对照', '本页内嵌视频，离线也可查看')
    .replace('</html>', () => notes.join('') + '</html>');
}


function verifyMedia(path,bytes,read) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  const sums = read(join(dirname(path),'SHA256SUMS')).toString().split(/\r?\n/);
  if (!sums.includes(hash + '  ' + basename(path))) throw Error('Checksum mismatch for ' + path);
  return hash;
}

function viewingPage(films, current){
  const register=current==='I'||current==='J'||current==='K';
  const enhanced=current==='G'||current==='H'||register;
  let template=readFileSync(new URL('./screening.html',import.meta.url),'utf8');
  if(register) template=template.replace('<p>{{privacy}}','<label for="register">第四支 · 名册从谁手里到了谁手里？最后发生了什么，为什么？</label><textarea rows="2" id="register" maxlength="1000"></textarea><p>{{privacy}}');
  if(enhanced){
    template=template.replace('<form hidden>',`<div id="audioChoice">
<button id="smoothStart" type="button" hidden>用 Web Audio 开始放映</button>
<button id="nativeReturn" type="button" hidden>没声音？切回原生播放</button>
<p id="audioStatus" role="status">直接点视频即可播放。若设备播放卡顿，可在开场前选用 Web Audio。</p>
</div>
<form hidden>`)
      .replace("const video=document","let video=document")
      .replace("    step.textContent='已看完';","    document.querySelector('#audioChoice').hidden=true;\n    step.textContent='已看完';")
      .replace('showFilm();\n</script>',()=>`showFilm();
(${installAudioChoice.toString()})();
</script>`);
  }
  const ordinal='一二三四';
  const extra=current ? `document.addEventListener('visibilitychange',()=>{
  if(firstPass && document.hidden && !video.paused) firstPass.add('切到后台');
});
video.addEventListener('pause',()=>{
  if(firstPass && !video.ended && video.currentTime>0) firstPass.add('暂停');
});
` : '';
  return template
    .replace(/<!-- QUESTIONS -->([\s\S]*?)<!-- END QUESTIONS -->/,(_,block)=>films.map((_,i)=>{
      const n=ordinal[i];
      const prior=current ? `<label for="prior${i+1}">第${n}支 · 今天放映前看过这个故事吗？</label>
<select id="prior${i+1}"><option value="">跳过</option><option>第一次看</option><option>看过同一版</option><option>看过其他版本</option><option>记不清</option></select>
` : '';
      const hearing=enhanced ? `<label for="heard${i+1}">第${n}支 · 第一次播放时，你实际听到了声音吗？</label>
<select id="heard${i+1}"><option value="">跳过</option><option>全程能听到</option><option>只听到一部分</option><option>没听到</option><option>记不清</option></select>
` : '';
      return prior+hearing+block.replaceAll('{{index}}',String(i+1)).replaceAll('{{ordinal}}',n);
    }).join(''))
    .replace('<p>{{privacy}}',enhanced ? `<label for="gift">第二支 · 杯子之后，柜台上发生了什么？</label>
<textarea rows="2" id="gift" maxlength="1000"></textarea>
<label for="rally">第三支 · 开头两个人分别做了什么？最后球在哪里？</label>
<textarea rows="2" id="rally" maxlength="1000"></textarea>
<p>{{privacy}}` : '<p>{{privacy}}')
    .replaceAll('{{number}}',ordinal[films.length-1])
    .replace('{{seconds}}',register?'54':current?'53':'42')
    .replace('{{count}}',String(films.length))
    .replace('{{edition}}',current?'-'+current:'')
    .replace('{{privacy}}',current?'本次还会记录暂停、切到后台和播放结束时的播放器尺寸。':'')
    .replace('/*EXTRA_OBSERVERS*/',extra)
    .replace('/*EXTRA_EVENTS*/',current?"if(firstPass && document.hidden) firstPass.add('切到后台');\n  ":'')
    .replace('/*CONDITIONS*/',current?" + ' · 播放器 '+video.clientWidth+'×'+video.clientHeight+' CSS px'":'')
    .replace('video.dataset.caveats=(',enhanced ? "video.dataset.caveats=(document.querySelector('#nativeReturn').hidden?'原生播放':'Web Audio')+' · '+(" : 'video.dataset.caveats=(')
    .replace('/*FILMS*/[]',()=>JSON.stringify(films));
}

function currentFilms(html,read,edition){
  const entries=new Map();
  const players=['master-voice','handoff','club','payroll'];
  const attr=edition==='D'?'data-current':'data-edition-'+edition.toLowerCase();
  const selector=new RegExp('<(button|video)\\b[^>]*\\s'+attr+'="(\\d+)"[^>]*>','g');
  for(const [tag,kind,index] of html.matchAll(selector)){
    const i=Number(index)-1;
    const player=tag.match(kind==='video'?/\sid="([^"]+)"/:/\sdata-film="([^"]+)"/)?.[1];
    const path=tag.match(kind==='video'?/\ssrc="([^"]+)"/:/\sdata-src="([^"]+)"/)?.[1];
    if(!path || !player || player!==players[i] || entries.has(i))throw Error('Invalid screening '+edition+' selection '+index);
    const bytes=read(path);
    const hash=verifyMedia(path,bytes,read);
    entries.set(i,{hash,src:'data:video/mp4;base64,'+bytes.toString('base64')});
  }
  if(new Set([...entries.values()].map(f=>f.hash)).size!==players.length) throw Error('Expected four distinct screening '+edition+' films');
  return players.map((_,i)=>entries.get(i));
}

export function screening(html,read=readFileSync,trial=false) {
  if(Object.hasOwn(editions,trial))return viewingPage(currentFilms(html,read,trial),trial);
  const tags = [...html.matchAll(/<video\b[^>]*data-screen="(\d+)"[^>]*>/g)];
  if (tags.length!==3 || tags.map(tag=>tag[1]).join(',')!=='1,2,3') throw Error('Expected screening films 1, 2 and 3');
  const revised=trial==='C';
  const choices = revised ? [tags[0],...html.matchAll(/<button\b[^>]*data-revision="(\d+)"[^>]*>/g)] : trial ? [...html.matchAll(/<button\b[^>]*data-trial="(\d+)"[^>]*>/g)] : tags;
  if (choices.map(tag=>tag[1]).join(',')!=='1,2,3') throw Error('Expected trial cuts 1, 2 and 3');
  const films=choices.map(([tag],i)=>{
    const alternate=trial && !(revised && i===0);
    if(alternate) {
      const player=tags[i][0].match(/\sid="([^"]+)"/)?.[1];
      if(!player || tag.match(/\sdata-film="([^"]+)"/)?.[1]!==player) throw Error('Wrong player for trial cut '+(i+1));
    }
    const path=tag.match(alternate ? /\sdata-src="([^"]+)"/ : /\ssrc="([^"]+)"/)?.[1];
    if(!path) throw Error('Missing screening source');
    const bytes=read(path);
    const hash=verifyMedia(path,bytes,read);
    return {hash,src:'data:video/mp4;base64,'+bytes.toString('base64')};
  });
  return viewingPage(films,false);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html=readFileSync('dashboard.html','utf8');
  for(const [name,page] of [['screening',screening(html)],['screening-b',screening(html,readFileSync,true)],['screening-c',screening(html,readFileSync,'C')],...Object.keys(editions).map(id=>['screening-'+id.toLowerCase(),screening(html,readFileSync,id)]),['dashboard',pack(html)]]) {
    const target='../agentic-animation-evidence/'+name+'.html';
    const temp=target+'.'+process.pid;
    writeFileSync(temp,page);
    renameSync(temp,target);
  }
}
