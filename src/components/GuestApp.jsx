import { useEffect, useMemo, useRef, useState } from 'react'
import Animal from './Animal'
import BombSvg from './BombSvg'
import { ANIMALS, MAX_PLAYERS, animalById } from '../game/constants'
import { openRoom, newId } from '../lib/net'
import { cleanName, nameTaken } from '../lib/name'
import { MINI_BY_ID } from '../games'
import { TIERS } from './Gacha'
import MiniGuest from './MiniGuest'
import { load, save } from '../lib/storage'
import { beep } from '../lib/sound'

const shell = 'booth booth-bg min-h-dvh px-4 py-6'

// ข้อความจากเจ้าของห้อง (เช่น กำหนดเวลา วงเงิน) ปักไว้ด้านบนทุกหน้า ทั้งตอนเข้าห้อง รอ และระหว่างเล่น
function NoteBar({ text }) {
  if (!text) return null
  return (
    <div className="sticky top-0 z-40 border-b-[3px] border-[#24405a] bg-[#fff6e3] px-4 py-2 text-left text-sm text-[#24405a] shadow-sm">
      <div className="font-bold">📢 ข้อความจากเจ้าของห้อง</div>
      <p className="max-h-28 overflow-y-auto whitespace-pre-wrap break-words">{text}</p>
    </div>
  )
}

// หน้าจอของเพื่อนที่เข้ามาเล่นจากมือถือ: พิมพ์ชื่อ เลือกสัตว์ แล้วรอเล่นตามจอหลัก
// ห่อหน้าเพื่อนด้วยแถบข้อความของเจ้าของห้อง เพื่อให้ปักไว้ตลอดทุกหน้า
export default function GuestApp({ code }) {
  const [note, setNote] = useState('')
  return (
    <>
      <NoteBar text={note} />
      <GuestRoom code={code} onNote={setNote} />
    </>
  )
}

function GuestRoom({ code, onNote }) {
  const me = useMemo(() => {
    let id = null
    try { id = sessionStorage.getItem('animal-race:guest-id') } catch { /* ignore */ }
    if (!id) { id = newId(); try { sessionStorage.setItem('animal-race:guest-id', id) } catch { /* ignore */ } }
    return id
  }, [])
  const [name, setName] = useState(() => cleanName(load('animal-race:guest-name', '')))
  const [animal, setAnimal] = useState(null)
  const [wish, setWish] = useState(() => load('animal-race:guest-wish', ''))
  const [joined, setJoined] = useState(false)
  const [state, setState] = useState(null)
  const [hostSeen, setHostSeen] = useState(0)
  const [kicked, setKicked] = useState(false)
  const [priv, setPriv] = useState(null) // ข้อมูลส่วนตัวของเกมบัดดี้ลับ (เห็นเฉพาะของตัวเอง)
  const [closed, setClosed] = useState(false)
  const [now, setNow] = useState(Date.now())
  const net = useRef(null)
  const hostId = useRef(null) // id ของจอหลักจาก presence: ใช้ตรวจว่าคำสั่งมาจากเจ้าของห้องจริง

  useEffect(() => {
    net.current = openRoom(code, me, {
      onMessage: (m) => {
        const fromHost = hostId.current && m.from === hostId.current
        if (m.type === 'state' && fromHost) { setState(m.data); onNote?.(m.data.note ?? ''); setHostSeen(Date.now()); setClosed(false) }
        if (m.type === 'kick' && fromHost && m.data?.id === me) setKicked(true)
        if (m.type === 'closed' && fromHost) setClosed(true)
        if (m.type === 'secret-give' && fromHost && m.data?.to === me) setPriv(m.data.payload)
      },
      onPeers: (ps) => {
        const h = ps.find((p) => p.role === 'host')
        if (h) { hostId.current = h.id; setHostSeen(Date.now()) }
      },
    })
    net.current.track({ role: 'watcher' })
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => { clearInterval(t); net.current?.close() }
  }, [code, me])

  const takenBy = (id) => state?.players?.find((p) => p.animal === id && p.id !== me)
  const mine = state?.players?.find((p) => p.id === me)

  // เลือกสัตว์ตัวแรกที่ว่างให้อัตโนมัติ
  useEffect(() => {
    if (!animal && state) setAnimal(ANIMALS.find((a) => !takenBy(a.id))?.id ?? null)
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  const join = () => {
    const n = cleanName(name).trim()
    if (!n || !animal) return
    save('animal-race:guest-name', n)
    net.current.track({ role: 'guest', name: n, animal, wish: wish.trim() })
    save('animal-race:guest-wish', wish.trim())
    setJoined(true)
  }
  const changeAnimal = (id) => {
    setAnimal(id)
    if (joined) net.current.track({ role: 'guest', name: cleanName(name).trim(), animal: id, wish: wish.trim() })
  }
  const saveWish = (v) => {
    setWish(v)
    if (joined) net.current.track({ role: 'guest', name: cleanName(name).trim(), animal, wish: v.trim() })
  }

  // เข้าห้องแล้วขอข้อมูลส่วนตัวของเกมบัดดี้ลับ (เผื่อเข้ามาทีหลังตอนจับฉลากไปแล้ว)
  useEffect(() => { if (joined) net.current?.send('secret-ask', {}) }, [joined])

  const hostAlive = now - hostSeen < 7000

  if (kicked) return <Center title="เจ้าของห้องนำคุณออกจากห้องแล้ว" />
  if (closed) return <Center title="ห้องนี้ปิดแล้ว" sub="ขอบคุณที่มาเล่นด้วยกัน" />

  // ---------- หน้าเข้าห้อง ----------
  if (!joined || !mine) {
    const nameOk = cleanName(name).trim().length > 0
    const dupe = nameOk && nameTaken(name, state?.players ?? [], me)
    const full = state && state.players.length >= MAX_PLAYERS && !mine
    return (
      <main className={shell}>
        <div className="mx-auto max-w-md">
          <div className="text-center">
            <div className="text-sm font-semibold text-sky-700">ห้อง {code}</div>
            <h1 className="booth-title text-3xl text-[#24405a]">เข้าห้องเล่นกับเพื่อน</h1>
            <p className="mt-1 text-sm text-[#4f6a82]">{hostAlive ? 'เจอห้องแล้ว! พิมพ์ชื่อแล้วเลือกสัตว์ได้เลย' : 'กำลังหาห้อง... ให้เจ้าของห้องเปิดหน้าเกมค้างไว้'}</p>
          </div>
          <label className="mt-5 block text-sm font-semibold text-slate-700" htmlFor="guest-name">ชื่อของคุณ</label>
          <input id="guest-name" value={name} maxLength={16} autoComplete="nickname"
                 onChange={(e) => setName(cleanName(e.target.value))}
                 onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) join() }}
                 placeholder="พิมพ์ชื่อ"
                 className="mt-1 w-full rounded-xl border-2 border-[#cfe9e4] bg-white px-4 py-3 text-lg outline-none focus:border-[#3ec1b0]" />
          <p className={`mt-1 text-xs ${dupe ? 'text-[#e0466e]' : 'text-[#4f6a82]'}`}>{dupe ? 'ชื่อนี้มีคนใช้แล้ว กรุณาใช้ชื่ออื่น' : 'ใช้ได้เฉพาะตัวอักษร ไม่รับตัวเลข สัญลักษณ์ หรืออีโมจิ และห้ามซ้ำกัน'}</p>

          <div className="mt-4 text-sm font-semibold text-slate-700">เลือกสัตว์</div>
          <div className="mt-1 grid grid-cols-5 gap-1.5">
            {ANIMALS.map((a) => {
              const owner = takenBy(a.id)
              return (
                <button key={a.id} type="button" disabled={!!owner} onClick={() => changeAnimal(a.id)} aria-pressed={animal === a.id} aria-label={a.name}
                        className={`flex flex-col items-center overflow-hidden rounded-xl px-0.5 pb-0.5 pt-1 ${animal === a.id ? 'bg-[#ffe1e9] ring-2 ring-[#ff6f91]' : 'bg-white'} ${owner ? 'opacity-40' : ''}`}>
                  <Animal animal={a.id} className="w-full" />
                  <span className="max-w-full truncate text-[10px] text-slate-600">{owner ? owner.name : a.name}</span>
                </button>
              )
            })}
          </div>
          <label className="mt-5 block text-sm font-semibold text-slate-700" htmlFor="guest-wish">สิ่งที่อยากได้ <span className="font-normal text-slate-500">(ไม่บังคับ · เพื่อนที่จับบัดดี้จะเห็น)</span></label>
          <textarea id="guest-wish" value={wish} maxLength={200} rows={2} onChange={(e) => setWish(e.target.value)}
                    placeholder="เช่น ขนมโปรด ปากกาสี ของใช้ในออฟฟิศ"
                    className="mt-1 w-full rounded-xl border-2 border-[#cfe9e4] bg-white px-4 py-2 text-base outline-none focus:border-[#3ec1b0]" />
          <button onClick={join} disabled={!nameOk || dupe || !animal || full}
                  className="t-btn t-yellow mt-5 w-full px-6 py-4 text-2xl font-extrabold disabled:opacity-40">
            {full ? `ห้องเต็มแล้ว (${MAX_PLAYERS} คน)` : joined && !mine ? 'กำลังเข้าห้อง...' : 'เข้าห้อง!'}
          </button>
        </div>
      </main>
    )
  }

  // ---------- เข้าห้องแล้ว ----------
  const s = state
  const nameOf = (id) => s.players.find((p) => p.id === id)?.name ?? 'เพื่อน'
  const animalOf = (id) => s.players.find((p) => p.id === id)?.animal
  const b = s.bomb

  if (!hostAlive) return <Center title="ขาดการเชื่อมต่อกับจอหลัก" sub="กำลังเชื่อมต่อใหม่..." me={mine} />

  // ระเบิดเวลา
  if (s.screen === 'bomb' && b) {
    if (b.phase === 'live') {
      if (b.holderId === me) return <HoldingBomb auto={b.auto} onPass={() => { net.current.send('pass', {}); beep(800, 0.05, 'triangle') }} />
      return <Center title={`ระเบิดอยู่ที่ ${nameOf(b.holderId)}`} sub="เตรียมรับ! ถ้ามาถึงคุณ ให้รีบกดส่งต่อ" me={mine} bomb />
    }
    if (b.phase === 'boom') {
      return b.loserId === me
        ? <Center title="ตูม!! คุณโดน" sub={`บทลงโทษ: ${b.penalty}`} me={mine} boom />
        : <Center title={`ตูม!! ${nameOf(b.loserId)} โดน`} sub="รอดไปอีกรอบ เฮ้อ" me={{ ...mine, animal: animalOf(b.loserId) ?? mine.animal }} />
    }
    if (b.phase === 'winner') {
      const w = b.activeIds?.[0]
      return <Center title={w === me ? 'คุณคือผู้รอดคนสุดท้าย!' : `${nameOf(w)} รอดคนสุดท้าย`} me={{ ...mine, animal: animalOf(w) ?? mine.animal }} />
    }
    const out = b.activeIds && !b.activeIds.includes(me)
    return <Center title={out ? 'รอบนี้คุณดูเชียร์' : 'รอจุดชนวน...'} sub="ระเบิดจะเริ่มที่ใครก็ได้ ดูมือถือไว้ให้ดี" me={mine} bomb />
  }
  // กาชาปอง: เพื่อนกดหมุนเองบนมือถือ ผลขึ้นที่จอหลัก (และโชว์ที่นี่ด้วยหลังเปิดไข่)
  if (s.screen === 'gacha') {
    const g = s.mini
    if (!g || g.mode !== 'phones') return <Center title="กาชาปองกำลังเล่นอยู่" sub="ดูผลที่จอหลักได้เลย" me={mine} />
    return <GachaPhone g={g} me={me} mine={mine} onSpin={() => net.current.send('gacha-spin', {})} />
  }
  // เกมย่อยอื่น ๆ (วงล้อ ตู้คีบ ลูกโป่ง บันไดงู ไพ่ ปาเป้า สล็อต): เพื่อนกดสั่งจากมือถือได้
  if (MINI_BY_ID[s.screen]) {
    return <MiniGuest game={s.screen} title={MINI_BY_ID[s.screen].title} g={s.mini} me={me} mine={mine} players={s.players} priv={priv} note={s.note} send={(type, data) => net.current.send(type, data ?? {})} />
  }
  // แข่งวิ่ง
  if (s.screen === 'race') {
    const inRace = s.racers?.includes(me)
    return <Center title={inRace ? 'แข่งกันอยู่! ลุ้นที่จอหลัก' : 'รอบนี้คุณดูเชียร์'} sub={inRace ? 'สัตว์ของคุณกำลังวิ่งสุดแรง' : ''} me={mine} running={inRace} />
  }
  if (s.screen === 'results' && s.race) {
    const rank = s.race.ranking.indexOf(me) + 1
    const winner = s.race.ranking[0]
    return <Center
      title={rank === 1 ? 'คุณชนะ!' : rank > 0 ? `คุณได้อันดับ ${rank}` : `${nameOf(winner)} ชนะ`}
      sub={rank > 1 ? `${nameOf(winner)} เข้าเส้นชัยเป็นคนแรก` : ''}
      me={rank === 1 ? mine : { ...mine, animal: animalOf(winner) ?? mine.animal }} running={rank === 1} />
  }
  if (s.screen === 'summary' && s.summary) {
    const r = s.summary.indexOf(me) + 1
    return <Center title={r > 0 ? `สรุป: คุณได้อันดับ ${r}` : 'จบเกมแล้ว'} sub={`อันดับ 1 คือ ${nameOf(s.summary[0])}`} me={mine} />
  }
  // ห้องรอ
  return (
    <main className={shell}>
      <div className="mx-auto max-w-md text-center">
        <div className="text-sm font-semibold text-sky-700">ห้อง {code} · {s.tab === 'bomb' ? 'ระเบิดเวลา' : MINI_BY_ID[s.tab]?.title ?? 'แข่งวิ่ง'}</div>
        <div className="float mx-auto mt-3 w-44"><Animal animal={mine.animal} number={mine.num} running /></div>
        <h1 className="booth-title text-3xl text-[#24405a]">{mine.name}</h1>
        <p className="mt-1 text-[#4f6a82]">เข้าห้องแล้ว! รอเจ้าของห้องเริ่มเกม</p>
        <div className="mt-4 grid grid-cols-5 gap-1.5">
          {ANIMALS.map((a) => {
            const owner = takenBy(a.id)
            return (
              <button key={a.id} type="button" disabled={!!owner} onClick={() => changeAnimal(a.id)} aria-label={`เปลี่ยนเป็น${a.name}`}
                      className={`overflow-hidden rounded-xl p-0.5 ${mine.animal === a.id ? 'bg-[#ffe1e9] ring-2 ring-[#ff6f91]' : 'bg-white'} ${owner ? 'opacity-30' : ''}`}>
                <Animal animal={a.id} className="w-full" />
              </button>
            )
          })}
        </div>
        <p className="mt-1 text-xs text-[#4f6a82]">แตะเพื่อเปลี่ยนสัตว์</p>
        <div className="mt-5 text-left">
          <label className="block text-sm font-semibold text-slate-700" htmlFor="guest-wish-room">สิ่งที่อยากได้ <span className="font-normal text-slate-500">(เพื่อนที่จับบัดดี้จะเห็น)</span></label>
          <textarea id="guest-wish-room" value={wish} maxLength={200} rows={2} onChange={(e) => saveWish(e.target.value)}
                    placeholder="เช่น ขนมโปรด ปากกาสี ของใช้ในออฟฟิศ"
                    className="mt-1 w-full rounded-xl border-2 border-[#cfe9e4] bg-white px-4 py-2 text-base outline-none focus:border-[#3ec1b0]" />
        </div>
        <ul className="mt-5 flex flex-wrap justify-center gap-2">
          {s.players.map((p) => (
            <li key={p.id} className={`flex items-center gap-1 rounded-full py-1 pl-1 pr-3 text-sm ring-1 ${p.id === me ? 'bg-[#ffe1e9] ring-[#24405a]/20' : 'bg-white ring-[#24405a]/20'}`}>
              <span className="w-8"><Animal animal={p.animal} /></span>
              <span className="font-semibold">{p.name}{p.id === me && ' (คุณ)'}</span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}

function Center({ title, sub, me, running, bomb, boom }) {
  return (
    <main className={`${shell} flex flex-col items-center justify-center text-center ${boom ? 'boom-shake' : ''}`}>
      {boom && <div className="boom-flash pointer-events-none fixed inset-0" />}
      {me && (
        <div className="relative mx-auto w-48">
          <div className={boom ? 'sooty' : 'float'}><Animal animal={me.animal} number={me.num} running={running} /></div>
          {bomb && <BombSvg className="absolute -right-8 -top-4 w-16" />}
        </div>
      )}
      <h1 className="pop mt-3 booth-title text-3xl text-[#24405a]" key={title}>{title}</h1>
      {sub && <p className="mt-2 max-w-xs text-[#4f6a82]">{sub}</p>}
    </main>
  )
}

// ระเบิดอยู่ในมือเรา: จอแดงทั้งจอ ปุ่มใหญ่ ๆ
function HoldingBomb({ onPass, auto }) {
  const [sent, setSent] = useState(false)
  useEffect(() => {
    try { navigator.vibrate?.([120, 60, 120]) } catch { /* ignore */ }
    const t = setInterval(() => beep(1300, 0.03, 'square', 0.03), 450)
    return () => clearInterval(t)
  }, [])
  return (
    <main className="booth flex min-h-dvh flex-col items-center justify-center gap-6 bg-gradient-to-b from-[#ff6f91] to-[#ff9a5a] px-4 text-center text-white">
      <div className="bomb w-48" style={{ position: 'static' }}><BombSvg className="w-full drop-shadow-2xl" /></div>
      <h1 className="text-4xl font-extrabold drop-shadow">ระเบิดอยู่ที่คุณ!</h1>
      {auto ? <p className="text-xl font-bold">ระเบิดวนเอง... ลุ้นให้มันไปต่อ!</p> : <button onClick={() => { if (!sent) { setSent(true); onPass(); setTimeout(() => setSent(false), 1200) } }}
              className="t-btn t-ghost booth-title w-full max-w-xs px-6 py-8 text-4xl">
        {sent ? 'กำลังส่ง...' : 'ส่งต่อ! ➜'}
      </button>}
    </main>
  )
}

function GachaPhone({ g, me, mine, onSpin }) {
  const [sent, setSent] = useState(false)
  const result = g.results?.[me]
  const spun = g.spun?.includes(me) || sent
  useEffect(() => { if (g.spun?.length === 0) setSent(false) }, [g.spun]) // เริ่มรอบใหม่ให้กดได้อีก
  if (result) {
    const t = TIERS[result.tier]
    return (
      <main className="booth flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center" style={{ background: t.light }}>
        <div className="text-lg font-extrabold" style={{ color: t.color }}>{result.tier === 'none' ? 'ไข่เปล่า เสียใจด้วย' : `คุณได้ระดับ ${t.label}!`}</div>
        <div className="float w-44"><Animal animal={mine.animal} number={mine.num} running /></div>
        <h1 className="pop text-4xl font-extrabold text-slate-800">{result.prize ?? 'ไม่ได้รางวัลรอบนี้'}</h1>
        <p className="text-sm text-slate-500">{mine.name}</p>
      </main>
    )
  }
  return (
    <main className={`${shell} flex flex-col items-center justify-center gap-5 text-center`}>
      <h1 className="booth-title text-3xl text-[#24405a]">กาชาปอง</h1>
      <div className={spun ? 'egg-out' : 'float'}>
        <svg viewBox="0 0 100 100" className="w-40 overflow-visible" aria-hidden="true">
          <path d="M5 50 A45 45 0 0 0 95 50 Z" fill="#fff" stroke="#e5e7eb" strokeWidth="2" />
          <path d="M5 50 A45 45 0 0 1 95 50 Z" fill="#ff8fab" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>
      {spun
        ? <p className="text-xl font-bold text-[#e0466e]">หมุนแล้ว! ลุ้นดูผลที่จอหลัก...</p>
        : <button onClick={() => { setSent(true); onSpin(); try { navigator.vibrate?.(80) } catch { /* ignore */ } beep(500, 0.08, 'triangle') }}
                  className="t-btn t-yellow w-full max-w-xs px-6 py-8 text-4xl font-extrabold">หมุนเลย!</button>}
    </main>
  )
}
