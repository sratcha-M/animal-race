import { useState } from 'react'
import { Shell, BigButton, Choice } from './MiniShell'
import Animal from './Animal'
import { shuffle, randInt } from '../lib/rand'
import { beep } from '../lib/sound'
import { load, save } from '../lib/storage'

const KEY = 'animal-race:secret'

// ภารกิจประจำวัน (แต่ละวันมีหลายรูปแบบ ระบบจะสุ่มให้แต่ละคนคนละแบบ)
export const DAYS = [
  { title: 'Say Hello', task: 'ทักทายบัดดี้แบบเนียน ๆ', variants: [
    'ทักทายบัดดี้ตอนเจอกันในออฟฟิศ โดยไม่บอกว่าเป็นบัดดี้',
    'ส่งสติกเกอร์ทักทายบัดดี้ในดิสคอร์ดแบบไม่ระบุชื่อ',
    'ชมบัดดี้ 1 อย่างแบบไม่ให้รู้ตัว',
    'ถามบัดดี้ว่าวันนี้กินอะไรมาหรือยัง แบบเนียน ๆ',
  ] },
  { title: 'Sweet Surprise', task: 'ซื้อขนมหรือเครื่องดื่มให้', variants: [
    'ซื้อขนมให้บัดดี้ 1 อย่าง แล้ววางไว้ที่โต๊ะ',
    'ซื้อเครื่องดื่มให้บัดดี้ (ไม่ระบุชื่อ)',
    'ฝากขนมเล็ก ๆ ไว้ที่โต๊ะบัดดี้พร้อมโพสต์อิท',
    'ซื้อของกินเล่นไปฝากบัดดี้ตอนพักเที่ยง',
  ] },
  { title: 'Secret Message', task: 'ส่งข้อความให้กำลังใจ', variants: [
    'ส่งข้อความให้กำลังใจทางดิสคอร์ดแบบไม่ระบุชื่อ',
    'เขียนโพสต์อิทให้กำลังใจแปะไว้ที่โต๊ะบัดดี้',
    'ส่งเพลงที่ชอบพร้อมข้อความให้กำลังใจ',
    'เขียนกลอนสั้น ๆ หรือคำคมให้บัดดี้อ่านในวันนี้',
  ] },
  { title: 'Little Happiness', task: 'สร้างเซอร์ไพรส์เล็ก ๆ', variants: [
    'ทำการ์ดน่ารัก ๆ ให้บัดดี้ 1 ใบ',
    'วาดรูปการ์ตูนของบัดดี้แล้วแปะไว้ที่โต๊ะ',
    'ทำเมนูของกินเล่นเล็ก ๆ มาแบ่งให้บัดดี้',
    'ฝากของใช้น่ารัก ๆ (เช่น ปากกา สติกเกอร์) ไว้ที่โต๊ะบัดดี้',
  ] },
  { title: 'Final Guess', task: 'ทายว่าใครคือบัดดี้ของตัวเอง', variants: [] },
]
const DAY_LABELS = [{ k: 1, label: 'Day 1' }, { k: 2, label: 'Day 2' }, { k: 3, label: 'Day 3' }, { k: 4, label: 'Day 4' }, { k: 5, label: 'Day 5' }]
const SECTIONS = [{ k: 'draw', label: 'จับฉลาก' }, { k: 'mission', label: 'ภารกิจ' }, { k: 'guess', label: 'ทายบัดดี้' }]

export default function Secret({ players, onBack }) {
  const n = players.length
  // ลายเซ็นของรายชื่อ: ถ้ามีคนเข้า/ออก การจับฉลากเดิมจะใช้ไม่ได้
  const sig = players.map((p) => p.id).sort().join(',')
  const [store, setStore] = useState(() => load(KEY, {}))
  const update = (patch) => setStore((s) => { const next = { ...s, ...patch }; save(KEY, next); return next })

  const draw = store.sig === sig && store.draw && Object.keys(store.draw).length === n ? store.draw : null
  const byId = Object.fromEntries(players.map((p) => [p.id, p]))
  const [section, setSection] = useState('draw')
  const [day, setDay] = useState(1)
  const [peek, setPeek] = useState(null)     // คนที่กำลังเปิดดูบัดดี้ของตัวเอง (ซ่อนทันทีเมื่อกดซ่อน)
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)

  // จับฉลาก: สุ่มลำดับทุกคนแล้วให้แต่ละคนเป็นบัดดี้ของคนถัดไป จึงไม่มีใครได้ตัวเอง และทุกคนได้บัดดี้ 1 คนพอดี
  const doDraw = () => {
    const ids = shuffle(players.map((p) => p.id))
    const d = {}
    ids.forEach((id, i) => { d[id] = ids[(i + 1) % ids.length] })
    update({ sig, draw: d, guesses: {} })
    setRevealed(false)
    beep(600, 0.08, 'triangle')
  }
  const redraw = () => { if (window.confirm('จับฉลากใหม่? ผลเดิมและคำทายจะถูกลบ')) doDraw() }

  // ภารกิจของวันนั้น: สุ่มแบบให้แต่ละคนคนละรูปแบบ เก็บไว้จนกว่าจะกดสุ่มใหม่
  const dayInfo = DAYS[day - 1]
  const missionPick = store.missions?.[day]?.sig === sig ? store.missions[day].pick : null
  const rollMissions = () => {
    const pick = Object.fromEntries(players.map((p) => [p.id, randInt(dayInfo.variants.length)]))
    update({ missions: { ...(store.missions ?? {}), [day]: { sig, pick } } })
    beep(500, 0.08, 'triangle')
  }
  const missionText = (pid) => dayInfo.variants[missionPick[pid]] ?? ''
  const copyMissions = async () => {
    const text = `${dayInfo.title} — ${dayInfo.task}\n` + players.map((p) => `${p.name}: ${missionText(p.id)}`).join('\n')
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ }
  }

  // ทายบัดดี้: ผู้เล่นแต่ละคนเลือกว่าคิดว่าบัดดี้คือใคร
  const guesses = store.guesses ?? {}
  const setGuess = (pid, gid) => update({ guesses: { ...guesses, [pid]: gid } })
  const correct = draw ? players.filter((p) => guesses[p.id] && guesses[p.id] === draw[p.id]).length : 0

  if (n < 2) {
    return (
      <Shell title="บัดดี้ลับ" right={`${n} คน`} onBack={onBack}>
        <p className="mt-6 text-center text-lg font-bold text-[#24405a]">ต้องมีผู้เล่นอย่างน้อย 2 คน</p>
        <div className="mt-4"><BigButton onClick={onBack}>กลับไปเพิ่มผู้เล่น</BigButton></div>
      </Shell>
    )
  }

  const peekTarget = peek && draw ? byId[draw[peek]] : null

  return (
    <Shell title="บัดดี้ลับ" right={`${n} คน`} onBack={onBack}>
      <div className="flex flex-col gap-4">
        <Choice label="" options={SECTIONS} value={section} onChange={setSection} cols={3} />

        {section === 'draw' && (
          <>
            <p className="text-center text-sm text-[#4f6a82]">ทุกคนจะได้บัดดี้ลับ 1 คน และจะไม่ได้เป็นบัดดี้ของตัวเอง ให้แต่ละคนกด "เปิดดู" ทีละคนบนเครื่องของตัวเอง</p>
            {!draw ? (
              <BigButton onClick={doDraw}>จับฉลากเลย!</BigButton>
            ) : (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {players.map((p) => (
                    <div key={p.id} className="t-card flex items-center gap-3 p-2">
                      <div className="w-14 shrink-0"><Animal animal={p.animal} /></div>
                      <span className="min-w-0 flex-1 truncate font-bold text-[#24405a]">{p.name}</span>
                      <button type="button" onClick={() => setPeek(p.id)} className="t-btn t-yellow shrink-0 px-3 py-2 text-sm">เปิดดู</button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={redraw} className="t-btn t-ghost px-4 py-2 text-sm">จับฉลากใหม่</button>
              </>
            )}
          </>
        )}

        {section === 'mission' && (
          <>
            <Choice label="วัน" options={DAY_LABELS} value={day} onChange={(d) => setDay(d)} cols={5} />
            <div className="t-card p-4 text-center">
              <div className="booth-title text-2xl text-[#24405a]">Day {day}: {dayInfo.title}</div>
              <p className="mt-1 font-bold text-[#24405a]/80">{dayInfo.task}</p>
            </div>
            {day === 5 ? (
              <p className="text-center text-sm text-[#4f6a82]">วันสุดท้ายให้ไปที่แท็บ "ทายบัดดี้"</p>
            ) : !missionPick ? (
              <BigButton onClick={rollMissions}>สุ่มภารกิจ!</BigButton>
            ) : (
              <>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {players.map((p) => (
                    <li key={p.id} className="t-card flex items-start gap-3 p-2">
                      <div className="w-12 shrink-0"><Animal animal={p.animal} /></div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-[#24405a]">{p.name}</div>
                        <div className="text-sm text-[#4f6a82]">{missionText(p.id)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <button type="button" onClick={rollMissions} className="t-btn t-ghost flex-1 px-4 py-2 text-sm">สุ่มใหม่</button>
                  <button type="button" onClick={copyMissions} className="t-btn t-yellow flex-1 px-4 py-2 text-sm">{copied ? 'คัดลอกแล้ว!' : 'คัดลอกไปวางในดิสคอร์ด'}</button>
                </div>
              </>
            )}
          </>
        )}

        {section === 'guess' && (
          !draw ? (
            <p className="text-center text-[#4f6a82]">ต้องจับฉลากก่อน แล้วค่อยมาทายตอนวันสุดท้าย</p>
          ) : (
            <>
              <p className="text-center text-sm text-[#4f6a82]">ให้แต่ละคนเลือกว่าคิดว่าบัดดี้ของตัวเองคือใคร เสร็จแล้วกด "เฉลย"</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {players.map((p) => (
                  <li key={p.id} className="t-card flex items-center gap-2 p-2">
                    <span className="min-w-0 flex-1 truncate font-bold text-[#24405a]">{p.name}</span>
                    <select value={guesses[p.id] ?? ''} onChange={(e) => setGuess(p.id, e.target.value)}
                            className="max-w-[45%] rounded-xl border-[3px] border-[#24405a] bg-white px-2 py-1 font-bold text-[#24405a]">
                      <option value="">— เลือก —</option>
                      {players.filter((q) => q.id !== p.id).map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
              {!revealed ? (
                <BigButton onClick={() => { setRevealed(true); beep(880, 0.2, 'triangle', 0.08) }}>เฉลย!</BigButton>
              ) : (
                <div className="t-card p-3">
                  <div className="booth-title mb-2 text-center text-2xl text-[#24405a]">ทายถูก {correct} / {n} คน</div>
                  <ul className="flex flex-col gap-1 text-sm">
                    {players.map((p) => {
                      const ok = guesses[p.id] && guesses[p.id] === draw[p.id]
                      return (
                        <li key={p.id} className="flex justify-between gap-2 text-[#24405a]">
                          <span className="truncate">{p.name} → {byId[draw[p.id]].name}</span>
                          <span className={ok ? 'font-bold text-[#1f8f80]' : 'font-bold text-[#e0466e]'}>{ok ? '✓' : `ทาย: ${guesses[p.id] ? byId[guesses[p.id]]?.name : '-'}`}</span>
                        </li>
                      )
                    })}
                  </ul>
                  <button type="button" onClick={() => setRevealed(false)} className="t-btn t-ghost mt-3 w-full px-4 py-2 text-sm">ซ่อนเฉลย</button>
                </div>
              )}
            </>
          )
        )}
      </div>

      {peekTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#24405a]/40 p-4">
          <div className="t-modal pop w-full max-w-sm p-6 text-center">
            <div className="text-lg font-semibold text-[#1f8f80]">{byId[peek].name} · บัดดี้ลับของคุณคือ</div>
            <div className="mx-auto w-40"><Animal animal={peekTarget.animal} /></div>
            <h3 className="text-4xl font-extrabold text-[#24405a]">{peekTarget.name}</h3>
            <p className="mt-2 text-sm text-[#4f6a82]">ห้ามบอกใคร จนกว่าจะถึงวันเฉลย</p>
            <button type="button" onClick={() => setPeek(null)} className="t-btn t-pink mt-4 w-full px-4 py-3 text-lg font-bold">ซ่อนแล้ว</button>
          </div>
        </div>
      )}
    </Shell>
  )
}
