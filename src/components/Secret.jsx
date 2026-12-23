import { useEffect, useState } from 'react'
import { Shell, BigButton, Choice } from './MiniShell'
import { drawRing, randInt } from '../lib/rand'
import { beep } from '../lib/sound'
import { useMiniNet } from '../lib/useMiniNet'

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
const DAY_LABELS = [{ k: 1, label: 'Day 1' }, { k: 2, label: 'Day 2' }, { k: 3, label: 'Day 3' }, { k: 4, label: 'Day 4' }]
const SECTIONS = [{ k: 'draw', label: 'จับฉลาก' }, { k: 'mission', label: 'ภารกิจ' }, { k: 'guess', label: 'ทายบัดดี้' }]

// ข้อมูลส่วนตัวที่ส่งไปที่มือถือของแต่ละคนเท่านั้น (ไม่มีชื่อบัดดี้ของคนอื่น)
export function buildPriv(pid, { map, byId, round, missions, guesses, revealed }) {
  const buddyId = map?.[pid]
  const buddy = buddyId ? byId[buddyId] : null
  // ภารกิจทุกวันที่สุ่มไว้แล้ว (เก็บแยกตามวัน ไม่หายเมื่อเลือกวันอื่น)
  const list = Object.keys(missions ?? {}).map(Number).sort((a, b) => a - b)
    .map((d) => ({ day: d, text: DAYS[d - 1]?.variants[missions[d].pick[pid]] ?? '' }))
    .filter((m) => m.text)
  const guessId = guesses?.[pid]
  return {
    round,
    buddy: buddy ? { name: buddy.name, animal: buddy.animal, wish: buddy.wish ?? '' } : null,
    missions: list,
    reveal: revealed && buddy ? { buddy: buddy.name, guess: guessId ? byId[guessId]?.name ?? null : null, ok: guessId === buddyId } : null,
  }
}

// ผลรอบล่าสุด จำไว้แม้ออกจากเกมแล้วกลับเข้ามา (หายเมื่อรีเฟรชหน้า) เพื่อไม่ให้จับใหม่แล้วได้ชุดเดิม
let lastMap = null

export default function Secret({ players, onBack, room, onNet, registerHandler, send }) {
  const n = players.length
  // ลายเซ็นของรายชื่อ: ถ้ามีคนเข้า/ออก การจับฉลากเดิมจะใช้ไม่ได้
  const sig = players.map((p) => p.id).sort().join(',')
  const byId = Object.fromEntries(players.map((p) => [p.id, p]))
  const allPhones = n >= 2 && players.every((p) => p.remote)

  // เก็บไว้ในความจำของห้องนี้เท่านั้น (ไม่บันทึกลงเครื่อง) และไม่แสดงบนจอนี้
  const [round, setRound] = useState(0)
  const [draw, setDraw] = useState(null)     // { sig, map: { คนให้: บัดดี้ } }
  const [missions, setMissions] = useState({}) // { วัน: { sig, pick: { id: index ของภารกิจ } } }
  const [guesses, setGuesses] = useState({}) // { id: id ของคนที่ทาย }
  const [stage, setStage] = useState('draw') // draw | guess | reveal
  const [section, setSection] = useState('draw')
  const [day, setDay] = useState(1)

  const drawOk = Boolean(draw && draw.sig === sig)
  const map = drawOk ? draw.map : null
  const liveMissions = Object.fromEntries(Object.entries(missions).filter(([, v]) => v.sig === sig))
  const revealed = drawOk && stage === 'reveal'
  const ctx = { map, byId, round, missions: liveMissions, guesses, revealed }

  // ส่งข้อมูลส่วนตัวให้มือถือแต่ละเครื่องเมื่อมีอะไรเปลี่ยน
  useEffect(() => {
    if (!send || !allPhones) return
    players.forEach((p) => send('secret-give', { to: p.id, payload: buildPriv(p.id, ctx) }))
  }, [draw, missions, guesses, stage, round, sig]) // eslint-disable-line react-hooks/exhaustive-deps

  // สถานะที่ส่งให้มือถือ: ไม่มีชื่อบัดดี้ ใช้แค่บอกขั้นตอนและรอบ
  useMiniNet({ onNet, registerHandler },
    { stage: drawOk ? stage : 'draw', round: drawOk ? round : 0 },
    {
      // มือถือเครื่องที่เข้าทีหลังขอข้อมูลของตัวเอง
      'secret-ask': (from) => {
        if (drawOk && byId[from] && send) send('secret-give', { to: from, payload: buildPriv(from, ctx) })
      },
      'secret-guess': (from, data) => {
        if (stage === 'guess' && byId[from] && data?.id && byId[data.id] && data.id !== from) setGuesses((g) => ({ ...g, [from]: data.id }))
      },
    })

  const doDraw = () => {
    lastMap = drawRing(players.map((p) => p.id), lastMap)
    // เริ่มรอบใหม่ทั้งหมด: ล้างบัดดี้ ภารกิจ และคำทายของทุกคน
    setDraw({ sig, map: lastMap })
    setMissions({})
    setGuesses({})
    setStage('draw')
    setDay(1)
    setRound(Date.now())
    beep(600, 0.08, 'triangle')
  }
  const redraw = () => { if (window.confirm('จับฉลากใหม่? บัดดี้ ภารกิจ และคำทายของทุกคนจะถูกล้าง แล้วเริ่มใหม่')) doDraw() }

  const dayInfo = DAYS[day - 1]
  const dayRolled = Boolean(liveMissions[day])
  // สุ่มภารกิจของวันที่เลือก: แยกเก็บตามวัน วันอื่นไม่ถูกทับ
  const rollMissions = () => {
    const pick = Object.fromEntries(players.map((p) => [p.id, randInt(dayInfo.variants.length)]))
    setMissions((m) => ({ ...m, [day]: { sig, pick } }))
    beep(500, 0.08, 'triangle')
  }
  const dayOptions = DAY_LABELS.map((d) => ({ ...d, label: liveMissions[d.k] ? `${d.label} ✓` : d.label }))

  const guessCount = Object.keys(guesses).filter((id) => byId[id]).length
  const correct = drawOk ? players.filter((p) => guesses[p.id] && guesses[p.id] === map[p.id]).length : 0

  if (!room) {
    return (
      <Shell title="บัดดี้ลับ" right={`${n} คน`} onBack={onBack}>
        <p className="mt-6 text-center text-lg font-bold text-[#24405a]">บัดดี้ลับเล่นผ่านโหมดชวนเพื่อนเท่านั้น</p>
        <p className="mt-2 text-center text-sm text-[#4f6a82]">ให้เปิดห้องชวนเพื่อนก่อน แล้วให้ทุกคนเข้าจากมือถือของตัวเอง</p>
        <div className="mt-4"><BigButton onClick={onBack}>กลับไปเปิดห้อง</BigButton></div>
      </Shell>
    )
  }

  if (n < 2) {
    return (
      <Shell title="บัดดี้ลับ" right={`${n} คน`} onBack={onBack}>
        <p className="mt-6 text-center text-lg font-bold text-[#24405a]">ต้องมีผู้เล่นอย่างน้อย 2 คน</p>
        <div className="mt-4"><BigButton onClick={onBack}>กลับไปเพิ่มผู้เล่น</BigButton></div>
      </Shell>
    )
  }

  const phoneless = players.filter((p) => !p.remote).length

  return (
    <Shell title="บัดดี้ลับ" right={`${n} คน`} onBack={onBack}>
      <div className="flex flex-col gap-4">
        <Choice label="" options={SECTIONS} value={section} onChange={setSection} cols={3} />

        {section === 'draw' && (
          <>
            <p className="text-center text-sm text-[#4f6a82]">บัดดี้จะส่งไปที่มือถือของแต่ละคน จอนี้จะไม่แสดงว่าใครเป็นบัดดี้ของใคร</p>
            {!allPhones && <p className="text-center text-sm font-bold text-[#e0466e]">ทุกคนต้องเข้าห้องจากมือถือ (ยังมี {phoneless} คนที่ไม่ได้เข้าจากมือถือ)</p>}
            {!drawOk ? (
              <BigButton onClick={doDraw} disabled={!allPhones}>จับฉลากเลย!</BigButton>
            ) : (
              <>
                <p className="text-center font-bold text-[#1f8f80]">ส่งบัดดี้ไปที่มือถือทุกเครื่องแล้ว</p>
                <button type="button" onClick={redraw} className="t-btn t-ghost px-4 py-2 text-sm">จับฉลากใหม่</button>
                <p className="text-center text-xs text-[#4f6a82]">{n === 2 ? 'มีแค่ 2 คน จึงได้กันและกันทุกครั้ง ต้องมี 3 คนขึ้นไปผลถึงจะเปลี่ยนได้'
                    : n < 5 ? 'จับใหม่แล้วผลจะไม่ซ้ำชุดเดิม แต่คนน้อย บางคนอาจได้บัดดี้คนเดิม' : 'จับใหม่แล้ว ทุกคนจะได้บัดดี้คนใหม่'}</p>
              </>
            )}
          </>
        )}

        {section === 'mission' && (
          <>
            <Choice label="วัน" options={dayOptions} value={day} onChange={(d) => setDay(d)} cols={4} />
            <div className="t-card p-4 text-center">
              <div className="booth-title text-2xl text-[#24405a]">Day {day}: {dayInfo.title}</div>
              <p className="mt-1 font-bold text-[#24405a]/80">{dayInfo.task}</p>
            </div>
            <BigButton onClick={rollMissions} disabled={!allPhones}>{dayRolled ? 'สุ่มภารกิจวันนี้ใหม่' : 'สุ่มภารกิจวันนี้'}</BigButton>
            {dayRolled && <p className="text-center font-bold text-[#1f8f80]">ส่งภารกิจของ Day {day} ไปที่มือถือทุกเครื่องแล้ว (วันอื่นยังอยู่)</p>}
            <p className="text-center text-sm text-[#4f6a82]">ภารกิจของแต่ละคนจะแสดงที่มือถือของคนนั้นเท่านั้น</p>
          </>
        )}

        {section === 'guess' && (
          !drawOk ? (
            <p className="text-center text-[#4f6a82]">ต้องจับฉลากก่อน แล้วค่อยเปิดให้ทายตอนวันสุดท้าย</p>
          ) : stage === 'draw' ? (
            <BigButton onClick={() => setStage('guess')}>เปิดให้ทายบัดดี้</BigButton>
          ) : stage === 'guess' ? (
            <>
              <p className="text-center font-bold text-[#24405a]">ส่งคำทายแล้ว {guessCount} / {n} คน</p>
              <BigButton onClick={() => { setStage('reveal'); beep(880, 0.2, 'triangle', 0.08) }}>เฉลย!</BigButton>
            </>
          ) : (
            <div className="t-card p-3">
              <div className="booth-title mb-2 text-center text-2xl text-[#24405a]">ทายถูก {correct} / {n} คน</div>
              <ul className="flex flex-col gap-1 text-sm">
                {players.map((p) => {
                  const ok = guesses[p.id] && guesses[p.id] === map[p.id]
                  return (
                    <li key={p.id} className="flex justify-between gap-2 text-[#24405a]">
                      <span className="truncate">{p.name} → {byId[map[p.id]].name}</span>
                      <span className={ok ? 'font-bold text-[#1f8f80]' : 'font-bold text-[#e0466e]'}>{ok ? '✓' : guesses[p.id] ? `ทาย: ${byId[guesses[p.id]].name}` : '-'}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        )}
      </div>
    </Shell>
  )
}
