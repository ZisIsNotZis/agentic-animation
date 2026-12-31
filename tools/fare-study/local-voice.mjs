// Local WSL timing read. Never write over a recording.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';

export function readThrough(root,id,directed,verifyDirection,performance){
  const sheet=execFileSync('npm',['run','--silent','anim','--','--cwd',root,'check','episodes/'+id+'/episode.yml','--recording-sheet'],{encoding:'utf8'});
  if(directed)verifyDirection(sheet);
  const lines=sheet.trim().split(/\r?\n/).filter(line=>!line.startsWith("check: OK ")).map(line=>{
    const [name,role,json]=line.split('\t');
    const file=join(root,'episodes/'+id,name);
    if(!/^voice\/yaml-[\w.-]+\.wav$/.test(name)||existsSync(file))throw Error('Unsafe or existing recording '+file);
    const text=JSON.parse(json);
    const {pitch,rate}=performance(role,text);
    if(!pitch)throw Error(role);
    return {file,role,text,pitch,rate};
  });
  const data=Buffer.from(JSON.stringify(lines.map(({text,rate})=>({text,rate})))).toString('base64');
  const script=`
  $ErrorActionPreference='Stop'
  Add-Type -AssemblyName System.Speech
  $s=New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.SelectVoice('Microsoft Huihui Desktop')
  $lines=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${data}')) | ConvertFrom-Json
  foreach ($line in $lines) {
    $s.Rate=$line.rate
    $m=New-Object System.IO.MemoryStream
    $s.SetOutputToWaveStream($m)
    $s.Speak([string]$line.text)
    $s.SetOutputToNull()
    [Console]::WriteLine([Convert]::ToBase64String($m.ToArray()))
    $m.Dispose()
  }
  $s.Dispose()`;
  const wavs=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',
    Buffer.from(script,'utf16le').toString('base64')],{encoding:'utf8',maxBuffer:64*1024*1024}).trim().split(/\r?\n/);
  if(wavs.length!==lines.length)throw Error('Incomplete read');
  const trim='silenceremove=start_periods=1:start_threshold=-55dB:start_silence=';
  const raw=directed?mkdtempSync(join(tmpdir(),id+'-dry-')):null;
  try{
    lines.forEach(({file,pitch,text},i)=>{
      const tempo=/快醒|抓呀|开了！|来了！|我呀！/.test(text)?1.07:/轻点儿|饺子粥|熬粥|也有了/.test(text)?.9:1;
      const filters=[trim+'0.05','areverse',trim+'0.1','areverse'];
      if(!directed)filters.push(`rubberband=pitch=${pitch}:tempo=${tempo}`);
      filters.push('apad=pad_dur=0.12');
      execFileSync('ffmpeg',['-v','error','-n','-i','pipe:0','-af',filters.join(','),
        '-ac','1','-ar','44100','-c:a','pcm_s16le',raw?join(raw,basename(file)):file],
        {input:Buffer.from(wavs[i],'base64')});
    });
    if(raw){
      const roles=Object.fromEntries(lines.map(({file,role})=>[basename(file),role]));
      writeFileSync(join(raw,'roles.json'),JSON.stringify(roles));
      execFileSync('python3',[join(import.meta.dirname,'delivery.py'),raw,join(root,'episodes/'+id)],{stdio:'inherit'});
    }
  }finally{
    if(raw)rmSync(raw,{recursive:true,force:true});
  }
}
