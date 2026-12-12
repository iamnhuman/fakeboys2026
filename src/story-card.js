import {PALETTE,asset,thumb,num,pretty,pad} from './data.js'
import {icon,escape} from './icons.js'
import {clamp} from './geometry.js'
import {cutMs} from './story-clock.js'

const isClip=media=>['video','round','gif'].includes(media.type)
export function storyMarkup(story){
  const {post,title,body,slides=post.media,slot=0}=story
  const images=slides.map(media=>isClip(media)
    ?`<video muted playsinline preload="none" poster="${thumb(media.index)}"></video>`
    :`<img src="${thumb(media.index)}" alt="" decoding="async">`).join('')
  return `<button class="feature" data-post="${post.id}" data-index="${slides[0].index}" style="--tone:${PALETTE[post.month]}">
      <span class="shot"><span class="frames">${images}</span><span class="open-shot">${icon('more',14)}</span></span>
      <span class="date">${pretty(post.date,true)} 2026</span><b>${escape(title)}</b>
      <span class="narrative">${escape(body)}</span>
      <span class="film-data">${icon('heart',12)} ${num(post.score)} ${post.stars?icon('star',12)+' '+num(post.stars):''}</span>
    </button>
    <span class="act" style="--tone:${PALETTE[post.month]}">${pad(post.month+1)} / 12
      <span class="cut-meter" aria-hidden="true">${[0,1,2].map(i=>`<i class="${i<slot?'past':i===slot?'now':''}"></i>`).join('')}</span>
    </span>`
}

// Use the timeline as the single clock for media, including after seeks and
// for a paused page. Never let a video replace the user's chosen soundtrack.
export function animateStory(root,story){
  const button=root.querySelector('.feature')
  const frames=[...button.querySelector('.frames').children]
  const slides=story.slides||story.post.media
  const meter=root.querySelector('.cut-meter .now')
  let active=-1,video=null,requested=false,lastReduced
  return (progress,stopped,reduce)=>{
    const f=clamp(progress)*frames.length
    const index=Math.min(frames.length-1,Math.floor(f))
    const local=f-index
    const media=slides[index],image=frames[index]
    if(active!==index||lastReduced!==reduce){
      lastReduced=reduce
      if(video)video.pause()
      active=index
      requested=false
      video=isClip(media)?image:null
      frames.forEach((node,i)=>node.style.opacity=i===index?'1':'0')
    }
    if(video){
      if(stopped||reduce){
        if(requested)video.pause()
        requested=false
      }else if(!requested){
        if(!video.hasAttribute('src'))video.src=asset(media)
        video.muted=true
        requested=true
        video.play().catch(()=>{}) // the poster is the fallback for autoplay restrictions
      }
      const target=local*cutMs/(1000*frames.length)
      if(!reduce&&video.readyState>=1&&Math.abs(video.currentTime-target)>.2){
        video.currentTime=Math.min(target,video.duration)
      }
    }
    const blend=index===0||reduce?1:clamp(local*5)
    const shown=slides[blend<.5?index-1:index]
    if(+button.dataset.index!==shown.index)button.dataset.index=shown.index
    if(reduce){
      image.style.transform='none'
      button.style.setProperty('--arrival',1)
      meter.style.transform='scaleX(1)'
      return
    }
    const dir=index%2?-1:1
    image.style.opacity=String(blend)
    if(index)frames[index-1].style.opacity=String(1-blend)
    image.style.transform='translate3d('+dir*(local-.5)*7+'%,'+((.5-local)*4)+'%,0) scale('+(1.085+.145*local)+')'
    meter.style.transform='scaleX('+progress+')'
    button.style.setProperty('--arrival',Math.min(1,progress*7))
  }
}
