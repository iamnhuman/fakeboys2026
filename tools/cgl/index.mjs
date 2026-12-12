// Film-only, macOS. Drive the browser's Liquid Glass shader with an offscreen CGL
// render target and a single Canvas2D back layer. No window or browser is created.
import {createCanvas} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync, mkdirSync, statSync, renameSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../../',import.meta.url))
const build=resolve(root,'.work/optics')
function init(){
  const src=resolve(root,'tools/cgl/lens.cc')
  const dest=resolve(build,'lens.node')
  mkdirSync(build,{recursive:true})
  if (!existsSync(dest)||statSync(src).mtimeMs>statSync(dest).mtimeMs){
    const temporary=resolve(build,'lens-'+process.pid+'.node')
    const headers=resolve(dirname(process.execPath),'../include/node')
    execFileSync('clang++',['-std=c++17','-O3','-bundle','-undefined','dynamic_lookup','-I'+headers,'-framework','OpenGL',src,'-o',temporary],{cwd:build})
    renameSync(temporary,dest)
  }
  const native=createRequire(import.meta.url)(dest)
  const engine=readFileSync(resolve(root,'src/vendor/liquid-glass/engine.ts'),'utf8')
  function shader(name){
    const start=engine.indexOf('const '+name+' = `')
    if(start<0)throw Error('Missing Liquid Glass '+name)
    const at=engine.indexOf('`',start)+1
    // CGL uses desktop GLSL. Leave both shader bodies unchanged.
    return engine.slice(at,engine.indexOf('`',at)).replace('#version 300 es','#version 150').replace('precision highp float;','')
  }
  // Let the software compiler fold the library's optional multi-lens paths.
  // These are the uniforms for this lens, with no neighbours, droplets,
  // Gaussian blur, or pointer. All optical calculations stay in engine.ts.
  const fixed=`
#define uNearCount 0.0
#define uDropCount 0.0
#define uDrop vec3(0.0)
#define uBlob vec4(0.0)
#define uBlobShape vec2(0.0)
#define uBlobLine vec4(0.0)
#define uBlobMat vec4(0.0,0.0,1.6,0.35)
#define uBlobFade vec2(0.0,0.5)
#define uTextured 1.0
#define uRadial vec2(0.0)
#define uFrostBlur 0.0
#define uFrostPass vec4(0.0)
#define uLightMix 0.0
#define uLight vec4(0.0,0.0,1.0,0.0)
`
  let fragment=shader('FRAGMENT').replace('out vec4 outColor;','$&\n'+fixed)
  function cut(begin,end,replacement='',consumeEnd=false){
    const a=fragment.indexOf(begin),b=fragment.indexOf(end,a+begin.length)
    if(a<0||b<0)throw Error('Liquid Glass shader changed at '+begin)
    fragment=fragment.slice(0,a)+replacement+fragment.slice(b+(consumeEnd?end.length:0))
  }
  cut('vec3 around(', 'float roundRect(')
  cut('  if (uDrop.y >', '  return body;')
  cut('  for (int i = 0; i < 4; i++)', '  return s;')
  cut('  for (int i = 0; i < 4; i++)', '  return f;')
  cut('float radialRatio(', 'void main()')
  for(let i=0;i<4;i++)cut('  if (uNearCount > 0.0) {','\n  }\n','',true)
  cut('if (frostBlur > 0.0 && dist < frostReach)', 'if (split) {')
  cut('} else if (uTextured > 0.5 && (uRadial.x', '// Top reflection.', '}\n')
  cut('  float into = clamp(-dist / mirrorShape.x','  float seenMax =','  vec3 seen=uSurface;\n')
  cut('  vec3 differs = (seen - under)', '  float glassL =')
  fragment=fragment.replace('if (uTextured > 0.5 && uBezel.x > 0.0)', 'if (true)')
  native.setup(shader('VERTEX'),fragment)
  return native
}

// Uniform mapping follows Liquid Glass UI engine.ts, with one circular lens,
// dpr=1, no pointer, no neighbours and no surrounding DOM.
function uniforms(m,w,h){
  const unit=m.unit,k=m.tune||{},r=m.refraction,b=r.bezel,s=m.strength,g=m.glow
  const radius=Math.max(0,Math.min(m.radius,m.hx-.5,m.hy-.5)/unit)
  const outlined=m.outline?.alpha>0?m.outline.width:0
  const mirror=s*(k.mirror??1)*Math.min(1,(1-r.frost)/.4)
  const corners=[radius,radius,radius,radius]
  return {
    uAroundBox:[0,0,1,1],uAroundScale:1,uReach:0,
    uTextured:1,uRefract:r.refract,uMag:r.magnify,uDisp:r.dispersion,
    uBlurCenter:r.blurCenter,uBlurEdge:r.blurEdge,uBlurShift:Math.log2(unit/2.27),
    uFrost:r.frost,uFrostBlur:(r.blur??0)/unit,uFrostMix:r.blurMix??1,
    uBezel:[b.depth/unit,b.bend/unit,b.zoom??1,b.split??0],uBezelShine:b.shine??0,
    uCssPx:1/unit,uSize:[w,h],uUnit:unit,uDevicePx:1/unit,
    uCenter:[m.cx/unit,m.cy/unit],uHalf:[m.hx/unit,m.hy/unit],
    uRadius:radius,uBand:b.depth/unit,uFieldRadius:radius,uCorners:corners,uFieldCorners:corners,
    uBodyX:m.bodyX,uBlobFade:[0,.5],uBlobMat:[0,0,1.6,.35],uBlobLook:[...m.color,k.saturation??1],
    uBevel:Math.max(2,m.bevel),uRim:.55*s*(k.rim??1),uCaustic:.08*s*(k.caustic??1),uInner:.1*s*(k.inner??1),
    uTopRefl:.3*s*(k.reflection??1),uTopBase:.02*s*(k.reflection??1),uRimWidth:k.rimWidth??1,uFresnel:.02*(k.fresnel??1),
    uMirror:[mirror,.7*mirror,.58*Math.min(m.hx,m.hy)/unit,.65],uSeen:[.25,.35,.4,1.8],
    uBounce:[.6,Math.min(1,(1-r.frost)/.4)],uFall:1,uUnder:[.08,.24],
    uBendCurve:k.bendCurve??1.6,uEdgeBand:.35*(k.bendDepth??1),uSaturation:k.saturation??1,uFrostEdge:k.frostEdge??1,
    uShadow:m.shadow*s,uShadowSoft:m.shadowSoftness,uShadowOffset:m.shadowOffset,uShadowFlush:m.shadowFlush?1:0,
    uSurface:m.surface,uColor:m.color,uEdgeClear:m.edgeClear,uBorder:m.border??m.color,
    uBorderWidth:m.border?((m.borderWidth??1)+outlined)/unit:0,uOutline:[...(m.outline?.color??m.color),m.outline?.alpha??0],
    uOutlineWidth:outlined/unit,uBorderAlpha:m.borderAlpha??1,uLightDir:[0,-1],uLightMix:0,
    uGlow:[(g?.x??0)/unit,(g?.y??0)/unit,(g?.r??0)/unit,g?.amount??0],uGlowHalo:[g?.halo?1:0,g?.halo?.amount??0],
    uGlowBlob:g?.blob??1,uLight:[0,0,1,0],
  }
}
let native,back
export function drawGlass(ctx,lens){
  if(!native)native=init()
  const w=Math.round(lens.width),h=Math.round(lens.height)
  if(!back||back.canvas.width!==w||back.canvas.height!==h)back=createCanvas(w,h).getContext('2d')
  back.clearRect(0,0,w,h)
  back.save()
  lens.refraction.paint(back)
  back.restore()
  const frame=back.getImageData(0,0,w,h)
  native.render(frame.data,w,h,uniforms(lens,w,h))
  back.putImageData(frame,0,0)
  ctx.drawImage(back.canvas,lens.left,lens.top,lens.width,lens.height)
}
