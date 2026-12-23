# สัตว์น้อยวิ่งแข่ง

React + Vite + Tailwind CSS

```bash
npm install
npm run dev          # เปิดเล่นที่ http://localhost:5173
npm run build        # สร้างไฟล์สำหรับขึ้นเว็บ (dist/)
```

## ใส่ภาพสัตว์จาก AI
```bash
export POLLINATIONS_KEY=sk_...   # คีย์จาก https://enter.pollinations.ai/keys
pip install pillow rembg requests
python3 scripts/gen_assets.py          # ถ้าแมวหันซ้าย เพิ่ม --flip
```
ภาพจะไปอยู่ที่ `src/assets/ai/` และเกมจะใช้อัตโนมัติ (ถ้าไม่มี จะใช้ภาพวาดด้วยโค้ด)
ใช้ภาพที่โหลดมาเอง: ตั้งชื่อไฟล์ cat, dog, rabbit, pig, frog, bear, panda, fox, chick, penguin, bg แล้วรัน `python3 scripts/gen_assets.py --from-folder <โฟลเดอร์>`

## ปรับความลุ้น
`src/game/constants.js` → `EVENTS` (เร่ง/เหนื่อย/สะดุด/หลับ/เจอของกิน), `RUBBER_BAND` (ความสูสี), `SLOWMO_*` (สโลว์โมชันตอนเข้าเส้นชัย)

## เล่นกับเพื่อนจากมือถือ (ห้องออนไลน์)
1. สมัคร https://supabase.com (ฟรี) → New project
2. Project Settings → API → คัดลอก **Project URL** และ **anon public key**
3. สร้างไฟล์ `.env.local` ตาม `.env.example` (หรือใส่เป็น Environment Variables ใน Vercel)
4. deploy ใหม่ → หน้าแรกกด "ชวนเพื่อนเข้าห้อง" → เพื่อนสแกน QR พิมพ์ชื่อ เลือกสัตว์ ก็เข้ามาเล่นได้
ไม่ต้องสร้างตาราง ใช้แค่ Realtime (Broadcast + Presence)
ถ้ายังไม่ใส่ค่า ปุ่มห้องจะทำงานแบบทดสอบ (เปิดได้เฉพาะแท็บอื่นในเครื่องเดียวกัน)

## บัดดี้ Discord (ส่งบัดดี้ลับเข้า DM)

เปิดที่ `/?discord` ใช้ได้เฉพาะเว็บที่ deploy บน Vercel (ใช้ `api/discord.js`)

1. ไปที่ https://discord.com/developers/applications แล้วกด **New Application**
2. เมนู **Bot**: กด **Reset Token** แล้วคัดลอกโทเคน และเปิด **Server Members Intent**
3. เมนู **OAuth2 → URL Generator**: เลือก scope `bot` แล้วเปิดลิงก์ที่ได้เพื่อเชิญบอทเข้าเซิร์ฟเวอร์
4. ใน Discord เปิด **Developer Mode** (User Settings → Advanced) คลิกขวาที่ชื่อเซิร์ฟเวอร์ → **Copy Server ID**
5. ใน Vercel → Project → **Settings → Environment Variables** เพิ่ม
   - `DISCORD_BOT_TOKEN` โทเคนจากข้อ 2
   - `DISCORD_GUILD_ID` ไอดีจากข้อ 4
   - `DISCORD_ADMIN_KEY` รหัสผ่านยาว ๆ ที่ตั้งเอง ใช้เข้าหน้า `/?discord`
6. กด **Redeploy**

โทเคนและรหัสเป็นความลับ ห้ามใส่ในโค้ดหรือส่งในแชท ผู้เข้าร่วมต้องเปิดรับ DM จากสมาชิกในเซิร์ฟเวอร์
