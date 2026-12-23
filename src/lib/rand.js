export const rand = (a, b) => a + Math.random() * (b - a)
// ใช้ตัวสุ่มของระบบ (crypto) และตัดค่าส่วนเกินทิ้ง เพื่อให้ทุกตัวเลขมีโอกาสเท่ากัน
export function randInt(n) {
  const limit = Math.floor(0x100000000 / n) * n
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf); while (buf[0] >= limit)
  return buf[0] % n
}
export const pick = (arr) => arr[randInt(arr.length)]
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// จับฉลากเป็นวงกลม (ไม่มีใครได้ตัวเอง ทุกคนได้ 1 คน) การจับใหม่:
// - 5 คนขึ้นไป: ไม่มีใครได้บัดดี้คนเดิมของรอบก่อน
// - 3-4 คน: ผลรวมต้องต่างจากรอบก่อน (ถ้าห้ามซ้ำทุกคน จะเหลือผลสลับไปมาแค่ 2 แบบ)
// - 2 คน: มีผลได้แบบเดียว
export function drawRing(ids, prev) {
  for (;;) {
    const ring = shuffle(ids)
    const map = Object.fromEntries(ring.map((id, i) => [id, ring[(i + 1) % ring.length]]))
    if (ids.length < 3 || !prev) return map
    const changed = (id) => map[id] !== prev[id]
    if (ids.length < 5 ? ids.some(changed) : ids.every(changed)) return map
  }
}
