# Granger Asian Games 2026 – วอลเลย์บอล (Live Scoreboard)

เว็บแอปแสดงตารางแข่ง คะแนนสด และอันดับ ใช้ Node.js ล้วน ไม่ต้องติดตั้งแพ็กเกจเพิ่ม

## รันบนเครื่อง
    node server.js
เปิด http://localhost:3000  (ต้องใช้ Node 18 ขึ้นไป)

## วิธีใช้
- **ผู้ชม** เปิดเว็บ ดูตาราง/คะแนน/อันดับ/ทีม คะแนนขึ้นเองทันทีที่กรรมการบันทึก (ไม่ต้องรีเฟรช)
- **กรรมการ** เข้าแท็บ "✏️ กรอกคะแนน (กรรมการ)" ใส่รหัส แล้วกรอกคะแนนแต่ละเซต กด "💾 บันทึกและเผยแพร่"

## ตั้งค่า (Environment variables)
| ตัวแปร | ค่าเริ่มต้น | ความหมาย |
|---|---|---|
| `PORT` | 3000 | พอร์ต |
| `ADMIN_PIN` | 201226 | รหัสกรรมการ (ตรวจที่เซิร์ฟเวอร์) **ควรเปลี่ยนก่อนใช้จริง** |
| `DATA_DIR` | ./data | โฟลเดอร์เก็บคะแนน (`state.json`) |
| `TOKEN_SECRET` | สุ่มและเก็บใน data/secret.txt | ความลับสำหรับ token กรรมการ |

ตัวอย่าง: `ADMIN_PIN=482913 PORT=8080 node server.js`

## โฮสต์
- **VPS / เครื่องตัวเอง:** `node server.js` (แนะนำใช้ pm2 หรือ systemd ให้รันค้าง) แล้วชี้โดเมนผ่าน nginx/Caddy
  ถ้าใช้ nginx ให้ปิด buffering ของ `/api/stream` (เซิร์ฟเวอร์ส่งหัว `X-Accel-Buffering: no` ให้แล้ว)
- **Docker:** `docker build -t granger . && docker run -p 3000:3000 -v granger-data:/data -e ADMIN_PIN=xxxxxx granger`
- **Render / Railway / Fly.io:** สร้าง Web Service จากโฟลเดอร์นี้ คำสั่งเริ่ม `node server.js`
  และต่อ Persistent Disk/Volume ไปที่ `DATA_DIR` ไม่งั้นคะแนนหายเมื่อเซิร์ฟเวอร์รีสตาร์ท

## หมายเหตุ
- `seed-state.json` คือคะแนนล่าสุดจากหน้าเดิม (คู่ที่ 1–2) ใช้ตั้งต้นครั้งแรกเท่านั้น
  ถ้าต้องการเริ่มใหม่ทั้งหมด ลบ `data/state.json` แล้วแก้/ลบ `seed-state.json`
- ควรใช้ HTTPS เมื่อโฮสต์จริง เพราะรหัสกรรมการถูกส่งผ่านเครือข่าย
- แก้รายชื่อนักกีฬา/ตารางเวลา/รูปทีม ได้ใน `public/index.html` (ตัวแปร `T`, `M`) และ `public/img/`

## โครงสร้าง
    server.js          เซิร์ฟเวอร์ (static + API + live ด้วย SSE)
    public/index.html  หน้าเว็บ
    public/img/        โปสเตอร์ทีมและโลโก้
    seed-state.json    คะแนนตั้งต้น
    data/              ที่เก็บคะแนนขณะรัน
