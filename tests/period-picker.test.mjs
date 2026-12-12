import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {indexYear,MONTHS,num} from '../src/data.js'
import {timeline} from '../src/panels.js'
import {wirePeriodPicker,setPeriod} from '../src/period-picker.js'

test('Period picker shows the year and all twelve real monthly totals',()=>{
  const year=indexYear(JSON.parse(readFileSync(new URL('../public/year.json',import.meta.url))))
  const html=timeline(year)
  assert.doesNotMatch(html,/<select/)
  assert.match(html,/role="combobox"/)
  assert.match(html,/aria-controls="period-list"/)
  const rows=html.split('role="option"').slice(1)
  assert.equal(rows.length,13)
  for(const [i,p] of [year,...year.months].entries()){
    assert.ok(rows[i].includes('data-period="'+p.month+'"'))
    assert.ok(rows[i].includes('aria-selected="'+(i===0)+'"'))
    assert.ok(rows[i].includes('<span class="period-total">'+num(p.stats.count)+'</span>'))
    assert.equal(rows[i].match(/<rect /g).length,i===0?12:p.days.length)
  }
})

test('Period selection tracks autoplay, supports the keyboard, and stays inside the viewport',t=>{
  // Only events and geometry. No browser or rendering context.
  function element(){
    const handlers={}
    return {
      addEventListener(name,fn){handlers[name]=fn},
      emit(name,props={}){handlers[name]({stopPropagation(){},preventDefault(){},...props})},
      style:{setProperty(){}},dataset:{},classList:{add(){},remove(){}},
      setAttribute(key,value){this[key]=value}, removeAttribute(key){delete this[key]},
      contains(el){return el===this},focus(){this.focused=true}
    }
  }
  let top=520
  const trigger={...element(),getBoundingClientRect:()=>({right:309,top,bottom:top+36})}
  const menu={...element(),hidden:true,offsetWidth:276,offsetHeight:435}
  const rows=Array.from({length:13},(_,j)=>({...element(),id:'period-row-'+j,dataset:{period:j-1},offsetTop:j*40,offsetHeight:40}))
  const list={...element(),children:rows,scrollTop:0,clientHeight:200}
  const label={}
  const elements={'#period':trigger,'#period-menu':menu,'#period-list':list,'#period-label':label}
  const mocks={
    document:{...element(),querySelector:s=>elements[s],querySelectorAll:()=>rows},
    window:{...element(),innerWidth:310,innerHeight:580}
  }
  for(const [key,value] of Object.entries(mocks)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
    globalThis[key]=value
  }
  const choices=[]
  setPeriod(-1)
  wirePeriodPicker(month=>{choices.push(month);setPeriod(month)})
  trigger.emit('click')
  assert.equal(menu.hidden,false)
  assert.equal(menu.dataset.side,'top')
  assert.equal(menu.style.left,'24px')
  assert.equal(trigger['aria-activedescendant'],'period-row-0')
  // Let autoplay advance while the menu is open, then choose another month.
  setPeriod(2)
  assert.equal(label.textContent,MONTHS[2])
  assert.equal(rows[3]['aria-selected'],'true')
  trigger.emit('keydown',{key:'End'})
  assert.equal(trigger['aria-activedescendant'],'period-row-12')
  assert.equal(list.scrollTop,320)
  trigger.emit('keydown',{key:'Enter'})
  assert.equal(menu.hidden,true)
  assert.equal(label.textContent,MONTHS[11])
  assert.equal(trigger.focused,true)
  top=10
  trigger.emit('click')
  assert.equal(menu.dataset.side,'bottom')
  assert.equal(trigger['aria-activedescendant'],'period-row-12')
  trigger.emit('keydown',{key:'Home'})
  trigger.emit('keydown',{key:'Escape'})
  assert.equal(trigger['aria-expanded'],'false')
  assert.equal(label.textContent,MONTHS[11])
  trigger.emit('click')
  list.emit('click',{target:{closest:()=>rows[0]}})
  assert.equal(label.textContent,'Весь год')
  trigger.emit('click')
  document.emit('pointerdown',{target:{}})
  assert.equal(menu.hidden,true)
  assert.deepEqual(choices,[11,-1])
})
