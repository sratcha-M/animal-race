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

export async function makeCard({ title, label, name, detail, art }) {
  const H = detail ? 1350 : 1080 // ไม่มีรายละเอียด = การ์ดสั้นลง ไม่เหลือที่ว่าง
  await Promise.all([document.fonts.load(font(48), 'ก'), document.fonts.load(`80px Itim`, 'ก')]).catch(() => {})
  const picture = await toImage(art)
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')
  x.fillStyle = '#bdeee6'; x.fillRect(0, 0, W, H)
  x.fillStyle = INK; x.beginPath(); x.roundRect(60, 76, W - 120, H - 136, 56); x.fill()
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(68, 68, W - 136, H - 152, 50); x.fill()
  x.textAlign = 'center'; x.fillStyle = INK
  x.font = `80px Itim, Mali, sans-serif`; x.fillText(`🎁 ${title}`, W / 2, 200)
  x.fillStyle = '#1f8f80'; x.font = font(46); x.fillText(label, W / 2, 290)
  let y = 340
  if (picture) {
    const s = Math.min(520 / picture.width, 380 / picture.height)
    x.drawImage(picture, (W - picture.width * s) / 2, y, picture.width * s, picture.height * s)
    y += picture.height * s
  }
  y += 100
  x.fillStyle = INK; x.font = font(96); 
  for (const line of wrap(x, name, W - 240, 2)) { x.fillText(line, W / 2, y); y += 110 }
  if (detail) {
    x.font = font(44, 500)
    for (const line of wrap(x, detail, W - 260, Math.max(1, Math.floor((H - 130 - y) / 66)))) { x.fillText(line, W / 2, y); y += 66 }
  }
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))
}
