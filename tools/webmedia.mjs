// Re-encode the original posts into metadata-free portable assets for static hosts.
import {readFile,readdir,stat,mkdir,rename} from 'node:fs/promises'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import sharp from 'sharp'
const ffmpeg=promisify(execFile)
const folder=(await readdir('.')).filter(name=>name.startsWith('ChatExport_')).sort().at(-1)
const items=JSON.parse(await readFile('.work/archive.json','utf8')).flatMap(m=>m.attachments)
const output='public/media/posts'
await mkdir(output,{recursive:true})
let count=0
const jobs=items.map((a,i)=>({...a,i})).sort((a,b)=>b.duration-a.duration).values()
async function processAsset({media,file,i}){
  const input=join(folder,file)
  const audio=media==='audio'
  const img=media==='photo'||media==='sticker'
  const ext=img?'webp':audio?'mp3':'mp4'
  const target=join(output,i+'.'+ext)
  if(!process.argv.includes('--force') && (await stat(target).catch(()=>null))?.size>20)return
  if(img){
    await sharp(input).autoOrient().resize(1100,1100,{fit:'inside',withoutEnlargement:true})
      .webp({quality:80,effort:3}).toFile(target)
  }else{
    const tmp='.work/compress-'+i+'.'+ext
    const options=audio?['-map','0:a:0','-c:a','libmp3lame','-b:a','96k','-id3v2_version','0']:
      ['-map','0:v:0','-map','0:a:0?','-vf','scale=w=min(iw\\,616):h=min(ih\\,616):force_original_aspect_ratio=decrease:force_divisible_by=2:out_range=tv,setsar=1,format=yuv420p',
       '-fpsmax','25','-c:v','libx264','-threads','2','-preset','veryfast','-crf','25','-maxrate','440k','-bufsize','710k','-c:a','aac','-ac','2','-b:a','72k','-movflags','+faststart']
    await ffmpeg('ffmpeg',['-y','-v','error','-nostdin','-threads','2','-i',input,'-map_metadata','-1','-map_chapters','-1',...options,tmp],{maxBuffer:2000000})
    await rename(tmp,target)
  }
}
const selection=process.argv.find(a=>a.startsWith("--only="))?.slice(7).split(",").map(Number)
async function worker(){
  for(const job of jobs){
    if(selection&&!selection.includes(job.i))continue
    try{await processAsset(job)}
    catch(e){console.error(job.i,e.message.slice(-500));process.exitCode=1}
    if(++count%50===0)console.log(count,'out of',items.length)
  }
}
await Promise.all(Array.from({length:4},worker))
console.log('Completed',count)
