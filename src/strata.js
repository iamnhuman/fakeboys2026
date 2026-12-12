// The four surfaces use the same date coordinates. Grid nodes are exact samples,
// intermediate relief is interpolated. Contours are computed once, in world space.
import {num, pretty, largest, SHORT, pad} from './data.js'

const {sin,cos,min,max,floor,PI}=Math
const TAU=PI*2
const mix=(a,b,f)=>a+(b-a)*f
const unit=v=>max(0,min(1,v))
const ease=v=>(v=unit(v),v*v*(3-2*v))
const smooth=(a,b,v)=>ease((v-a)/(b-a))
const sx=4,sz=4,nx=30*sx+1,nz=11*sz+1
const xAt=i=>(i/(nx-1)-.5)*2.85
const zAt=i=>(i/(nz-1)-.5)*1.6
const node=d=>d.month*sz*nx+(d.n-1)*sx

const inks=[
  ['count','Публикации','#93b3e7','#d3e4ff','#f3fcff'],
  ['files','Медиафайлы','#248ea9','#35f6d4','#b2fff4'],
  ['stars','Звёзды','#a66137','#ffb054','#fff2a5'],
  ['score','Реакции','#8a4cf5','#ff5e9d','#ffd2c1']
]
function makePlate(year,[key,title,dark,ink,light],index){
  const peak=largest(year.days,key)
  const x=new Float32Array(nx*nz),z=x.slice(),y=x.slice()
  const month=year.months.map(m=>m.stats[key])
  const knots=year.months.map(m=>Array.from({length:31},(_,i)=>{
    const v=(m.days[i]?.[key]||0)/peak[key]
    // Stars have a long tail. Compress it so the small deposits remain visible.
    return key==='stars'?Math.log1p(v*24)/Math.log(25):v
  }))
  for(let r=0;r<nz;r++)for(let c=0;c<nx;c++){
    const i=r*nx+c
    const m=min(10,floor(r/sz)),d=min(29,floor(c/sx))
    const a=ease(c/sx-d),b=ease(r/sz-m)
    const interpolate=t=>mix(knots[t][d],knots[t][d+1],a)
    const h=mix(interpolate(m),interpolate(m+1),b)
    const rough=sin(a*PI)*sin(b*PI)
    x[i]=xAt(c)+.009*rough*sin(5*r+c*2)
    z[i]=zAt(r)+.012*rough*cos(7*c+r)
    y[i]=h*(1+.066*rough*cos(i*52.47))
  }
  // Each isoline stores only the two edge indices and its crossing ratio.
  // They also work during camera flight, so no contour tracing occurs in draw().
  const contours=[]
  for(let k=1;k<=10;k++){
    const level=k*.0913
    const hits=[]
    for(let r=0;r<nz-1;r++)for(let c=0;c<nx-1;c++){
      const i=r*nx+c
      const edge=(a,b)=>{
        if((y[a]<level)!==(y[b]<level))hits.push(a,b,(level-y[a])/(y[b]-y[a]))
      }
      edge(i,i+1);edge(i+1,i+1+nx);edge(i+1+nx,i+nx);edge(i+nx,i)
    }
    contours.push(new Float32Array(hits))
  }
  const bars=month.map(v=>v/max(...month))
  return {key,title,dark,ink,light,index,peak,bars,total:num(year.stats[key]),contours,
    x,y,z,X:x.slice(),Y:x.slice(),D:x.slice(),peakText:'ПИК '+pretty(peak.date)+' · '+num(peak[key])}
}

export function createStrata(year){
  const plates=inks.map((config,i)=>makePlate(year,config,i))
  const days=year.days.map(d=>({d,i:node(d),energy:d.score/plates[3].peak.score}))
  const beams=days.filter(({d,energy})=>d.i%9===3||energy>.76||d.stars>=50)
  let seed=2026
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const debris=Array.from({length:620},()=>[(rand()-.5)*7,(rand()-.5)*5,(rand()-.5)*5,rand(),rand()*TAU])
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]

  return function draw(ctx,{w,h,time,t=time/12,bass=0,px=0,py=0,mobile=false,safeTop=0}){
    if(!(w>0&&h>0))return
    ctx.save()
    const small=mobile||w<700||h<540, tall=w/h<.85
    const scale=min(w*(tall?.239:.219),h*.343)
    const open=smooth(.014,.205,t),exit=smooth(.84,1,t),fade=1-smooth(.899,.997,t)
    const pull=smooth(.713,.93,t)
    const tilt=.21+.43*(1-open)+.108*pull+.058*sin(time*.69)+py*.052
    const yaw=-.67+1.21*smooth(.03,.77,t)-.42*(1-open)+.68*exit+px*.137
    const c=cos(yaw),s=sin(yaw),cp=cos(tilt),sp=sin(tilt)
    const focus=.5+.5*sin(time*.84-.4)
    const zoom=1.57*(1-open)+.981+.06*focus+.018*bass+.19*exit
    const lens=(tall?9.4:6.9)-1.9*(1-open)
    const v=scale*zoom
    const cx=w*(.5+.019*sin(time*.6))+.022*scale*px
    const cy=h*(tall?.50:.467)+scale*(.047*cos(time*.5)+.023*py)
    const gap=min(1.48,max(.352,(h*.728/scale-3.05*sp-.35)/3.56))
    const height=min(.52,gap*.34+.105)
    const span=gap*(.027+.973*open+.052*sin(PI*open)+.038*bass)
    const active=3-3.1*smooth(.21,.83,t)
    const line=(x,y,X,Y,stroke,alpha,width=.7)=>{
      ctx.strokeStyle=stroke;ctx.globalAlpha=unit(alpha);ctx.lineWidth=width
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()
    }
    const path=(stroke,alpha,width)=>{
      ctx.strokeStyle=stroke;ctx.globalAlpha=unit(alpha);ctx.lineWidth=width;ctx.stroke()
    }
    const circle=(x,y,r,stroke,alpha,width=.8,start=0,end=TAU)=>{
      ctx.beginPath();ctx.arc(x,y,r,start,end);path(stroke,alpha,width)
    }
    const glint=(x,y,size,color,alpha)=>{
      const aura=ctx.createRadialGradient(x,y,0,x,y,size)
      aura.addColorStop(0,color);aura.addColorStop(.32,color+'5e');aura.addColorStop(1,color+'00')
      ctx.fillStyle=aura;ctx.globalAlpha=unit(alpha);ctx.fillRect(x-size,y-size,size*2,size*2)
    }
    const project=(x,y,z)=>{
      const depth=s*x+c*z
      const f=v*lens/max(1,lens-depth*cp-y*sp)
      return [cx+f*(c*x-s*z),cy+f*(depth*sp-y*cp)]
    }
    const font=(size,family='IBM Plex Mono')=>{ctx.font='400 '+size+'px "'+family+'",monospace'}
    function label(text,x,y,color,alpha,align='left'){
      ctx.textAlign=align;ctx.fillStyle=color;ctx.globalAlpha=unit(alpha);ctx.fillText(text,x,y)
    }

    // Distant depth reference. The floor and corner rails rotate with the stack.
    ctx.lineJoin='round'
    ctx.textBaseline='alphabetic'
    ctx.globalCompositeOperation='lighter'
    glint(cx,cy,scale*1.88,'#413b82',.16*fade)
    for(const [x,y,z,b,a] of debris){
      const [X,Y]=project(x,y+.047*sin(a+time*.47),z)
      const bright=b>.94
      ctx.fillStyle=bright?'#eefcff':'#a1b6eb'
      ctx.globalAlpha=(.19+.15*sin(a+time*1.1))*b*fade
      ctx.fillRect(X,Y,bright?1.45:.82,bright?1.45:.82)
    }
    const floorY=-1.5*span-height*.45-.095
    if(!small){
      for(let i=-8;i<=8;i++){
        const a=i*.234
        const alpha=.087*open*fade*(1-Math.abs(i)*.076)
        line(...project(a,floorY,-1.4),...project(a,floorY,1.4),'#9bc8ff',alpha,.6)
        line(...project(-1.98,floorY,a),...project(1.98,floorY,a),'#9bc8ff',alpha,.6)
      }
    }
    ctx.setLineDash([2,6])
    for(const [i,j] of corners)line(...project(i*1.51,floorY,j*.895),...project(i*1.51,span*1.5+height*.75,j*.895),'#a5bddc',.36*open*fade)
    ctx.setLineDash([])

    // Perspective projection of the four complete meshes, back to front.
    for(const p of plates){
      const {index:k,x,y,z,X,Y,D}=p
      const amount=smooth(-.05+k*.022,.09+k*.019,t)
      const shift=k-1.5
      const layerY=shift*span-height*.45+shift*exit*(.68+h/scale*.27)
      const twirl=(1-open)*.14*shift+exit*.45*shift
      const ct=cos(twirl),st=sin(twirl)
      const drift=exit*shift*.34
      const uplift=height*(.83+.17*open+.085*bass)*amount
      p.position=(x,z)=>project(x*ct-z*st+drift,layerY,z*ct+x*st)
      p.frame=corners.map(([i,j])=>p.position(i*1.51,j*.895))
      p.power=amount*fade
      p.accent=Math.exp(-((active-k)**2)*3.1)
      for(let i=0;i<x.length;i++){
        const ax=x[i]*ct-z[i]*st+drift,az=z[i]*ct+x[i]*st
        const depth=s*ax+c*az
        const wave=.032*sin(6.7*ax+time*1.8)*cos(5*az-time)
        const ay=layerY+uplift*y[i]*(1+wave)
        const f=v*lens/max(1,lens-depth*cp-ay*sp)
        X[i]=cx+f*(c*ax-s*az)
        Y[i]=cy+f*(depth*sp-ay*cp)
        D[i]=f/scale
      }
    }

    function pulse(p){
      const q=plates[p.index-1]
      if(!q)return
      const power=fade*open*(1-exit)
      for(let j=0;j<beams.length;j++){
        const {i,energy}=beams[j]
        const u=(time*(.29+.15*energy)+j*.6180339)%1
        const f=unit(u*3-p.index+1)
        const x=q.X[i],y=q.Y[i],X=p.X[i],Y=p.Y[i]
        if(j%3===0)line(x,y,X,Y,p.ink,.115*power,.53)
        if(f===0||f===1)continue
        const a=mix(x,X,f),b=mix(y,Y,f)
        const strength=power*sin(f*PI)*(.46+.54*energy)
        line(mix(x,X,f-.12),mix(y,Y,f-.12),a,b,p.ink,strength,.86)
        ctx.globalAlpha=strength;ctx.fillStyle='#edffff';ctx.fillRect(a-1,b-1,2,2)
        if(j%3===0)glint(a,b,7,p.ink,strength*.59)
      }
    }

    for(const p of plates){
      const {index:k,X,Y,D,ink,light,dark,frame,power,accent}=p
      if(power<=0)continue
      pulse(p)
      // Very thin glass datum, with a ruled perimeter and open corners.
      ctx.globalCompositeOperation='source-over';ctx.beginPath()
      for(const [x,y] of frame)ctx.lineTo(x,y)
      ctx.closePath();ctx.fillStyle='#070910';ctx.globalAlpha=.30*power*open;ctx.fill()
      path(ink,power*(.28+.18*accent),.65)
      ctx.globalCompositeOperation='lighter'
      for(let i=0;i<4;i++){
        const [x,y]=frame[i]
        for(const dir of [1,3]){
          const [X,Y]=frame[(i+dir)%4]
          line(x,y,mix(x,X,.037),mix(y,Y,.037),light,.85*power,1.04)
        }
        ctx.fillStyle=light;ctx.globalAlpha=power*.92;ctx.fillRect(x-1.5,y-1.5,3,3)
      }
      for(let i=0;i<31;i++){
        const x=xAt(i*sx),long=i%5===0
        line(...p.position(x,.89),...p.position(x,long?.854:.872),light,power*(long?.58:.24),.65)
      }
      const intensity=(.67+accent*.23+bass*.10)*power
      const fine=scale>165
      // A light wire cage on the bottom, finer translucent filament rows above.
      for(let r=0;r<nz;r+=fine?1:2){
        const major=r%sz===0
        ctx.beginPath()
        for(let i=r*nx;i<(r+1)*nx;i++)ctx.lineTo(X[i],Y[i])
        path(major?ink:dark,intensity*(major?.7:.46),major?.86:.64)
      }
      for(let l=0;l<2;l++){
        ctx.beginPath()
        for(let c=0;c<nx;c+=k===0||fine?2:4){
          if((c%sx===0)!==(l===1))continue
          ctx.moveTo(X[c],Y[c])
          for(let i=c+nx;i<X.length;i+=nx)ctx.lineTo(X[i],Y[i])
        }
        path(l?ink:dark,intensity*(l?.46:.25),.58)
      }
      // Delicate elevation ribbons; bright ridgelines grow around the maxima.
      for(let n=fine?0:1;n<p.contours.length;n+=fine?1:2){
        const segments=p.contours[n]
        const f=n/9
        ctx.beginPath()
        for(let i=0;i<segments.length;i+=3){
          const a=segments[i],b=segments[i+1],ratio=segments[i+2]
          const x=mix(X[a],X[b],ratio),y=mix(Y[a],Y[b],ratio)
          if(i%6)ctx.lineTo(x,y)
          else ctx.moveTo(x,y)
        }
        path(f>.6?light:ink,intensity*(.20+f*.53),.56+f*.4)
      }
      const scan=((time*.217+k*.192)%1)*34-2
      const col=max(0,min(nx-1,Math.round(scan*sx)))
      if(scan>=0&&scan<=30){
        ctx.beginPath()
        for(let i=col;i<X.length;i+=nx)ctx.lineTo(X[i],Y[i])
        path(light,power*.72,1.12)
        const a=p.position(xAt(col),-.896),b=p.position(xAt(col),.895)
        line(...a,...b,light,power*.24)
        line(...a,X[col],Y[col],light,power*.56)
        const q=(nz-1)*nx+col
        line(...b,X[q],Y[q],light,power*.56)
      }
      for(const {i,d} of days){
        const rel=p.y[i]
        if(!rel)continue
        const x=X[i],y=Y[i],beam=Math.exp(-((d.n-1-scan)**2)*2.4)
        const size=(.8+rel*1.13+beam*1.4)*D[i]*(small?.77:1)
        ctx.fillStyle=rel>.68||beam>.1?'#fff':light
        ctx.globalAlpha=unit((.35+rel*.47+beam*.36)*intensity)
        ctx.fillRect(x-size*.5,y-size*.5,size,size)
        if(rel>.825||beam>.79){
          const [a,b]=p.position(p.x[i],p.z[i])
          line(a,b,x,y,ink,power*.54)
          glint(x,y,4+8*rel+3*bass,ink,intensity*(rel*.42+beam*.25))
          if(rel>.89)circle(x,y,2.3*D[i]+sin(time*2+d.i)*.7,light,power*.65)
        }
      }
      if(!small && scale>185 && k===0){
        font(9)
        for(let d=0;d<31;d+=5){
          const [x,y]=p.position(xAt(d*sx),.962)
          label(pad(d+1),x,y+4,ink,power*.94,'center')
        }
        for(let m=0;m<12;m+=2){
          const [x,y]=p.position(-1.55,zAt(m*sz))
          label(SHORT[m].toUpperCase(),x,y+2,ink,power*.75,'right')
        }
      }
      const peak=node(p.peak),x=X[peak],y=Y[peak]
      glint(x,y,(small?23:37)*(1+.15*bass),ink,.73*power)
      const theta=time*1.2+k
      circle(x,y,5.2+1.2*sin(theta),light,power,.92)
      circle(x,y,9,ink,.9*power,1.05,theta,theta+3.7)
      circle(x,y,13+4*sin(theta),ink,.34*power,.75)
      line(x-3,y,x+3,y,'#ffffff',power,1)
      line(x,y-3,x,y+3,'#ffffff',power,1)
    }

    // Pinned leaders remain readable as the camera passes around the mass.
    ctx.globalCompositeOperation='source-over'
    const margin=small?max(12,w*.043):w*.05
    const ui=small?max(.72,min(.92,w/470)):max(.85,min(1.3,w/1330,h/825))
    for(const p of plates){
      const {index:k,peak,ink,light,accent}=p
      const visible=smooth(.11+(3-k)*.025,.21+(3-k)*.025,t)*(1-smooth(.812+k*.013,.927+k*.013,t))
      if(visible<=0)continue
      const side=k%2?1:-1
      const i=node(peak),x=p.X[i],y=p.Y[i]
      const anchorX=side>0?w-margin:margin
      const anchorY=h*((tall?.749:.742)-k*(tall?.164:.157))+min(safeTop,h*.1)*k/9
      const width=(small?111:153)*ui
      const inner=anchorX-side*width
      const mid=mix(inner,x,.34)
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(mid,anchorY);ctx.lineTo(inner,anchorY)
      path(ink,.68*visible,.8)
      ctx.globalAlpha=visible;ctx.fillStyle=light;ctx.fillRect(inner-1.6,anchorY-1.6,3.2,3.2)
      ctx.save()
      ctx.translate(anchorX,anchorY);ctx.scale(ui,ui)
      const align=side>0?'right':'left'
      const shade=ctx.createLinearGradient(-side*2,0,-side*(small?130:178),0)
      shade.addColorStop(0,'#04060cef');shade.addColorStop(.71,'#04060cc7');shade.addColorStop(1,'#04060c00')
      ctx.fillStyle=shade;ctx.globalAlpha=visible*.9;ctx.fillRect(side>0?-width/ui-13:-6,-36,width/ui+19,76)
      font(small?11:12)
      label(p.title.toUpperCase(),0,-21,ink,visible,align)
      ctx.font='500 '+(small?24:30)+'px "Space Grotesk",sans-serif'
      label(p.total,0,7,'#f6f9ff',visible,align)
      font(small?11:12)
      label(p.peakText.toUpperCase(),0,25,light,visible,align)
      if(!small){
        for(let j=0;j<12;j++){
          const b=p.bars[j],xx=side>0?-128+j*10:j*10
          const height=2+b*(8+3*accent)
          ctx.fillStyle=ink;ctx.globalAlpha=visible*(j===peak.month?1:.24+.42*b)
          ctx.fillRect(xx,43-height,7,height)
        }
      }
      ctx.restore()
    }
    ctx.restore()
  }
}
