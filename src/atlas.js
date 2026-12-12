import { num, PALETTE, pretty, reactLabel } from './data.js'
import { clamp, randomSequence, TAU } from './geometry.js'

const { abs, cos, exp, floor, hypot, max, min, sin, sqrt } = Math
const mix = (a,b,t) => a + (b-a)*t
const smooth = (a,b,x) => {
  const q = clamp((x-a)/(b-a))
  return q*q*(3-2*q)
}

// Integer contours for a 22×33 display face. The six-pixel strokes in
// these four glyphs hold exactly the 1,838 attachments in this edition.
function mask() {
  const slots = []
  for (const [digit,code] of [2,0,2,6].entries()) {
    for (let x=0;x<22;x++) for (let y=0;y<33;y++){
      const X=x+.5, Y=y+.5
      function loop(top){
        const d=hypot(max(0,abs(X-11)-3),max(0,top+8-Y,Y-25))
        return d < 8 && d > 2
      }
      const slash=abs(Y-28+.87*(X-3.5))<3*1.327
      const inside=code===0 ? loop(0)
        : code===6 ? loop(13) || (loop(0) && (X<8 || Y<9))
        : (loop(0) && (X<11 ? Y<10 : Y<14)) || (slash && Y<28) || Y>27
          || (y===13 && x>=14 && x<=15) || (y===14 && x===13)
      if(inside)slots.push({digit,x:X-11,y:Y-16.5})
    }
  }
  return slots
}

function halo(ctx,x,y,r,tint,alpha) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,tint);g.addColorStop(1,tint+'00')
  ctx.fillStyle=g;ctx.globalAlpha=alpha
  ctx.fillRect(x-r,y-r,r*2,r*2)
}

export function createAtlas(year){
  const slots=mask()
  const rand=randomSequence(230326)
  const tiles=year.media.map((item,i)=>{
    const {post,index,rgb}=item
    // Keep the chronological order, with a separate revolution per month.
    const start=year.months[post.month].media[0].index
    const phase=post.month+(index-start)/year.months[post.month].media.length
    const {x,y,digit}=slots[floor(i*slots.length/year.media.length)]
    const light=(rgb[0]*.22+rgb[1]*.7+rgb[2]*.08)/255
    return {post,index,sx:index%44*80+1,sy:floor(index/44)*80+1,
      tint:PALETTE[post.month],color:'rgb('+rgb.join(',')+')',
      x,y,digit,light,phase,seed:rand(),jitter:rand()-.5,
      radius:sqrt(post.score/1220),X:0,Y:0,Z:0,alpha:0,size:0,turn:0}
  })
  const sorted=tiles.slice()
  const featured=[
    [21136,'Toxis',1,.275], [21297,'10 лет паблику',-1,.41],
    [22134,'Mirror’s Edge',1,.622], [22471,'11 октября',-1,.699]
  ].map(([id,label,side,y])=>({tile:tiles.find(o=>o.post.id===id),label,side,y})).filter(f=>f.tile)
  const dust=Array.from({length:1150},()=>({theta:rand()*TAU,z:rand(),k:rand()}))
  const {photo,video}=year.formats
  const captions=[num(photo)+' ФОТО',num(video)+' ВИДЕО',num(tiles.length-photo-video)+' ДРУГИХ']
  return function draw(ctx,frame){
    const {w,h,atlas,time,safeTop=0,mobile=false,bass=0,px=0,py=0}=frame
    const loaded=atlas && (atlas.naturalWidth||atlas.width)>0
    const small=min(w,h), portrait=w/h<.98
    const cx=w*.5,cy=h*.49
    const tilt=smooth(1.85,4.92,time)
    const fly=smooth(2.1,6.75,time)
    const pull=smooth(5.9,8.25,time)
    const final=smooth(7.6,9.5,time)
    const focus=(1-pull)*smooth(2,4.5,time)
    const roll=mix(-.29,.39,tilt)+px*.064+sin(time*.74)*.09+time*.21*fly
    const pitch=mix(-.205,-TAU*.25,tilt)+.057*py
    const ca=cos(roll),sa=sin(roll),cb=cos(pitch),sb=sin(pitch)
    const lens=mix(min(w*.35,h*.213)*5.8,small*.935,fly)*(1+bass*.052)
    const distance=5.76-5.32*fly+3.42*pull
    const spin=-time*.94-time*fly*.38+px*.21
    const card=min(w*(portrait?.86/48:.875/100),h*(portrait?.626/70:.55/33))
        *(1+.027*final+.006*bass)
    const yaw=(1-final)*.83+.025*px
    const screenTilt=(1-final)*.295+.024*py
    const cY=cos(yaw), sY=sin(yaw), cT=cos(screenTilt), sT=sin(screenTilt)
    const drive=(time-7.45)/4.55
    ctx.save()
    ctx.lineJoin='round';ctx.lineCap='round'
    ctx.globalCompositeOperation='lighter'
    halo(ctx,cx,cy,small*.72,'#345fa2',.13+.06*bass)
    halo(ctx,cx-.22*w,cy-.17*h,small*.46,'#b14eff',.08*(1-final))
    halo(ctx,cx+.25*w,cy+.13*h,small*.47,'#33e4d2',.09*(1-final))

    // Radial dust carries the camera speed across the instantaneous near plane.
    ctx.beginPath();ctx.globalAlpha=.32;ctx.strokeStyle='#9fb6f1';ctx.lineWidth=.9
    for(const p of dust){
      const a=p.theta+roll*.53+p.k*.17*time
      const z=(p.z+time*.019+fly*.95+pull*.27)%1
      const r=small*(.08+z*z*1.07)
      const len=1+(p.k*focus*r*.054*z)
      const dx=cos(a),dy=sin(a)
      ctx.moveTo(cx+dx*r,cy+dy*r);ctx.lineTo(cx+dx*(r+len),cy+dy*(r+len))
    }
    ctx.stroke()

    // Orbit, fly through the hollow centre, then rotate the assembled type
    // into the image plane. Near and far cards are sorted every frame.
    for(const o of tiles) {
      const fraction=o.phase/12
      const q=smooth(5.94+o.seed*.83+fraction*.55,8.25+o.seed*.69+fraction*.52,time)
      const wave=sin(q*TAU*.5)
      const bend=o.phase*TAU+spin+.2*o.jitter+.08*sin(time+o.phase*2)
      const radius=.455+(1-fraction)**2*.63+.072*sin(5*o.phase+time*.48)
        +o.jitter*.186+.052*o.radius+.048*bass
      const x=cos(bend)*radius+.091*sin(o.phase*.8+time)
      const y=(fraction-.5)*3.12+.14*o.jitter+.032*sin(bend*3+time*.6)
      const z=sin(bend)*radius
      const worldY=y*cb-z*sb, worldZ=y*sb+z*cb
      const depth=distance-worldZ
      const zoom=lens/max(.41,depth)
      const visible=smooth(.35,.85,depth)
      const sx=(x*ca-worldY*sa)*zoom,sy=(x*sa+worldY*ca)*zoom
      const s=(.043+o.radius*.047+o.seed*.018)*zoom
      const gx=(o.x+((portrait?o.digit%2:o.digit)-(portrait?.5:1.5))*25)*card
      const gy=(o.y+(portrait?(floor(o.digit/2)-.5)*36:0))*card
      const dz=sin(o.phase*1.3+time*2)*(1-final)*card*3+card*.48*o.jitter
      const tx=gx*cY+dz*sY, tz=dz*cY-gx*sY
      const ty=gy*cT-tz*sT
      const ratio=small*2.25/max(1,small*2.25-tz*cT-gy*sT)
      const sweep=wave*small*(.04+o.seed*.127)
      o.X=cx+mix(sx,tx*ratio,q)+sweep*cos(bend+o.seed*3)
      o.Y=cy+mix(sy,ty*ratio,q)+sweep*sin(bend+o.seed*3)
      o.Z=mix(worldZ,tz/small,q)+wave*o.jitter
      o.size=mix(s,card*.956*ratio,q)*(1+.27*wave*o.seed)
      o.turn=(1-q)*(.32*sin(bend)+wave*o.jitter*3+roll*.29)
      o.alpha=mix(visible*(.45+.55*smooth(-1.15,.48,worldZ)),1,q)
      if(q<.34 && depth<.6)o.alpha*=visible
    }
    sorted.sort((a,b)=>a.Z-b.Z)

    // Luminous spines connect adjacent items in the same calendar month.
    if(final<1) {
      for(let lane=-1;lane<=1;lane++){
        ctx.lineWidth=lane===0?1.12:.58
        ctx.globalAlpha=(1-pull*.84)*(1-final)*(lane===0?.62:.36)
        let prior=null
        for(const tile of tiles){
          const gap=!prior || prior.post.month!==tile.post.month
          if(gap){
            if(prior)ctx.stroke()
            ctx.strokeStyle=tile.tint;ctx.beginPath()
          }
          const X=mix(cx,tile.X,1+lane*.126),Y=mix(cy,tile.Y,1+lane*.126)
          if(gap||tile.alpha<.2||prior.alpha<.2||abs(tile.Z-prior.Z)>.23)ctx.moveTo(X,Y)
          else ctx.lineTo(X,Y)
          prior=tile
        }
        ctx.stroke()
      }
      // Pulse markers advance along the photographic strands.
      for(let i=0;i<38;i++){
        const o=tiles[floor((i/38+time*.044)%1*tiles.length)]
        if(o.alpha<.2||abs(o.X-cx)>cx||abs(o.Y-cy)>cy)continue
        halo(ctx,o.X,o.Y,min(small*.13,o.size*3.4),o.tint,.52*(1-final))
      }
    }
    ctx.globalCompositeOperation='source-over'
    for(const o of sorted){
      const {X,Y,size,alpha}=o,half=size/2
      if(alpha<=.005||X<-size||X>w+size||Y<-size||Y>h+size)continue
      ctx.globalAlpha=alpha
      const rotate=abs(o.turn)>.008&&size>8
      if(rotate){ctx.save();ctx.translate(X,Y);ctx.rotate(o.turn)}
      const left=(rotate?0:X)-half,top=(rotate?0:Y)-half
      if(loaded)ctx.drawImage(atlas,o.sx,o.sy,78,78,left,top,size,size)
      else {ctx.fillStyle=o.color;ctx.fillRect(left,top,size,size)}
      if(rotate && size>19){
        ctx.strokeStyle=o.tint+'af';ctx.lineWidth=.69
        ctx.strokeRect(left,top,size,size)
      }
      if(rotate)ctx.restore()
    }
    if(final>0){
      ctx.globalCompositeOperation='lighter'
      for (const o of tiles) {
        const flash=exp(-(((o.X/w-(drive*1.71-.35)+.18*(o.Y/h-.5))/.085)**2))
        ctx.globalAlpha=final*clamp(.31-o.light*.21+flash*.43+bass*.06)
        ctx.fillStyle=o.tint
        ctx.fillRect(o.X-o.size*.5,o.Y-o.size*.5,o.size,o.size)
      }
      ctx.globalCompositeOperation='source-over'
    }

    const fade=smooth(.06,.87,time)*(1-smooth(2.57,3.88,time))
    if(fade>0)for(let i=0;i<featured.length;i++) {
      const {tile:o,label,side,y}=featured[i]
      if((mobile||w<720) && (i===1||i===2))continue
      const scale=clamp(small/795,.79,1.38)
      const size=scale*47
      const x=cx+side*(w*.424-size*.5),Y=h*y+safeTop
      const X=o.X, dest=x-side*(size*.5+4)
      ctx.globalAlpha=fade*.73
      ctx.beginPath();ctx.moveTo(X,o.Y);ctx.lineTo(dest-side*size*.54,Y);ctx.lineTo(dest,Y)
      ctx.strokeStyle=o.tint;ctx.lineWidth=.79;ctx.stroke()
      ctx.beginPath();ctx.arc(X,o.Y,5,0,TAU);ctx.stroke()
      ctx.globalAlpha=fade;ctx.fillStyle='#07101a';ctx.fillRect(x-size/2-3,Y-size/2-3,size+6,size+6)
      if(loaded)ctx.drawImage(atlas,o.sx,o.sy,78,78,x-size/2,Y-size/2,size,size)
      ctx.strokeRect(x-size/2-3,Y-size/2-3,size+6,size+6)
      ctx.textAlign=side<0?'left':'right'
      const textX=x+side*size*.5
      ctx.shadowColor='#000';ctx.shadowBlur=5
      ctx.font='600 '+(scale*14)+'px "Manrope Variable", sans-serif'
      ctx.fillStyle='#fff';ctx.fillText(label,textX,Y+size*.93)
      ctx.font=(scale*11)+'px "IBM Plex Mono", monospace'
      ctx.fillStyle=o.tint;ctx.fillText(pretty(o.post.date)+'  /  '+reactLabel(o.post.score),textX,Y+size*1.28)
      ctx.shadowBlur=0
    }

    const reveal=smooth(3.66,4.3,time)*(1-smooth(6.06,6.74,time))
    if(reveal>0){
      ctx.textAlign='center'
      halo(ctx,cx,cy,.26*small,'#02060e',reveal)
      ctx.globalAlpha=reveal;ctx.fillStyle='#fff'
      ctx.font='500 '+small*.077+'px "Space Grotesk", sans-serif';ctx.fillText(num(tiles.length),cx,cy+.014*small)
      ctx.fillStyle='#9afaf3'
      ctx.font=max(10,small*.016)+'px "IBM Plex Mono", monospace'
      ctx.fillText('МЕДИАФАЙЛОВ',cx,cy+small*.051)
    }
    if(final>0) {
      const x=card*(portrait?25.5:51), y=card*(portrait?36.6:20)
      ctx.globalAlpha=final;ctx.strokeStyle='#aed2df';ctx.lineWidth=1
      for(const hDir of [-1,1])for(const vDir of [-1,1]){
        const X=cx+hDir*x,Y=cy+vDir*y
        ctx.beginPath();ctx.moveTo(X-hDir*10,Y);ctx.lineTo(X,Y);ctx.lineTo(X,Y-vDir*10);ctx.stroke()
      }
      ctx.fillStyle='#d9eaf3'
      ctx.textAlign='center'
      ctx.font=clamp(w*.0125,10,15)+'px "IBM Plex Mono", monospace'
      ctx.fillText(captions.join('  /  '),cx,cy+y+clamp(.031*h,16,29))
    }
    ctx.restore()
  }
}
