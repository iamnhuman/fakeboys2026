import {WEEK,SHORT,TINTS,PALETTE,KEYS,num,pad,buckets,thumb,pretty,postsLabel,MEDIA,MONTHS} from './data.js'
import {icon,emoji,escape,wordmark} from './icons.js'

export const metrics=['Публикации','Реакции','Медиафайлы','Звёзды']
const symbols=['post','heart','photo','star']
export const pageNames=['Обзор','Активность','Реакции','Медиа']
export function header(){
  return `<button class="brand" data-action="home" aria-label="FAKEBOYS/1, весь год">${wordmark}</button>
  <nav aria-label="Визуализация">${pageNames.map((s,i)=>`<button data-view="${i}">${icon(['orbit','pulse','heart','photos'][i],18)}${s}</button>`).join('')}</nav>
  <div class="tools">
    <button id="sound-btn" data-action="audio" aria-label="Включить звук" aria-pressed="false" title="Aleksey Nickel · FB1/EVENT EKB"><span class="wave">${[5,11,17,8,13,5,9].map((h,i)=>`<i style="height:${h}px;animation-delay:-${(i*89)%530}ms"></i>`).join('')}</span><span class="audio-label">Звук выкл.</span></button>
    <button data-action="info" class="tool" aria-label="Об итогах" title="Об итогах">${icon('circle',20)}</button>
    <button data-action="expand" class="tool" aria-label="Во весь экран" title="Во весь экран">${icon('expand',19)}</button>
  </div>`
}
function spark(days,key,color){
  const v=buckets(days,key)
  const high=Math.max(1,...v)
  const path=v.map((n,i)=> (i?'L':'M')+(i*100/(v.length-1)).toFixed(2)+' '+(31-n/high*28).toFixed(2)).join('')
  return `<svg class="spark" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 35">
    <defs><linearGradient id="area-${key}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".37"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <path d="${path}V35H0Z" fill="url(#area-${key})"/><path d="${path}" stroke="${color}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" fill="none" vector-effect="non-scaling-stroke"/>
    </svg>`
}
function section(name,action,label){
  const word='<span class="notch"></span>'+name
  return action?`<button class="section-title" data-action="${action}" aria-label="${label||name}">${word}${icon('more',15)}</button>`:`<h2 class="section-title">${word}</h2>`
}
export function leftPanel(p){
  const max=Math.max(...p.heat.flat())
  return `<section class="summary">
    <h2 class="section-title"><span class="notch"></span>Статистика<span class="dates">${p.days[0].date.slice(5).split('-').reverse().join('.')} – ${p.days.at(-1).date.slice(5).split('-').reverse().join('.')}</span></h2>
    <div class="stat-grid">${KEYS.map((key,i)=>`<button class="stat" data-stat="${key}" style="--tone:${TINTS[i]}">
      <span>${icon(symbols[i],16)}${metrics[i]}</span>
      <strong data-number="${p.stats[key]}">${num(p.stats[key])}</strong>
      ${spark(p.days,key,TINTS[i])}
    </button>`).join('')}</div>
    </section>
    <section class="activity">
    ${section('Часы постинга','activity','Открыть график активности')}
    <div class="clock-map">
      ${p.heat.map((row,i)=>`<span>${i%2===0?WEEK[i]:''}</span>`+row.map((v,h)=>`<i data-time="${i}-${h}" style="--weight:${v? .12+.88*(v/max)**.78:0}"></i>`).join('')).join('')}
      <span></span><div class="hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    </div>
    <div class="peak"><span>${icon('clock',13)}Пик постинга</span><b>${pad(p.peak)}:00 – ${pad(p.peak+1)}:00</b></div>
    </section>`
}
export function preview(post) {
  const media=post.media[0]
  return `<span class="preview">${media?`<img src="${thumb(media.index)}" alt="" loading="lazy">`:icon('post',21)}${media&&['video','round','gif'].includes(media.type)?icon('play',15):''}</span>`
}
export function caption(post){
  return escape(post.text.trim().replace(/\s+/g,' ')||MEDIA[post.media[0]?.type]||'Пост без подписи')
}
export function rightPanel(p){
  return `<section class="hitlist">
    ${section('Топ постов','top','Смотреть рейтинг публикаций')}
    <div class="podium">${p.sorted.slice(0,3).map((post,i)=>`<button class="hit" data-post="${post.id}">
      ${preview(post)}<span class="place">0${i+1}</span>
      <span class="hit-copy"><span class="snippet">${caption(post)}</span>
      <small>${pretty(post.date)} <b>${icon('heart',12)} ${num(post.score)}</b></small></span>
    </button>`).join('')}</div>
    <button class="all-posts" data-action="top">Все публикации${icon('next',13)}</button>
  </section>
  <section class="react-list">
    ${section('Топ реакций','reactions','Смотреть все реакции')}
    <div class="bars">${p.ranks.slice(0,5).map(({icon:e,count,tint})=>`<button data-emoji="${e}" style="--tone:${tint}">
      <span class="emoji">${emoji(e)}</span><span class="bar"><i style="width:${count*100/p.ranks[0].count}%"></i></span><b>${num(count)}</b>
    </button>`).join('')}</div>
  </section>`
}

export function timeline(year){
  const max=Math.max(...year.days.map(d=>d.score))
  const bars=year.days.map((d,i)=>{
    const x=i*4+1,h=2+d.score/max*57
    return `<rect x="${x}" y="${61-h}" width="2.35" height="${h}" fill="${d.count?'url(#spectrum)':'#454c5b'}" data-day="${i}"/>`
  }).join('')
  const stops=PALETTE.map((color,i)=>`<stop offset="${i/11}" stop-color="${color}"/>`).join('')
  return `<div class="transport">
    <button data-action="play" id="play" title="Истории года" aria-label="Истории года">${icon('play',18)}</button>
    <button class="listen" data-action="play"><b>Истории года</b><span>01:30</span></button>
    <button id="stop" hidden data-action="stop" aria-label="Выйти из истории">${icon('close',15)}</button>
  </div>
  <div class="track">
    <div class="histogram">
      <svg preserveAspectRatio="none" aria-hidden="true" viewBox="0 0 ${year.days.length*4} 62">
      <defs><linearGradient id="spectrum" gradientUnits="userSpaceOnUse" x2="${year.days.length*4}">${stops}</linearGradient></defs>${bars}</svg>
      <i id="needle" hidden></i>
    </div>
    <div class="time-months">${SHORT.map((s,i)=>`<button style="flex:${year.months[i].days.length};--tone:${PALETTE[i]}" data-month="${i}" aria-label="${MONTHS[i]}">${s}</button>`).join('')}</div>
  </div>
  <div class="period-pick">
    <button data-action="prev" aria-label="Предыдущий месяц">${icon('prev',15)}</button>
    <label><span id="period-label">Весь год</span>${icon('down',12)}
    <select id="period" aria-label="Период"><option value="-1">Весь год</option>${MONTHS.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}</select></label>
    <button data-action="next" aria-label="Следующий месяц">${icon('next',15)}</button>
  </div>`
}
export function showTime(p,story=false){
  const i=p.month
  document.querySelector('#period').value=i
  document.querySelector('#period-label').textContent=i<0?'Весь год':MONTHS[i]
  document.querySelectorAll('.time-months button').forEach((b,n)=>b.classList.toggle('active',n===i))
  const a=p.days[0].i, b=p.days.at(-1).i
  document.querySelectorAll('.histogram rect').forEach((r,n)=>{r.style.opacity=n>=a&&n<=b?'1':'.21'})
  document.querySelector('#needle').hidden=!story
}

export function stories(year){
  // Monthly selection, independent of the "most reacted" ranking.
  return [
    [20766,'«гм, есть выжившие?»','Первый пост года вышел в 07:30. В итоге под ним набралась 681 реакция.'],
    [21015,'Две буквы','Один короткий «гм» собрал 1 004 реакции. Третье место за весь год.'],
    [21297,'10 лет FAKEBOYS','«Просто рад видеть вас каждый день в комментариях, лайках, на редких ивентах».'],
    [21364,'За что платят диджеям?','Самая дорогая дискуссия года. За один пост прилетело 100 звёзд.'],
    [21562,'Платина из LEGO','В Милане нашёлся магазин, где можно собрать рэпера по частям. Процесс в девяти кадрах.'],
    [21700,'Ну, погоди!','Встретились два мира. Между Backrooms и советским мультфильмом ровно 50 лет.'],
    [21948,'Танцпол в ЕКБ','Aleksey Nickel выложил свой сет с FB1/EVENT. Включи звук, чтобы услышать фрагмент.'],
    [22134,'Mirror’s Edge','В августе вернулись в 2008-й. Этот пост собрал больше всего реакций за месяц.'],
    [22269,'Янглин вернулся','В сентябре вышло 105 постов. Это самый активный месяц года.'],
    [22471,'Самый громкий день','11 октября вы оставили 2 544 реакции под постами этого дня. Рекорд года.'],
    [22713,'13 лет ожидания','«10 из 10, очень круто». А за месяц в канале появилось 204 медиафайла.'],
    [22947,'До встречи в ленте','С 2 июля и до 12 декабря посты выходили каждый день. 164 дня подряд.']
  ].map(([id,title,body])=>({post:year.byId.get(id),title,body}))
}
