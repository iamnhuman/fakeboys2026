import { num, pretty } from './data.js'

const { sin, cos, PI, min, max, sqrt, floor } = Math
const TAU = 2 * PI
const mono = '"IBM Plex Mono",monospace'
const sans = '"Manrope Variable",Arial,sans-serif'
const emoji = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
const clamp = n => max(0, min(1, n))
function ramp(a, b, t) {
  const u = clamp((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}

// Depth, tangent and bend differ across the nine poles of the field.
const poles = [
  [-.21, -.11,  .17, '#37f3dc'], [ .35,  .29,  .27, '#da73ff'],
  [ .31, -.52, -.24, '#7294ff'], [-.58,  .36, -.18, '#ff638f'],
  [ .73, -.08,  .37, '#46dfff'], [-.74, -.32,  .31, '#ad7cff'],
  [-.04,  .67,  .34, '#76beff'], [-.15, -.73, -.05, '#8feffd'],
  [ .79,  .57, -.32, '#ff76b9'],
]
const highlights = new Map([
  [21015, 'гм'], [21297, '10 лет fakeboys/1'], [20822, 'Deftones'],
  [21136, 'Toxis'], [21451, 'Yung Lean × Bully'], [20804, 'fred again..'],
  [21700, 'Backrooms × Ну, погоди!'], [22134, 'Mirror’s Edge'],
  [21941, 'Линдоеру 30 лет'], [22103, 'Nettspend'], [22201, 'Skepta × Fakemink'],
  [22564, 'ecco2k'], [22533, 'Хеллоуин'], [22844, 'DJ Woman'],
  [22713, '10 из 10'], [21133, 'Начало весны'], [21676, 'Backrooms'],
])

// Cache light kernels. A sprite costs one composite, even on high-density screens.
function lights(hubs) {
  const sheet = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(96 * hubs.length, 96)
    : globalThis.document?.createElement('canvas')
  if (!sheet) return
  sheet.width = 96 * hubs.length
  sheet.height = 96
  const c = sheet.getContext('2d')
  hubs.forEach(({ color }, i) => {
    const x = 96 * i + 48
    const glow = c.createRadialGradient(x, 48, 0, x, 48, 48)
    for (const [offset, alpha] of [[0,'ff'], [.05,'dc'], [.16,'88'], [.36,'3d'], [.64,'12'], [1,'00']]) {
      glow.addColorStop(offset, color + alpha)
    }
    c.fillStyle = glow
    c.fillRect(x - 48, 0, 96, 96)
  })
  return sheet
}

// Emoji fonts disagree on the baseline and even on the size of the visible
// glyph. Measure each one once on its own blank canvas, never on the frame.
function emojiSprite(icon) {
  const size = 224
  try {
    const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(size, size)
      : globalThis.document?.createElement('canvas')
    if (!canvas) return
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.font = '128px ' + emoji
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#fff'; ctx.fillText(icon, size / 2, 159)
    const { data } = ctx.getImageData(0, 0, size, size)
    let left = size, right = -1, top = size, bottom = -1
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[(y * size + x) * 4 + 3] < 16) continue
        left = min(left, x); right = max(right, x)
        top = min(top, y); bottom = max(bottom, y)
      }
    }
    if (right < left || !left || !top || right === size - 1 || bottom === size - 1) return
    // Retain a pixel of transparent padding when filtering the sprite.
    return { canvas, sx: left - 1, sy: top - 1, w: right - left + 3, h: bottom - top + 3 }
  } catch {
    // Some browsers restrict canvas readback. Use their font metrics instead.
  }
}

function drawEmoji(ctx, hub, x, y, r) {
  const size = 1.24 * r
  if (hub.sprite) {
    const { canvas, sx, sy, w, h } = hub.sprite
    const scale = size / (max(w, h) - 2)
    ctx.drawImage(canvas, sx, sy, w, h, x - w * scale / 2, y - h * scale / 2, w * scale, h * scale)
    return
  }
  ctx.font = size + 'px ' + emoji
  const bounds = ctx.measureText(hub.glyph)
  const dx = (bounds.actualBoundingBoxLeft - bounds.actualBoundingBoxRight) / 2 || 0
  const dy = (bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2 || 0
  ctx.fillStyle = '#fff'; ctx.fillText(hub.glyph, x + dx, y + dy)
}

// Twelve groups of publications, one actual edge for each (post, reaction) pair.
// Each bundle shares its tangent but retains a different twist for every strand.
export function createSynapse(year) {
  let seed = 21948
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const noise = () => rand() + rand() + rand() - 1.5
  const roots = year.months.map(({ days }, i) => {
    const a = (i + .37) * TAU / 12 - PI / 2
    return { a, x: cos(a), y: sin(a), z: .45 * sin(2 * a + 1), days: days.length }
  })
  const hubs = year.ranks.map(({ icon, count }, i) => {
    const [x, y, z, color] = poles[i]
    const glyph = icon === '☃' ? '☃️' : icon
    const share = count / year.stats.score
    const months = year.months.map(m => m.ranks.find(r => r.icon === icon)?.count || 0)
    const peak = max(...months)
    return {
      x, y, z, i, icon, glyph, sprite: emojiSprite(glyph), color, share, count: num(count),
      fraction: (share * 100).toFixed(1).replace('.', ',') + '%',
      power: sqrt(count / year.ranks[0].count),
      months: months.map(n => sqrt(n / peak)),
      groups: [[], [], []],
      routes: roots.map((root, k) => {
        const dx = root.x - x, dy = root.y - y
        const bend = (i % 2 ? -.46 : .53) + .13 * sin(k * 3.72)
        const turn = .31 + .14 * cos(k * 1.34 + i)
        return {
          x: root.x * .66 - root.y * turn, y: root.y * .66 + root.x * turn,
          z: root.z + .35 * sin(k + i * 4.2),
          end: { x: x + dx * .21 - dy * bend, y: y + dy * .21 + dx * bend,
            z: z + .53 * cos(i + k * 2.1) },
          phase: rand() * TAU,
        }
      }),
    }
  })
  const labels = []
  const nodes = year.posts.filter(p => p.score).map((p, j) => {
    const root = roots[p.month]
    const n = year.days[p.i].n
    const a = root.a + ((n - .5 + .62 * noise()) / root.days - .5) * .45
    const r = 1 + .1 * sin(3 * a) + .19 * noise() + .23 * p.score / 1220
    const node = {
      x: r * cos(a), y: r * sin(a), z: root.z + .3 * noise() + .22 * sin(12 * a),
      p, j, a, power: sqrt(p.score / 1220),
    }
    let largest = 0
    for (const hub of hubs) {
      const count = p.reactions[hub.icon]
      if (!count) continue
      const route = hub.routes[p.month]
      const spread = rand() > .87 ? .33 : .093
      const wire = {
        node, hub, route, count, phase: rand(), speed: .18 + .25 * rand() + .09 * sqrt(count / 900),
        ax: spread * noise(), ay: spread * noise(), bx: spread * noise(), by: spread * noise(),
        thin: count < 46 && rand() < .63, bright: rand() < .08 || count > 240,
      }
      hub.groups[count < 42 ? 0 : count < 160 ? 1 : 2].push(wire)
      if (count > largest) { largest = count; node.wire = wire }
    }
    const title = highlights.get(p.id)
    if (title && p.media.length) labels.push({
      title, wire: node.wire, date: pretty(p.date), index: p.media[0].index,
      score: num(p.score), phase: rand(),
    })
    return node
  })
  labels.sort((a, b) => b.wire.node.p.score - a.wire.node.p.score)
  const dust = Array.from({ length: 1900 }, (_, i) => {
    const a = rand() * TAU, r = .78 + noise() * .72
    return { x: r * cos(a), y: r * sin(a), z: noise() * 1.16, a, r: i % 19 ? .79 : 1.5 }
  })
  const sheet = lights(hubs)
  return function draw(ctx, frame) {
    const { w, h, time, t, bass = 0, px = 0, py = 0, mobile, atlas, hand } = frame
    const unit = max(.72, min(1.5, w / 1250, h / 760))
    const first = 1 - ramp(-.08, .32, t)
    const dive = ramp(.26, .58, t) * (1 - ramp(.62, .95, t))
    const orbit = ramp(.06, .84, t)
    const yaw = -.88 + 1.28 * orbit + .42 * sin(t * PI) + px * .16
    const tilt = .32 * cos(t * TAU) - .12 + py * .14
    const roll = -.22 + .47 * sin(t * PI) + .17 * t
    const cy = cos(yaw), sy = sin(yaw), ct = cos(tilt), st = sin(tilt)
    const cr = cos(roll), sr = sin(roll)
    const zoom = .92 + 1.34 * first + .9 * dive + .021 * bass
    const width = w * .416 * zoom, height = h * (mobile ? .314 : .37) * zoom
    const lens = 3.28 - (dive + first) * .69
    const centerX = w * (.527 + .027 * sin(t * TAU))
    const centerY = h * (mobile ? .514 : .493)
    const dx = hubs[0].x * first + hubs[1].x * dive
    const dy = hubs[0].y * first + hubs[1].y * dive
    const dz = hubs[0].z * first + hubs[1].z * dive

    // Orbit, pitch, dolly and perspective are shared by all control points.
    function project(o, x = o.x, y = o.y, z = o.z) {
      x -= dx; y -= dy; z -= dz
      const u = x * cy + z * sy
      const v = z * cy - x * sy
      const q = y * ct - v * st
      const f = lens / max(.65, lens - y * st - v * ct)
      o.sx = centerX + (u * cr - q * sr) * width * f
      o.sy = centerY + (u * sr + q * cr) * height * f
      o.depth = f
    }
    function glow(i, x, y, r, alpha) {
      if (!sheet || x < -r || x > w + r || y < -r || y > h + r) return
      ctx.globalAlpha = clamp(alpha)
      ctx.drawImage(sheet, 96 * i, 0, 96, 96, x - r, y - r, r * 2, r * 2)
    }
    function curve(e) {
      ctx.moveTo(e.node.sx, e.node.sy)
      ctx.bezierCurveTo(e.x1, e.y1, e.x2, e.y2, e.hub.sx, e.hub.sy)
    }
    function sample(e, u) {
      const v = 1 - u, a = v ** 3, b = 3 * u * v * v, c = 3 * u * u * v, d = u ** 3
      e.x = e.node.sx * a + e.x1 * b + e.x2 * c + e.hub.sx * d
      e.y = e.node.sy * a + e.y1 * b + e.y2 * c + e.hub.sy * d
    }
    function circle(x, y, r, start = 0, sweep = TAU) {
      ctx.beginPath(); ctx.arc(x, y, r, start, start + sweep); ctx.stroke()
    }
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = '#a0c4eb'
    const shimmer = sin(time * .71), drift = cos(time * .71)
    for (let j = 0; j < dust.length; j += mobile ? 2 : 1) {
      const d = dust[j]
      project(d, d.x + .035 * shimmer, d.y, d.z + .095 * drift)
      const s = d.r * min(1.75, d.depth) * unit
      ctx.globalAlpha = clamp((.21 + .115 * sin(2.1 * time + j)) * d.depth)
      ctx.fillRect(d.sx, d.sy, s, s)
    }

    for (const hub of hubs) {
      project(hub)
      hub.r = unit * (9 + 10 * hub.power) * min(1.5, hub.depth * sqrt(zoom))
      glow(hub.i, hub.sx, hub.sy, hub.r * 11, .15 + .11 * bass)
      for (const route of hub.routes) {
        const s = .095 * sin(route.phase + time * .86)
        const c = .09 * cos(route.phase + time * .86)
        const end = route.end
        project(route, route.x + s, route.y + c, route.z - s)
        project(end, end.x - c, end.y + s, end.z + c)
      }
    }
    for (const node of nodes) project(node)
    // A fine mesh of adjacent publications lies behind the brighter braided bundles.
    ctx.beginPath()
    for (let j = 1; j < nodes.length; j++) {
      const a = nodes[j], b = nodes[j - 1], c = nodes[max(0, j - 4)]
      if (a.p.month !== b.p.month) continue
      ctx.moveTo(a.sx, a.sy)
      ctx.lineTo(b.sx, b.sy)
      if (j % 2 && c.p.month === a.p.month) ctx.lineTo(c.sx, c.sy)
    }
    ctx.strokeStyle = '#95b9e9'; ctx.globalAlpha = .16; ctx.lineWidth = .42; ctx.stroke()

    const brightness = [.058, .119, .207], widths = [.42, .55, .72]
    const gain = (.9 + bass * .35) * (mobile ? .88 : 1)
    for (const hub of hubs) {
      ctx.strokeStyle = hub.color
      for (let k = 0; k < 3; k++) {
        const group = hub.groups[k]
        ctx.globalAlpha = brightness[k] * gain
        ctx.lineWidth = widths[k] * unit
        ctx.beginPath()
        for (const e of group) {
          // Keep the dominant connection of every post, sampling only finer branches.
          if (e !== e.node.wire && (mobile ? !e.bright && e.phase * 310 > e.count : e.thin && e.count < 10)) {
            e.x1 = undefined
            continue
          }
          const route = e.route, end = route.end
          e.x1 = route.sx + width * (e.ax + e.by * shimmer * .32)
          e.y1 = route.sy + height * (e.ay + e.bx * drift * .32)
          e.x2 = end.sx + width * (e.bx - e.ay * drift * .35)
          e.y2 = end.sy + height * (e.by + e.ax * shimmer * .35)
          curve(e)
        }
        ctx.stroke()
      }
      // The strongest connections carry a broad optical bloom and a sharp core.
      ctx.beginPath()
      for (const e of hub.groups[2]) if (e.bright) curve(e)
      ctx.globalAlpha = .042 * gain; ctx.lineWidth = 5.6 * unit; ctx.stroke()
      ctx.globalAlpha = .32 * gain; ctx.lineWidth = .81 * unit; ctx.stroke()

      ctx.fillStyle = hub.color
      ctx.beginPath()
      for (let k = 0; k < 3; k++) {
        for (const e of hub.groups[k]) {
          if (e.x1 === undefined) continue
          const u = (e.phase + time * e.speed) % 1
          sample(e, u)
          const x = e.x, y = e.y
          if (x < -6 || x > w + 6 || y < -6 || y > h + 6) continue
          const s = (.68 + k * .38 + (e.bright ? .74 : 0)) * unit * min(1.48, e.node.depth)
          const alpha = clamp((1 - u) * 6) * (.47 + k * .16 + .2 * bass)
          if (e.bright) {
            glow(hub.i, x, y, s * (6 + 2 * bass), alpha * .8)
            sample(e, max(0, u - .018))
            ctx.moveTo(e.x, e.y); ctx.lineTo(x, y)
          }
          ctx.globalAlpha = clamp(alpha)
          ctx.fillRect(x - s / 2, y - s / 2, s, s)
        }
      }
      ctx.globalAlpha = .63; ctx.lineWidth = .83 * unit; ctx.stroke()
    }

    // The wireframes share the camera's axes and use album size for depth.
    const ax = cy * cr - sy * st * sr, ay = cy * sr + sy * st * cr
    const bx = -ct * sr, by = ct * cr
    const zx = sy * cr + cy * st * sr, zy = sy * sr - cy * st * cr
    ctx.strokeStyle = '#b7e2fb'; ctx.lineWidth = .69 * unit
    ctx.fillStyle = '#d5f6ff'; ctx.beginPath()
    for (const node of nodes) {
      const { sx: x, sy: y, power, depth, j } = node
      if (x < -8 || y < -8 || x > w + 8 || y > h + 8) continue
      const r = min(2.1, depth) * unit * (.74 + 2.1 * power)
      ctx.globalAlpha = clamp(.26 + power * .69 + .1 * cos(time * 3 + j))
      ctx.fillRect(x - r / 2, y - r / 2, r, r)
      if (power < .71) continue
      const a = node.a + time * .25, u = 2.42 * r * cos(a), v = 2.42 * r * sin(a)
      const ux = ax * u + bx * v, uy = ay * u + by * v
      const vx = bx * u - ax * v, vy = by * u - ay * v
      const length = r * (1.55 + .47 * node.p.media.length)
      const wx = zx * length, wy = zy * length
      const X = x - (ux + vx + wx) / 2, Y = y - (uy + vy + wy) / 2
      for (let face = 0; face < 2; face++) {
        const l = X + face * wx, top = Y + face * wy
        ctx.moveTo(l, top); ctx.lineTo(l + ux, top + uy); ctx.lineTo(l + ux + vx, top + uy + vy)
        ctx.lineTo(l + vx, top + vy); ctx.lineTo(l, top)
      }
      for (let corner = 0; corner < 4; corner++) {
        const l = X + (corner & 1 ? ux : 0) + (corner & 2 ? vx : 0)
        const top = Y + (corner & 1 ? uy : 0) + (corner & 2 ? vy : 0)
        ctx.moveTo(l, top); ctx.lineTo(l + wx, top + wy)
      }
      glow(node.wire.hub.i, x, y, r * 5, .43)
    }
    ctx.globalAlpha = .63; ctx.stroke()

    // Reserve the show's heading and transport areas. All micro-labels share this
    // occupancy map so a focus pull cannot stack dates over a reaction total.
    const occupied = [[0, 0, w * (mobile ? .84 : .39), h * (mobile ? .24 : .27)]]
    const gap = 4 * unit
    function reserve(x, y, width, height) {
      const right = x + width, bottom = y + height
      if (x < 8 || y < h * .108 || right > w - 8 || bottom > h * .84) return false
      for (const [l, top, r, b] of occupied) {
        if (x < r + gap && right > l - gap && y < b + gap && bottom > top - gap) return false
      }
      occupied.push([x, y, right, bottom])
      return true
    }
    for (const { sx: x, sy: y, r } of hubs) occupied.push([x - r, y - r, x + r, y + r])
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    for (const hub of hubs) {
      const { sx: x, sy: y, r, color, i } = hub
      if (x < -r * 3 || y < -r * 3 || x > w + r * 3 || y > h + r * 3) continue
      ctx.globalCompositeOperation = 'lighter'
      glow(i, x, y, r * (4.3 + bass * .9), .74)
      ctx.strokeStyle = color
      ctx.lineWidth = 1.5 * unit
      // Twelve arc heights encode the monthly frequency of this exact emoji.
      for (let m = 0; m < 12; m++) {
        const v = hub.months[m]
        ctx.globalAlpha = .25 + .71 * v
        circle(x, y, r * (1.28 + .46 * v), -PI / 2 + m * TAU / 12 + .05, .405)
      }
      ctx.globalAlpha = .76; ctx.lineWidth = .7
      circle(x, y, r * 1.93, time * 1.31 + i, .53 + hub.share * TAU)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.fillStyle = '#03080f'
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
      ctx.lineWidth = 1.3 * unit; ctx.stroke()
      if (hub.icon === '👋' && hand?.naturalWidth) {
        ctx.save(); ctx.clip()
        ctx.drawImage(hand, x - r, y - r, 2 * r, 2 * r)
        ctx.restore()
      } else {
        drawEmoji(ctx, hub, x, y, r)
      }
      const fs = max(10.5, (12 + hub.power * 4) * unit)
      ctx.font = '600 ' + fs + 'px ' + mono
      const bw = ctx.measureText(hub.count).width + 13 * unit
      const bh = fs * (mobile ? 1.51 : 2.52)
      for (const sign of [1, -1]) {
        const left = x - bw / 2, top = y + sign * (r * 1.83 + 3) - (sign < 0 ? bh : 0)
        if (!reserve(left, top, bw, bh)) continue
        ctx.fillStyle = '#03070fe8'; ctx.fillRect(left, top, bw, bh)
        ctx.fillStyle = '#efffff'; ctx.fillText(hub.count, x, top + fs * .78)
        if (!mobile) {
          ctx.font = max(9, 10 * unit) + 'px ' + mono
          ctx.fillStyle = color; ctx.fillText(hub.fraction, x, top + fs * 1.88)
        }
        break
      }
    }

    ctx.globalCompositeOperation = 'source-over'
    ctx.textAlign = 'left'
    const pixels = max(10, 12 * unit)
    const boxHeight = pixels * 3.12
    const font = '650 ' + pixels + 'px ' + sans
    let visible = 0
    for (const label of labels) {
      const { wire: e, index, title, date, score } = label
      const cycle = (label.phase + time * .14) % 1
      const opacity = ramp(.03, .18, cycle) * (1 - ramp(.79, .98, cycle))
      if (opacity < .04) continue
      sample(e, .27 + .32 * cycle)
      const x = e.x, y = e.y
      if (x < 4 || y < 4 || x > w - 4 || y > h - 4) continue
      ctx.font = font
      const boxWidth = max(ctx.measureText(title).width, pixels * 7.3) + boxHeight + pixels
      const sign = x > centerX ? 1 : -1
      const length = pixels * (mobile ? 1.36 : 3.2)
      for (const side of [sign, -sign]) {
        const edge = x + side * length, center = y + (label.phase < .5 ? 1 : -1) * length * .72
        const left = edge - (side < 0 ? boxWidth : 0), top = center - boxHeight / 2
        if (!reserve(left, top, boxWidth, boxHeight)) continue
        const color = e.hub.color
        ctx.globalAlpha = opacity
        ctx.strokeStyle = color; ctx.lineWidth = .78
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + side * length * .72, center); ctx.lineTo(edge, center); ctx.stroke()
        ctx.fillStyle = color; ctx.fillRect(x - 1.7, y - 1.7, 3.4, 3.4)
        ctx.fillStyle = '#040911ed'; ctx.fillRect(left, top, boxWidth, boxHeight)
        const s = boxHeight - 6
        if (atlas?.naturalWidth) {
          ctx.drawImage(atlas, (index % 44) * 80 + 1, floor(index / 44) * 80 + 1, 78, 78, left + 3, top + 3, s, s)
        }
        ctx.strokeStyle = color
        ctx.beginPath(); ctx.moveTo(left, top + 6); ctx.lineTo(left, top); ctx.lineTo(left + 6, top)
        ctx.moveTo(left + boxWidth - 6, top + boxHeight); ctx.lineTo(left + boxWidth, top + boxHeight)
        ctx.lineTo(left + boxWidth, top + boxHeight - 6); ctx.stroke()
        const tx = left + boxHeight + 3
        ctx.fillStyle = '#f4fcff'; ctx.fillText(title, tx, top + boxHeight * .31)
        ctx.font = pixels * .86 + 'px ' + mono
        ctx.fillStyle = color; ctx.fillText(date + '  ♡ ' + score, tx, top + boxHeight * .72)
        let start = tx
        for (const pole of hubs) {
          const amount = e.node.p.reactions[pole.icon]
          if (!amount) continue
          const end = start + (boxWidth - boxHeight - 6) * amount / e.node.p.score
          ctx.fillStyle = pole.color; ctx.fillRect(start, top + boxHeight - 1, end - start, 1)
          start = end
        }
        visible++
        break
      }
      if (visible >= (mobile ? 3 : 7)) break
    }
    ctx.restore()
  }
}
