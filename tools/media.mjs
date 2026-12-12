// Build the media textures and soundtrack for the recap from Telegram's files.
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('../', import.meta.url))
const folder = process.argv[2] || (await readdir(root)).filter(s => s.startsWith('ChatExport_')).sort().at(-1)
const source = resolve(root, folder)
const out = join(root, 'public/media')
const messages = JSON.parse(await readFile(join(root, '.work/archive.json'), 'utf8'))
const media = messages.flatMap(m => m.attachments)
const grid = 44, cell = 80, side = grid * cell
if (media.length > grid * grid) throw new Error('Increase the atlas grid size in the generator and in the renderer.')
await mkdir(join(out, 'thumbs'), { recursive: true })

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-nostdin', ...args], { maxBuffer: 8_000_000 })
const audio = media.find(a => a.media === 'audio')
const track = join(out, 'fb1.mp3')
// 19:05.65 in the FB1/EVENT Ekaterinburg set. The beat arrives after the intro.
ffmpeg('-y', '-ss', '1145.65', '-i', join(source, audio.file), '-t', '92', '-map', '0:a:0', '-map_metadata', '-1',
  '-af', 'volume=-3dB,afade=t=in:d=0.7,afade=t=out:st=90.7:d=1.3', '-c:a', 'libmp3lame', '-b:a', '160k',
  '-id3v2_version', '0', '-write_id3v1', '0', track)

// Render the actual amplitude envelope over the accompanying event artwork.
async function audioCover() {
  const raw = ffmpeg('-i', track, '-ac', '1', '-ar', '8000', '-f', 's16le', '-')
  const waveform = Array.from({ length: 72 }, (_, i) => {
    const length = Math.floor(raw.length / 144)
    let sum = 0
    for (let j = 0; j < length; j++) sum += (raw.readInt16LE(2 * (i * length + j)) / 32768) ** 2
    const height = Math.round(Math.sqrt(sum / length) * 380) + 1
    return `M${18 + i * 4} ${160 - height}v${2 * height}`
  })
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320">
    <defs><linearGradient id="wave"><stop stop-color="#7EFCE2"/><stop offset=".5" stop-color="#C0B1FF"/><stop offset="1" stop-color="#FF788F"/></linearGradient></defs>
    <rect width="320" height="320" fill="#030712" opacity=".55"/>
    <path d="${waveform.join('')}" stroke="url(#wave)" stroke-width="2.5"/>
    </svg>`)
  const artwork = messages.find(m => m.attachments.includes(audio)).attachments.find(a => a.media === 'photo')
  return sharp(join(source, artwork.file)).resize(320, 320).composite([{ input: svg }]).png().toBuffer()
}

async function original(a) {
  if (a.media === 'photo' || a.media === 'sticker') return join(source, a.file)
  if (a.media === 'audio') return audioCover()
  if (a.thumb) return join(source, a.thumb)
  return ffmpeg('-ss', '1', '-i', join(source, a.file), '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-')
}

const atlas = Buffer.alloc(side * side * 3)
const colors = new Array(media.length)
async function render(a, index) {
  const { data, info } = await sharp(await original(a)).autoOrient().resize(320, 320, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#090a0e' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  const image = sharp(data, { raw: info })
  await image.clone().webp({ quality: 79, effort: 3 }).toFile(join(out, 'thumbs', index + '.webp'))
  const pixels = await image.resize(cell, cell, { fit: 'cover', position: 'center' }).raw().toBuffer()
  const rgb = [0, 0, 0]
  for (let j = 0; j < pixels.length; j++) rgb[j % 3] += pixels[j]
  colors[index] = rgb.map(c => Math.round(c / (cell * cell)))
  const left = (index % grid) * cell
  const top = Math.floor(index / grid) * cell
  for (let row = 0; row < cell; row++) {
    pixels.copy(atlas, ((top + row) * side + left) * 3, row * cell * 3, (row + 1) * cell * 3)
  }
}

// Keep only a few decoded originals in memory at once.
const entries = media.entries()
await Promise.all(Array.from({ length: 4 }, async () => {
  for (const [index, attachment] of entries) await render(attachment, index)
}))
await sharp(atlas, { raw: { width: side, height: side, channels: 3 } })
  .webp({ quality: 82, effort: 4 }).toFile(join(out, 'atlas.webp'))
await writeFile(join(root, '.work/colors.json'), JSON.stringify(colors))
console.log(`${media.length} thumbnails, ${side}×${side} atlas, 92 s audio loop`)
