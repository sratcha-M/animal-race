// จับบัดดี้ผ่าน Discord (รันบน Vercel) — โทเคนบอทอยู่ฝั่งเซิร์ฟเวอร์เท่านั้น ผลจับฉลากไม่ถูกส่งกลับไปที่เบราว์เซอร์
// ต้องตั้ง Environment Variables: DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_ADMIN_KEY (ดู README)
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'

export const config = { maxDuration: 60 }

const API = 'https://discord.com/api/v10'
export const MAX_PEOPLE = 50
const MAX_MESSAGE = 800

const sha = (s) => createHash('sha256').update(String(s)).digest()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function discord(path, { method = 'GET', body, form } = {}) {
  for (let attempt = 0; ; attempt++) {
    const headers = { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
    if (body) headers['Content-Type'] = 'application/json'
    const res = await fetch(API + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined) })
    const data = await res.json().catch(() => ({}))
    // โดนจำกัดความถี่: รอตามที่ Discord บอก แล้วลองใหม่
    if (res.status === 429 && attempt < 4) { await sleep(Math.ceil((data.retry_after ?? 1) * 1000)); continue }
    if (!res.ok) throw Object.assign(new Error(data.message || `Discord ${res.status}`), { status: res.status, code: data.code })
    return data
  }
}

async function listMembers() {
  const raw = await discord(`/guilds/${process.env.DISCORD_GUILD_ID}/members?limit=1000`)
  return raw.filter((m) => !m.user.bot).map((m) => ({
    id: m.user.id,
    name: m.nick || m.user.global_name || m.user.username,
    username: m.user.username,
    avatar: m.user.avatar ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png?size=64` : null,
  })).sort((a, b) => a.name.localeCompare(b.name, 'th'))
}

// สุ่มเป็นวงกลม (ไม่มีใครได้ตัวเอง ทุกคนได้ 1 คน) และไม่ให้คู่ที่ห้ามจับกันได้กันทั้งสองทาง
export function drawPairs(ids, exclusions = []) {
  const banned = new Set(exclusions.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]))
  for (let attempt = 0; attempt < 5000; attempt++) {
    const ring = [...ids]
    for (let i = ring.length - 1; i > 0; i--) { const j = randomInt(i + 1); [ring[i], ring[j]] = [ring[j], ring[i]] }
    const pairs = ring.map((giver, i) => [giver, ring[(i + 1) % ring.length]])
    if (pairs.every(([g, r]) => !banned.has(`${g}>${r}`))) return pairs
  }
  return null
}

const dm = async (userId) => (await discord('/users/@me/channels', { method: 'POST', body: { recipient_id: userId } })).id
const post = (channel, content) => discord(`/channels/${channel}/messages`, { method: 'POST', body: { content, allowed_mentions: { parse: [] } } })

async function send({ ids, exclusions, message, adminId }) {
  const members = new Map((await listMembers()).map((m) => [m.id, m]))
  const list = [...new Set(Array.isArray(ids) ? ids : [])].filter((id) => members.has(id)) // ส่งได้เฉพาะสมาชิกในเซิร์ฟเวอร์
  if (list.length < 2 || list.length > MAX_PEOPLE) return [400, { error: `เลือกผู้เข้าร่วม 2 ถึง ${MAX_PEOPLE} คน` }]
  const pairs = drawPairs(list, Array.isArray(exclusions) ? exclusions.filter(Array.isArray) : [])
  if (!pairs) return [400, { error: 'จับคู่ตามข้อห้ามนี้ไม่ได้ ลองลดข้อห้ามลง' }]

  const note = String(message ?? '').trim().slice(0, MAX_MESSAGE)
  const when = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' })
  const failed = []
  for (const [giver, receiver] of pairs) {
    const r = members.get(receiver)
    const text = [`🎁 **บัดดี้ลับ** (จับเมื่อ ${when})`, `คุณได้เป็นบัดดี้ของ: **${r.name}** (@${r.username})`, note, '🤫 ห้ามบอกใครจนกว่าจะถึงวันเฉลย'].filter(Boolean).join('\n\n')
    try { await post(await dm(giver), text) } catch { failed.push(members.get(giver).name) }
  }

  // ส่งเฉลยสำรองเป็นไฟล์แนบให้ผู้ดูแล (ถ้าเลือกไว้)
  let adminSent = null
  if (adminId && members.has(adminId)) {
    try {
      const lines = pairs.map(([g, r]) => `${members.get(g).name} -> ${members.get(r).name}`).join('\n')
      const form = new FormData()
      form.append('payload_json', JSON.stringify({ content: `🗝️ เฉลยสำรองของการจับเมื่อ ${when} (เปิดไฟล์เมื่อจำเป็นเท่านั้น จะเห็นคำตอบทั้งหมด)` }))
      form.append('files[0]', new Blob([lines], { type: 'text/plain' }), 'SPOILER_buddy.txt')
      await discord(`/channels/${await dm(adminId)}/messages`, { method: 'POST', form })
      adminSent = true
    } catch { adminSent = false }
  }
  return [200, { sent: pairs.length - failed.length, total: pairs.length, failed, adminSent }]
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const { DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_ADMIN_KEY } = process.env
  if (!DISCORD_BOT_TOKEN || !DISCORD_GUILD_ID || !DISCORD_ADMIN_KEY) return res.status(503).json({ error: 'ยังไม่ได้ตั้งค่าบอท Discord บนเซิร์ฟเวอร์' })
  if (!timingSafeEqual(sha(req.headers['x-admin-key'] ?? ''), sha(DISCORD_ADMIN_KEY))) {
    await sleep(500) // ชะลอการเดารหัส
    return res.status(401).json({ error: 'รหัสผู้ดูแลไม่ถูกต้อง' })
  }
  try {
    if (req.method === 'GET') return res.status(200).json({ members: await listMembers() })
    if (req.method === 'POST') {
      const [status, body] = await send(req.body ?? {})
      return res.status(status).json(body)
    }
    return res.status(405).json({ error: 'method not allowed' })
  } catch (e) {
    const hint = e.status === 403 ? ' (ตรวจว่าเชิญบอทเข้าเซิร์ฟเวอร์แล้ว และเปิด Server Members Intent)' : ''
    return res.status(502).json({ error: `Discord ตอบกลับผิดพลาด: ${e.message}${hint}` })
  }
}
