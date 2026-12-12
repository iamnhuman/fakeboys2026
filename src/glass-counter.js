// Liquid Glass UI's dependency-free renderer. The show already has the live
// pixels, so the lens can sample them directly instead of traversing the DOM.
import {getGlassEngine} from './vendor/liquid-glass/engine.ts'

export function createGlassCounter(scene){
  const canvas=document.createElement('canvas')
  canvas.className='glass-counter'
  canvas.setAttribute('aria-hidden','true')
  canvas.hidden=true
  scene.after(canvas)
  const ctx=canvas.getContext('2d')
  let engine,shape,finish
  let active=false

  function decorate(fallback){
    if(!active)return
    const {width,height,cx,cy}=shape
    ctx.save()
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
    ctx.translate(cx,cy)
    finish(ctx,fallback)
    ctx.restore()
  }
  function preview(){
    const dpr=Math.min(2,window.devicePixelRatio||1)
    const {left,top,width,height}=shape
    Object.assign(canvas.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
    canvas.width=Math.round(width*dpr)
    canvas.height=Math.round(height*dpr)
    decorate(true)
  }
  const view={
    canvas,ctx,dirty:true,visible:true,
    step:()=>false,
    lens:()=>shape,
    drawn(){decorate(false)},
    lost(){requestAnimationFrame(()=>{if(active)preview()})}
  }
  function detach(){
    if(!active)return
    active=false
    engine.remove(view)
    shape=finish=engine=null
    canvas.hidden=true
  }
  function glass(_,lens,face){
    const next=getGlassEngine()
    if(next!==engine)detach()
    if(!next)return false
    engine=next
    shape=lens
    finish=face
    if(!active){
      active=true
      canvas.hidden=false
      preview()
      view.dirty=true
      engine.add(view)
    }
    view.repaint=true
    engine.wake()
    return true
  }
  glass.detach=detach
  return glass
}
