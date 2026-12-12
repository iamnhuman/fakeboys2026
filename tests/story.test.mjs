import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indexYear,KEYS} from '../src/data.js'
import {stories} from '../src/panels.js'
import {makeReel,reelPosition,monthMs,cutMs,runtime,timeForDay,storyZoom} from '../src/story-clock.js'
import {animateStory,storyMarkup} from '../src/story-card.js'

const year=indexYear(JSON.parse(readFileSync(new URL('../public/year.json',import.meta.url))))
const reel=makeReel(year,stories(year))

test('90 seconds cover 36 distinct posts with matching stats and no missing dates',()=>{
  assert.equal(runtime,90000)
  assert.equal(cutMs,2500)
  assert.equal(new Set(reel.map(c=>c.post.id)).size,36)
  assert.deepEqual(reel.flatMap(c=>c.metrics.days),year.days)
  for(const {month,stats} of year.months){
    const trio=reel.slice(month*3,month*3+3)
    for(const key of KEYS)assert.equal(trio.reduce((n,c)=>n+c.metrics.stats[key],0),stats[key])
    for(const [slot,cut] of trio.entries()){
      assert.equal(cut.post.month,month)
      assert.equal(cut.slot,slot)
      assert.ok(cut.metrics.posts.includes(cut.post))
      assert.ok(cut.slides.length>=1&&cut.slides.length<=4)
      assert.ok(cut.slides.every(s=>cut.post.media.includes(s)))
      const t=month*monthMs+cutMs*slot
      assert.equal(reel[reelPosition(t).index],cut)
      assert.equal(reel[reelPosition(t+cutMs-.001).index],cut)
      assert.match(storyMarkup(cut),new RegExp('data-post="'+cut.post.id+'"'))
    }
  }
  assert.deepEqual(reel.slice(6,9).map(c=>c.post.id),[21136,21204,21297])
  assert.equal(reelPosition(runtime).index,35)
})

test('Every timeline day seeks into the correct story with the needle at midday',()=>{
  for(const day of year.days){
    const {month,index,fraction}=reelPosition(timeForDay(reel,day))
    assert.equal(month,day.month)
    const {days}=reel[index].metrics
    assert.ok(Math.abs(days[0].i+fraction*days.length-day.i-.5)<1e-8)
  }
})

test('Images and the album click target follow playback, pause and reverse seeking',()=>{
  const scene=reel[7]
  assert.equal(scene.slides.length,4)
  for(const reduced of [false,true]){
    const frames=scene.slides.map(()=>({style:{}}))
    const card={dataset:{},style:{setProperty(){}},querySelector:()=>({children:frames})}
    const root={querySelector:s=>s==='.feature'?card:{style:{}}}
    const animate=animateStory(root,scene)
    for(const i of [0,1,2,3,0,2]){
      const progress=(i+.5)/4
      animate(progress,false,reduced)
      assert.equal(card.dataset.index,scene.slides[i].index)
      assert.equal(frames[i].style.opacity,'1')
      const frozen=JSON.stringify(frames)
      animate(progress,true,reduced)
      assert.equal(JSON.stringify(frames),frozen)
    }
  }
})

test('Zoom uses bounded 10 percent steps and has a one-click reset',()=>{
  let value=100
  const levels=[-1,1,1,1,1,-1,0].map(delta=>value=storyZoom(value,delta))
  assert.deepEqual(levels,[100,110,120,130,130,120,100])
})
