import {storyMarkup,animateStory} from './story-card.js'
import { MONTHS, PALETTE, SHORT, num, monthTheta, pretty, postsLabel, reactLabel, pad, MEDIA } from './data.js'
import { TAU, clamp, randomSequence, mountain, swarmCenters, threads, generate } from './geometry.js'
import { particleRenderer } from './gpu.js'
import { icon, emoji } from './icons.js'
const {cos,sin,PI,min,max,abs,hypot,floor,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
const smooth=t=>t*t*(3-2*t)
const mono='"IBM Plex Mono", monospace'
const ringPoint=(a,r)=>[cos(a)*r,sin(a)*r]
const sharedLabels=['Обзор','Рельеф активности','Облака реакций','Медиасфера']

function fallback(canvas){
  // Same positions and motion on machines without WebGL2.
  const ctx=canvas.getContext('2d',{alpha:false})
  let old, next
  return {
    assign(a,b){old=a;next=b},
    render({w,h,u,rx,phase,intro,dpr,clock,px,py,loud,orbital,reel=-1}){
      const k=smooth(phase)
      ctx.setTransform(dpr,0,0,dpr,w/2*dpr,h/2*dpr)
      ctx.globalCompositeOperation='source-over';ctx.fillStyle='#000';ctx.fillRect(-w/2,-h/2,w,h)
      ctx.globalCompositeOperation='lighter'
      if(reel>=0)ctx.rotate(TAU*reel)
      const pulse=reel<0?0:.04*sin(TAU*3*reel)
      for(let i=0;i<next.length;i+=8){
        const x=mix(old[i],next[i],k), y=mix(old[i+1],next[i+1],k), z=next[i+2]
        const size=next[i+3]*clamp(u/310,.55,1.65)
        const f=1+pulse+orbital*(.015*sin(clock+x*7-y*5)+loud*.018)+.6*(1-intro)
        const cx=rx*(x*f+px*z*.085), cy=u*(y*f+py*z*.085)
        const alpha=intro*next[i+7]*.73
        ctx.fillStyle='rgba('+floor(255*next[i+4])+','+floor(255*next[i+5])+','+floor(255*next[i+6])+','+clamp(alpha)+')'
        if(size>6){ctx.beginPath();ctx.arc(cx,cy,size*.27,0,TAU);ctx.fill()}
        else ctx.fillRect(cx,cy,size,size)
      }
    }
  }
}

export function createStage(year,api) {
  const stage=document.querySelector('#stage'), labels=stage.querySelector('#labels')
  // Keep the actual button mounted when hover, filtering or resizing replaces labels.
  const controls=document.createElement('div')
  controls.className='stage-control'
  controls.innerHTML=`<div class="core"></div>
    <button class="launch" data-action="show" aria-haspopup="dialog" aria-controls="show">${icon('play',13)} Смотреть шоу</button>`
  const core=controls.querySelector('.core')
  stage.append(controls)
  const ink=stage.querySelector('#ink'), ctx=ink.getContext('2d')
  let surface=stage.querySelector('#points'), renderer
  try{renderer=particleRenderer(surface)}catch(e){console.warn(e)}
  const accelerated=!!renderer
  if(!renderer){
    const fresh=surface.cloneNode()
    surface.replaceWith(fresh);surface=fresh
    renderer=fallback(surface)
  }
  const qty=accelerated?(matchMedia('(max-width:760px)').matches?80500:135000):25500
  const {nodes,paths}=threads(year)
  if(accelerated){
    surface.addEventListener('webglcontextlost',e=>e.preventDefault())
    surface.addEventListener('webglcontextrestored',()=>{
      renderer=particleRenderer(surface)
      if(points)renderer.assign(points,points)
      dirty=true
    })
  }
  const atlas=new Image()
  const rng=randomSequence(346)
  const dust=Array.from({length:1150},()=>[rng()*3.6-1.8,rng()*2.25-1.125,rng(),rng()*TAU])
  let w,h,u,rx,dpr,period=year,mode=0,lastMode=0,points=null,arrive=0,time=0
  let mouseX=0,mouseY=0,px=0,py=0,monthHover=-1,focusDay=-1,burst=0,story=null
  let cloud=[],cloudHit=[],viewAngle=.1,tilt=.13,spin=0,clutch=null,hoverImage=-1
  let dirty=true,reelTime=0,card=null,filmstrip=[]
  atlas.onload=()=>{dirty=true}
  const frame={}

  function size(){
    w=stage.clientWidth; h=stage.clientHeight
    if(!w||!h)return
    dpr=min(devicePixelRatio||1,2)
    for(const c of [surface,ink]){
      c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)
    }
    u=min(w/2.09,h/2.055)
    rx=min(w/2.085,u*clamp(w/h*.875,1,1.16))
    stage.style.setProperty('--unit',u+'px')
    updateLabels()
    dirty=true
  }
  function at(x,y){return 'left:'+(w*.5+x*rx)+'px;top:'+(h*.5+y*u)+'px'}
  function updateLabels(){
    let html=''
    card=null
    if(story){
      labels.innerHTML=storyMarkup(story)
      return
    }
    if(mode>0){
      const sub=['','Высота — реакции за день','Размер — доля реакций','Потяните, чтобы вращать'][mode]
      html+=`<div class="diagram-name"><b>${sharedLabels[mode]}</b><span>${sub}</span></div>`
    }
    if(mode===0){
      html+=year.months.map((m,i)=>{
        const [x,y]=ringPoint(monthTheta(i),.952)
        return `<button style="${at(x,y)};--tone:${PALETTE[i]}" class="month-node ${i===period.month?'active':''}" data-month="${i}" aria-label="${MONTHS[i]}, ${postsLabel(m.stats.count)}">${SHORT[i]}</button>`
      }).join('')
      if(w>h*1.11 && u>200){
        for(const [i,sx,sy] of [[1,1,-1],[4,1,1],[7,-1,1],[10,-1,-1]]){
          const post=year.months.slice(i,i+2).flatMap(m=>m.sorted.slice(0,1)).sort((a,b)=>b.score-a.score)[0]
          const active=period.month<0 || post.month===period.month
          html+=`<button class="outpost ${sx<0?'left':'right'} ${active?'':'muted'}" data-post="${post.id}" style="${at(.865*sx,.796*sy)};--tone:${PALETTE[post.month]}">
          <span>${pretty(post.date)}</span><strong>${icon('heart',12)}${num(post.score)}</strong></button>`
        }
      }
    }else if(mode===1){
      html+=year.months.map((m,i)=>{
        const [x,y]=mountain(i,-1.68,0)
        return `<button class="month-node terrain-label ${i===period.month?'active':''}" style="${at(x*.92,y)};--tone:${PALETTE[i]}" data-month="${i}">${SHORT[i]}</button>`
      }).join('')
    }else if(mode===2){
      html+=swarmCenters(period).map(({x,y},i)=>{
        const row=period.ranks[i]
        return `<button class="nebula" style="${at(x*.96,y*.88+.055)};--tone:${row.tint};--s:${i===0?1.26:1}" data-emoji="${row.icon}" aria-label="${row.icon} ${reactLabel(row.count)}">
          <span>${emoji(row.icon)}</span><strong>${num(row.count)}</strong>
          <small>${(row.count/period.stats.score*100).toFixed(1).replace('.',',')}%</small></button>`
      }).join('')
    }else{
      html+=`<button class="shuffle" data-action="shuffle">${icon('random',15)} Случайный кадр</button>`
    }
    labels.innerHTML=html
    updateCore()
  }
  function updateCore(){
    if(core.hidden)return
    const i=monthHover<0?period.month:monthHover
    if(core.dataset.visible===String(i))return
    core.dataset.visible=i
    if(i<0){
      core.innerHTML=`<span class="eyeline">Итоги года</span><h1>2026</h1>`
    } else {
      const m=year.months[i]
      core.innerHTML=`<span class="eyeline" style="color:${PALETTE[i]}">${MONTHS[i]}</span><h1 class="figure">${m.stats.count}</h1>
      <small>${postsLabel(m.stats.count).split(' ').at(-1)}</small>`
    }
  }
  function change(view,filter,scene){
    const prior=period,wasStory=story
    lastMode=mode; mode=view;period=filter;story=scene;monthHover=-1;focusDay=-1;hoverImage=-1
    stage.dataset.mode=mode;stage.classList.toggle('telling',!!scene)
    core.hidden=mode!==0||!!story
    controls.classList.toggle('docked',core.hidden)
    if(!points||lastMode!==mode||prior!==period||!!wasStory!==!!scene){
      const next=generate(mode,year,period,qty,!!story)
      renderer.assign(points||next,next)
      points=next
      arrive=time
      if((mode===3 || story)&&!atlas.src)atlas.src='./public/media/atlas.webp'
      if(story){
        const random=randomSequence(period.month+930)
        filmstrip=period.media.map((m,i)=>({index:m.index,post:m.post.id,phase:i/period.media.length*TAU,band:random()-.5,drift:random()}))
      }
      if(mode===3){
        cloud=makeCloud(period.media)
        cloudHit=[]
        spin=.3
      }
    }
    dirty=true;updateLabels()
  }
  const line=(x,y,x2,y2,color,lw=1)=>{
    ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
  }
  const arc=(x,y,r,c,lw=1,a=0,b=TAU)=>{
    ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.stroke()
  }
  const ellipse=(r,c,lw=1,a=0,b=TAU)=>{
    ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.beginPath();ctx.ellipse(0,0,rx*r,u*r,0,a,b);ctx.stroke()
  }
  const dot=(x,y,r,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
  }
  function field(){
    ctx.save()
    for(const [x,y,v,t] of dust){
      ctx.globalAlpha=(.22+.12*sin(time*.52+t))*(.4+v)
      ctx.fillStyle=v<.8?'#93b4ca':'#ffffff'
      const sz=v<.94?.95:1.6
      ctx.fillRect(rx*x+px*v*7,u*y+py*v*7+1.8*sin(time*.32+t),sz,sz)
    }
    ctx.restore()
  }
  function polar(){
    const chosen=monthHover>=0?monthHover:period.month
    const opacity=ctx.globalAlpha
    ctx.setLineDash([1,5]);ellipse(.902,'#abc2e988',.9)
    ellipse(.482,'#a4b9d452',.7)
    ctx.setLineDash([])
    ellipse(.883,'#95b2cd40',.6)
    ellipse(.435,'#95b2cd23',.7)
    const fine=rx>210
    for(let i=0;i<360;i++){
      const a=i*PI/180,x=cos(a),y=sin(a)
      if(i%30===0) {
        line(x*rx*.87,y*u*.87,x*rx*.904,y*u*.904,'#afbfd8',1)
        line(x*rx*.42,y*u*.42,x*rx*.464,y*u*.464,'#bcd4ff88',.9)
      } else if(fine || i%2===0){
        const s=i%5===0?.854:.87
        line(x*rx*s,y*u*s,x*rx*.88,y*u*.88,i%5===0?'#b4cde099':'#b9cae467',.65)
        if(i%2===0) line(x*rx*.448,y*u*.448,x*rx*.457,y*u*.457,'#99b9da57',.65)
      }
    }
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<12;i++){
      const theta=monthTheta(i)
      ellipse(.89, PALETTE[i]+(i===chosen?'ff':'5a'),i===chosen?2.2:.8,theta-.215,theta+.215)
      const [x,y]=ringPoint(theta,.886)
      dot(rx*x,u*y,i===chosen?3.1:1.9,PALETTE[i])
    }
    // The 346 daily markers share the coordinates of the publication network.
    for(const d of year.days){
      const a=d.angle,x=cos(a),y=sin(a),s=.49,r=s+d.score/2544*.108
      ctx.globalAlpha=opacity*(chosen<0||d.month===chosen?.59:.23)
      line(rx*x*s,u*y*s,rx*x*r,u*y*r,PALETTE[d.month],fine?1.25:.85)
      if(d.score>1650) dot(rx*x*r,u*y*r,1.25,'#fff')
    }
    ctx.globalAlpha=opacity*.9
    const palette=ctx.createConicGradient?.(-PI/2,0,0)
    for(let i=0;i<=12;i++)palette?.addColorStop(i/12, PALETTE[i%12])
    for(let k=0;k<paths.length;k++){
      if(!fine && k%2) continue
      const path=paths[k], drift=time*.34
      ctx.beginPath()
      const dx=.009*sin(drift+k*.64), dy=.013*cos(drift*.85+k*.2)
      for(let i=0;i<path.length;i++){
        const p=path[i],z=p[2],x=rx*(p[0]+z*px*.105+dx),y=u*(p[1]+z*py*.105+dy)
        if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)
      }
      ctx.globalAlpha=opacity*(k<32?.16:.26)*(chosen<0?1:.54)
      ctx.strokeStyle=palette||'#9ac6f2';ctx.lineWidth=k%6===0?.91:.55;ctx.stroke()
    }
    const speed=(time*.21)%TAU
    for(let i=0;i<nodes.length;i++){
      const [x,y,z,a,weight,p]=nodes[i]
      const xp=rx*(x+z*px*.105),yp=u*(y+z*py*.105)
      const v=chosen<0||p.month===chosen?1:.24
      const glow=max(0,cos(a-speed))**25
      ctx.globalAlpha=opacity*v*(weight+glow*.18)
      const near=nodes[(i+1+i%16)%nodes.length]
      line(xp,yp,rx*(near[0]+near[2]*px*.105),u*(near[1]+near[2]*py*.105),PALETTE[p.month],.61)
      ctx.globalAlpha=opacity*v*(.52+glow*.48)
      const r=clamp(p.score/470,.55,2.3)
      if(i%4===0)ctx.fillStyle='#fff'
      else ctx.fillStyle=PALETTE[p.month]
      ctx.fillRect(xp-r*.5,yp-r*.5,r,r)
      if(p.score>=700||p.i===focusDay){
        dot(xp,yp,1.7,'white')
        arc(xp,yp,3.7+glow*2,PALETTE[p.month],.8)
      }
    }
    ctx.globalAlpha=opacity
    if(focusDay>=0){
      const d=year.days[focusDay],x=cos(d.angle)*rx,y=sin(d.angle)*u
      line(.48*x,.48*y,.9*x,.9*y,'white',1.35);dot(.89*x,.89*y,3,'white')
    }
    ctx.globalCompositeOperation='source-over'
    if(!story && w>h*1.11 && u>200) for(const [i,sx,sy] of [[1,1,-1],[4,1,1],[7,-1,1],[10,-1,-1]]){
      const post=year.months.slice(i,i+2).flatMap(m=>m.sorted.slice(0,1)).sort((a,b)=>b.score-a.score)[0]
      const pt=nodes.find(n=>n[5]===post)
      const x=(pt[0]+pt[2]*px*.105)*rx,y=(pt[1]+pt[2]*py*.105)*u
      const color=PALETTE[post.month]
      ctx.globalAlpha=opacity*(period.month<0||post.month===period.month?1:.24)
      const endX=.842*rx*sx,endY=.796*u*sy
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(.756*rx*sx,endY);ctx.lineTo(endX,endY)
      ctx.lineWidth=.8;ctx.strokeStyle=color+'b0';ctx.stroke()
      dot(x,y,5,'#0c1023');arc(x,y,5.3,color,1);dot(x,y,2.4,'white')
      arc(x,y,8+1.5*sin(time*2+i),color+'88',.85)
      dot(endX,endY,1.65,color)
    }
    ctx.globalAlpha=opacity
    for(let j=0;j<4;j++){
      const a=time*.072+j*PI/2
      ellipse(.423,'#b4d1ef81',.8,a,a+.26)
      ellipse(.427,'#bfd0f278',1.5,a+.16,a+.23)
    }
  }
  function terrain(){
    const raw=ctx.globalAlpha
    ctx.font='10px '+mono;ctx.textAlign='center'
    for(let n=0;n<31;n+=5){
      const [x,y]=mountain(11,n,0),[x2,y2]=mountain(0,n,0)
      line(x*rx*.92,y*u,x2*rx*.92,y2*u,'#b3dcff45',.7)
      ctx.fillStyle='#a4b9ce'
      ctx.fillText(pad(n+1),x*rx*.92,y*u+19)
    }
    for(let i=0;i<12;i++){
      const row=year.months[i]
      const color=PALETTE[i]
      const active=period.month<0||period.month===i
      ctx.globalAlpha=raw*(active?1:.33)
      for(let l=-4;l<=4;l++){
        ctx.beginPath()
        let first=true
        for(let j=0;j<row.days.length-1;j++){
          const a=row.days[j].score,b=row.days[j+1].score
          for(let k=0;k<=8;k++){
            const t=k/8, h=mix(a,b,smooth(t))/2544
            const [x,y]=mountain(i+l*.11,j+t,h*Math.exp(-l*l*.085))
            if(first)ctx.moveTo(x*rx*.92,y*u)
            else ctx.lineTo(x*rx*.92,y*u)
            first=false
          }
        }
        ctx.strokeStyle=color+(l===0?'ee':'65')
        ctx.lineWidth=l===0?1.15:.6
        ctx.stroke()
      }
      const best=row.days.reduce((a,b)=>a.score>b.score?a:b)
      for(const d of row.days){
        const [x,y]=mountain(i,d.n-1,d.score/2544)
        const X=x*rx*.92,Y=y*u
        const highlight=d.i===focusDay || d===best
        dot(X,Y,highlight?2.4:1.3,'white')
        if(highlight)arc(X,Y,5+sin(time*2+d.i),color)
      }
    }
    ctx.globalAlpha=raw
  }
  function nebula(){
    const centers=swarmCenters(period)
    for(let i=1;i<centers.length;i++){
      const {x,y}=centers[i],color=period.ranks[i].tint
      for(let k=-4;k<=4;k++){
        ctx.strokeStyle=color+'3d';ctx.lineWidth=.8;ctx.beginPath()
        for(let j=0;j<=48;j++){
          const t=j/48,s=sin(t*PI)*(.25+.036*k+.019*sin(time+k))
          ctx.lineTo((x*t+y*s)*rx*.96,((y*t-x*s)*.88+.055)*u)
        }
        ctx.stroke()
      }
      const f=(time*.17+i*.575)%1,v=sin(f*PI)*.25
      dot((x*f+y*v)*rx*.96,((y*f-x*v)*.88+.055)*u,1.7,'white')
    }
    centers.forEach(({x,y,r},i)=>{
      const t=time*.29+i*9,X=x*rx*.96,Y=(y*.88+.055)*u
      arc(X,Y,r*u,period.ranks[i].tint+'a0',1,t,t+PI*.72)
      ctx.setLineDash([2,4])
      arc(X,Y,r*u*1.08,period.ranks[i].tint+'88',.65)
      ctx.setLineDash([])
    })
  }
  function makeCloud(media){
    const rnd=randomSequence(114)
    return media.map(m=>{
      const [r,g,b]=m.rgb
      const a=(r-g)*.021+(g-b)*.017+rnd()*3
      const z=(r+g+b)/382.5-1
      const t=(rnd()-.5)*.92
      const y=clamp(z*1.19+t,-1,1)
      const rad=sqrt(1-y*y)*(.46+.54*rnd()**.35)
      return {m,x:cos(a)*rad,y,z:sin(a)*rad,screenX:0,screenY:0,depth:0}
    })
  }
  function photos(){
    if(!atlas.naturalWidth)return
    const c=cos(viewAngle),s=sin(viewAngle),ct=cos(tilt),st=sin(tilt)
    for(const item of cloud){
      const x=item.x*c+item.z*s,z=item.z*c-item.x*s
      const depth=z*ct-item.y*st
      const perspective=1/(1-depth*.19)
      item.screenX=x*rx*.86*perspective
      item.screenY=((item.y*ct+z*st)*.74*perspective+.04)*u
      item.depth=depth
    }
    cloudHit=cloud.sort((a,b)=>a.depth-b.depth)
    const mult=clamp(sqrt(1838/cloud.length),1,2.8)
    const saved=ctx.globalAlpha
    for (const obj of cloudHit) {
      const {m,screenX:x,screenY:y,depth:z}=obj
      const scale=(.054+.034*z)*mult*u*(m.index===hoverImage?1.9:1)
      obj.half=scale*.5
      ctx.globalAlpha=saved*clamp(.69+.43*z)
      ctx.drawImage(atlas,m.index%44*80+1,floor(m.index/44)*80+1,78,78,x-scale/2,y-scale/2,scale,scale)
      if(m.index===hoverImage){
        ctx.strokeStyle='#fff';ctx.strokeRect(x-scale/2,y-scale/2,scale,scale)
      }
    }
    ctx.globalAlpha=saved
  }
  function montage(reduce){
    const flow=reduce?.5:reelTime
    const tint=PALETTE[period.month],alpha=ctx.globalAlpha
    const local=clamp(reelTime*3-story.slot)
    const peak=reduce?0:sin(PI*local)
    // The date ring tracks the playhead. A bright sector follows each cut.
    const start=-PI/2+story.slot*TAU/3
    const sweep=start+local*TAU/3
    ellipse(.511,'#c6d7ff36',.65)
    ellipse(.511,tint,.9,start,start+TAU/3)
    if(!reduce){
      ellipse(.511,'#ffffffdc',1.6,start,sweep)
      dot(rx*.511*cos(sweep),u*.511*sin(sweep),2.55,'#fff')
    }
    for(let i=0;i<4;i++){
      const offset=-flow*TAU+i*PI/2
      ellipse(.53+i*.004,tint+'a0',.8,offset,offset+1.2)
      ellipse(.969,tint+'55',.65,offset,offset+.79)
    }
    for(const d of period.days){
      const a=TAU*((d.n-1)/period.days.length)-PI/2
      const x=rx*cos(a),y=u*sin(a)
      const r=.565+d.score/2544*.15
      const weight=reduce?0:max(0,cos(a-sweep))**42
      line(x*.55,y*.55,x*r,y*r,weight>.25?'#fff':tint+'8f',.9+weight)
      dot(x*r,y*r,1.3+2.2*weight,'#fff')
    }
    if(!atlas.naturalWidth)return
    const enter=.62+.38*smooth(clamp(flow*5.5))*smooth(clamp((1-flow)*6))
    for(const item of filmstrip){
      const a=item.phase+flow*TAU*.73+sin(TAU*flow)*item.drift*.22
      const phase=a*(period.month%4+2)+flow*2.8+item.band*3.6
      const z=cos(phase),featured=item.post===story.post.id
      const r=.774+.094*sin(phase)+.17*item.band+(1-enter)*.37+peak*z*.048
      const x=rx*r*cos(a),y=u*r*sin(a)
      const diameter=u*(.07+.037*z+.03*item.band)*(featured?1.52:1+.19*peak*z)
      ctx.globalAlpha=alpha*enter*(featured?1:.61+.36*z)
      ctx.drawImage(atlas,item.index%44*80+1,floor(item.index/44)*80+1,78,78,x-diameter/2,y-diameter/2,diameter,diameter)
      if(featured||z>.75){
        ctx.strokeStyle=featured?tint:'#ffffffa1';ctx.lineWidth=featured?1.4:.65
        ctx.strokeRect(x-diameter/2,y-diameter/2,diameter,diameter)
      }
    }
    ctx.globalAlpha=alpha
  }
  function draw(now,dt,loud,reduce,stopped,chapter=0){
    reelTime=chapter
    if(story){
      if(!card)card=animateStory(labels,story)
      card(clamp(chapter*3-story.slot),stopped,reduce)
    }
    if(!dirty&&(stopped||(reduce&&!clutch)))return
    dirty=false
    time+=reduce||stopped?0:dt
    if(!clutch && !stopped) {
      viewAngle+=reduce?0:dt*((hoverImage>=0?0:.093)+spin)
      spin*=Math.pow(.95,dt*60)
    }
    px+=((reduce?0:mouseX)-px)*.06;py+=((reduce?0:mouseY)-py)*.06
    // A paused seek must already show the chosen month's colours.
    if(story&&stopped&&time===arrive)arrive=time-1.15
    const phase=reduce?1:clamp((time-arrive)/1.15)
    const intro=reduce?1:smooth(clamp((time+.16)/1.32))
    const orbital=mix(lastMode===0||lastMode===3?1:0,mode===0||mode===3?1:0,phase)
    const R=rx*([1,.92,.96,1][mode]),U=mode===2?u*.88:u
    if(!stopped)burst*=.91
    Object.assign(frame,{reel:story&&!reduce?reelTime:-1,w,h,u:U,rx:R,dpr,clock:time,px,py,phase,intro,orbital,loud,burst})
    renderer.render(frame)
    ctx.setTransform(dpr,0,0,dpr,w/2*dpr,h/2*dpr)
    ctx.clearRect(-w/2,-h/2,w,h)
    field()
    ctx.globalAlpha=intro*(lastMode!==mode?smooth(clamp((phase-.32)/.68)):1)
    if(story)montage(reduce)
    else if(mode===0)polar()
    else if(mode===1)terrain()
    else if(mode===2)nebula()
    else photos()
    ctx.globalAlpha=1
  }
  const pos=e=>{const box=stage.getBoundingClientRect();return [e.clientX-box.left-w/2,e.clientY-box.top-h/2]}
  function nearestDay(x,y){
    if(mode===1){
      let dist=22, hit=null
      for(const d of year.days){
        const [X,Y]=mountain(d.month,d.n-1,d.score/2544)
        const delta=hypot(x-X*rx*.92,y-Y*u)
        if(delta<dist){dist=delta;hit=d}
      }
      return hit
    }
    if(mode!==0)return null
    const r=hypot(x/rx,y/u)
    if(r<.44||r>.913)return null
    const a=Math.atan2(y/u,x/rx)
    const f=(a*6/PI+15.5)%12,row=year.months[floor(f)].days
    return row[floor(f%1*row.length)]
  }
  const hitAt=(x,y)=>cloudHit.findLast(o=>abs(x-o.screenX)<=o.half&&abs(y-o.screenY)<=o.half)
  stage.addEventListener('pointermove',e=>{
    const [x,y]=pos(e)
    mouseX=x/(w/2);mouseY=y/(h/2)
    dirty=true
    if(story)return
    const btn=e.target.closest('button')
    const id=btn?.dataset.month
    if(monthHover!==Number(id??-1)){monthHover=Number(id??-1);updateCore()}
    if(mode===3 && clutch){
      const dx=x-clutch.x,dy=y-clutch.y
      if(abs(dx)+abs(dy)>2)clutch.drag=true
      viewAngle+=dx*.009;tilt=clamp(tilt+dy*.007,-1.55,1.55)
      spin=dx*.15;clutch.x=x;clutch.y=y
      hoverImage=-1
      api.hideTip();return
    }
    if(e.pointerType==='touch')return
    stage.classList.remove('pick')
    if(btn){api.hideTip();return}
    if(mode===3){
      const obj=hitAt(x,y)
      hoverImage=obj?.m.index??-1
      if(obj){
        const m=obj.m
        api.tip(e,pretty(m.post.date)+' · '+MEDIA[m.type],m.post.text.slice(0,62)||reactLabel(m.post.score))
        return
      }
    }
    const d=nearestDay(x,y)
    focusDay=d?.i??-1
    if(d){
      stage.classList.add('pick')
      api.tip(e,pretty(d.date,true),postsLabel(d.count)+' · '+reactLabel(d.score))
    }else api.hideTip()
  })
  stage.addEventListener('pointerleave',()=>{
    mouseX=mouseY=0;hoverImage=monthHover=focusDay=-1;dirty=true;api.hideTip();updateCore()
  })
  stage.addEventListener('pointerdown',e=>{
    if(mode===3&&!e.target.closest('button')){
      const [x,y]=pos(e)
      clutch={x,y,drag:false}
      stage.setPointerCapture(e.pointerId)
    }
  })
  let dragged=false
  stage.addEventListener('pointerup',()=>{dragged=clutch?.drag;clutch=null})
  stage.addEventListener('pointercancel',()=>{clutch=null})
  stage.addEventListener('click',e=>{
    if(story||e.target.closest('button')||dragged)return
    const [x,y]=pos(e)
    if(mode===3){
      const obj=hitAt(x,y)
      if(obj)api.post(obj.m.post.id,obj.m.index)
    }else{
      const d=nearestDay(x,y)
      if(d)api.month(d.month)
    }
  })
  new ResizeObserver(size).observe(stage)
  size()
  return {draw,change,focus(i){focusDay=i;dirty=true},kick(){burst=1;dirty=true}}
}
