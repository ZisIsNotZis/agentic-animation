// Inlined from G onward. A media element cannot be detached from its source
// node. A fresh native element lets viewers keep their earlier answers.
export function installAudioChoice(){
  const start=document.querySelector('#smoothStart');
  const reset=document.querySelector('#nativeReturn');
  const status=document.querySelector('#audioStatus');
  let ctx;
  const supported=typeof AudioContext==='function';
  start.hidden=!supported;
  if(!supported)status.textContent='请点视频播放。';
  function native(message){
    if(!ctx)return;
    const previous=video;
    const replacement=previous.cloneNode(false);
    previous.pause();
    replacement.volume=previous.volume;
    replacement.muted=previous.muted;
    previous.replaceWith(replacement);
    const old=ctx;
    ctx=undefined;
    old.close().catch(()=>{});
    video=replacement;
    video.onplaying=previous.onplaying;
    video.onended=previous.onended;
    for(const type of ['playing','seeking','volumechange','ratechange']){
      video.addEventListener(type,observePlayback);
    }
    video.addEventListener('pause',()=>{
      if(firstPass && !video.ended && video.currentTime>0)firstPass.add('暂停');
    });
    if(firstPass) firstPass.add('切回原生播放并重开本片');
    else revisits.add('切回原生播放');
    reset.hidden=true;
    start.hidden=true;
    status.textContent=message;
    video.focus();
  }
  reset.onclick=()=>native('已切回原生播放。请点视频重播这一支，之前的回答已保留。');
  start.onclick=async()=>{
    if(ctx || records.length || video.currentTime>0)return;
    start.hidden=true;
    try{
      ctx=new AudioContext();
      const active=ctx;
      active.createMediaElementSource(video).connect(active.destination);
      reset.hidden=false;
      status.textContent='已选 Web Audio，后续短片请点视频播放。';
      await Promise.all([active.resume(),video.play()]);
    }catch{
      const message='未能启用 Web Audio，请用视频控件播放。';
      if(ctx)native(message);
      else status.textContent=message;
    }
  };
  document.addEventListener('play',event=>{
    if(event.target!==video)return;
    start.hidden=true;
    if(ctx && ctx.state!=='running')ctx.resume().catch(()=>native('声音输出暂停，请用视频控件重播本片。'));
  },true);
}
