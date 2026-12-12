import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import {
  GEN, MONTHS, SHORT, WEEK, buckets, indexYear, largest, postsLabel, pretty, reactLabel, thumb,
} from '../src/data.js'

// Independent totals from the 12 December Telegram export. Tests use only public assets.
const posts = JSON.parse(readFileSync(new URL('../public/year.json', import.meta.url), 'utf8'))
const year = indexYear(structuredClone(posts))
const total = numbers => numbers.reduce((acc, n) => acc + n, 0)
const score = post => total(Object.values(post.reactions))

test('The snapshot separates regular reactions, paid stars and individual attachments', () => {
  assert.deepEqual(year.stats, { count: 1070, score: 400872, stars: 1514, files: 1838 })
  assert.deepEqual(year.formats, { photo: 1553, video: 274, round: 7, gif: 2, audio: 1, sticker: 1 })
  assert.equal(year.posts.filter(p => p.score > 0).length, 1069)
  assert.equal(total(year.media.filter(m => m.type === 'video').map(m => m.duration)), 7200)
  assert.equal(total(year.media.filter(m => m.type === 'round').map(m => m.duration)), 96)
  assert.equal(year.byId.size, posts.length)
  assert.deepEqual(year.posts.map(p => p.score), posts.map(score))
  assert.deepEqual(year.months.map(m => [
    m.stats.count, m.stats.score, m.stats.stars, m.stats.files, m.active, m.sorted[0].id,
  ]), [
    [100, 42979, 244, 127, 31, 20776], [96, 39862, 78, 151, 28, 21015],
    [103, 40435, 157, 131, 31, 21136], [96, 37164, 488, 138, 28, 21426],
    [86, 35745, 116, 146, 31, 21532], [87, 28246, 89, 165, 29, 21700],
    [79, 27636, 70, 139, 30, 21941], [88, 32478, 56, 173, 31, 22134],
    [105, 36655, 102, 190, 30, 22269], [93, 36285, 52, 166, 31, 22471],
    [95, 31821, 33, 204, 30, 22713], [42, 11566, 29, 108, 12, 22896],
  ])
})

test('The calendar starts on Thursday and includes four quiet days and partial December', () => {
  assert.equal(year.days.length, 346)
  assert.equal(year.active, 342)
  assert.equal(year.days[0].dow, 3)
  assert.equal(year.days.at(-1).date, '2026-12-12')
  assert.deepEqual(year.days.filter(d => !d.count).map(d => d.date),
    ['2026-04-04', '2026-04-05', '2026-06-12', '2026-07-01'])
  assert.deepEqual(year.months.map(m => m.days.length), [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 12])
  const timestamps = posts.map(p => p.date + 'T' + p.time)
  assert.deepEqual(timestamps, [...timestamps].sort())
  assert.deepEqual(year.days.flatMap(d => d.posts.map(p => p.id)), posts.map(p => p.id))
  year.days.forEach((day, i) => {
    assert.equal(day.date, new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10))
    assert.equal(day.dow, (3 + i) % 7)
    assert.equal(day.count, day.posts.length)
    assert.equal(day.score, total(day.posts.map(score)))
    assert.ok(day.posts.every(p => p.i === i && p.date === day.date && p.month === day.month))
  })
  assert.equal(largest(year.days, 'score').date, '2026-10-11')
  const weekly = buckets(year.days, 'count')
  assert.equal(weekly.length, 50)
  assert.equal(weekly.at(-1), 7)
  assert.equal(total(weekly), 1070)
  assert.deepEqual(buckets(year.months[11].days, 'count').slice(-3), [2, 4, 1])
})

test('Heatmap uses Monday-first rows and the displayed hour of each post', () => {
  assert.deepEqual(WEEK, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'])
  assert.deepEqual(year.hours, [0, 0, 0, 2, 0, 0, 1, 15, 92, 115, 111, 99, 91, 104, 89, 69, 79, 65, 65, 40, 18, 10, 2, 3])
  assert.equal(year.peak, 9)
  assert.deepEqual(year.heat.map(total), [152, 156, 155, 159, 165, 153, 130])
  for (const period of [year, ...year.months]) {
    const expected = Array.from({ length: 7 }, () => Array(24).fill(0))
    for (const post of posts) {
      const date = new Date(post.date + 'T' + post.time + ':00Z')
      if (period === year || date.getUTCMonth() === period.month) {
        expected[(date.getUTCDay() + 6) % 7][date.getUTCHours()]++
      }
    }
    assert.deepEqual(period.heat, expected)
    assert.deepEqual(period.hours, period.hours.map((_, h) => total(expected.map(row => row[h]))))
  }
})

test('Russian calendar names and counters follow their grammatical context', () => {
  assert.deepEqual(MONTHS, 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' '))
  assert.deepEqual(SHORT, 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' '))
  assert.deepEqual(GEN, 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' '))
  for (const [i, month] of year.months.entries()) {
    assert.equal(month.month, i)
    assert.equal(pretty(month.days[0].date), '1 ' + SHORT[i])
    assert.equal(pretty(month.days.at(-1).date, true), month.days.length + ' ' + GEN[i])
  }
  assert.deepEqual([1, 3, 11, 14, 21].map(postsLabel), ['1 пост', '3 поста', '11 постов', '14 постов', '21 пост'])
  assert.deepEqual([1, 2, 12, 25].map(reactLabel), ['1 реакция', '2 реакции', '12 реакций', '25 реакций'])
})

test('Rankings use reaction totals only and leave the chronological feed intact', () => {
  assert.deepEqual(year.sorted.slice(0, 3).map(p => [p.id, p.score, p.stars]),
    [[21136, 1220, 5], [21297, 1012, 34], [21015, 1004, 0]])
  assert.deepEqual(year.ranks.map(r => [r.icon, r.count]), [
    ['🆒', 164240], ['👋', 115578], ['👾', 52070], ['🗿', 19677], ['👀', 17611],
    ['👻', 11771], ['🐳', 9311], ['☃', 5666], ['🎃', 4948],
  ])
  for (const period of [year, ...year.months]) {
    const ranked = [...period.posts].sort((a, b) => score(b) - score(a))
    assert.deepEqual(period.sorted.map(p => p.id), ranked.map(p => p.id))
    assert.equal(total(period.ranks.map(r => r.count)), period.stats.score)
  }
})

test('Album continuations keep their captions and do not swallow separate posts', () => {
  const post = id => year.byId.get(id)
  assert.deepEqual(post(20770).media.map(a => a.index), [4, 5])
  assert.equal(post(20771), undefined)
  assert.equal(post(21800).media.length, 9)
  assert.match(post(21800).text, /^via 00piumdrms/)
  assert.equal(post(22168).media.length, 6)
  assert.match(post(22168).text, /Krazhaprodazha/)
  assert.deepEqual(post(21948).media.map(a => [a.index, a.type]), [[942, 'photo'], [943, 'audio']])
  assert.equal(post(22043).media[0].type, 'sticker')
  assert.equal(post(22044).media[0].type, 'photo')
  assert.equal(year.posts.filter(p => p.media.length > 1).length, 314)
  assert.equal(year.posts.filter(p => !p.media.length).length, 84)
})

test('Every attachment maps to a single atlas cell and an existing thumbnail', async () => {
  const media = new URL('../public/media/', import.meta.url)
  const { width, height } = await sharp(fileURLToPath(new URL('atlas.webp', media))).metadata()
  assert.deepEqual([width, height], [44 * 80, 44 * 80])
  assert.ok(year.media.length <= (width / 80) * (height / 80))
  const thumbnails = new Set(readdirSync(new URL('thumbs/', media)))
  year.media.forEach(({ index, rgb, post }, i) => {
    assert.equal(index, i)
    assert.ok(post.media.some(a => a.index === i))
    assert.equal(rgb.length, 3)
    assert.ok(rgb.every(c => Number.isInteger(c) && c >= 0 && c <= 255))
    assert.equal(thumb(i), './public/media/thumbs/' + i + '.webp')
    assert.ok(thumbnails.has(i + '.webp'), thumb(i))
  })
  assert.equal(year.media.at(-1).post.id, 22947)
})
