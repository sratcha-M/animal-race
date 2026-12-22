import { useEffect, useState } from 'react'
import { Shell, BigButton, Choice } from './MiniShell'
import Animal from './Animal'
import { shuffle } from '../lib/rand'
import { beep } from '../lib/sound'

const SIZES = [
  { k: 2, label: 'คู่', desc: 'กลุ่มละ 2 คน' },
  { k: 3, label: 'ทีม 3', desc: 'กลุ่มละ 3 คน' },
  { k: 4, label: 'ทีม 4', desc: 'กลุ่มละ 4 คน' },
]

// แบ่งคนเป็นกลุ่มละ k คน ถ้าเหลือไม่ครบกลุ่ม คนที่เหลือจะเข้ากลุ่มสุดท้าย (กลุ่มนั้นจึงมากกว่า k คนได้)
export function makeGroups(list, k) {
  const g = Math.max(1, Math.floor(list.length / k))
  return Array.from({ length: g }, (_, i) => list.slice(i * k, i === g - 1 ? undefined : (i + 1) * k))
}

export default function Buddy({ players, onBack }) {
  const n = players.length
  const [size, setSize] = useState(2)
  const [groups, setGroups] = useState(null)
  const [round, setRound] = useState(0)

  // เปลี่ยนจำนวนคนในห้อง ผลการจับกลุ่มเดิมไม่ตรงแล้ว ให้ล้างออก
  useEffect(() => { setGroups(null) }, [n])

  const roll = () => {
    setGroups(makeGroups(shuffle(players), size))
    setRound((r) => r + 1)
    beep(600, 0.08, 'triangle')
  }
  const changeSize = (k) => { setSize(k); setGroups(null) }

  if (n < 2) {
    return (
      <Shell title="จับบัดดี้" right={`${n} คน`} onBack={onBack}>
        <p className="mt-6 text-center text-lg font-bold text-[#24405a]">ต้องมีผู้เล่นอย่างน้อย 2 คน</p>
        <div className="mt-4"><BigButton onClick={onBack}>กลับไปเพิ่มผู้เล่น</BigButton></div>
      </Shell>
    )
  }

  return (
    <Shell title="จับบัดดี้" right={`${n} คน`} onBack={onBack}>
      <div className="flex flex-col gap-4">
        <Choice label="จับกลุ่มแบบ" options={SIZES} value={size} onChange={changeSize} cols={3} />
        <BigButton onClick={roll}>{groups ? 'สุ่มใหม่!' : 'สุ่มจับบัดดี้!'}</BigButton>
        {groups && (
          <>
            {n % size !== 0 && (
              <p className="text-center text-sm text-[#4f6a82]">คนที่เหลือรวมเข้ากลุ่มสุดท้าย</p>
            )}
            <div key={round} className="grid gap-3 sm:grid-cols-2">
              {groups.map((g, gi) => (
                <section key={gi} className="pop t-card overflow-hidden">
                  <div className="flex items-center justify-between border-b-4 border-[#24405a] bg-[#3ec1b0] px-4 py-2">
                    <h3 className="booth-title text-xl text-white [text-shadow:0_2px_0_#24405a]">บัดดี้ {gi + 1}</h3>
                    <span className="text-sm font-bold text-white">{g.length} คน</span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3 p-3">
                    {g.map((p) => (
                      <div key={p.id} className="flex w-24 flex-col items-center">
                        <Animal animal={p.animal} />
                        <span className="max-w-full truncate text-sm font-bold text-[#24405a]">{p.name}</span>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </Shell>
  )
}
