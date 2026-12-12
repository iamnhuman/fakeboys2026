export const MONTHS = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
export const SHORT = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ')
export const GEN = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
export const WEEK = 'Пн Вт Ср Чт Пт Сб Вс'.split(' ')
export const PALETTE = ['#9e90ff','#bb80ff','#f282fa','#ff69b3','#ff717d','#ff915a','#ffbf79','#72f1dd','#37eacb','#46dbff','#54aeff','#6a84ff']
export const TINTS = ['#61e8eb','#b393ff','#ff819d','#ffc275','#82a7ff','#65f7c5','#db87f6','#fca890','#97cafa']
export const MEDIA = {photo:'Фото',video:'Видео',round:'Кружок',audio:'Аудио',sticker:'Стикер',gif:'GIF'}
export const KEYS = ['count','score','files','stars']
export const pad = n => String(n).padStart(2,'0')
export const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u2009')
export const sum = arr => arr.reduce((s,n)=>s+n,0)
export const pretty = (date,long=false) => Number(date.slice(8))+' '+(long?GEN:SHORT)[Number(date.slice(5,7))-1]
export const decl = (v,one,few,many) => v%100>=11 && v%100<=14 ? many : v%10===1 ? one : v%10>1 && v%10<5 ? few : many
export const postsLabel = n => num(n)+' '+decl(n,'пост','поста','постов')
export const reactLabel = n => num(n)+' '+decl(n,'реакция','реакции','реакций')
export const link = id => 'https://t.me/fakeboys01/'+id
export const thumb = i => './public/media/thumbs/'+i+'.webp'
export const asset = m => './public/media/posts/'+m.index+'.'+(m.type==='audio'?'mp3':['photo','sticker'].includes(m.type)?'webp':'mp4')
export const largest = (arr, key) => arr.reduce((a,b)=>a[key] >= b[key] ? a : b)
export const monthTheta = (month,fraction=0.5) => (month+fraction-.5)*Math.PI/6 - Math.PI/2
const empty = () => ({count:0,score:0,stars:0,files:0})
function aggregate(agg,p) {
  agg.count++
  agg.score+=p.score
  agg.stars+=p.stars
  agg.files+=p.media.length
}
export function period(posts, days, month){
  const hours = Array(24).fill(0)
  const heat = WEEK.map(()=>Array(24).fill(0))
  const emojis = {}, formats = {}
  const stats = empty()
  const media = []
  for (const p of posts) {
    aggregate(stats,p)
    heat[p.dow][p.hour]++
    hours[p.hour]++
    for (const [e,v] of Object.entries(p.reactions)) emojis[e]=(emojis[e]||0)+v
    for (const a of p.media) {
      media.push({...a,post:p})
      formats[a.type]=(formats[a.type]||0)+1
    }
  }
  const ranks = Object.entries(emojis).sort((a,b)=>b[1]-a[1]).map(([icon,count],i)=>({icon,count,tint:TINTS[i]}))
  const sorted = posts.slice().sort((a,b)=>b.score-a.score)
  const peak = hours.indexOf(Math.max(...hours))
  const active = days.filter(d=>d.count).length
  return { month,days,posts,sorted,heat,hours,peak,media,formats,ranks,stats,active }
}
export function indexYear(posts){
  const lastDate=posts.at(-1).date
  const len=(Date.parse(lastDate)-Date.parse('2026-01-01'))/86400000+1
  const days=Array.from({length:len},(_,i)=>{
    const d=new Date(Date.UTC(2026,0,i+1)), month=d.getUTCMonth()
    return {...empty(),i,month,n:d.getUTCDate(),dow:(d.getUTCDay()+6)%7,date:d.toISOString().slice(0,10),posts:[]}
  })
  const months=MONTHS.map((_,m)=>days.filter(d=>d.month===m))
  for (const d of days) d.angle=monthTheta(d.month,(d.n-.5)/months[d.month].length)
  for (const post of posts){
    const i=(Date.parse(post.date)-Date.UTC(2026,0,1))/86400000
    const d=days[i]
    Object.assign(post,{i,score:sum(Object.values(post.reactions)),dow:d.dow,month:d.month,hour:+post.time.slice(0,2)})
    aggregate(d,post)
    d.posts.push(post)
  }
  const year=period(posts,days,-1)
  year.months=months.map((days,m)=>period(days.flatMap(d=>d.posts),days,m))
  year.byId=new Map(posts.map(p=>[p.id,p]))
  return year
}
export function buckets(days, key) {
  const size=days.length>31?7:1
  const values=[]
  for(let i=0;i<days.length;i+=size) values.push(sum(days.slice(i,i+size).map(d=>d[key])))
  return values
}
