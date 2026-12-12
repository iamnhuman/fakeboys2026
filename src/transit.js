import {renderMonth} from './month-lens.js'
import {drawWordDisc} from './word-disc.js'
import {PALETTE,SHORT,pad,pretty} from './data.js'
import {randomSequence,TAU,clamp} from './geometry.js'

const {sin,cos,max,min,floor,abs,PI}=Math
const ease=x=>(x=clamp(x),x*x*(3-2*x))
const mono='"IBM Plex Mono",monospace'
const sans='"Manrope Variable",sans-serif'
const white='#eff4ff'
function line(ctx,x,y,x2,y2,c,a,width=1){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2)
  ctx.strokeStyle=c;ctx.lineWidth=width;ctx.globalAlpha=clamp(a);ctx.stroke()
}
function circle(ctx,x,y,r,c,a,width=1,from=0,to=TAU){
  ctx.beginPath();ctx.arc(x,y,r,from,to);ctx.strokeStyle=c
  ctx.lineWidth=width;ctx.globalAlpha=clamp(a);ctx.stroke()
}
function text(ctx,s,x,y,font,c,a=1,align='center'){
  ctx.font=font;ctx.fillStyle=c;ctx.textAlign=align;ctx.globalAlpha=clamp(a);ctx.fillText(s,x,y)
}
function image(ctx,atlas,index,x,y,size,opacity){
  if(!atlas.naturalWidth)return
  ctx.globalAlpha=clamp(opacity)
  ctx.drawImage(atlas,index%44*80+1,floor(index/44)*80+1,78,78,x-size/2,y-size/2,size,size)
}
export function createTransit(year){
  const rng=randomSequence(2341)
  const stars=Array.from({length:1700},()=>[rng()*TAU,rng()*14,.65+rng()*.85,rng()])
  const shells=year.months.map((m,k)=>{
    let i=0
    const posts=m.days.flatMap(d=>d.posts.map((p,j)=>{
      const a=TAU*(d.n-1+(j+.5)/d.count)/m.days.length-PI/2
      const r=.92+.28*p.score/1220+.055*rng()
      return {a,r,p,i:i++,image:p.media[0]?.index}
    }))
    return {m,k,posts}
  })
  return (ctx,{w,h,t,atlas,bass,px,py,mobile,glass})=>{
    const zone=min(w*.46,h*.453)
    const travel=t*12
    const chosen=min(11,floor(travel))
    const hue=PALETTE[chosen],active=year.months[chosen]
    const ox=w*.5+px*zone*.09+sin(travel*.56)*zone*.07
    const oy=h*.5+py*zone*.065+cos(travel*.46)*zone*.046
    ctx.save()
    ctx.translate(ox,oy)
    const fog=ctx.createRadialGradient(0,0,1,0,0,zone*.84)
    fog.addColorStop(0,hue+'37');fog.addColorStop(.6,hue+'10');fog.addColorStop(1,hue+'00')
    ctx.fillStyle=fog;ctx.fillRect(-w,-h,2*w,2*h)
    ctx.globalCompositeOperation='lighter'
    for(const [a,v,r,s] of stars){
      const depth=(v+14-travel)%14
      const length=1/(.15+depth*.32)
      const x=cos(a)*r*zone,y=sin(a)*r*zone
      const extend=length+(.002+.023*s)*length**2
      line(ctx,x*length,y*length,x*extend,y*extend,s>.66?hue:white,.12+s*.45,.5+s)
    }
    for(let k=shells.length-1;k>=0;k--){
      const {m,posts}=shells[k],z=k-travel+1.52
      if(z<.16)continue
      const size=zone*(1+bass*.032)/z
      const focus=clamp(1-abs(z-1.035)*.47)
      const alpha=clamp(1.35/(z**.91))*ease((z-.17)*2)
      const c=PALETTE[k]
      const drift=travel-k
      ctx.save()
      ctx.translate(size*.13*sin(drift*.74),size*.09*cos(.88*drift))
      ctx.rotate(.21*drift+.08*sin(k)+.15*px)
      ctx.scale(1+.047*sin(drift),.935+.082*py)
      circle(ctx,0,0,size*.91,c,alpha*.71,1.2)
      circle(ctx,0,0,size*1.22,c,alpha*.54,.48)
      circle(ctx,0,0,size*.878,white,alpha*.37,.55)
      const step=TAU/m.days.length
      for(const d of m.days){
        const a=(d.n-1)*step-PI/2,x=size*cos(a),y=size*sin(a)
        const l=1.25+.29*d.score/2544
        line(ctx,x*.895,y*.895,x*l,y*l,c,.4*alpha,.73)
        circle(ctx,0,0,size*1.235,c,alpha*.8,1.7,a,a+step*.85)
        circle(ctx,0,0,size*.897,white,alpha*.71,.9,a,a+step*.48)
        if(z<2.1&&d.n%3===1){
          ctx.save();ctx.rotate(a+PI/2)
          text(ctx,pad(d.n),0,-size*1.265,'10px '+mono,c,alpha*.9)
          ctx.restore()
        }
        if(d.score>1500){
          circle(ctx,x*l,y*l,1.6+focus*2.5,white,alpha,.9)
          circle(ctx,x*l,y*l,7+3*bass,c,.45*alpha,.66)
        }
      }
      for(const {a,r,p,i,image:index} of posts){
        const x=cos(a)*size,y=sin(a)*size
        const bright=p.score>550||i%7===0
        line(ctx,x*.96,y*.96,x*r,y*r,c,alpha*.86,.95)
        ctx.fillStyle=bright?white:c;ctx.globalAlpha=alpha
        const pixel=bright?2.5:1.2
        ctx.fillRect(x*r-pixel/2,y*r-pixel/2,pixel,pixel)
        if(i%2===0){
          const b=posts[(i+8+i%13)%posts.length]
          ctx.beginPath();ctx.moveTo(x*r,y*r);ctx.quadraticCurveTo(x*1.24,y*1.24,cos(b.a)*b.r*size,sin(b.a)*b.r*size)
          ctx.strokeStyle=c;ctx.globalAlpha=alpha*.36;ctx.lineWidth=.66;ctx.stroke()
        }
        if(z<2.6&&index!=null){
          ctx.globalCompositeOperation='source-over'
          const msize=size*(bright?.104:.047)
          image(ctx,atlas,index,x*r,y*r,msize,alpha*(bright?.98:.74))
          if(bright){
            ctx.lineWidth=.69;ctx.strokeStyle=c;ctx.strokeRect(x*r-msize*.5,y*r-msize*.5,msize,msize)
          }
          ctx.globalCompositeOperation='lighter'
        }
      }
      ctx.restore()
    }
    ctx.restore()
    const r=zone*(mobile?.41:.355)
    renderMonth(ctx,{w,h,x:ox,y:oy,r,hue,progress:travel-chosen,chosen,score:active.stats.score,px,py,bass},glass)
    const base=h*(mobile?.79:.838),gap=min(w*.066,h*.091)
    for(let i=0;i<12;i++){
      const x=w/2+(i-5.5)*gap
      text(ctx,SHORT[i].toUpperCase(),x,base,(mobile?9:11)+'px '+mono,PALETTE[i],i===chosen?1:.55)
      if(i===chosen)line(ctx,x-gap*.33,base+6,x+gap*.33,base+6,hue,1,2)
    }
  }
}

// Match complete words once per publication, preserving original snippets.
export function vocabulary(year){
  const words=['гм','трек','Bladee','диджей','интернет','альбом','мерч','игры','клип','слоп','друзей','наушники','музыка','Yung','вечер','видео','онлайн','саундтрек','пока','снова','люди','день','звук','фото','итоги','спасибо','релиз','кино','тусовок','сериал','привет','ремикс','дизайн','жизнь']
  const lexicon=year.posts.map(p=>[p,new Set(p.text.toLowerCase().match(/[а-яёa-z]+/g))])
  return words.map(word=>{
    const posts=lexicon.filter(([,tokens])=>tokens.has(word.toLowerCase())).map(([p])=>p)
    return {word,posts,byMonth:year.months.map((_,m)=>posts.filter(p=>p.month===m).length)}
  })
}
export function createText(year){
  const words=vocabulary(year)
  const rand=randomSequence(406)
  const sparks=Array.from({length:3600},()=>[rand()*TAU,rand(),rand(),rand()])
  const tracks=year.posts.filter(p=>p.text).map(p=>({p,phrase:p.text.replace(/\s+/g,' ').slice(0,62)}))
  return (ctx,{w,h,time,bass=0,px=0,py=0,mobile,captionY,glass})=>{
    const scale=min(w,h),n=min(3,floor(time/3)),moment=words[n],q=time/3-n
    const hue=PALETTE[(n*3+9)%12],float=time*.55
    const cx=w*.5+px*scale*.026,cy=h*(captionY==null?.466:.49)+py*scale*.016
    const radius=min(w*.416,h*(captionY!=null?.348:h<520?.258:.302))
    ctx.save()
    ctx.translate(cx,cy)
    ctx.globalCompositeOperation='lighter'
    for(const [a,d,v,r] of sparks){
      const theta=a+float*(r-.52)*.6
      const rad=scale*(.26+d*.6+.023*sin(theta*7+float*v)+bass*.012)
      const X=rad*cos(theta),Y=rad*sin(theta)*.75
      const l=1.2+5*(moment.byMonth[floor(v*12)]/7)
      line(ctx,X,Y,X+l*sin(theta),Y-l*cos(theta),v>.5?hue:'#cbdefd',.14+.45*r,.6)
    }
    // An orbit per term. The number of moving pulses is its post count.
    const ax=mobile?w*.45:min(w*.36,h*.59)
    const ay=mobile?h*.27:h*.326
    const labels=[]
    for(let i=0;i<words.length;i++){
      const entry=words[i]
      const a=TAU*i/words.length+float*.125
      const z=sin(a*4-float*.63)
      const x=ax*cos(a)*(1+z*.26),y=ay*sin(a)*(1+z*.19)
      const color=PALETTE[i%12],v=.35+.4*(z+1)/2
      const dx=cos(a+.58)*scale*.19,dy=sin(a+.58)*scale*.19
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(dx,dy,x,y)
      ctx.strokeStyle=color;ctx.globalAlpha=v*.46;ctx.lineWidth=.64;ctx.stroke()
      for(let j=0;j<entry.posts.length;j++){
        const u=(j/entry.posts.length+time*.21)%1,b=2*(1-u)*u
        ctx.fillStyle=color;ctx.globalAlpha=v;ctx.fillRect(b*dx+u*u*x,b*dy+u*u*y,1.4,1.4)
      }
      if(!mobile||i%2===0){
        const size=max(10,min(20,scale*.017+z*2))
        const label=entry.word+' / '+entry.posts.length
        const half=label.length*size*.3
        const nearest=Math.hypot(max(0,abs(x)-half),max(0,abs(y)-size))
        let opacity=v*ease((nearest/radius-1.05)*7)
        for(const prior of labels){
          const dx=abs(prior.x-x)-half-prior.half
          const dy=abs(prior.y-y)-size
          opacity*=1-prior.alpha*(1-ease(max(dx,dy)/size))
        }
        if(opacity>.01){
          labels.push({x,y,half,alpha:clamp(opacity*4)})
          text(ctx,label,x,y,size+'px '+mono,color,opacity)
        }
      }
    }
    ctx.globalCompositeOperation='source-over'
    for(let j=0;j<12;j++){
      const i=(j+floor(time*6))%tracks.length
      const k=(time*6)%1
      const entry=tracks[i],f=(j-k)/12
      const yy=(f-.5)*h*.59
      const X=w*.475
      if(!mobile){
        text(ctx,'#'+entry.p.id+'   '+entry.phrase.slice(0,19),-X,yy,'10px '+mono,'#bdd0ee',.39*clamp(sin(f*PI)),'left')
        text(ctx,pretty(entry.p.date).toUpperCase()+'   +'+entry.p.score,X,yy,'10px '+mono,hue,.49*clamp(sin(f*PI)),'right')
      }
    }
    ctx.restore()
    const example=moment.posts[min(moment.posts.length-1,floor(q*3))]
    drawWordDisc(ctx,{w,h,x:cx,y:cy,radius,time,bass,px,py,hue,progress:q,entry:moment,
      prev:words[max(0,n-1)],example,index:n},glass)

    ctx.save()
    ctx.translate(cx,cy)
    const gate=ease(q*16)*ease((1-q)*16)
    const phrase=example.text.replace(/\s+/g,' ')
    const ix=phrase.toLowerCase().indexOf(moment.word.toLowerCase()),left=max(0,ix-(mobile?9:19)),cut=mobile?33:61
    const excerpt=(left?'…':'')+phrase.slice(left,left+cut)+(left+cut<phrase.length?'…':'')
    const y=captionY==null?min(radius+max(28,h*.041),h-128-cy):captionY-cy
    if(y<radius+12){ctx.restore();return}
    const captionFont=(mobile?12:15)+'px '+sans
    const credit=pretty(example.date,true)+'  /  #'+example.id
    // Darken only the moving words behind the two lines of the source excerpt.
    ctx.save()
    ctx.font=captionFont
    const width=max(ctx.measureText(excerpt).width,credit.length*6.6)
    ctx.translate(0,y+4);ctx.scale(width*.72+32,mobile?42:52)
    const shade=ctx.createRadialGradient(0,0,0,0,0,1)
    shade.addColorStop(0,'#030509ff')
    shade.addColorStop(.65,'#030509ed')
    shade.addColorStop(1,'#03050900')
    ctx.fillStyle=shade;ctx.globalAlpha=gate;ctx.fillRect(-1,-1,2,2)
    ctx.restore()
    ctx.font=captionFont;ctx.textAlign='center';ctx.fillStyle=white;ctx.globalAlpha=gate
    ctx.fillText(excerpt,0,y,w*.91)
    text(ctx,credit,0,y+20,'11px '+mono,hue,gate)
    ctx.restore()
  }
}
