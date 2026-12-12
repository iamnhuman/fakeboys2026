// Run from project root. node tools/film.mjs renders the entire film.
// --part 1 3 5 re-renders selected chapters, --join remuxes the five cached cuts.
// --still 3 5.5 renders a single frame 5.5 seconds into chapter 3.
import { spawn, execFileSync } from 'node:child_process'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { Canvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { scenes } from '../src/show.js'
import { wordmark } from '../src/icons.js'
import { indexYear, num, pad, KEYS, TINTS, SHORT } from '../src/data.js'
import { randomSequence, clamp } from '../src/geometry.js'
import bass from '../src/bass.json' with { type: 'json' }
import posts from '../public/year.json' with { type: 'json' }

const dir = '.work/film'
const filename = 'FAKEBOYS-2026.mp4'
const w = 1920, h = 1080, fps = 60, seconds = 12, count = seconds * fps
const duration = seconds * scenes.length
const mono = '"IBM Plex Mono",monospace'
const sans = '"Manrope Variable",Arial,sans-serif'
const year = indexYear(posts)
const bars = KEYS.map(key => {
  const months = year.months.map(m => m.stats[key])
  const peak = Math.max(...months)
  return months.map(v => Math.max(2, Math.round(36*v/peak)))
})
const labels = ['Посты', 'Реакции', 'Медиа', 'Звёзды']
const rnd = randomSequence(21297)
const bands = Array.from({length:54}, () => [rnd(),rnd(),rnd()])
let level = 0
const beats = Array.from({length:fps * duration}, (_,i) => {
  const low = (bass[Math.floor(i*20/fps)] || 0)/255
  return level += (low**1.65 - level)*.42
})

async function assets(){
  globalThis.OffscreenCanvas = Canvas
  for(const lang of ['latin','cyrillic']){
    GlobalFonts.registerFromPath('node_modules/@fontsource-variable/manrope/files/manrope-'+lang+'-wght-normal.woff2', 'Manrope Variable')
    for(const weight of [400,500,600]){
      GlobalFonts.registerFromPath('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-'+lang+'-'+weight+'-normal.woff2', 'IBM Plex Mono')
    }
  }
  for(const weight of [400,500,600,700]){
    GlobalFonts.registerFromPath('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-'+weight+'-normal.woff2', 'Space Grotesk')
  }
  const svg = wordmark.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="960" height="148" ')
    .replace('currentColor','#f6f9ff').replace('var(--mint)','#6af1eb')
  const [logo,atlas,hand] = await Promise.all([
    loadImage(Buffer.from(svg)),loadImage('public/media/atlas.webp'),loadImage('public/media/hand.webp')
  ])
  return {logo,atlas,hand}
}

function overlay(ctx,logo,k,time){
  const [title,summary,tone] = scenes[k]
  const m = Math.floor(time)
  const gate = clamp(time/.53)
  if(gate<1){
    ctx.save()
    for(const [y,v,z] of bands){
      const amt = clamp((gate-v*.43)*1.78)
      ctx.fillStyle='#030509';ctx.globalAlpha=1-amt
      ctx.fillRect(0,y*h,w,2+z*h*.115)
      ctx.fillStyle=tone;ctx.globalAlpha=.44*(1-amt)
      ctx.fillRect(w*amt,y*h,w*.12*z,1)
    }
    ctx.restore()
  }
  const shade = ctx.createLinearGradient(0,0,0,145)
  shade.addColorStop(0,'#020306f2')
  shade.addColorStop(.49,'#020306b0')
  shade.addColorStop(1,'#02030600')
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,145)
  // Keep the chapter caption readable over bright wires and the moving photo atlas.
  ctx.save()
  ctx.scale(1,.4)
  const vignette=ctx.createRadialGradient(160,336,64,160,336,430)
  vignette.addColorStop(0,'#020509ed')
  vignette.addColorStop(.58,'#020509a0')
  vignette.addColorStop(1,'#02050900')
  ctx.fillStyle=vignette;ctx.fillRect(0,0,600,780)
  ctx.restore()
  ctx.drawImage(logo,57,36,240,37)
  ctx.fillStyle=tone;ctx.font='500 18px '+mono
  ctx.fillText(SHORT[m].toUpperCase()+' 26',516,61)
  for(const [j,key] of KEYS.entries()){
    const x=636+j*204
    ctx.fillStyle=TINTS[j]
    for(const [n,height] of bars[j].entries()){
      ctx.globalAlpha=n===m?1:.28
      ctx.fillRect(x+7*n,73-height,5,height)
    }
    ctx.globalAlpha=1
    ctx.font='500 19px '+mono
    ctx.fillText(num(year.months[m].stats[key]),x+94,73)
    ctx.fillStyle='#c6d2e3';ctx.font='400 14px '+mono
    ctx.fillText(labels[j],x+94,48)
  }
  const appear = 1-(1-clamp(time/.63))**3
  ctx.save()
  ctx.translate(60,112+18*(1-appear))
  ctx.globalAlpha=appear
  ctx.shadowColor='#02060a';ctx.shadowBlur=9
  ctx.fillStyle=tone;ctx.font='500 17px '+mono
  ctx.fillText(pad(k+1)+'/'+pad(scenes.length),0,31)
  ctx.font='700 44px '+sans;ctx.fillStyle='#f2f6ff';ctx.letterSpacing='-1.6px'
  ctx.fillText(title,68,40)
  ctx.letterSpacing='0px';ctx.font='400 16px '+mono;ctx.fillStyle='#d1dbe9'
  ctx.fillText(summary,0,73)
  ctx.restore()
  const segment = (w-120+8)/scenes.length
  for(let j=0;j<scenes.length;j++){
    const x=60+segment*j
    ctx.fillStyle='#cad4ec34';ctx.fillRect(x,h-37,segment-8,2)
    ctx.fillStyle=scenes[j][2];ctx.fillRect(x,h-37,(segment-8)*clamp(k+time/seconds-j),2)
  }
  if(k===scenes.length-1 && time>seconds-.75){
    const u=clamp((time-seconds+.75+1/fps)/.75)
    ctx.fillStyle='#030509';ctx.globalAlpha=u*u*(3-2*u);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1
  }
}

async function chapter(k,media){
  const draw = scenes[k][3](year)
  const glass = (k===1||k===3) ? (await import('./cgl/index.mjs')).drawGlass : undefined
  const canvas = new Canvas(w,h)
  const ctx = canvas.getContext('2d',{alpha:false})
  // Skia builds a full mip pyramid for each scaled draw on a rotated WebP.
  // Slice each tile only once, keeping its original 1px bleed on all sides.
  const tiles=new Map()
  const blit=ctx.drawImage.bind(ctx)
  ctx.drawImage=(source,...args)=>{
    if(source!==media.atlas || args[2]!==78 || args[3]!==78) return blit(source,...args)
    const [x,y,,,dx,dy,dw,dh]=args
    const id=x+y*source.naturalWidth
    let tile=tiles.get(id)
    if(!tile){
      tile=new Canvas(80,80)
      tile.getContext('2d').drawImage(source,x-1,y-1,80,80,0,0,80,80)
      tiles.set(id,tile)
    }
    blit(tile,1,1,78,78,dx,dy,dw,dh)
  }
  return i => {
    const time=i/fps
    ctx.fillStyle='#030509';ctx.fillRect(0,0,w,h)
    ctx.save()
    ctx.fillStyle='#637a9312'
    for(let j=-4;j<=4;j++){
      ctx.fillRect(w*(.5+j*.105),0,.65,h);ctx.fillRect(0,h*(.5+j*.105),w,.65)
    }
    draw(ctx,{w,h,t:time/seconds,time,bass:beats[k*count+i],px:0,py:0,mobile:false,safeTop:105,
      hand:media.hand,atlas:media.atlas,glass,captionY:h*.912})
    ctx.restore()
    overlay(ctx,media.logo,k,time)
    return canvas
  }
}

async function render(k,media){
  const frame = await chapter(k,media)
  const start = performance.now()
  const path=dir+'/'+pad(k+1)
  const temporary=path+'.'+process.pid+'.part.mp4'
  const encoder=spawn('ffmpeg',[
    '-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size',w+'x'+h,
    '-framerate',String(fps),'-i','pipe:0','-filter_threads','2',
    '-vf','scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709',
    '-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast',
    '-threads','4','-crf','16','-g',String(fps*2),temporary
  ],{stdio:['pipe','ignore','inherit']})
  const completed = once(encoder,'close')
  try{
    for(let i=0;i<count;i++){
      const bytes=frame(i).data()
      if(!encoder.stdin.write(bytes)) await once(encoder.stdin,'drain')
      if(i===4 || (i+1)%120===0) console.log(k+1,i+1+'/'+count,((performance.now()-start)/1000).toFixed(1)+' s')
    }
  }finally{
    encoder.stdin.end()
  }
  const [code] = await completed
  if(code) throw Error('ffmpeg failed on chapter '+(k+1))
  await rename(temporary,path+'.mp4')
}

async function join(){
  const list=dir+'/cuts.txt'
  await writeFile(list,scenes.map((_,i)=>"file '"+pad(i+1)+".mp4'\n").join(''))
  const chapters=dir+'/chapters.ffmeta'
  const entries=scenes.map(([name],i)=>[
    '[CHAPTER]','TIMEBASE=1/1000','START='+i*seconds*1000,
    'END='+(i+1)*seconds*1000,'title='+name
  ].join('\n'))
  await writeFile(chapters,';FFMETADATA1\n'+entries.join('\n')+'\n')
  execFileSync('ffmpeg',[
    '-loglevel','error','-y','-f','concat','-safe','0','-i',list,'-i','public/media/fb1.mp3',
    '-f','ffmetadata','-i',chapters,'-map_chapters','2',
    '-map','0:v:0','-map','1:a:0','-t',String(duration),'-c:v','copy','-c:a','aac','-b:a','192k',
    '-af','afade=t=out:st='+(duration-2)+':d=2','-metadata','title=FAKEBOYS/1 — Итоги 2026',
    '-movflags','+faststart',dir+'/'+filename
  ],{stdio:'inherit'})
  await rename(dir+'/'+filename,filename)
}

const [action,...args] = process.argv.slice(2)
await mkdir(dir,{recursive:true})
if(action==='--join') await join()
else{
  const media=await assets()
  if(action==='--still'){
    const [n,s]=args.map(Number)
    const frame=await chapter(n-1,media)
    await writeFile(dir+'/still-'+n+'-'+s+'.png',await frame(Math.floor(s*fps)).encode('png'))
  }else{
    if(action && (action!=='--part'||!args.length)) throw Error('Use --part 1 2 ... | --join | --still 3 5')
    const tasks=action ? args.map(a=>Number(a)-1) : scenes.map((_,i)=>i)
    for(const k of tasks) await render(k,media)
    if(!action) await join()
  }
}
