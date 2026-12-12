import {period} from './data.js'
import {extraPicks} from './story-picks.js'
import {clamp} from './geometry.js'

export const cutMs=2500
export const monthMs=cutMs*3
export const runtime=monthMs*12

// The same boundaries drive cards, sidebars, the month clock and seeking. No
// fractional days: the last month only contains 1–12 December in this export.
export function makeReel(year,highlights){
  return year.months.flatMap((month,m)=>{
    const cuts=extraPicks[m].map(([id,title,body])=>({post:year.byId.get(id),title,body}))
    cuts.push(highlights[m])
    cuts.sort((a,b)=>a.post.i-b.post.i)
    const edge=i=>Math.round(i*month.days.length/cuts.length)
    return cuts.map((cut,i)=>{
      const days=month.days.slice(edge(i),edge(i+1))
      const metrics=period(days.flatMap(d=>d.posts),days,m)
      const frames=cut.post.media
      // Allow at least 625 ms per image and keep the complete album in the reader.
      const slides=frames.length<=4?frames:Array.from({length:4},(_,k)=>frames[Math.round(k*(frames.length-1)/3)])
      return {...cut,metrics,slides,slot:i}
    })
  })
}

export function reelPosition(elapsed){
  const at=clamp(elapsed,0,runtime)
  const index=Math.min(35,Math.floor(at/cutMs))
  return {index,month:Math.floor(index/3),fraction:at/cutMs-index}
}
export function timeForDay(reel,day){
  const index=reel.findIndex(c=>c.metrics.days.at(-1).i>=day.i)
  const days=reel[index].metrics.days
  return (index+(day.i-days[0].i+.5)/days.length)*cutMs
}
export const storyZoom=(value,delta)=>delta===0?100:clamp(value+delta*10,100,130)
