import {MONTHS,PALETTE,num,pad,postsLabel} from './data.js'
import {icon} from './icons.js'

const names=['Весь год',...MONTHS]
const check='<svg class="period-check" aria-hidden="true" width="15" height="15" viewBox="0 0 16 16"><path d="M2 8.5 6 12 14 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'

// All months share one daily scale. The first row compares the monthly totals.
export function periodPicker(year){
  const monthly=year.months.map(m=>m.stats.count)
  const peak=Math.max(...year.days.map(d=>d.count),1)
  const options=[year,...year.months].map(({month:i,days,stats},j)=>{
    const values=j?days.map(d=>d.count):monthly
    const max=j?peak:Math.max(...monthly,1)
    const bars=values.map((v,k)=>{
      const h=v?Math.max(2,Math.round(16*v/max)):1
      return `<rect x="${k*2}" y="${16-h}" width="${j?1.3:1.55}" height="${h}" fill="${j?'currentColor':PALETTE[k]}"/>`
    }).join('')
    return `<div id="period-row-${j}" role="option" data-period="${i}" aria-selected="${j===0}"
        aria-label="${names[j]}, ${postsLabel(stats.count)}" style="--tone:${PALETTE[i]||'var(--mint)'}">
      <span class="period-id">${j?pad(j):icon('orbit',15)}${check}</span>
      <span class="period-name">${names[j]}</span>
      <svg class="period-plot" aria-hidden="true" viewBox="0 0 ${j?62:24} 16" preserveAspectRatio="none">${bars}</svg>
      <span class="period-total">${num(stats.count)}</span>
    </div>`
  }).join('')
  return `<div class="period-control">
    <button id="period" type="button" role="combobox" value="-1" aria-label="Период"
        aria-controls="period-list" aria-expanded="false" aria-haspopup="listbox">
      <span id="period-label">Весь год</span>${icon('down',14)}
    </button>
    <div id="period-menu" hidden>
      <div class="period-head" aria-hidden="true"><span class="notch"></span>Период<span>Посты</span></div>
      <div id="period-list" role="listbox" aria-label="Период">${options}</div>
    </div>
  </div>`
}

export function setPeriod(month){
  const trigger=document.querySelector('#period')
  trigger.value=month
  trigger.style.setProperty('--tone',PALETTE[month]||'var(--mint)')
  document.querySelector('#period-label').textContent=names[month+1]
  document.querySelectorAll('#period-list [role=option]').forEach((option,j)=>{
    option.setAttribute('aria-selected',String(j===month+1))
  })
}

export function wirePeriodPicker(choose){
  const trigger=document.querySelector('#period')
  const menu=document.querySelector('#period-menu')
  const list=document.querySelector('#period-list')
  const rows=[...list.children]
  let active=0, typed='', lastKey=0

  function position(){
    if(menu.hidden)return
    const rect=trigger.getBoundingClientRect()
    const viewport=window.visualViewport
    const x=viewport?.offsetLeft||0, y=viewport?.offsetTop||0
    const w=viewport?.width||window.innerWidth, h=viewport?.height||window.innerHeight
    const gap=9, edge=10
    if(rect.bottom<y||rect.top>y+h){close();return}
    const above=rect.top-y-edge-gap, below=y+h-edge-rect.bottom-gap
    const up=above>=below
    menu.dataset.side=up?'top':'bottom'
    menu.style.maxHeight=Math.max(0,up?above:below)+'px'
    menu.style.maxWidth=Math.max(0,w-2*edge)+'px'
    menu.style.left=Math.max(x+edge,Math.min(rect.right,x+w-edge)-menu.offsetWidth)+'px'
    menu.style.top=(up?rect.top-gap-menu.offsetHeight:rect.bottom+gap)+'px'
  }
  function highlight(index){
    rows[active].classList.remove('pointed')
    active=Math.max(0,Math.min(rows.length-1,index))
    const row=rows[active]
    row.classList.add('pointed')
    trigger.setAttribute('aria-activedescendant',row.id)
    const top=row.offsetTop, bottom=top+row.offsetHeight
    if(top<list.scrollTop)list.scrollTop=top
    else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight
  }
  function open(){
    trigger.focus({preventScroll:true})
    trigger.setAttribute('aria-expanded','true')
    menu.hidden=false
    position()
    highlight(Number(trigger.value)+1)
  }
  function close(){
    menu.hidden=true
    trigger.setAttribute('aria-expanded','false')
    trigger.removeAttribute('aria-activedescendant')
    rows[active].classList.remove('pointed')
    typed=''
  }
  function commit(row){
    close()
    trigger.focus({preventScroll:true})
    choose(Number(row.dataset.period))
  }
  trigger.addEventListener('click',()=>menu.hidden?open():close())
  trigger.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const key=e.key
    if(key==='Tab'){close();return}
    if(key==='Escape'&&menu.hidden)return
    const letter=/^[а-яё]$/i.test(key)
    if(!letter&&!['Escape','Enter',' ','ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'].includes(key))return
    e.stopPropagation()
    e.preventDefault()
    if(key==='Escape'){close();return}
    if(key==='Enter'||key===' '){
      if(!e.repeat)menu.hidden?open():commit(rows[active])
      return
    }
    if(menu.hidden)open()
    if(letter){
      const now=performance.now()
      typed=(now-lastKey<700?typed:'')+key.toLowerCase()
      lastKey=now
      const match=names.findIndex(name=>name.toLowerCase().startsWith(typed))
      if(match!==-1)highlight(match)
    }else if(key==='Home'||key==='End')highlight(key==='Home'?0:rows.length-1)
    else highlight(active+(key==='ArrowDown'||key==='ArrowRight'?1:-1))
  })
  // Keep keyboard focus on the combobox so Tab leaves through the adjacent arrow.
  menu.addEventListener('mousedown',e=>{if(e.target.closest('[data-period]'))e.preventDefault()})
  list.addEventListener('click',e=>{
    const row=e.target.closest('[data-period]')
    if(row)commit(row)
  })
  document.addEventListener('pointerdown',e=>{
    if(!menu.hidden&&!menu.contains(e.target)&&!trigger.contains(e.target))close()
  },true)
  document.addEventListener('focusin',e=>{
    if(!menu.hidden&&e.target!==trigger&&!menu.contains(e.target))close()
  })
  for(const area of [window,window.visualViewport]){
    area?.addEventListener('resize',position,{passive:true})
    area?.addEventListener('scroll',position,{passive:true})
  }
}
