// Draws the Overhang icon set (walls of sell pressure stacked above the price line). Run: node scripts/make-icon.mjs
import fs from 'node:fs'
import { PNG } from 'pngjs'

const BG = [17, 17, 17]
const ORANGE = [249, 115, 22]
const WHITE = [255, 255, 255]

// Shapes in a 0..1 unit square: rounded rects [x, y, w, h, radius, color, alpha]
const mark = (fg = ORANGE, line = WHITE) => [
  [0.22, 0.24, 0.56, 0.1, 0.05, fg, 1],
  [0.3, 0.38, 0.4, 0.1, 0.05, fg, 0.8],
  [0.36, 0.52, 0.28, 0.1, 0.05, fg, 0.6],
  [0.16, 0.7, 0.68, 0.035, 0.0175, line, 1], // current price
]

function inRoundRect(px, py, [x, y, w, h, r]) {
  if (px < x || px > x + w || py < y || py > y + h) return false
  const cx = Math.min(Math.max(px, x + r), x + w - r)
  const cy = Math.min(Math.max(py, y + r), y + h - r)
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r
}

// scale: how much of the canvas the mark uses (adaptive icons need a safe zone)
function draw(size, { bg, scale = 1, fg, line }) {
  const png = new PNG({ width: size, height: size })
  const shapes = mark(fg, line)
  const SS = 4
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let [r, g, b, a] = bg ? [...bg, 1] : [0, 0, 0, 0]
      for (const s of shapes) {
        let cov = 0
        for (let i = 0; i < SS; i++)
          for (let j = 0; j < SS; j++) {
            const u = ((x + (i + 0.5) / SS) / size - 0.5) / scale + 0.5
            const v = ((y + (j + 0.5) / SS) / size - 0.5) / scale + 0.5
            if (inRoundRect(u, v, s)) cov++
          }
        const al = (cov / (SS * SS)) * s[6]
        if (al === 0) continue
        const [cr, cg, cb] = s[5]
        const na = al + a * (1 - al)
        r = (cr * al + r * a * (1 - al)) / na
        g = (cg * al + g * a * (1 - al)) / na
        b = (cb * al + b * a * (1 - al)) / na
        a = na
      }
      const k = (y * size + x) * 4
      png.data[k] = r
      png.data[k + 1] = g
      png.data[k + 2] = b
      png.data[k + 3] = Math.round(a * 255)
    }
  }
  return PNG.sync.write(png)
}

const out = (f, buf) => fs.writeFileSync(new URL(`../assets/images/${f}`, import.meta.url), buf)
out('icon.png', draw(1024, { bg: BG }))
out('android-icon-background.png', draw(512, { bg: BG, scale: 0 }))
out('android-icon-foreground.png', draw(512, { scale: 0.62 }))
out('android-icon-monochrome.png', draw(512, { scale: 0.62, fg: WHITE, line: WHITE }))
out('splash-icon.png', draw(512, {}))
out('favicon.png', draw(48, { bg: BG }))
console.log('icons written')
