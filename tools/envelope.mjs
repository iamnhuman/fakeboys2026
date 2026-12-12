// Pre-analyse the actual bass for file:// playback (no cross-origin audio graph).
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
const pcm=execFileSync('ffmpeg',['-v','error','-i','public/media/fb1.mp3','-af','lowpass=f=135','-ac','1','-ar','4000','-f','s16le','-'],{maxBuffer:2000000})
const levels=[]
for(let i=0;i+400<=pcm.length;i+=400){
  let power=0
  for(let s=i;s<i+400;s+=2)power+=(pcm.readInt16LE(s)/32768)**2
  levels.push(Math.sqrt(power/200))
}
const peak=levels.slice().sort((a,b)=>b-a)[Math.floor(levels.length*.98)]
writeFileSync('src/bass.json',JSON.stringify(levels.map(v=>Math.min(255,Math.round(v/peak*255)))))
