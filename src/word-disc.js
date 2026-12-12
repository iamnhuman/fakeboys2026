import {SHORT,postsLabel} from './data.js'
import {TAU,clamp} from './geometry.js'
import {monthLens,presentLens} from './month-lens.js'

const {sin,cos,PI,min,max,pow}=Math
const sans='"Manrope Variable",sans-serif'
const mono='"IBM Plex Mono",monospace'
const north=-PI/2
const step=TAU/12
const palettes=[
  ['#5786ff','#57e6ff','#76ffe6','#9182ff'],
  ['#685dff','#ae86ff','#fed6ff','#42e2ff'],
  ['#6265ff','#cd72ff','#ff90b8','#ff805b'],
  ['#ff5584','#ff9763','#ffdb81','#60f9d2']
]
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const mix=(a,b,t)=>a+(b-a)*t

function spot(ctx,x,y,r,color){
  ctx.beginPath()
  ctx.arc(x,y,r,0,TAU)
  ctx.fillStyle=color
  ctx.fill()
}
function ring(ctx,r,color,width,from=0,to=TAU){
  ctx.beginPath()
  ctx.arc(0,0,r,from,to)
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.stroke()
}
function flare(ctx,x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color+'dc')
  g.addColorStop(.23,color+'52')
  g.addColorStop(1,color+'00')
  spot(ctx,x,y,r,g)
}

function spectrum(ctx,r,colors,angle){
  const dx=cos(angle)*r,dy=sin(angle)*r
  const g=ctx.createLinearGradient(-dx,-dy,dx,dy)
  for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i])
  return g
}

// A continuous interpolation of the 12 monthly samples, starting with January at noon.
// The in-between curves move independently, but their peaks follow the same data.
function contours(ctx,{radius:r,entry,prev,progress:q,time,bass,index}){
  const compact=r<190
  const count=compact?216:432
  const bands=compact?23:41
  const palette=palettes[index]
  const color=spectrum(ctx,r,palette,.62+.37*sin(.92*time))
  const sheen=spectrum(ctx,r,[palette[2],'#fff6fd',palette[0],palette[1]],-.9+.33*sin(time))
  const blend=smooth(q*8)
  const values=entry.byMonth.map((v,i)=>mix(prev.byMonth[i],v,blend)/6)
  const points=[]
  for(let j=0;j<count;j++){
    const m=j*12/count,i=Math.floor(m)
    const f=m-i,a=north+m*step
    const level=mix(values[i],values[(i+1)%12],.5-.5*cos(f*PI))
    const p=time*1.65+5*a
    const centre=.703+level*.082+.032*sin(p)+.016*cos(8*a-time*1.83)
    const spread=.046+.055*level+.021*cos(3*a-time*1.71)+.018*bass
    points.push({x:cos(a),y:sin(a),centre,spread,
      ax:sin(a*4+time*.83),ay:cos(a*4+time*.83),twist:cos(a*7-time*1.83)})
  }
  const strand=(u,width,tint,opacity)=>{
    const s=sin(u*4.8),c=cos(u*4.8)
    const fold=cos(u*3.8-time*.8)
    ctx.beginPath()
    for(let k=0;k<count;k++){
      const p=points[k]
      const wave=p.centre+u*p.spread+.043*(s*p.ay+c*p.ax)+.018*p.twist*fold
      // Compress only the tallest tips to preserve the separate calendar track.
      const d=r*(wave<.79?wave:.79+.078*Math.tanh((wave-.79)/.078))
      if(k===0)ctx.moveTo(p.x*d,p.y*d)
      else ctx.lineTo(p.x*d,p.y*d)
    }
    ctx.closePath()
    ctx.globalAlpha=opacity
    ctx.lineWidth=width
    ctx.strokeStyle=tint
    ctx.stroke()
  }
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  ctx.lineJoin='round'
  // Diffuse ribbons under individual hairlines keep the relief visible on small screens.
  for(let i=0;i<8;i++)strand(i/3.5-1,r*.043,color,.063)
  for(let i=0;i<bands;i++){
    const u=i*2/(bands-1)-1
    const rim=i===0||i===bands-1
    const light=pow(.5+.5*cos(u*7-time*2.4),4)
    strand(u,rim?1.35:max(.59,r*.0022),i===0?sheen:color,rim?.89:.26+.38*light)
  }
  ctx.restore()
}

// Each point is a publication on its actual calendar date. A halo picks out
// the source of the excerpt, and the diameter encodes its number of reactions.
function calendar(ctx,{radius:r,entry,example,index,time}){
  const colors=palettes[index],compact=r<202
  const fs=max(8,min(16,r*.043)),stroke=max(.65,r/320)
  const track=.895*r
  for(let m=0;m<12;m++){
    const a=north+m*step
    const count=entry.byMonth[m]
    const x=cos(a),y=sin(a)
    const accent=colors[1+Math.round((1+y)/2)]
    ring(ctx,track,count?accent+'83':'#ccd7ff38',stroke,a-.46*step,a+.46*step)
    if(!compact){
      for(let k=-6;k<=6;k++){
        const alpha=a+k*step/14
        const s=sin(alpha),c=cos(alpha)
        ctx.beginPath()
        ctx.moveTo(c*(track+3),s*(track+3))
        ctx.lineTo(c*(track+(k===0?10:5)),s*(track+(k===0?10:5)))
        ctx.strokeStyle=k===0?'#f5eaffc4':'#b0b9de67'
        ctx.lineWidth=stroke
        ctx.stroke()
      }
    }
    ctx.font='400 '+fs+'px '+mono
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=count?'#e3e9fc':'#8392b1'
    const label=SHORT[m].toUpperCase()+(count&&!compact?' '+count:'')
    ctx.fillText(label,r*.982*x,r*.982*y,compact?r*.245:r*.28)
  }
  for(const p of entry.posts){
    const m=p.month
    const days=[31,28,31,30,31,30,31,31,30,31,30,31][m]
    const a=north+(m+(+p.date.slice(8)-.5)/days-.5)*step
    const x=cos(a)*track,y=sin(a)*track
    const size=max(1.6,stroke*(2+Math.sqrt(p.score/700)*2.15))
    const selected=example.id===p.id
    if(selected){
      const halo=size*(2.25+.42*sin(time*TAU))
      flare(ctx,x,y,size*6,colors[2])
      ctx.save()
      ctx.translate(x,y)
      ring(ctx,halo,'#fbfaffce',stroke)
      ctx.restore()
    }
    spot(ctx,x,y,size+stroke,'#0f0e24')
    spot(ctx,x,y,size,selected?'#fff':colors[2])
    spot(ctx,x,y,size*.52,'#fff')
  }
}

function face(ctx,{r,entry,progress:q,index,hue},fallback){
  ctx.save()
  ctx.globalAlpha=1
  ctx.globalCompositeOperation='source-over'
  const colors=palettes[index]
  const base=ctx.createRadialGradient(0,0,0,0,0,r)
  base.addColorStop(0,'#080a17')
  base.addColorStop(.7,'#0b0c1aef')
  base.addColorStop(.94,fallback?'#16152bf0':'#11112752')
  base.addColorStop(1,fallback?'#202138ed':'#11112706')
  spot(ctx,0,0,r,base)
  const glint=ctx.createRadialGradient(-r*.26,-r*.86,0,0,0,r*1.27)
  glint.addColorStop(0,colors[1]+'43')
  glint.addColorStop(.64,colors[0]+'0b')
  glint.addColorStop(1,colors[0]+'00')
  spot(ctx,0,0,r,glint)
  ring(ctx,r*.91,'#ece5ff1f',max(.6,r*.0035))
  if(fallback)ring(ctx,r,spectrum(ctx,r,colors,.64),max(.75,r*.005))
  const stroke=max(.87,r*.0065)
  // Tiny waveform of the same twelve counts, with quiet months on the baseline.
  const barGradient=spectrum(ctx,r*.31,colors,.05)
  ctx.lineCap='round'
  ctx.lineWidth=max(1.5,r*.027)
  for(let i=0;i<12;i++){
    const x=(i-5.5)*r*.057
    const half=.004*r+entry.byMonth[i]*r*.018
    ctx.beginPath()
    ctx.moveTo(x,-r*.485-half)
    ctx.lineTo(x,-r*.485+half)
    ctx.strokeStyle=entry.byMonth[i]?barGradient:'#bcbcec6a'
    ctx.stroke()
  }

  // One opaque text pass, including at the exact cut between terms. Only its
  // scale settles after a cut. Optical centering accounts for Cyrillic descenders.
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  const word=entry.word
  const settle=1-.07*(1-smooth(q*12))
  const size=r*.61
  ctx.font='800 '+size+'px '+sans
  ctx.letterSpacing=(-.049*size)+'px'
  const fs=min(size,size*1.52*r/max(1,ctx.measureText(word).width))*settle
  ctx.font='800 '+fs+'px '+sans
  ctx.letterSpacing=(-.049*fs)+'px'
  const box=ctx.measureText(word)
  const dy=box.actualBoundingBoxAscent==null?fs*.33:(box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2
  ctx.fillStyle='#fdfdff'
  ctx.fillText(word,0,dy-r*.035,r*1.56)
  ctx.letterSpacing='0px'
  ctx.font='600 '+max(11,r*.145)+'px '+sans
  ctx.fillStyle='#edf0ff'
  ctx.fillText(postsLabel(entry.posts.length),0,r*.363,r*1.24)
  // Four tracks of equal duration, with the current track filling to time.
  const d=r*.146
  ctx.lineWidth=stroke*2
  for(let i=0;i<4;i++){
    const x=(i-1.5)*d-d*.39,y=r*.565
    const dash=(part,color)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+d*.78*part,y)
      ctx.strokeStyle=color;ctx.stroke()
    }
    dash(1,'#d0ceff35')
    if(i<index)dash(1,'#f1f0ffb3')
    if(i===index&&q>0)dash(q,hue)
  }
  ctx.restore()
}

export function drawWordDisc(ctx,data,glass){
  const {x,y,radius:r}=data
  ctx.save()
  ctx.translate(x,y)
  ctx.globalAlpha=1
  const mask=ctx.createRadialGradient(0,0,0,0,0,r*1.19)
  mask.addColorStop(0,'#030410')
  mask.addColorStop(.64,'#050716fc')
  mask.addColorStop(.8,'#030610e1')
  mask.addColorStop(1,'#04051000')
  spot(ctx,0,0,r*1.19,mask)
  contours(ctx,data)
  calendar(ctx,data)
  ctx.restore()
  const dial={...data,r:r*.579}
  const lens=monthLens(ctx.canvas,dial)
  lens.refraction.bezel.depth=dial.r*.32
  lens.refraction.bezel.bend=-dial.r*.408
  lens.refraction.bezel.split=.059
  lens.refraction.frost=.13
  lens.glow.amount=.17
  presentLens(ctx,lens,(front,fallback)=>face(front,dial,fallback),glass)
}
