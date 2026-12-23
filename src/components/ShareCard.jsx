import { useState } from 'react'
import { makeCard } from '../lib/shareCard'

// ปุ่มคัดลอก/แชร์ผลของตัวเองเป็นรูป — getCard คืนข้อมูลการ์ด ณ ตอนที่กด
export default function ShareCard({ getCard }) {
  const [msg, setMsg] = useState('')
  const [url, setUrl] = useState('')
  const done = (text) => { setMsg(text); setTimeout(() => setMsg(''), 3000) }

  // ถ้าคัดลอกหรือแชร์ไม่ได้ ให้โชว์รูปเพื่อกดค้าง/คลิกขวาบันทึกเอง
  const fallback = (blob) => { setUrl(URL.createObjectURL(blob)); done('กดค้างที่รูปเพื่อคัดลอกหรือบันทึก') }

  const copy = async () => {
    const blob = makeCard(getCard())
    try {
      // ส่ง promise เข้า ClipboardItem ทันทีที่กด (Safari บังคับ)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      done('คัดลอกรูปแล้ว นำไปวางได้เลย')
    } catch { fallback(await blob) }
  }
  const share = async () => {
    const blob = await makeCard(getCard())
    const file = new File([blob], 'buddy.png', { type: 'image/png' })
    if (!navigator.canShare?.({ files: [file] })) { fallback(blob); return }
    try { await navigator.share({ files: [file] }) } catch (e) { if (e.name !== 'AbortError') fallback(blob) }
  }

  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <button type="button" onClick={copy} className="t-btn t-yellow flex-1 px-2 py-2 text-sm font-bold">คัดลอกรูป</button>
        <button type="button" onClick={share} className="t-btn t-ghost flex-1 px-2 py-2 text-sm font-bold">แชร์รูป</button>
      </div>
      {msg && <p role="status" className="mt-2 text-sm font-bold text-[#1f8f80]">{msg}</p>}
      {url && <img src={url} alt="การ์ดผลของฉัน" className="mt-2 w-full rounded-xl" />}
    </div>
  )
}
