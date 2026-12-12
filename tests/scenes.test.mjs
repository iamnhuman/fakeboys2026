import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,statSync} from 'node:fs'
import {Script} from 'node:vm'
import {indexYear,asset,thumb,MONTHS,num,decl,postsLabel} from '../src/data.js'
import {generate,threads} from '../src/geometry.js'
import {scenes} from '../src/show.js'
import {stories,leftPanel,rightPanel,timeline} from '../src/panels.js'
import {vocabulary} from '../src/transit.js'

const file = name => new URL('../'+name,import.meta.url)
const read = name => readFileSync(file(name),'utf8')
const year=indexYear(JSON.parse(read('public/year.json')))

test('Classic bundle, self-contained fonts and portable file and Pages paths',()=>{
  const html=read('index.html')
  assert.match(html,/<script defer src="\.\/public\/app\/recap.js"/)
  assert.doesNotMatch(html,/type="module"|(?:src|href)="\//)
  const js=read('public/app/recap.js')
  new Script(js)
  assert.doesNotMatch(js,/\bfetch\(|import\.meta|\bimport\(/)
  const css=read('public/app/recap.css')
  assert.ok(css.includes('data:font/woff'))
  assert.doesNotMatch(css,/url\(["']?https?:/)
  const urls=[...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m=>m[1])
  urls.push('./public/media/atlas.webp','./public/media/hand.webp')
  for(const item of year.media)urls.push(asset(item),thumb(item.index))
  for(const path of urls){
    assert.ok(path.startsWith('./public/'),path)
    assert.ok(new URL(path,'https://example.org/fb1/').pathname.startsWith('/fb1/public/'))
    assert.ok(existsSync(file(path)),path)
    assert.ok(statSync(file(path)).size>30,path)
  }
})

test('Every particle state is finite, with stable vertex indices for the morphs',()=>{
  for (const p of [year,...year.months]){
    for (let i=0;i<5;i++){
      const vertices=generate(i%4,year,p,3600,i===4)
      assert.equal(vertices.length,8*3600)
      assert.ok(vertices.every(Number.isFinite))
    }
  }
  const {nodes}=threads(year)
  assert.deepEqual(nodes.map(n=>n[5].id),year.posts.map(p=>p.id))
})

test('file:// texture pack carries the exact images the HTTP show uses for refraction',()=>{
  let encoded
  const currentScript={ontextures:(...uris)=>encoded=uris}
  new Script(read('public/app/film-local.js')).runInNewContext({document:{currentScript}})
  assert.equal(encoded.length,2)
  for(const [i,name] of ['atlas','hand'].entries()){
    assert.match(encoded[i],/^data:image\/webp;base64,/)
    assert.ok(Buffer.from(encoded[i].split(',')[1],'base64')
      .equals(readFileSync(file('public/media/'+name+'.webp'))))
  }
})

test('12 story scenes, 346 timeline columns, and phrase counts agree with the archive',()=>{
  assert.equal(stories(year).length,12)
  stories(year).forEach(({post},i)=>{
    assert.equal(post.month,i)
    assert.ok(post.media[0])
  })
  const words=vocabulary(year)
  assert.deepEqual(words.slice(0,4).map(e=>e.posts.length),[40,18,14,10])
  for(const {posts,byMonth} of words)assert.equal(byMonth.reduce((s,n)=>s+n,0),posts.length)
  assert.equal(timeline(year).match(/data-day=/g).length,346)
  for(const p of [year,...year.months]){
    assert.equal(leftPanel(p).match(/data-time=/g).length,168)
    assert.equal(rightPanel(p).match(/data-post=/g).length,3)
  }
})

// A command sink only. No DOM, graphics driver, browser, or rasterization.
function sink(){
  const alphas=[]
  const tiles=new Set()
  const check=(...args)=>{for(const a of args)if(typeof a==='number'&&!Number.isFinite(a))throw Error('Invalid geometry')}
  const gradient=()=>({addColorStop:check})
  const ctx={
    globalAlpha:1,
    save(){alphas.push(this.globalAlpha)},
    restore(){assert.ok(alphas.length);this.globalAlpha=alphas.pop()},
    createLinearGradient:gradient,createRadialGradient:gradient,measureText:s=>({width:String(s).length*6}),
    arc(x,y,r,...args){check(x,y,r,...args);assert.ok(r>=0)},
    drawImage(img,...args){
      check(...args)
      if(img?.naturalWidth===3520)tiles.add(Math.floor(args[1]/80)*44+Math.floor(args[0]/80))
    }
  }
  for(const k of ['beginPath','moveTo','lineTo','closePath','bezierCurveTo','quadraticCurveTo','rect','clip','stroke','fill','ellipse','setLineDash','fillText','fillRect','strokeRect','translate','rotate','scale'])ctx[k]=check
  return {ctx,tiles,depth:()=>alphas.length}
}

test('Visible emoji bounds stay centered in moving hubs and are measured only once',t=>{
  const before=globalThis.OffscreenCanvas
  t.after(()=>{
    if(before)globalThis.OffscreenCanvas=before
    else delete globalThis.OffscreenCanvas
  })
  let reads=0
  globalThis.OffscreenCanvas=class {
    getContext(){
      const {ctx}=sink()
      ctx.fillText=icon=>{this.icon=icon}
      ctx.getImageData=(_,__,w,h)=>{
        reads++
        const data=new Uint8ClampedArray(w*h*4)
        // Deliberately off-center, non-square glyph with a one-byte halo.
        data[(24*w+31)*4+3]=data[(97*w+85)*4+3]=255
        data[3]=1
        return {data}
      }
      return ctx
    }
  }
  const draw=scenes[0][3](year)
  for(const [w,h,time] of [[1920,1080,2.85],[390,844,9]]){
    const {ctx}=sink()
    let center,drawn=0
    ctx.arc=(x,y)=>{center=[x,y]}
    ctx.drawImage=(image,sx,sy,sw,sh,x,y,dw,dh)=>{
      if(!image.icon)return
      drawn++
      assert.ok(Math.abs(x+(58.5-sx)*dw/sw-center[0])<1e-6)
      assert.ok(Math.abs(y+(61-sy)*dh/sh-center[1])<1e-6)
      assert.ok(Math.abs(dw/sw-dh/sh)<1e-6)
    }
    draw(ctx,{w,h,time,t:time/12,mobile:w<740})
    assert.ok(drawn>0)
    assert.equal(reads,year.ranks.length)
  }
})

test('The dictionary draws one opaque word and its true total even on transition frames',()=>{
  const draw=scenes[3][3](year)
  const entries=vocabulary(year).slice(0,4)
  const words=new Set(entries.map(e=>e.word))
  for(const [w,h] of [[390,844],[1920,1080]]){
    const {ctx,depth}=sink()
    const titles=[],counts=[]
    ctx.fillText=s=>{
      // One source quote is literally "гм". It is set in 12–15 px caption text.
      if(words.has(s)&&Number(ctx.font.match(/([\d.]+)px/)?.[1])>15)titles.push([s,ctx.globalAlpha])
      if(/^\d+ пост(а|ов)?$/.test(s))counts.push([s,ctx.globalAlpha])
    }
    // Include the paused end state as well as every frame of the 12 s chapter.
    for(let i=0;i<=720;i++){
      const time=i/60
      const {word,posts}=entries[Math.min(3,Math.floor(time/3))]
      titles.length=counts.length=0
      draw(ctx,{w,h,time,t:time/12,px:.5,py:-.5,bass:.9,mobile:w<740,atlas:{naturalWidth:3520}})
      const location=w+'×'+h+' frame '+i
      assert.deepEqual(titles,[[word,1]],location)
      assert.deepEqual(counts,[[postsLabel(posts.length),1]],location)
      assert.equal(depth(),0,location)
    }
  }
})

test('The glass samples the live frame at device scale and keeps all 12 totals on top',()=>{
  const transit=scenes[1][3](year)
  assert.equal(year.months[9].stats.score,36285)
  for(const [w,h,dpr] of [[1920,1080,1],[390,844,2],[844,390,1.5]]){
    for(const {stats:{score},month} of year.months){
      const {ctx,depth}=sink()
      ctx.canvas={width:w*dpr,height:h*dpr}
      const time=month+.37
      let calls=0
      function glass(scene,lens,face){
        calls++
        assert.equal(scene,ctx)
        const {left,top,width,height,cx,cy,radius,screenX,screenY,refraction}=lens
        assert.ok(Math.abs(left+cx-screenX)<1e-6 && Math.abs(top+cy-screenY)<1e-6)
        assert.ok(radius+Math.abs(refraction.bezel.bend)<=cx)
        const back=sink().ctx
        let sampled
        back.drawImage=(...args)=>sampled=args
        refraction.paint(back)
        assert.deepEqual(sampled,[ctx.canvas,left*dpr,top*dpr,width*dpr,height*dpr,0,0,width,height])
        const front=sink()
        const strings=[]
        front.ctx.fillText=s=>strings.push(s)
        face(front.ctx,false)
        assert.equal(front.depth(),0)
        assert.equal(strings.slice(0,-2).join(''),MONTHS[month].toUpperCase())
        assert.deepEqual(strings.slice(-2),[num(score),decl(score,'реакция','реакции','реакций')])
        return true
      }
      transit(ctx,{w,h,time,t:time/12,px:.3,py:.8,bass:1,mobile:w<740||h<520,atlas:{naturalWidth:3520},glass})
      assert.equal(depth(),0)
      assert.equal(calls,1)
    }
  }
})
for(const [name,,,create] of scenes) test('Scene geometry — '+name,()=>{
  const draw=create(year)
  for(const [w,h] of [[320,620],[390,844],[844,390],[1440,900],[1920,1080]]){
    for(const time of [0,1.36,3,5.25,8.2,10.7,12]){
      const {ctx,tiles,depth}=sink()
      draw(ctx,{w,h,time,t:time/12,px:.98,py:-.76,bass:.81,mobile:w<740||h<520,atlas:{naturalWidth:3520}})
      assert.equal(depth(),0)
      if(name==='Фотопоток'&&time===12)assert.equal(tiles.size,1838)
    }
  }
})
