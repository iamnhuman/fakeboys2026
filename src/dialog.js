import { MONTHS, MEDIA, num, pretty, thumb, asset, link, postsLabel, reactLabel } from './data.js'
import { icon, emoji, escape } from './icons.js'
import { caption, preview } from './panels.js'

const close=`<button class="dismiss tool" data-pop="close" aria-label="Закрыть">${icon('close',20)}</button>`
export function dialogs(year,api){
  const el=document.querySelector('#modal')
  let current=null,mediaIndex=0,rows=[],filtered=[],seen=0,kind,order,token,source,backToList=false,scroll=0,search=''
  function open(title,info,body,back=false){
    el.innerHTML=`<div class="modal-head">${back?`<button data-pop="back" class="tool" aria-label="Вернуться к списку">${icon('prev')}</button>`:''}
      <div><h2 id="dialog-title">${title}</h2><small>${info}</small></div>${close}</div>${body}`
    api.pause()
    if(!el.open)el.showModal()
    el.scrollTop=0
  }
  function info(){
    kind='info'
    open('FAKEBOYS/1 · 2026','1 января — 12 декабря',`<article class="about">
      <h3>Год канала в цифрах</h3>
      <p>Всё начинается с поста «гм, есть выжившие?». С тех пор вышло 1 070 публикаций за 342 активных дня. 29 марта паблику исполнилось 10 лет.</p>
      <button data-pop="post" data-id="21297" class="inline-link">Прочитать пост о десятилетии ${icon('more',15)}</button>
      <h3>Как читать графику</h3>
      <p>Кольцо идёт по часовой стрелке с января. Точки отмечают посты, высота внутренних штрихов и столбцов внизу показывает число реакций за день. Месяц можно выбрать на кольце или нижней шкале.</p>
      <p>В «Активности» каждый хребет — месяц, слева направо идут дни. В «Реакциях» выбери эмодзи, чтобы увидеть посты с этой реакцией. В «Медиа» вращай облако и открывай отдельные кадры.</p>
      <h3>Откуда цифры</h3>
      <p>Выгрузка Telegram от 12 декабря, до 08:31 по времени экспорта. Из 1 888 сообщений составлены публикации. Вложения одного альбома объединены по соседству, времени и отсутствию отдельных реакций.</p>
      <p>Платные звёзды считаются отдельно. Медиафайлы включают фото, видео, кружки, GIF, аудио и стикер. Мини-графики показывают суммы за семь дней, в выбранном месяце — за день.</p>
      <h3>Саундтрек</h3>
      <button data-pop="post" data-id="21948" class="inline-link">Aleksey Nickel · FB1/EVENT EKB ${icon('more',15)}</button>
      <p>Пробел запускает историю и ставит её на паузу. Стрелки переключают месяцы. Esc закрывает окно или завершает историю.</p>
      <a class="telegram" href="https://t.me/fakeboys01" target="_blank" rel="noopener noreferrer">${icon('send',16)} @fakeboys01</a>
      </article>`)
  }
  function list(period,filter='score',e=''){
    source=period;token=e;order=filter;search='';scroll=0;seen=0
    displayList()
  }
  function displayList(){
    kind='list'
    const head=token?emoji(token)+' Реакции':order==='stars'?'Звёзды':order==='files'?'Посты с медиа':'Все публикации'
    const label=source.month<0?'Весь год':source.days.length<year.months[source.month].days.length
      ?source.days[0].n+'–'+pretty(source.days.at(-1).date,true):MONTHS[source.month]
    const options=[['score','По реакциям'],['time','Сначала новые'],['old','Сначала старые'],['stars','По звёздам'],['files','С медиа']]
    open(head,label+' · 2026',`
      <div class="browse-bar"><label>${icon('search',16)}<input type="search" aria-label="Поиск по постам" placeholder="Найти в постах" value="${escape(search)}"></label>
      ${token?'':`<select aria-label="Порядок постов">${options.map(([value,title])=>`<option value="${value}" ${order===value?'selected':''}>${title}</option>`).join('')}</select>`}</div>
      <div class="browse-body"><div class="result-info"></div><div class="entries"></div>
      <button class="load" data-pop="load">Показать ещё</button></div>`)
    const input=el.querySelector('input')
    input.addEventListener('input',()=>{search=input.value; refresh()})
    el.querySelector('select')?.addEventListener('change',e=>{
      order=e.target.value
      el.querySelector('#dialog-title').textContent=order==='stars'?'Звёзды':order==='files'?'Посты с медиа':'Все публикации'
      refresh()
    })
    refresh(Math.max(25,seen))
    el.querySelector('.browse-body').scrollTop=scroll
  }
  function refresh(batch=25){
    rows=token?source.posts.filter(p=>p.reactions[token]).sort((a,b)=>b.reactions[token]-a.reactions[token])
      :order==='stars'?source.posts.filter(p=>p.stars).sort((a,b)=>b.stars-a.stars)
      :order==='files'?source.sorted.filter(p=>p.media.length)
      :order==='time'?source.posts.slice().reverse():order==='old'?source.posts:source.sorted
    const q=search.trim().toLowerCase()
    filtered=rows.filter(p=>!q||p.text.toLowerCase().includes(q)||String(p.id)===q)
    seen=0
    el.querySelector('.entries').innerHTML=''
    el.querySelector('.browse-body').scrollTop=0
    el.querySelector('.result-info').textContent=filtered.length?postsLabel(filtered.length):'По этому запросу постов нет'
    load(batch)
  }
  function load(batch=25){
    const items=filtered.slice(seen,seen+batch)
    el.querySelector('.entries').insertAdjacentHTML('beforeend',items.map((p,i)=>`
      <button data-pop="post" data-id="${p.id}" class="entry">
        <small>${String(i+seen+1).padStart(2,'0')}</small>${preview(p)}
        <span class="hit-copy"><span class="snippet">${caption(p)}</span><small>${pretty(p.date)} · ${p.time}</small></span>
        <b>${token?emoji(token):icon(order==='stars'?'star':'heart',14)} ${num(token?p.reactions[token]:order==='stars'?p.stars:p.score)}</b>
      </button>`).join(''))
    seen+=items.length
    el.querySelector('.load').hidden=seen>=filtered.length
  }
  function post(id,idx){
    const p=year.byId.get(id)
    if(!p)return
    backToList=el.open && kind==='list'
    if(backToList)scroll=el.querySelector('.browse-body').scrollTop
    kind='post';current=p
    mediaIndex=Math.max(0,p.media.findIndex(m=>m.index===idx))
    open('FAKEBOYS/1',pretty(p.date,true)+' 2026 · '+p.time,`
      <article class="post-body">
      ${p.media.length?'<div class="viewer"></div>':''}
      ${p.text?`<p>${escape(p.text)}</p>`:''}
      <div class="reaction-tags">${Object.entries(p.reactions).map(([e,v])=>`<span>${emoji(e)} ${num(v)}</span>`).join('')}
      ${p.stars?`<span>⭐ ${num(p.stars)}</span>`:''}</div>
      <div class="open-link"><span>${reactLabel(p.score)}</span><a class="telegram" href="${link(p.id)}" target="_blank" rel="noopener noreferrer">${icon('send',15)} В Telegram</a></div>
      </article>`,backToList)
    if(p.media.length)showMedia()
  }
  function showMedia(){
    const files=current.media
    const m=files[mediaIndex], src=asset(m), poster=thumb(m.index)
    const root=el.querySelector('.viewer')
    let media=`<img src="${poster}" class="image" alt="${MEDIA[m.type]} из публикации">`
    if(['video','gif','round'].includes(m.type))media=`<video controls playsinline preload="metadata" poster="${poster}" src="${src}"></video>`
    if(m.type==='audio')media+=`<audio controls src="${src}" preload="metadata"></audio>`
    root.innerHTML=`<div class="visual">${media}
      ${files.length>1?`<button class="switch prev" data-pop="prev" aria-label="Назад">${icon('prev')}</button>
      <button class="switch next" data-pop="next" aria-label="Вперёд">${icon('next')}</button>
      <small class="file-count">${mediaIndex+1} / ${files.length}</small>`:''}</div>
      ${files.length>1?`<div class="strip">${files.map((a,i)=>`<button data-pop="media" data-index="${i}" class="${i===mediaIndex?'chosen':''}" aria-label="${MEDIA[a.type]} ${i+1}"><img alt="" src="${thumb(a.index)}"></button>`).join('')}</div>`:''}`
    const picture=root.querySelector('.image')
    if(picture&&m.type!=='audio'){
      const img=new Image()
      img.onload=()=>{picture.src=src}
      img.src=src
    }
    const v=root.querySelector('video,audio')
    if(v){
      v.addEventListener('play',api.silence)
      v.addEventListener('error',()=>{v.replaceWith(Object.assign(document.createElement('img'),{src:poster,className:'image'}))
        root.insertAdjacentHTML('beforeend','<small>Оригинал можно посмотреть в Telegram</small>')})
    }
  }
  function step(n){
    mediaIndex=(mediaIndex+n+current.media.length)%current.media.length
    showMedia()
  }
  el.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b){
      const rect=el.getBoundingClientRect()
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)el.close()
      return
    }
    const a=b.dataset.pop
    if(a==='close')el.close()
    if(a==='load')load()
    if(a==='post')post(+b.dataset.id)
    if(a==='media'){mediaIndex=+b.dataset.index;showMedia()}
    if(a==='next'||a==='prev')step(a==='next'?1:-1)
    if(a==='back')displayList()
  })
  el.addEventListener('keydown',e=>{
    if(kind==='post'&&current.media.length>1&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.matches('video,audio')){
      step(e.key==='ArrowRight'?1:-1);e.preventDefault()
    }
  })
  el.addEventListener('close',()=>{el.innerHTML='';current=null;kind=null})
  return {info,list,post,isOpen:()=>el.open}
}
