import { useState } from 'react'
import { Shell, BigButton, Panel } from './MiniShell'

const MAX_MESSAGE = 800

// จับบัดดี้ส่งเข้า DM ของ Discord: เลือกผู้เข้าร่วม → ข้อห้าม → ข้อความ → ส่ง (ผลจับฉลากอยู่ที่เซิร์ฟเวอร์ ไม่แสดงบนจอนี้)
export default function DiscordSanta({ onBack }) {
  const [key, setKey] = useState('')
  const [members, setMembers] = useState(null)
  const [picked, setPicked] = useState([])
  const [search, setSearch] = useState('')
  const [pairA, setPairA] = useState('')
  const [pairB, setPairB] = useState('')
  const [exclusions, setExclusions] = useState([])
  const [message, setMessage] = useState('')
  const [adminId, setAdminId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const call = async (options) => {
    const res = await fetch('/api/discord', { ...options, headers: { 'x-admin-key': key, 'Content-Type': 'application/json' } })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data) throw new Error(data?.error ?? 'เว็บนี้ยังใช้ส่ง Discord ไม่ได้ (ต้องเปิดจากเว็บที่ deploy บน Vercel)')
    return data
  }
  const run = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e.message) }
    setBusy(false)
  }
  const load = () => run(async () => { setMembers((await call({})).members) })
  const submit = () => {
    if (!window.confirm(`ส่งข้อความลับให้ ${picked.length} คนใน Discord เลยไหม? ส่งแล้วเรียกคืนไม่ได้`)) return
    run(async () => {
      setResult(await call({ method: 'POST', body: JSON.stringify({ ids: picked, exclusions: exclusions.filter(([a, b]) => picked.includes(a) && picked.includes(b)), message, adminId }) }))
    })
  }

  const byId = Object.fromEntries((members ?? []).map((m) => [m.id, m]))
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const shown = (members ?? []).filter((m) => `${m.name} ${m.username}`.toLowerCase().includes(search.trim().toLowerCase()))
  const input = 'w-full rounded-xl border-[3px] border-[#24405a] bg-white px-3 py-2 text-[#24405a]'

  return (
    <Shell title="บัดดี้ Discord" right={members ? `${picked.length} คน` : null} onBack={onBack}>
      <div className="flex flex-col gap-4 pb-8">
        {error && <p role="alert" className="rounded-xl bg-[#ffe1e9] p-3 text-center font-bold text-[#e0466e]">{error}</p>}

        {result ? (
          <Panel title="ส่งแล้ว">
            <p className="text-lg font-bold text-[#24405a]">ส่งสำเร็จ {result.sent} / {result.total} คน</p>
            {result.failed.length > 0 && <p className="mt-2 text-[#e0466e]">ส่งไม่ถึง: {result.failed.join(', ')} — ให้เปิดรับ DM จากสมาชิกเซิร์ฟเวอร์ แล้วกดจับใหม่ (ทุกคนจะได้บัดดี้ชุดใหม่)</p>}
            {result.adminSent === true && <p className="mt-2 text-sm text-[#4f6a82]">ส่งไฟล์เฉลยสำรองให้ผู้ดูแลแล้ว</p>}
            {result.adminSent === false && <p className="mt-2 text-sm text-[#e0466e]">ส่งไฟล์เฉลยสำรองไม่สำเร็จ</p>}
            <button type="button" onClick={() => setResult(null)} className="t-btn t-ghost mt-3 w-full px-4 py-2 text-sm">กลับไปหน้าเลือก</button>
          </Panel>
        ) : !members ? (
          <Panel title="เข้าสู่ระบบผู้ดูแล">
            <label htmlFor="admin-key" className="text-sm font-bold text-[#24405a]">รหัสผู้ดูแล</label>
            <input id="admin-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" className={input} />
            <div className="mt-3"><BigButton onClick={load} disabled={!key || busy}>{busy ? 'กำลังโหลด...' : 'ดูรายชื่อสมาชิก'}</BigButton></div>
          </Panel>
        ) : (
          <>
            <Panel title="1. ผู้เข้าร่วม" extra={`${picked.length} / ${members.length}`}>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาชื่อ" aria-label="ค้นหาชื่อ" className={input} />
              <div className="mt-2 flex gap-4 text-sm font-bold">
                <button type="button" onClick={() => setPicked((p) => [...new Set([...p, ...shown.map((m) => m.id)])])} className="text-[#1f8f80] underline">เลือกทั้งหมด</button>
                <button type="button" onClick={() => setPicked([])} className="text-[#e0466e] underline">ล้าง</button>
              </div>
              <ul className="mt-2 max-h-72 overflow-y-auto">
                {shown.map((m) => (
                  <li key={m.id}>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[#f2fbf9]">
                      <input type="checkbox" checked={picked.includes(m.id)} onChange={() => toggle(m.id)} />
                      {m.avatar ? <img src={m.avatar} alt="" className="size-7 rounded-full" /> : <span className="size-7 rounded-full bg-[#bdeee6]" />}
                      <span className="min-w-0 truncate text-[#24405a]">{m.name} <span className="text-xs text-[#4f6a82]">@{m.username}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="2. ห้ามจับกัน (ไม่บังคับ)">
              <div className="flex gap-2">
                {[[pairA, setPairA], [pairB, setPairB]].map(([v, set], i) => (
                  <select key={i} value={v} onChange={(e) => set(e.target.value)} aria-label={`คนที่ ${i + 1}`} className={`${input} min-w-0 text-sm`}>
                    <option value="">— เลือก —</option>
                    {picked.map((id) => <option key={id} value={id}>{byId[id].name}</option>)}
                  </select>
                ))}
                <button type="button" disabled={!pairA || !pairB || pairA === pairB} onClick={() => { setExclusions((x) => [...x, [pairA, pairB]]); setPairA(''); setPairB('') }} className="t-btn t-yellow shrink-0 px-3 text-sm">เพิ่ม</button>
              </div>
              {exclusions.map(([a, b], i) => (
                <div key={`${a}-${b}-${i}`} className="mt-2 flex justify-between text-sm text-[#24405a]">
                  <span>{byId[a]?.name} ✕ {byId[b]?.name}</span>
                  <button type="button" onClick={() => setExclusions((x) => x.filter((_, k) => k !== i))} className="text-[#e0466e] underline">ลบ</button>
                </div>
              ))}
            </Panel>

            <Panel title="3. ข้อความ">
              <label htmlFor="santa-msg" className="text-sm font-bold text-[#24405a]">ข้อความเพิ่มเติม ({message.length} / {MAX_MESSAGE} ตัวอักษร)</label>
              <textarea id="santa-msg" value={message} maxLength={MAX_MESSAGE} rows={3} onChange={(e) => setMessage(e.target.value)} placeholder="เช่น กำหนดเวลา หรือวงเงินสูงสุด" className={input} />
              <label htmlFor="santa-admin" className="mt-2 block text-sm font-bold text-[#24405a]">ส่งไฟล์เฉลยสำรองให้ (ไม่บังคับ)</label>
              <select id="santa-admin" value={adminId} onChange={(e) => setAdminId(e.target.value)} className={input}>
                <option value="">ไม่ส่ง</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </Panel>

            <BigButton onClick={submit} disabled={picked.length < 2 || busy}>{busy ? 'กำลังส่ง...' : 'จับฉลาก + ส่งข้อความลับ'}</BigButton>
          </>
        )}
      </div>
    </Shell>
  )
}
