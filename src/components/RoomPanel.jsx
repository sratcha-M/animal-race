import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { ONLINE } from '../lib/net'
import { load, save } from '../lib/storage'

// ลิงก์ Discord Webhook ที่ยอมรับ (เก็บไว้เฉพาะเบราว์เซอร์ของเจ้าของห้อง)
const WEBHOOK_RE = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/

// กล่อง "ชวนเพื่อนเข้าห้อง": รหัสห้อง + QR + ลิงก์ ให้เพื่อนสแกนเข้ามาเล่นจากมือถือ
export const NOTE_MAX = 800

export default function RoomPanel({ room, guests, onOpen, onClose, note = '', onNote }) {
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const link = room ? `${window.location.origin}${window.location.pathname}?room=${room.code}` : ''

  useEffect(() => {
    if (!link) { setQr(''); return }
    QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#9f1239', light: '#ffffff' } }).then(setQr).catch(() => setQr(''))
  }, [link])

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ }
  }
  // ข้อความพร้อมวางในดิสคอร์ด: ข้อความของเจ้าของห้อง + รหัสห้อง + ลิงก์
  const shareText = [note.trim(), `รหัสห้อง ${room?.code ?? ''}`, link].filter(Boolean).join('\n\n')
  const [shared, setShared] = useState('')
  const [hook, setHook] = useState(() => load('animal-race:discord-webhook', ''))
  const [hookMsg, setHookMsg] = useState('')
  const saveHook = (v) => { setHook(v.trim()); save('animal-race:discord-webhook', v.trim()) }
  // ส่งคำโปรย รหัสห้อง และลิงก์ เข้าช่องดิสคอร์ดที่ตั้งไว้
  const sendDiscord = async () => {
    if (!WEBHOOK_RE.test(hook)) { setHookMsg('URL ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://discord.com/api/webhooks/'); return }
    setHookMsg('กำลังส่ง...')
    try {
      const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: shareText.slice(0, 2000) }) })
      setHookMsg(res.ok ? 'ส่งเข้าดิสคอร์ดแล้ว' : `ส่งไม่สำเร็จ (รหัส ${res.status})`)
    } catch {
      setHookMsg('ส่งไม่สำเร็จ เบราว์เซอร์อาจบล็อกคำขอ ลองตรวจ URL หรือลองอีกครั้ง')
    }
    setTimeout(() => setHookMsg(''), 4000)
  }
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'สัตว์น้อยวิ่งแข่ง · ห้อง ' + room?.code, text: shareText }); setShared('แชร์แล้ว'); return }
      await navigator.clipboard.writeText(shareText); setShared('คัดลอกแล้ว วางในดิสคอร์ดได้เลย')
    } catch { setShared('แชร์/คัดลอกไม่สำเร็จ ลองอีกครั้ง') }
    setTimeout(() => setShared(''), 2000)
  }

  // ในหน้าตัวอย่างบน claude.ai (อยู่ใน iframe และยังไม่ได้เชื่อม Supabase) ห้องออนไลน์ใช้ไม่ได้ จึงซ่อนไว้
  let framed = false
  try { framed = window.self !== window.top } catch { framed = true }
  if (!ONLINE && framed) return null
  if (!room) {
    return (
      <div className="mx-auto mb-4 flex w-full max-w-sm flex-col items-center gap-1">
        <button onClick={onOpen} className="w-full rounded-2xl border-[3px] border-[#24405a] bg-[#3ec1b0] px-4 py-2 font-bold text-white shadow-[0_4px_0_#24405a] hover:bg-[#52cfbf] active:translate-y-1 active:shadow-none">
          ชวนเพื่อนเข้าห้อง (เล่นจากมือถือ)
        </button>
        {!ONLINE && <p className="text-center text-xs text-[#4f6a82]">ยังไม่ได้เชื่อมห้องออนไลน์ · ตอนนี้เปิดเข้าได้เฉพาะแท็บอื่นในเครื่องนี้</p>}
      </div>
    )
  }
  return (
    <section className="pop mx-auto mb-5 w-full max-w-xl rounded-3xl bg-white p-4 shadow-sm ring-2 ring-sky-200">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {qr && <img src={qr} alt={`QR สำหรับเข้าห้อง ${room.code}`} className="w-40 shrink-0 rounded-xl ring-1 ring-sky-100" />}
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <div className="text-sm font-semibold text-sky-700">ให้เพื่อนสแกน QR หรือเปิดลิงก์ แล้วพิมพ์ชื่อเข้ามา</div>
          <div className="mt-1 text-sm text-slate-500">รหัสห้อง</div>
          <div className="text-4xl font-extrabold tracking-[.3em] text-sky-600">{room.code}</div>
          <div className="mt-2 flex items-center gap-2">
            <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="ลิงก์เข้าห้อง"
                   className="min-w-0 flex-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-xs text-slate-600" />
            <button onClick={copy} className="shrink-0 rounded-lg bg-sky-500 px-3 py-1 text-sm font-semibold text-white hover:bg-sky-600">
              {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-slate-700">เพื่อนในห้อง {guests} คน</span>
            <button onClick={onClose} className="text-[#e0466e] underline underline-offset-2">ปิดห้อง</button>
          </div>
          <div className="mt-3">
            <label htmlFor="room-note" className="text-sm font-semibold text-slate-700">เขียนข้อความเพิ่มเติม ({note.length} / {NOTE_MAX} ตัวอักษร)</label>
            <textarea id="room-note" value={note} maxLength={NOTE_MAX} rows={3} onChange={(e) => onNote?.(e.target.value)}
                      placeholder="เช่น กำหนดเวลา หรือวงเงินสูงสุด"
                      className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-sky-400" />
            <p className="text-xs text-slate-500">ข้อความนี้จะถูกส่งไปยังผู้เข้าร่วมทุกคน และปักไว้ด้านบนของทุกหน้า</p>
            <button onClick={share} className="mt-2 w-full rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-600">
              {shared || 'แชร์ / คัดลอกไปดิสคอร์ด'}
            </button>
            <div className="mt-3">
              <label htmlFor="discord-hook" className="text-sm font-semibold text-slate-700">Discord Webhook URL (ไม่บังคับ)</label>
              <input id="discord-hook" type="password" value={hook} onChange={(e) => saveHook(e.target.value)} autoComplete="off"
                     placeholder="https://discord.com/api/webhooks/..."
                     className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-sky-400" />
              <p className="text-xs text-slate-500">เก็บไว้เฉพาะเบราว์เซอร์นี้ ห้ามส่งให้คนอื่น</p>
              <button onClick={sendDiscord} disabled={!hook} className="mt-2 w-full rounded-lg bg-[#5865f2] px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
                ส่งไปดิสคอร์ด
              </button>
              {hookMsg && <p className="mt-1 text-xs font-semibold text-slate-700">{hookMsg}</p>}
            </div>
          </div>
          {!ONLINE && <p className="mt-1 text-xs text-amber-700">โหมดทดสอบ: ยังไม่ได้เชื่อม Supabase จึงเข้าได้เฉพาะแท็บอื่นในเครื่องนี้</p>}
        </div>
      </div>
    </section>
  )
}
