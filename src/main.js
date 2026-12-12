import "@fontsource-variable/manrope/index.css"
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/space-grotesk/latin-500.css'
import './style.css'
import {indexYear,MONTHS,KEYS,WEEK,pad,num,pretty,postsLabel,reactLabel} from './data.js'
import {header,leftPanel,rightPanel,timeline,showTime,stories,pageNames} from './panels.js'
import {createStage} from './stage.js'
import {createShow} from './show.js'
import {dialogs} from './dialog.js'
import {escape,icon} from './icons.js'
import {clamp} from './geometry.js'
import posts from '../public/year.json'
import bass from './bass.json'

const $=s=>document.querySelector(s)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const audio=$('#sound')
const timing=7500
let on=false,level=0
let year,period,dialog,stage,storyboard,show
let view=0,progress=0,story=false,playing=false,counts=null,lastFrame=0
function hideTip(){$('#tip').hidden=true}
function tip(e,a,b){
  const t=$('#tip')
  t.innerHTML='<b>'+escape(a)+'</b><span>'+escape(b)+'</span>'
  t.hidden=false
  t.style.left=clamp(e.clientX+13,7,innerWidth-t.offsetWidth-7)+'px'
  t.style.top=(e.clientY<t.offsetHeight+25?e.clientY+22:e.clientY-t.offsetHeight-13)+'px'
}
function announce(s){$('#live').textContent=s}
async function toggleSound(){
  if(on){audio.pause();return}
  audio.volume=.64
  try{await audio.play()}catch{announce('Не удалось включить звук')}
}
function audioState(){
  on=!audio.paused
  const b=$('#sound-btn')
  b.setAttribute('aria-pressed',String(on))
  b.setAttribute('aria-label',on?'Выключить звук':'Включить звук')
  $('.audio-label').textContent=on?'Звук вкл.':'Звук выкл.'
  if(!on)level=0
}
function updateTransport(){
  $('#play').innerHTML=icon(playing?'pause':'play',18)
  $('#play').title=playing?'Пауза':story?'Продолжить':'Истории года'
  $('#play').ariaLabel=$('#play').title
  $('.listen b').textContent=playing?'Пауза':story?'Продолжить':'Истории года'
  $('#stop').hidden=!story
  $('#app').classList.toggle('story',story)
  updateProgress()
}
function updateProgress(){
  const seconds=story?Math.floor(progress/1000):90
  const timer=$('.listen span'), text=pad(Math.floor(seconds/60))+':'+pad(seconds%60)
  if(timer.textContent!==text)timer.textContent=text
  if(story){
    const d=period.days
    $('#needle').style.left=(d[0].i+(progress/timing%1)*d.length)/year.days.length*100+'%'
  }
}
function refresh(m,mode,force=false){
  const target=m<0?year:year.months[m]
  const old=period
  hideTip()
  view=mode;period=target
  if(old!==period||force){
    const previous=[...document.querySelectorAll('[data-number]')].map(el=>+el.dataset.number)
    $('#stats').innerHTML=leftPanel(period);$('#ranking').innerHTML=rightPanel(period)
    if(!reduced.matches){
      counts={start:performance.now(),from:previous,els:[...document.querySelectorAll('[data-number]')]}
      counter(counts.start)
    }
    showTime(period,story)
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.view===mode)))
  $('#app').dataset.view=mode
  stage.change(mode,period,story?storyboard[m]:null)
  announce(pageNames[mode]+'. '+(m<0?'Весь год':MONTHS[m])+', '+postsLabel(period.stats.count)+', '+reactLabel(period.stats.score))
}
function counter(now){
  const k=clamp((now-counts.start)/770)
  counts.els.forEach((el,i)=>{
    const to=period.stats[KEYS[i]]
    el.textContent=num(Math.round(to+((counts.from[i]??0)-to)*(1-k)**3))
  })
  if(k===1)counts=null
}
function pause(){
  if(playing){playing=false;updateTransport()}
  hideTip()
}
function endStory(){
  story=playing=false;progress=0
  updateTransport();refresh(-1,0,true)
}
function togglePlay(){
  if(!story){
    story=playing=true;progress=0
    refresh(0,0,true)
    if($('#stage').getBoundingClientRect().top<0)$('#stage').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'})
  }else playing=!playing
  updateTransport()
}
function choose(m){
  if(story){
    if(m<0){endStory();return}
    progress=m*timing
    refresh(m,0);updateProgress()
  }else refresh(m,view)
}
function browse(n){
  const m=period.month
  if(story)choose((m+n+12)%12)
  else choose((m+1+n+13)%13-1)
}
function switchView(mode){
  story=playing=false;progress=0
  updateTransport()
  $('#needle').hidden=true
  refresh(period.month,mode)
  const rect=$('#stage').getBoundingClientRect()
  if(rect.bottom<0||rect.top< -rect.height*.4)$('#stage').scrollIntoView({block:'center'})
}
function expanded(){
  const b=$('[data-action="expand"]')
  const yes=Boolean(document.fullscreenElement)||document.body.classList.contains('focus')
  b.innerHTML=icon(yes?'collapse':'expand',19)
  b.title=yes?'Выйти из полноэкранного режима':'Во весь экран'
  b.ariaLabel=b.title
}
async function expand(){
  if(document.body.classList.contains('focus'))document.body.classList.remove('focus')
  else if(document.fullscreenElement)await document.exitFullscreen()
  else if(document.documentElement.requestFullscreen){
    try{await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('focus')}
  }else document.body.classList.toggle('focus')
  expanded()
}
const actions={
  show:()=>show.launch(),
  play:togglePlay, stop:endStory,prev:()=>browse(-1),next:()=>browse(1),
  audio:toggleSound,info:()=>dialog.info(),expand,home:endStory,
  activity:()=>switchView(1),reactions:()=>switchView(2),top:()=>dialog.list(period),
  shuffle:()=>{
    const m=period.media[Math.floor(Math.random()*period.media.length)]
    dialog.post(m.post.id,m.index)
  }
}
function wire(){
  audio.addEventListener('play',audioState);audio.addEventListener('pause',audioState)
  document.addEventListener('fullscreenchange',expanded)
  $('#app').addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b)return
    hideTip()
    const data=b.dataset
    if(data.action)actions[data.action]?.()
    if(data.view!=null)switchView(+data.view)
    if(data.month!=null)choose(!story && +data.month===period.month?-1:+data.month)
    if(data.post)dialog.post(+data.post,Number(data.index))
    if(data.stat)dialog.list(period,data.stat==='count'?'time':data.stat)
    if(data.emoji)dialog.list(period,'score',data.emoji)
  })
  $('#period').addEventListener('change',e=>choose(+e.target.value))
  const hist=$('.histogram')
  const getDay=e=>{
    const rect=hist.getBoundingClientRect()
    return year.days[clamp(Math.floor((e.clientX-rect.left)*year.days.length/rect.width),0,year.days.length-1)]
  }
  hist.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return
    const d=getDay(e)
    stage.focus(d.i)
    tip(e,pretty(d.date,true),postsLabel(d.count)+' · '+reactLabel(d.score))
  })
  hist.addEventListener('pointerleave',()=>{hideTip();stage.focus(-1)})
  hist.addEventListener('click',e=>{
    const d=getDay(e)
    choose(d.month)
    if(story){progress+=timing*(d.n-1)/period.days.length;updateProgress()}
  })
  $('#stats').addEventListener('pointermove',e=>{
    const cell=e.target.dataset.time
    if(!cell){hideTip();return}
    const [i,h]=cell.split('-').map(Number)
    tip(e,WEEK[i]+', '+pad(h)+':00',postsLabel(period.heat[i][h]))
  })
  $('#stats').addEventListener('pointerleave',hideTip)
  document.addEventListener('keydown',e=>{
    if(dialog.isOpen()||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return
    if(e.key==='Escape'){
      if(story)endStory()
      else if(document.body.classList.contains('focus')){document.body.classList.remove('focus');expanded()}
      else if(period.month>=0)choose(-1)
    }
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      browse(e.key==='ArrowRight'?1:-1);e.preventDefault()
    }
    if(e.code==='Space'&&!e.target.closest('button')){togglePlay();e.preventDefault()}
  })
  document.addEventListener('visibilitychange',()=>{lastFrame=0})
  window.addEventListener('scroll',hideTip,{passive:true})
}
function frame(now){
  const dt=lastFrame?Math.min(now-lastFrame,120):0
  lastFrame=now
  if(playing){
    progress+=dt
    if(progress>=timing*12)endStory()
    else {
      const m=Math.floor(progress/timing)
      if(period.month!==m){refresh(m,0);if(!reduced.matches)stage.kick()}
      updateProgress()
    }
  }
  if(counts)counter(now)
  if(on){
    const low=(bass[Math.floor(audio.currentTime*20)]||0)/255
    level+=(low**1.65-level)*.42
    document.querySelector('.wave').style.setProperty('--volume',level.toFixed(2))
  }
  if(show.open())show.draw(dt/1000,level,on)
  else stage.draw(now,dt/1000,level,reduced.matches,dialog.isOpen(),progress/timing%1)
  requestAnimationFrame(frame)
}
async function boot(){
  year=indexYear(posts)
  storyboard=stories(year)
  $('#bar').innerHTML=header()
  $('#timeline').innerHTML=timeline(year)
  dialog=dialogs(year,{pause,silence:()=>audio.pause()})
  stage=createStage(year,{tip,hideTip,month:choose,post:dialog.post})
  show=createShow(year,{pause,toggleSound,expand,reduced:()=>reduced.matches})
  wire()
  refresh(-1,0)
  requestAnimationFrame(frame)
}
boot().catch(error=>{
  console.error(error)
  $('#app').innerHTML='<p class="error">Не удалось открыть итоги. <a href="./index.html">Обновить страницу</a></p>'
})
