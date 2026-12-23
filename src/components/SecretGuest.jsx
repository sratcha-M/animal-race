import { useEffect, useRef, useState } from 'react'
import Animal from './Animal'
import { DAYS } from './Secret'
import ShareCard from './ShareCard'

const shell = 'booth booth-bg min-h-dvh px-4 py-6'

// หน้าจอมือถือของบัดดี้ลับ: เห็นเฉพาะของตัวเอง (บัดดี้ ภารกิจ คำทาย ผลเฉลย)
export default function SecretGuest({ g, priv, note, me, players, send }) {
  const [show, setShow] = useState(false)
  const [pick, setPick] = useState('')
  const [sent, setSent] = useState(null)
  const round = priv?.round
  const art = useRef(null)

  // จับฉลากใหม่ = เริ่มรอบใหม่ เคลียร์คำทายของรอบเดิม
  useEffect(() => { setSent(null); setPick(''); setShow(false) }, [round])

  const others = players.filter((p) => p.id !== me)
  const nameOf = (id) => players.find((p) => p.id === id)?.name ?? '-'
  // ส่วนที่ใส่ในรูปด้วย: ข้อความจากเจ้าของห้อง และภารกิจทุกวันที่สุ่มแล้ว
  const extras = () => [
    { heading: '📢 ข้อความจากเจ้าของห้อง', text: note?.trim() },
    { heading: '🎯 ภารกิจ', text: priv?.missions?.map((m) => `Day ${m.day} ${DAYS[m.day - 1]?.title ?? ''}: ${m.text}`).join('\n') },
  ].filter((s) => s.text)
  const empty = !priv?.buddy && !priv?.missions?.length && !priv?.reveal

  return (
    <main className={`${shell} flex flex-col items-center gap-4 text-center`}>
      <h1 className="booth-title text-3xl text-[#24405a]">บัดดี้ลับ</h1>
      {empty && <p className="text-[#4f6a82]">รอเจ้าของห้องจับฉลาก...</p>}

      {priv?.buddy && (
        <div className="t-card w-full max-w-xs p-4">
          <div className="text-sm font-semibold text-[#1f8f80]">บัดดี้ลับของคุณ</div>
          {show ? (
            <>
              <div ref={art} className="mx-auto mt-2 w-32"><Animal animal={priv.buddy.animal} /></div>
              <div className="text-3xl font-extrabold text-[#24405a]">{priv.buddy.name}</div>
              <div className="mt-2 rounded-xl bg-[#fff6e3] px-3 py-2 text-left text-sm text-[#24405a]">
                <span className="font-bold">อยากได้: </span>{priv.buddy.wish ? <span className="whitespace-pre-wrap break-words">{priv.buddy.wish}</span> : 'ยังไม่ได้เขียน'}
              </div>
              <ShareCard getCard={() => ({
                title: 'บัดดี้ลับ', label: 'บัดดี้ลับของฉันคือ', name: priv.buddy.name,
                detail: priv.buddy.wish ? `อยากได้: ${priv.buddy.wish}` : '',
                art: art.current?.querySelector('img, svg'),
                sections: extras(),
              })} />
              <button type="button" onClick={() => setShow(false)} className="t-btn t-ghost mt-3 w-full px-4 py-2 text-sm">ซ่อน</button>
            </>
          ) : (
            <button type="button" onClick={() => setShow(true)} className="t-btn t-yellow mt-3 w-full px-4 py-4 text-xl font-extrabold">เปิดดู</button>
          )}
          <p className="mt-2 text-xs text-[#4f6a82]">ห้ามบอกใคร จนกว่าจะถึงวันเฉลย</p>
        </div>
      )}

      {priv?.missions?.map((m) => (
        <div key={m.day} className="t-card w-full max-w-xs p-4">
          <div className="booth-title text-xl text-[#24405a]">Day {m.day}: {DAYS[m.day - 1]?.title}</div>
          <p className="mt-1 font-bold text-[#24405a]">{m.text}</p>
        </div>
      ))}

      {g?.stage === 'guess' && priv?.buddy && (
        sent ? (
          <p className="font-bold text-[#1f8f80]">ส่งคำทายแล้ว: {nameOf(sent)} รอเฉลย</p>
        ) : (
          <div className="flex w-full max-w-xs flex-col gap-2">
            <div className="font-bold text-[#24405a]">คิดว่าบัดดี้ของคุณคือใคร?</div>
            <select value={pick} onChange={(e) => setPick(e.target.value)}
                    className="rounded-xl border-[3px] border-[#24405a] bg-white px-3 py-2 font-bold text-[#24405a]">
              <option value="">— เลือก —</option>
              {others.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
            </select>
            <button type="button" disabled={!pick} onClick={() => { send('secret-guess', { id: pick }); setSent(pick) }}
                    className="t-btn t-yellow px-4 py-3 text-lg font-extrabold disabled:opacity-50">ส่งคำทาย</button>
          </div>
        )
      )}

      {priv?.reveal && (
        <div className="t-card w-full max-w-xs p-4">
          <div className="text-sm text-[#4f6a82]">บัดดี้จริงของคุณคือ</div>
          <div className="booth-title text-3xl text-[#24405a]">{priv.reveal.buddy}</div>
          <div className={`mt-2 font-bold ${priv.reveal.ok ? 'text-[#1f8f80]' : 'text-[#e0466e]'}`}>
            {priv.reveal.guess ? `คุณทาย ${priv.reveal.guess} ${priv.reveal.ok ? '✓ ถูกต้อง!' : '✗'}` : 'คุณยังไม่ได้ทาย'}
          </div>
          <ShareCard getCard={() => ({
            title: 'เฉลยบัดดี้ลับ', label: 'บัดดี้จริงของฉันคือ', name: priv.reveal.buddy,
            detail: priv.reveal.guess ? `ฉันทาย ${priv.reveal.guess} ${priv.reveal.ok ? '✓ ถูกต้อง!' : '✗'}` : '',
            sections: extras(),
          })} />
        </div>
      )}
    </main>
  )
}
