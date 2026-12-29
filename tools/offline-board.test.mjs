import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack } from './offline-board.mjs';

test('offline board verifies films before embedding media and escaped notes', () => {
  const files = {'a.mp4':'abc','a.jpg':'jpeg','note.md':'<unsafe>',
    SHA256SUMS:'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  a.mp4'};
  const build = () => pack('<style></style><video poster="a.jpg" src="a.mp4"></video><a href="note.md"></a></html>',
    path => Buffer.from(files[path]));
  assert.match(build(), /video\/mp4;base64,YWJj/);
  assert.match(build(), /image\/jpeg;base64,/);
  assert.match(build(), /&lt;unsafe&gt;/);
  files['a.mp4']='changed';
  assert.throws(build, /a.mp4/);
});

test('screening contains only the three selected verified cuts without introductions or posters',async()=>{
  const {screening}=await import('./offline-board.mjs');
  const hash='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const files={'a.mp4':'abc','b.mp4':'abc','c.mp4':'abc',SHA256SUMS:['a','b','c'].map(n=>hash+'  '+n+'.mp4').join('\n')};
  const source='<h1>spoiler</h1><video src="extra.mp4"></video><video data-screen="1" poster="spoiler.jpg" src="a.mp4"></video><video data-screen="2" src="b.mp4"></video><video data-screen="3" src="c.mp4"></video>';
  const make=s=>screening(s,p=>Buffer.from(files[p]));
  const page=make(source);
  assert.equal(page.match(/data:video\/mp4;base64,YWJj/g).length,3);
  assert.doesNotMatch(page,/spoiler|poster=|a\.mp4|b\.mp4/);
  assert.match(page,/ba7816bf8f01cfea/);
  assert.throws(()=>make(source.replace('screen="2"','screen="1"')));
  files['b.mp4']='wrong';
  assert.throws(()=>make(source),/b.mp4/);
});

test('the dashboard marks three current screening films in viewing order',async()=>{
  const {readFileSync}=await import('node:fs');
  const {screening}=await import('./offline-board.mjs');
  const paths=[];
  const page=screening(readFileSync(new URL('../dashboard.html',import.meta.url),'utf8'),path=>{
    if(path.endsWith('SHA256SUMS'))return Buffer.from('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  '+paths.at(-1).split('/').pop());
    paths.push(path);
    return Buffer.from('abc');
  });
  assert.equal(new Set(paths).size,3);
  const source=readFileSync(new URL('../dashboard.html',import.meta.url),'utf8');
  const trialPaths=[];
  const readTrial=path=>{
    if(path.endsWith('SHA256SUMS'))return Buffer.from('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  '+trialPaths.at(-1).split('/').pop());
    trialPaths.push(path);
    return Buffer.from('abc');
  };
  const trial=screening(source,readTrial,true);
  assert.equal(trial,page,'both groups should receive identical questions and layout');
  assert.equal(trialPaths.length,3);
  assert.equal(new Set([...paths,...trialPaths]).size,6);
  trialPaths.length=0;
  assert.equal(screening(source,readTrial,"C"),page);
  assert.equal(trialPaths[0],paths[0]);
  assert.match(trialPaths[1],/4f79680342e94f63\/coupon.mp4$/);
  assert.match(trialPaths[2],/\/club.mp4$/);
  assert.notEqual(trialPaths[2],paths[2]);
  assert.throws(()=>screening(source.replace('data-revision="3"',""),readTrial,"C"));
  assert.throws(()=>screening(source.replace('data-trial="1"','data-trial="2"'),readTrial,true));
  assert.throws(()=>screening(source.replace('data-trial="1"',''),readTrial,true));
  assert.throws(()=>screening(source.replace(/data-trial="1" data-src="[^"]+"/,'data-trial="1"'),readTrial,true));
  assert.equal(page.match(/<select id="continue[123]">/g)?.length,3);
  assert.doesNotMatch(page.split('<section hidden>')[0],/下一集/);
  assert.doesNotMatch(page,/FILMS|师父|现捡现卖|呼吸计费/);
  // Execute the same form transitions as the standalone page, without media playback.
  const {runInNewContext}=await import('node:vm');
  const elements=new Map(),listeners=new Map();
  function querySelector(selector){
    if(!elements.has(selector)) elements.set(selector,{
      querySelector:child=>querySelector(selector+' '+child),
      focus(){},pause(){},addEventListener(type,fn){listeners.set(type,fn)},scrollIntoView(){},style:{},dataset:{},
    });
    return elements.get(selector);
  }
  const context={document:{querySelector},window:{scrollTo(){}}};
  runInNewContext(page.split('<script>')[1].split('</script>')[0],
    context);
  for(const label of ['下一支','下一支','进入选答题']){
    const video=querySelector('video');
    const supported=label==='进入选答题';
    if(supported) video.getVideoPlaybackQuality=()=>({droppedVideoFrames:3,totalVideoFrames:228});
    video.onended();
    const index=runInNewContext('records.length',context);
    if(index===0) listeners.get('seeking')({type:'seeking'});
    if(index===1) listeners.get('playing')({type:'playing'});
    const initial=video.dataset.caveats;
    assert.match(initial,supported?/丢帧 3 \/ 228/:/丢帧统计不可用/);
    video.getVideoPlaybackQuality=()=>({droppedVideoFrames:0,totalVideoFrames:456});
    video.onended();
    assert.equal(video.dataset.caveats,initial);
    delete video.getVideoPlaybackQuality;
    assert.equal(querySelector('form button').textContent,label);
    querySelector('form').onsubmit({preventDefault(){}});
    const answer=runInNewContext('records.at(-1)',context);
    assert.equal(answer.revisit,['跳转','播放','未观察到回看操作'][index]);
    assert.equal(answer.caveats,initial);
  }
  assert.equal(querySelector('section').hidden,false);
  assert.match(page,/<form hidden>/);
  assert.doesNotMatch(page.split("<section hidden>")[0],/笑|反应|有意思/);
  assert.equal(page.match(/<select id="reaction[123]">/g)?.length,3);
  assert.equal(page.match(/<textarea .*id="moment[123]"/g)?.length,3);
  assert.doesNotMatch(page.split("<section hidden>")[0],/杯子|红衣人/);
  assert.match(page,/<section hidden>[\s\S]*谁捡[\s\S]*红衣人/);
});

test('the offline contact comparison embeds a verified JPEG without treating it as video',()=>{
  const read=path=>Buffer.from(path==='SHA256SUMS'
    ? 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  contact.jpg'
    : 'abc');
  assert.match(pack('<img src="contact.jpg">',read),/image\/jpeg;base64,YWJj/);
  assert.throws(()=>pack('<img src="changed.jpg">',read),/changed.jpg/);
});

test('the offline board embeds only the verified CPU reference archive from its hash directory',()=>{
  const hash='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const link='<a download="cpu-reference.zip" href="../agentic-animation-evidence/'+hash.slice(0,16)+'/cpu-reference.zip">核对包</a>';
  const read=path=>Buffer.from(path.endsWith('SHA256SUMS')?hash+'  cpu-reference.zip\n':'abc');
  assert.match(pack(link,read),/download="cpu-reference.zip" href="data:application\/zip;base64,YWJj"/);
  assert.throws(()=>pack(link.replace(hash.slice(0,16),'0'.repeat(16)),read));
  assert.throws(()=>pack(link,path=>path.endsWith('.zip')?Buffer.from('wrong'):read(path)));
  assert.throws(()=>pack(link.replaceAll('cpu-reference','other'),read));
});


test('D verifies four distinct sources and asks about previous exposure only after recall',async()=>{
  const {readFileSync}=await import('node:fs');
  const {createHash}=await import('node:crypto');
  const {screening}=await import('./offline-board.mjs');
  const src=readFileSync('dashboard.html','utf8');
  const paths=[];
  const read=p=>{
    if(p.endsWith('SHA256SUMS')){
      const last=paths.at(-1);
      return Buffer.from(createHash('sha256').update(last).digest('hex')+'  '+last.split('/').pop());
    }
    paths.push(p);
    return Buffer.from(p);
  };
  const newest=screening(src,read,'I');
  const j=screening(src,read,'J');
  assert.match(j,/看片记录-J\.txt/);
  assert.deepEqual(JSON.parse(j.match(/const films=(.+);/)[1]).map(f=>Buffer.from(f.src.split(',')[1],'base64').toString().split('/').at(-2)),
    ['266e6ca6a1f58450','163757b73b848eaf','da5b0cfe64fe69db','6a75300089708783']);
  const questions=page=>page.split('<section hidden>')[1].split('</section>')[0];
  assert.equal(questions(j),questions(newest));
  const k=screening(src,read,'K');
  assert.match(k,/看片记录-K\.txt/);
  assert.equal(questions(k),questions(j));
  const embedded=page=>JSON.parse(page.match(/const films=(.+);/)[1]);
  assert.deepEqual(embedded(k).slice(0,3),embedded(j).slice(0,3));
  assert.match(Buffer.from(embedded(k)[3].src.split(',')[1],'base64').toString(),/60ccc0ab13138041\/nap.mp4$/);
  assert.match(newest,/看片记录-I\.txt/);
  assert.match(newest,/id="smoothStart"/);
  assert.ok(newest.indexOf('id="register"')>newest.indexOf('<section hidden>'));
  assert.doesNotMatch(newest.split('<section hidden>')[0],/名册|批阅|俸禄/);
  assert.deepEqual(JSON.parse(newest.match(/const films=(.+);/)[1]).map(f=>Buffer.from(f.src.split(',')[1],'base64').toString().split('/').at(-2)),
    ['266e6ca6a1f58450','f7c6cb4e7402bcb5','3381b05e3eb08552','6a75300089708783']);
  const h=screening(src,read,'H');
  assert.doesNotMatch(h,/id="register"/);
  assert.match(h,/看片记录-H\.txt/);
  assert.match(h,/id="smoothStart"/);
  assert.throws(()=>screening(src.replace('data-edition-h="2"',''),read,'H'));
  assert.deepEqual(JSON.parse(h.match(/const films=(.+);/)[1]).map(f=>Buffer.from(f.src.split(',')[1],'base64').toString().split('/').at(-2)),
    ['266e6ca6a1f58450','f7c6cb4e7402bcb5','f8e15bae39da8051','0e702913b9cc02d5']);
  const g=screening(src,read,'G');
  assert.match(g,/id="smoothStart"/);
  assert.match(g,/createMediaElementSource/);
  assert.match(g,/切回原生播放/);
  assert.doesNotMatch(screening(src,read,'F'),/smoothStart|createMediaElementSource/);
  assert.match(g,/看片记录-G\.txt/);
  assert.throws(()=>screening(src.replace('data-edition-g="3"',''),read,'G'));
  assert.deepEqual(JSON.parse(g.match(/const films=(.+);/)[1]).map(film=>
    Buffer.from(film.src.split(',')[1],'base64').toString().split('/').at(-2)),
    ['266e6ca6a1f58450','bff9d3c94cc45905','5c5dd5619cf7abba','0e702913b9cc02d5']);
  for(const name of ['heard1','heard2','heard3','heard4','rally','gift']){
    assert.ok(g.indexOf('id="'+name+'"')>g.indexOf('<section hidden>'));
  }
  const f=screening(src,read,'F');
  assert.match(f,/看片记录-F\.txt/);
  assert.throws(()=>screening(src.replace('data-edition-f="3"',''),read,'F'));
  assert.deepEqual(JSON.parse(f.match(/const films=(.+);/)[1]).map(film=>
    Buffer.from(film.src.split(',')[1],'base64').toString().split('/').at(-2)),
    ['266e6ca6a1f58450','66c0d1dae6be4db9','fb306a3e832c7be6','0e702913b9cc02d5']);
  const e=screening(src,read,'E');
  const selected=JSON.parse(e.match(/const films=(.+);/)[1]);
  assert.deepEqual(selected.map(f=>Buffer.from(f.src.split(',')[1],'base64').toString().split('/').at(-2)),
    ['f1216838f6a9570e','13ee3b04cc92657c','54218f55bd026c36','cef5b3d7e45a0f05']);
  assert.match(e,/看片记录-E\.txt/);
  assert.throws(()=>screening(src.replace('data-edition-e="2"',''),read,'E'));
  const page=screening(src,read,'D');
  const films=JSON.parse(page.match(/const films=(.+);/)[1]);
  const sources=films.map(f=>Buffer.from(f.src.split(',')[1],'base64').toString());
  assert.deepEqual(sources.map(p=>p.split('/').at(-2)),['f1216838f6a9570e','4f79680342e94f63','84a888d1a879715b','cef5b3d7e45a0f05']);
  assert.equal(page.match(/data:video\/mp4/g)?.length,4);
  assert.doesNotMatch(page.split('<section hidden>')[0],/笑|看过|师父|账房|柜台|单杠|海报/);
  for(const id of ['reaction','moment','continue','prior']){
    for(let i=1;i<=4;i++) assert.ok(page.includes('id="'+id+i+'"'));
  }
  assert.match(page,/四支短片，共约 53 秒/);
  assert.throws(()=>screening(src.replace('data-current="4"',''),read,'D'));
  assert.throws(()=>screening(src.replace('data-current="2"','data-current="1"'),read,'D'));
  assert.throws(()=>screening(src.replace('data-current="3"','data-current="3" data-src="bad.mp4"'),p=>{
    if(p==='bad.mp4') throw Error('bad cut');
    return read(p);
  },'D'));
});

test('the standalone board can give a viewer a self-contained D page without the board',async()=>{
  const {readFileSync}=await import('node:fs');
  const {createHash}=await import('node:crypto');
  const {screening}=await import('./offline-board.mjs');
  const source=readFileSync('dashboard.html','utf8').replace(/href="[^"]+cpu-reference.zip"/g,'href="#cut"');
  let last;
  const read=path=>{
    if(path.endsWith('SHA256SUMS')) return Buffer.from(createHash('sha256').update(last).digest('hex')+'  '+last.split('/').pop());
    last=path;
    return Buffer.from(path);
  };
  const html=pack(source,read);
  const j=html.match(/download="screening-j.html" href="data:text\/html;base64,([^"]+)"/);
  assert.equal(Buffer.from(j[1],'base64').toString(),screening(source,read,'J'));
  const i=html.match(/download="screening-i.html" href="data:text\/html;base64,([^"]+)"/);
  assert.equal(Buffer.from(i[1],'base64').toString(),screening(source,read,'I'));
  const h=html.match(/download="screening-h.html" href="data:text\/html;base64,([^"]+)"/);
  assert.equal(Buffer.from(h[1],'base64').toString(),screening(source,read,'H'));
  const newest=html.match(/download="screening-g.html" href="data:text\/html;base64,([^"]+)"/);
  assert.equal(Buffer.from(newest[1],'base64').toString(),screening(source,read,'G'));
  const next=html.match(/download="screening-f.html" href="data:text\/html;base64,([^"]+)"/);
  assert.equal(Buffer.from(next[1],'base64').toString(),screening(source,read,'F'));
  const latest=html.match(/download="screening-e.html" href="data:text\/html;base64,([^"]+)"/);
  assert.ok(latest);
  assert.equal(Buffer.from(latest[1],'base64').toString(),screening(source,read,'E'));
  const link=html.match(/download="screening-d.html" href="data:text\/html;base64,([^"]+)"/);
  assert.ok(link);
  assert.equal(Buffer.from(link[1],'base64').toString(),screening(source,read,'D'));
});

test('the first screen leads to K before showing any story or production notes',()=>{
  const html=readFileSync('dashboard.html','utf8');
  const opening=html.split('<main>')[0];
  assert.match(opening,/id="entrance"/);
  assert.match(opening,/download="screening-k.html"/);
  assert.match(opening,/href="#cut"[^>]*>[^<]*剧透/);
  assert.doesNotMatch(opening,/师父|羽毛球|俸禄|保温杯|<video/);
  assert.equal(html.match(/download="screening-j.html"/g)?.length,1);
});

test('board reveals the selected player before playback and on stills',async()=>{
  const {runInNewContext}=await import('node:vm');
  const source=readFileSync('dashboard.html','utf8');
  const script=source.split('<script>').find(s=>s.includes('const originals=')).split('</script>')[0];
  const calls=[];
  const player={id:'handoff',pause(){},getAttribute:()=> 'original',
    scrollIntoView(options){calls.push(options.block)},
    play(){calls.push(this.currentTime);return Promise.resolve()}};
  const button={dataset:{film:'handoff',start:'0',src:'cut'},hasAttribute:k=>k==='data-still' && button.dataset.still!==undefined};
  const document={getElementById:()=>player,querySelector:()=>button,
    querySelectorAll:q=>q==='[data-film]'?[button]:q.startsWith('video')?[player]:[]};
  runInNewContext(script,{window:{addEventListener(){}},document});
  button.onclick();
  assert.deepEqual(calls,['nearest',0]);
  button.dataset.still='23';
  button.onclick();
  assert.deepEqual(calls,['nearest',0,'nearest']);
  assert.equal(player.currentTime,23.5/24);
});

test('switching films cannot scroll back to an interrupted player',async()=>{
  const {runInNewContext}=await import('node:vm');
  const script=readFileSync('dashboard.html','utf8').split('<script>').find(s=>s.includes('const originals=')).split('</script>')[0];
  const button={dataset:{film:'quiet'},hasAttribute:()=>false};
  let reject,focus;
  const player={pause(){},scrollIntoView(){},focus(o){focus=o??true},play(){return new Promise((_,fail)=>{reject=fail})}};
  const document={getElementById:()=>player,querySelectorAll:q=>q==='[data-film]'?[button]:[]};
  runInNewContext(script,{window:{addEventListener(){}},document});
  button.onclick();
  reject({name:'AbortError'});
  await Promise.resolve();
  assert.equal(focus,undefined);
  button.onclick();
  reject({name:'NotAllowedError'});
  await Promise.resolve();
  assert.equal(focus.preventScroll,true);
});
