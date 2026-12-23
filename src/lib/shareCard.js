// สร้างรูปการ์ดผลของตัวเอง (PNG) สำหรับคัดลอกไปวาง หรือบันทึก/แชร์
const W = 1080
const INK = '#24405a'

const font = (size, weight = 700) => `${weight} ${size}px Mali, Kanit, sans-serif`

// ตัดบรรทัดภาษาไทย/อังกฤษให้พอดีความกว้าง
function wrap(ctx, text, width, maxLines) {
  const words = 'Segmenter' in Intl ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].map((s) => s.segment) : [...text]
  const lines = ['']
  for (const w of words) {
    if (w.includes('\n')) { lines.push(''); continue }
    if (ctx.measureText(lines.at(-1) + w).width <= width) { lines[lines.length - 1] += w; continue }
    let rest = w
    lines.push('')
    while (ctx.measureText(rest).width > width) {
      let n = rest.length
      while (n > 1 && ctx.measureText(rest.slice(0, n)).width > width) n--
      lines[lines.length - 1] = rest.slice(0, n); lines.push(''); rest = rest.slice(n)
    }
    lines[lines.length - 1] = rest
  }
  if (lines.length > maxLines) return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]}…`]
  return lines
}

// แปลงรูปสัตว์ที่แสดงอยู่บนจอ (img หรือ svg) เป็นภาพที่วาดลง canvas ได้
async function toImage(el) {
  if (!el) return null
  let src = el.tagName === 'IMG' ? el.src : null
  if (!src) {
    const svg = el.cloneNode(true)
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    const [, , vw, vh] = (svg.getAttribute('viewBox') ?? '0 0 124 90').split(' ').map(Number)
    svg.setAttribute('width', vw * 5); svg.setAttribute('height', vh * 5)
    src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
  }
  const img = new Image()
  img.src = src
  try { await img.decode(); return img } catch { return null }
}

// จัดบรรทัดของทุกส่วนก่อน เพื่อคำนวณความสูงการ์ดให้พอดีกับเนื้อหา
function layout(ctx, blocks) {
  return blocks.map((b) => {
    ctx.font = b.font
    const lines = String(b.text).split('\n').flatMap((p) => wrap(ctx, p, W - 240, Infinity))
    return { ...b, lines }
  })
}

export async function makeCard({ title, label, name, detail, art, sections = [] }) {
  await Promise.all([document.fonts.load(font(48), 'ก'), document.fonts.load('80px Itim', 'ก')]).catch(() => {})
  const picture = await toImage(art)
  const c = document.createElement('canvas')
  c.width = W
  const x = c.getContext('2d')

  const scale = picture ? Math.min(520 / picture.width, 380 / picture.height) : 0
  const picH = picture ? picture.height * scale : 0
  const blocks = layout(x, [
    { text: name, font: font(96), color: INK, lh: 110, gap: 130 },
    ...(detail ? [{ text: detail, font: font(44, 500), color: INK, lh: 66, gap: 0 }] : []),
    ...sections.flatMap((s) => [
      { text: s.heading, font: font(44), color: '#1f8f80', lh: 64, gap: 50 },
      { text: s.text, font: font(38, 500), color: INK, lh: 58, gap: 6 },
    ]),
  ])
  const H = 340 + picH + blocks.reduce((sum, b) => sum + b.gap + b.lines.length * b.lh, 0) + 140
  c.height = H // ตั้งความสูงจะล้าง canvas จึงต้องตั้งก่อนวาด

  x.fillStyle = '#bdeee6'; x.fillRect(0, 0, W, H)
  x.fillStyle = INK; x.beginPath(); x.roundRect(60, 76, W - 120, H - 136, 56); x.fill()
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(68, 68, W - 136, H - 152, 50); x.fill()
  x.textAlign = 'center'; x.fillStyle = INK
  x.font = '80px Itim, Mali, sans-serif'; x.fillText(`🎁 ${title}`, W / 2, 200)
  x.fillStyle = '#1f8f80'; x.font = font(46); x.fillText(label, W / 2, 290)

  let y = 340
  if (picture) x.drawImage(picture, (W - picture.width * scale) / 2, y, picture.width * scale, picH)
  y += picH
  for (const b of blocks) {
    y += b.gap
    x.font = b.font; x.fillStyle = b.color
    for (const line of b.lines) { x.fillText(line, W / 2, y); y += b.lh }
  }
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))
}
