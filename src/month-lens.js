import {num,MONTHS,decl} from './data.js'
import {TAU,rgb} from './geometry.js'

const {sin,cos,PI,max,ceil}=Math
const north=-PI/2

// The bevel reads beyond the physical edge. Keep that overscan on the source
// texture so the approaching photo rings fold through the lip of the lens.
export function monthLens(source,{w,h,x,y,r,hue,progress,bass}){
  const half=ceil(r*1.64),size=half*2
  const left=x-half,top=y-half
  const edge=north+progress*TAU
  const light=rgb(hue)
  return {
    left,top,width:size,height:size,cx:half,cy:half,hx:r,hy:r,radius:r,
    screenX:x,screenY:y,bodyX:0,unit:2*r/120,
    bevel:34,shadow:.29,shadowOffset:6,shadowSoftness:16,shadowFlush:true,
    strength:1,edgeClear:.18,surface:[.015,.025,.045],
    color:[.027+.037*light[0],.045+.044*light[1],.08+.067*light[2]],
    border:[.86,.95,1],borderAlpha:.28,borderWidth:.8,
    outline:{color:[.035,.046,.075],alpha:.57,width:.55},
    cursorLight:true,pointerLight:false,
    tune:{rim:1.35,rimWidth:.72,reflection:.88,fresnel:1.9,inner:1.18,caustic:1.48,saturation:1.38,mirror:0},
    glow:{x:r*cos(edge),y:r*sin(edge),r:.28*r,amount:.36+.11*bass},
    refraction:{
      refract:44,magnify:0,dispersion:.12,blurCenter:0,blurEdge:0,
      frost:.22,blur:0,
      bezel:{depth:r*.44,bend:-r*(.595+.032*bass),zoom:1.12,split:.097,shine:.96},
      paint(back){
        const dx=source.width/w,dy=source.height/h
        back.drawImage(source,left*dx,top*dy,size*dx,size*dy,0,0,size,size)
        // Keep the readout dark while the periphery samples the live tunnel.
        const shade=back.createRadialGradient(half,half,0,half,half,r)
        shade.addColorStop(0,'#030916f5')
        shade.addColorStop(.49,'#040c1cde')
        shade.addColorStop(.78,'#0412266e')
        shade.addColorStop(1,'#040a1800')
        back.fillStyle=shade
        back.fillRect(0,0,size,size)
      }
    }
  }
}

function arc(ctx,r,a,b,stroke,lineWidth=1){
  ctx.beginPath()
  ctx.arc(0,0,r,a,b)
  ctx.lineWidth=lineWidth
  ctx.strokeStyle=stroke
  ctx.stroke()
}
function dot(ctx,x,y,r,fill){
  ctx.fillStyle=fill
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
}
function bloom(ctx,x,y,r,tint){
  const f=ctx.createRadialGradient(x,y,0,x,y,r)
  f.addColorStop(0,tint+'ad');f.addColorStop(.3,tint+'47');f.addColorStop(1,tint+'00')
  dot(ctx,x,y,r,f)
}

// Crisp engravings and type always sit above the refracted backdrop.
export function drawDial(ctx,{r,hue,progress,chosen,score,px,py},fallback){
  ctx.save()
  ctx.globalCompositeOperation='source-over'
  ctx.globalAlpha=1
  const stroke=max(.75,r/146)
  if(fallback){
    const tint=ctx.createRadialGradient(0,0,0,0,0,r)
    tint.addColorStop(0,'#061122fc')
    tint.addColorStop(.62,'#09142af3')
    tint.addColorStop(.84,'#0e1b32c9')
    tint.addColorStop(.96,hue+'50')
    tint.addColorStop(1,'#121c30c7')
    dot(ctx,0,0,r,tint)
    arc(ctx,r,0,TAU,'#d2ebff73',stroke)
    arc(ctx,r-1.7*stroke,PI,1.51*PI,'#fff9',1.4*stroke)
  }
  // Two broad reflections on the glass. The upper one follows the camera.
  ctx.save()
  ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.clip()
  const light=ctx.createRadialGradient(-r*(.41-.15*px),-r*(.96-.13*py),0,0,0,r*1.36)
  light.addColorStop(0,'#ebfcff59')
  light.addColorStop(.45,'#a7c8fb13')
  light.addColorStop(1,'#587fd000')
  ctx.fillStyle=light;ctx.fillRect(-r,-r,r*2,r*2)
  bloom(ctx,r*.39,r*1.05,r*.87,hue)
  const wash=ctx.createRadialGradient(0,0,0,0,0,r)
  wash.addColorStop(0,'#02081697')
  wash.addColorStop(.61,'#03091773')
  wash.addColorStop(.85,'#07183109')
  wash.addColorStop(1,'#cbeaff22')
  ctx.fillStyle=wash;ctx.fillRect(-r,-r,2*r,2*r)
  arc(ctx,.84*r,0,TAU,'#d8faff34',.72*stroke)
  ctx.restore()

  const orbit=r*1.064,tip=north+TAU*progress
  ctx.lineCap='round'
  arc(ctx,orbit,0,TAU,'#030814b3',4.4*stroke)
  arc(ctx,orbit,0,TAU,'#b5e3fa55',1.05*stroke)
  for(let i=0;i<60;i++){
    const a=north+i*TAU/60,c=cos(a),s=sin(a)
    const major=i%5===0
    const end=major?1.151:1.119
    ctx.beginPath()
    ctx.moveTo(c*r*1.098,s*r*1.098)
    ctx.lineTo(c*r*end,s*r*end)
    ctx.strokeStyle=i/60<=progress?hue+(major?'ef':'88'):major?'#e2f3fd98':'#afc5de4f'
    ctx.lineWidth=(major?1.3:.75)*stroke;ctx.stroke()
  }
  if(progress>0){
    ctx.shadowBlur=8*stroke;ctx.shadowColor=hue
    arc(ctx,orbit,north,tip,hue,2.5*stroke)
    ctx.shadowBlur=0
    arc(ctx,orbit,max(north,tip-.31),tip,'#ffffff95',1.3*stroke)
  }
  const tx=cos(tip)*orbit,ty=sin(tip)*orbit
  bloom(ctx,tx,ty,stroke*17,hue)
  dot(ctx,tx,ty,4.6*stroke,hue)
  dot(ctx,tx,ty,2.8*stroke,'#fff')

  ctx.shadowColor='#030811';ctx.shadowBlur=5*stroke
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  const label=MONTHS[chosen].toUpperCase()
  const spacing=max(10,r*.119)
  ctx.font=spacing+'px "IBM Plex Mono",monospace'
  ctx.fillStyle='#dfedf9'
  for(let i=0;i<label.length;i++)ctx.fillText(label[i],(i-(label.length-1)/2)*spacing*.76,-r*.349)
  const value=num(score)
  ctx.font='500 '+r*.446+'px "Space Grotesk",sans-serif'
  ctx.fillStyle='#fff'
  ctx.fillText(value,0,r*.144,r*1.44)
  ctx.fillStyle='#dae6f6'
  ctx.font='540 '+max(11,r*.126)+'px "Manrope Variable",sans-serif'
  ctx.fillText(decl(score,'реакция','реакции','реакций'),0,r*.405)
  ctx.shadowBlur=0
  // The twelve pips mark the month while the outer sweep marks elapsed time.
  for(let i=0;i<12;i++){
    const d=(i-5.5)*r*.065
    dot(ctx,d,r*.598,(i===chosen?2.55:1.35)*stroke,i===chosen?hue:i<chosen?'#d6edffad':'#daedff47')
  }
  ctx.restore()
}

export function renderMonth(ctx,data,glass){
  const lens=monthLens(ctx.canvas,data)
  const face=(front,fallback)=>drawDial(front,data,fallback)
  presentLens(ctx,lens,face,glass)
}

export function presentLens(ctx,lens,face,glass){
  // The web engine presents asynchronously on its own transparent canvas.
  // The film renderer writes the same shader's result directly to this frame.
  const result=glass?.(ctx,lens,face)
  if(result===true)return
  ctx.save()
  ctx.translate(lens.screenX,lens.screenY)
  face(ctx,!glass||result===false)
  ctx.restore()
}
