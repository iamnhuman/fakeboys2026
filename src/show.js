import {createTransit,createText} from './transit.js'
import {createStrata} from './strata.js'
import {createSynapse} from './synapse.js'
import {createAtlas} from './atlas.js'
import {icon,wordmark} from './icons.js'
import {clamp,randomSequence} from './geometry.js'
import {pad,num,SHORT,TINTS,KEYS} from './data.js'
import {createGlassCounter} from './glass-counter.js'

export const scenes=[
  ['Сеть реакций','400 872 реакции · 9 эмодзи','#66eee0', createSynapse],
  ['Сквозь год','1 070 постов · 342 активных дня','#bd9cff', createTransit],
  ['Рельеф канала','346 дней · 4 слоя','#fc8dba', createStrata],
  ['Словарь ленты','В скольких постах встречается слово','#ffb886', createText],
  ['Фотопоток','1 838 медиафайлов · один год','#62f2e7', createAtlas]
]
const length=12*scenes.length
const clock=n=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60))
function scope(year){
  // Each 12 second act runs one pass over the twelve monthly totals.
  const curves=KEYS.map((key,j)=>{
    const values=year.months.map(m=>m.stats[key])
    const tallest=Math.max(...values)
    const bars=values.map(value=>`<i style="height:${100*value/tallest}%"></i>`).join('')
    return `<div style="--tone:${TINTS[j]}"><span class="scope-chart">${bars}</span>
      <span class="scope-values"><small>${['Посты','Реакции','Медиа','Звёзды'][j]}</small><b></b></span></div>`
  }).join('')
  return `<div class="scope" aria-hidden="true"><time></time>${curves}</div>`
}
export function createShow(year,api){
  const host=document.createElement('dialog')
  host.id='show'
  host.setAttribute('aria-label','FAKEBOYS/1 — графическое шоу года')
  document.body.appendChild(host)
  host.innerHTML=`<canvas aria-hidden="true"></canvas>
    <div class="film-head">${wordmark}${scope(year)}
      <button data-fn="sound" class="sound-switch"></button>
      <button data-fn="expand" class="tool" aria-label="Полноэкранный режим">${icon('expand',18)}</button>
      <button data-fn="exit" class="tool" aria-label="Закрыть шоу">${icon('close',22)}</button>
    </div>
    <div class="film-title"></div>
    <div class="film-foot">
      <div class="chapters">${scenes.map(([name],i)=>`<button data-scene="${i}" aria-label="${name}">${pad(i+1)} <span>${name}</span></button>`).join('')}</div>
      <div class="film-controls">
        <button data-fn="back" class="tool" aria-label="Предыдущая сцена">${icon('prevtrack',15)}</button>
        <button data-fn="play" class="tool"></button>
        <button data-fn="next" class="tool" aria-label="Следующая сцена">${icon('nexttrack',15)}</button>
        <span class="elapsed"></span>
        <input type="range" min="0" max="${length}" step="0.02" value="0" aria-label="Время шоу">
        <span>${clock(length)}</span>
      </div>
    </div>`
  const $=s=>host.querySelector(s)
  const canvas=$('canvas'),ctx=canvas.getContext('2d',{alpha:false})
  const range=$('input'),control=$('[data-fn="play"]'),sound=$('.sound-switch')
  const title=$('.film-title'),chapters=[...host.querySelectorAll('[data-scene]')]
  const atlas=new Image(),hand=new Image()
  const glass=createGlassCounter(canvas)
  let loading=false, localFallback=false
  function preparePictures(){
    if(loading)return
    loading=true
    const assign=(photos='./public/media/atlas.webp',icon='./public/media/hand.webp')=>{
      atlas.src=photos
      hand.src=icon
    }
    if(location.protocol!=='file:'){assign();return}
    const pack=document.createElement('script')
    pack.ontextures=assign
    pack.onload=()=>pack.remove()
    pack.onerror=()=>{localFallback=true;glass.detach();assign();pack.remove()}
    pack.src='./public/app/film-local.js'
    document.head.appendChild(pack)
  }
  const renderers=[]
  let chapter=-1,play=true,position=0,dirty=true,w,h,dpr,mobile,px=0,py=0,ax=0,ay=0
  let prevSound,initiatedFullscreen=false,shownMonth=-1
  const meters=[...host.querySelectorAll('.scope>div')].map(el=>({value:el.querySelector('b'),bars:el.querySelectorAll('i')}))
  function updateScope(time){
    const month=Math.min(11,Math.floor(time))
    if(shownMonth===month)return
    shownMonth=month
    $('.scope time').textContent=SHORT[month]+' 26'
    meters.forEach(({value,bars},i)=>{
      value.textContent=num(year.months[month].stats[KEYS[i]])
      bars.forEach((bar,j)=>bar.classList.toggle('lit',month===j))
    })
  }
  const rnd=randomSequence(21297)
  const bands=Array.from({length:54},()=>[rnd(),rnd(),rnd()])
  atlas.onload=hand.onload=()=>{dirty=true}
  function resize(){
    if(!host.open)return
    w=host.clientWidth;h=host.clientHeight;mobile=w<740||h<520;dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(4000000/(w*h)))
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    dirty=true
  }
  function setPlay(state){
    play=state
    control.innerHTML=icon(play?'pause':'play',17)
    control.ariaLabel=play?'Пауза':'Воспроизвести'
    if(play&&position>=length)position=0
    dirty=true
  }
  function seek(sec){
    position=clamp(sec,0,length)
    dirty=true
  }
  function launch(){
    api.pause()
    position=0;chapter=-1;prevSound=null
    host.showModal()
    document.documentElement.classList.add('screening')
    preparePictures()
    setPlay(true);control.focus({preventScroll:true})
    resize()
  }
  function setChapter(k){
    glass.detach()
    chapter=k
    const [name,sub,tone,create]=scenes[k]
    if(!renderers[k])renderers[k]=create(year)
    host.style.setProperty('--film',tone)
    title.innerHTML=`<div><span>${pad(k+1)}/05</span><b>${name}</b></div><small>${sub}</small>`
    chapters.forEach((b,i)=>b.setAttribute('aria-current',i===k?'step':'false'))
  }
  function soundLabel(on){
    if(prevSound===on)return
    prevSound=on
    sound.innerHTML=`<span class="wave">${[6,12,18,9,13,6].map((h,i)=>`<i style="height:${h}px;animation-delay:-${i*137}ms"></i>`).join('')}</span>Звук ${on?'вкл.':'выкл.'}`
    sound.setAttribute('aria-pressed',String(on))
  }
  function draw(dt,bass,on){
    soundLabel(on)
    if(!play&&!dirty)return
    if(play)position+=dt
    if(position>=length){position=length;setPlay(false)}
    dirty=false
    const k=Math.min(scenes.length-1,Math.floor(position/12))
    const time=position-12*k,t=time/12
    if(chapter!==k)setChapter(k)
    updateScope(time)
    range.value=position
    range.style.setProperty('--played',(position/length*100)+'%')
    $('.elapsed').textContent=clock(position)
    ax+=(px-ax)*.083;ay+=(py-ay)*.083
    ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.fillStyle='#030509';ctx.fillRect(0,0,w,h)
    ctx.save()
    for(let i=-4;i<=4;i++){
      ctx.fillStyle='#637a9312'
      ctx.fillRect(w*(.5+i*.105),0,.65,h);ctx.fillRect(0,h*(.5+i*.105),w,.65)
    }
    const useGlass=(k===1||k===3)&&!localFallback&&!api.reduced()
    if(!useGlass)glass.detach()
    renderers[k](ctx,{w,h,t,time,bass,px:ax,py:ay,mobile,atlas,hand,
      glass:useGlass?glass:null,safeTop:mobile?103:105})
    ctx.restore()
    // On a cut, open columns of light from the middle out.
    const gate=clamp(time/.53)
    if(gate<1&&!api.reduced()){
      ctx.save()
      for(const [y,v,z] of bands){
        const amt=clamp((gate-v*.43)*1.78)
        ctx.fillStyle='#030509';ctx.globalAlpha=1-amt
        ctx.fillRect(0,y*h,w,2+z*h*.115)
        ctx.fillStyle=scenes[k][2];ctx.globalAlpha=.44*(1-amt)
        ctx.fillRect(w*amt,y*h,w*.12*z,1)
      }
      ctx.restore()
    }
  }
  const go=n=>{seek(12*((chapter+n+scenes.length)%scenes.length));setPlay(true)}
  host.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b){if(e.target===canvas)setPlay(!play);return}
    if(b.dataset.scene!=null){seek(+b.dataset.scene*12);setPlay(true);return}
    switch(b.dataset.fn){
      case 'sound':api.toggleSound();break
      case 'exit':host.close();break
      case 'expand':
        initiatedFullscreen=!document.fullscreenElement
        api.expand();break
      case 'next':go(1);break
      case 'back':go(-1);break
      case 'play':setPlay(!play);break
    }
  })
  host.addEventListener('pointermove',e=>{px=e.clientX/w*2-1;py=e.clientY/h*2-1})
  host.addEventListener('close',()=>{
    glass.detach()
    document.documentElement.classList.remove('screening')
    if(initiatedFullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{})
    initiatedFullscreen=false
  })
  host.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.code==='Space'){setPlay(!play);e.preventDefault()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      const delta=e.key==='ArrowRight'?1:-1
      if(e.target===range)seek(position+delta)
      else go(delta)
    }
  })
  range.addEventListener('input',()=>seek(+range.value))
  new ResizeObserver(resize).observe(host)
  return {launch,draw,open:()=>host.open}
}
