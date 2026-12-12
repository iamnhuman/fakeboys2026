import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {indexYear} from '../src/data.js'
import {stories} from '../src/panels.js'
import {createStage} from '../src/stage.js'

test('A single show launcher survives month selection, hover, resize, stories and all views', t=>{
  const year=indexYear(JSON.parse(readFileSync(new URL('../public/year.json',import.meta.url))))
  const core={dataset:{}}, labels={}, events={}, mounted=[]
  let resize, writes=0
  const controls={
    querySelector:sel=>sel==='.core'?core:null,
    classList:{toggle(key,value){this[key]=value}},
    set innerHTML(s){this.html=s;writes++}
  }
  // Exercise the actual stage update paths with no browser or graphics context.
  const surface={cloneNode(){return this},replaceWith(){},getContext(){return null}}
  const stage={
    clientWidth:720,clientHeight:650,dataset:{},style:{setProperty(){}},
    classList:{toggle(){},remove(){}},append:el=>mounted.push(el),
    addEventListener(name,fn){events[name]=fn},
    getBoundingClientRect:()=>({left:0,top:0}),
    querySelector:sel=>sel==='#labels'?labels:surface
  }
  const stubs={
    document:{querySelector:()=>stage,createElement:()=>controls},
    devicePixelRatio:2,Image:class{},
    ResizeObserver:class{constructor(cb){resize=cb}observe(){}}
  }
  for(const [name,value] of Object.entries(stubs)){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name])
    globalThis[name]=value
  }
  const view=createStage(year,{hideTip(){}})
  function check(docked){
    assert.equal(writes,1)
    assert.deepEqual(mounted,[controls])
    assert.match(controls.html,/<button [^>]*data-action="show"[^>]*>.*Смотреть шоу<\/button>/)
    assert.doesNotMatch(labels.innerHTML+core.innerHTML,/data-action="show"/)
    assert.equal(core.hidden,docked)
    assert.equal(controls.classList.docked,docked)
  }
  const october=year.months[9]
  view.change(0,year,null)
  check(false)
  events.pointermove({target:{closest:()=>({dataset:{month:'9'}})},clientX:20,clientY:100})
  assert.match(core.innerHTML,/Октябрь/)
  check(false)
  events.pointerleave()
  assert.match(core.innerHTML,/2026/)
  view.change(0,october,null)
  assert.match(core.innerHTML,/Октябрь/)
  check(false)
  stage.clientWidth=320
  stage.clientHeight=315
  resize()
  check(false)
  for(const period of [year,october])for(const mode of [1,2,3]){
    view.change(mode,period,null)
    check(true)
  }
  view.change(0,october,stories(year)[9])
  check(true)
  view.change(0,year,null)
  check(false)
})
