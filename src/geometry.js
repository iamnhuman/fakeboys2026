import { PALETTE, TINTS } from './data.js'

const {sin,cos,sqrt,exp,PI,max,min,floor}=Math
export const TAU=2*PI
export const clamp=(n,lo=0,hi=1)=>max(lo,min(hi,n))
const mix=(a,b,t)=>a+(b-a)*t
const colors=PALETTE.map(rgb)
const cool=TINTS.map(rgb)
export function rgb(hex) { return [1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)/255) }
export function randomSequence(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
function colorAt(theta){
  const a=((theta+PI/2)*6/PI+24)%12, i=floor(a)
  const from=colors[i], to=colors[(i+1)%12]
  return from.map((v,c)=>mix(v,to[c],a-i))
}
export function ridge(a,d=0) {
  return .676+.038*sin(3*a+1.1)+.024*cos(a*5-.1)+.017*sin(8*a)+.019*cos(14*a+.6)+d*.034
}
export function mountain(m,x,h){
  // One ridge per month. The sample height is the daily total.
  const t=m/11
  return [(x/30-.5)*1.62+(.5-t)*.43, -.34+t*1.14-.53*h+(x/30-.5)*.21,t-.45]
}
export function swarmCenters(period){
  const count=period.ranks.length
  return period.ranks.map(({count:n},i)=>{
    const theta=(i-1)*TAU/(count-1)-2.25
    const distance=(i===0?0:i===1?.745:.702+.075*sin(3*i))
    return {x:distance*cos(theta),y:distance*sin(theta),r:.078+.385*sqrt(n/period.stats.score)}
  })
}

// Each vertex stores its 3D target and diameter, followed by RGB and intensity.
// Stable indices let the GPU morph the same particles between chapters.
export function generate(mode,year,period,qty,story=false){
  const rand=randomSequence(1001+mode+(story?54+period.month:0))
  const normal=()=>rand()+rand()+rand()-1.5
  const points=new Float32Array(qty*8)
  let n=0
  function add(x,y,z,size,c,opacity,white=0){
    points[n++]=x; points[n++]=y; points[n++]=z; points[n++]=size
    points[n++]=mix(c[0],1,white); points[n++]=mix(c[1],1,white); points[n++]=mix(c[2],1,white)
    points[n++]=opacity
  }
  const months=year.months, days=year.days
  const centers=swarmCenters(period)
  const peak=period.month
  const strength=m=>peak<0 || peak===m ? 1 : .18
  const weight=period.ranks.map(r=>r.count/period.stats.score)
  const limit=period.ranks.map((_,i)=>weight.slice(0,i+1).reduce((s,v)=>s+v,0))
  const pointScale=clamp(130000/qty,1,1.6)
  for(let i=0;i<qty;i++){
    const q=i/qty
    const light=q<.006, sparkle=rand()>.972
    let size=light?18+rand()*60:sparkle?1.4+rand()*1.7:.58+rand()*.95
    let alpha=(light?.025+rand()*.047:sparkle?.82:.15+rand()*.55)*pointScale
    const white=light?0:sparkle?.47:rand()*.09
    if (story){
      // Twelve colour studies. Each post anchors one filament in chronological
      // order, the reactions set its reach and the media count sets its twist.
      const j=floor(rand()*period.posts.length),p=period.posts[j]
      const a=(j+rand()*.93)/period.posts.length*TAU-PI/2
      const turn=rand()*TAU,freq=2+peak%4
      const band=.065+.165*sqrt(p.score/1220)
      const fold=turn+a*freq+sin(a*3+peak)
      const depth=cos(fold)
      const twist=.22*depth+.075*sin(a*(3+p.media.length)+turn)
      const theta=a+twist+.03*normal()
      const extra=rand()<.12?.28*normal():.026*normal()
      let r=.731+sin(fold)*band+extra
      if(peak%3===0)r+=.081*sin(a*freq+peak)
      if(peak%3===1)r+=.12*cos(theta*2+peak)+.03*sin(a*27)
      if(peak%3===2)r+=.15*(rand()-.16)*cos(theta*freq+peak)
      const tint=colorAt(peak*TAU/12-PI/2+depth*.56+.4*sin(theta))
      add(cos(theta)*r,sin(theta)*r,depth*.42,size,tint,alpha*clamp((r-.48)/.16),white)
    }else if (mode===0 || mode===3){
      const d=days[floor(rand()*days.length)]
      const a=d.angle+(rand()-.5)*TAU/12/months[d.month].days.length
      const value=d.score/2544
      const base=ridge(a,value-.42)
      const t=rand()
      const branch=rand()
      const twist=3*a+1.26*sin(2*a)+.4*cos(5*a)
      const phase=branch<.43?0:branch<.68?2.16:branch<.88?4.43:rand()*TAU
      const fiber=phase+normal()*.67
      const amp=.066+.023*sin(5*a-.3)+.022*cos(7*a)
      const fuzz=(t<.1?.245:t<.4?.085:.028)*normal()
      let r=base+amp*sin(twist+fiber)+fuzz+.017*sin(11*a+fiber)+.012*cos(17*a+phase)
      let z=.23*cos(twist+fiber)+fuzz
      let angle=a+.024*cos(6*a+phase)+fuzz*.27
      if(t>.91){
        // Thin radial jets, with length proportional to the response on that day.
        angle=d.angle+normal()*.003
        r=base+(rand()-.21)*(.08+.26*value)
        z*=.25
      }
      if(t<.036) r+=rand()*.53
      if(mode===3) {r=r*1.17+normal()*.25; alpha*=.22}
      const tint=colorAt(angle+.18*z)
      if(r<.51)alpha*=clamp((r-.42)/.09)
      if(peak>=0 && d.month!==peak) alpha*=.16
      add(cos(angle)*r,sin(angle)*r,z,size,tint,alpha,white)
    }else if(mode===1){
      const m=floor(rand()*12), row=months[m].days
      const u=rand()*(row.length-1)
      const left=floor(u), dx=u-left
      const h=mix(row[left].score,row[left+1].score,dx*dx*(3-2*dx))/2544
      const depth=rand()-.5
      const fall=rand()<.13?rand():1
      const [x,y,z]=mountain(m+depth*.91,u,h*fall*exp(-depth*depth*7))
      const spread=rand()>.875?.12:.005
      add(x+normal()*spread,y+normal()*spread,z+.03*normal(),size,colors[m],alpha*(.56+h)*strength(m),white)
    }else{
      const randWeight=rand()
      let id=limit.findIndex(v=>v>randWeight)
      if(id===-1 || rand()<.21) id=floor(rand()*centers.length)
      const c=centers[id]
      const r=Math.pow(rand(),.67)*(rand()>.82?1.47:1)
      const radial=c.r*r
      const a=TAU*floor(rand()*6)/6+normal()*.85+r*4.2
      let x=c.x+cos(a)*radial, y=c.y+sin(a)*radial
      if(id && rand()<.36){
        const k=rand(), t=k*PI
        x=c.x*k+.25*c.y*sin(t)+normal()*.076
        y=c.y*k-.25*c.x*sin(t)+normal()*.076
      }
      if (r<.20) alpha*=.2
      add(x,y,normal()*.3,size,cool[id],alpha*.57,white)
    }
  }
  return points
}

// Fine continuous streamlines, plus a discrete network of publication nodes.
export function threads(year){
  const rand=randomSequence(2526), paths=[]
  for(let k=0;k<68;k++){
    const phase=TAU*(k%23)/23
    const a0=rand()*TAU
    const length=.5+rand()*3.5
    const start=k<32?0:a0
    const end=k<32?TAU:a0+length
    const path=[]
    for(let a=start; a<=end+.008; a+=.008){
      const twist=3*a+1.26*sin(2*a)+.4*cos(5*a)
      const arm=phase+.23*sin(2*a+k)+.24*sin(7*a+phase)
      const r=ridge(a)+(.085+.014*cos(4*a)+.038*sin(5*a-.3))*sin(twist+arm)+.016*sin(11*a+arm)+.01*cos(17*a+phase)
      const angle=a+.024*cos(6*a+arm)
      path.push([r*cos(angle),r*sin(angle),.225*cos(twist+arm)])
    }
    paths.push(path)
  }
  const nodes=year.posts.map(p=>{
    const d=year.days[p.i], a=d.angle+.013*(rand()-.5)
    const r=ridge(a)+(p.score/1220-.25)*.27+(rand()-.45)*.18
    return [r*cos(a),r*sin(a),rand()*.26-.13,a,.13+rand()*.22,p]
  })
  return {paths,nodes}
}
