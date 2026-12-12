import { readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { join } from 'node:path'

const load = async file => JSON.parse(await readFile('.work/' + file + '.json', 'utf8'))
const [archive, colors] = await Promise.all([load('archive'), load('colors')])
const folder = (await readdir('.')).filter(p => p.startsWith('ChatExport_')).sort().at(-1)
const posts = []
let previous = 0
let index = 0
for (const msg of archive) {
  const { date, time, id, text, attachments, reactions, joined, stars } = msg
  const stamp = Date.parse(date + 'T' + time + 'Z')
  // Album children in this export have no reactions and appear within one second.
  const continuation = joined && !stars && !reactions.length && stamp - previous <= 1000
  if (!continuation) {
    posts.push({ date, time: time.slice(0,5), id, text, media: [], stars,
      reactions: Object.fromEntries(reactions.map(r => [r.emoji, r.count])) })
  } else if (text) {
    const post = posts.at(-1)
    post.text = [post.text, text].filter(Boolean).join('\n')
  }
  previous = stamp
  for (const a of attachments) posts.at(-1).media.push({ index: index, type: a.media, duration: a.duration, rgb: colors[index++] })
}
if (index !== colors.length) throw Error('Stale atlas')
await copyFile(join(folder,'stickers/sticker.webp'), 'public/media/hand.webp')
await writeFile('public/year.json', JSON.stringify(posts))
console.log(posts.length, 'posts,', index, 'media')
