# Jimmy Archives

คลัง lecture และวิดีโอของอาจารย์ พร้อม Live quiz แบบ Kahoot
Next.js บน Vercel + Firebase (Firestore, Authentication) + Google Drive (เก็บไฟล์)

- ผู้เยี่ยมชมไม่ต้อง log in: อ่านไฟล์ Public, ดูวิดีโอ Public, เล่น Live quiz (ตั้งชื่อเล่น + ถ่ายรูปสด)
- Admin = บัญชี Google แรกที่กดเข้าสู่ระบบในแอป (ถูกบันทึกไว้ที่ `config/owner` แล้วเปลี่ยนเป็นคนอื่นไม่ได้จากในแอป)
- ไฟล์อยู่ใน Google Drive ของอาจารย์ที่ `Jimmy-archives/public` (ทุกคนที่มีลิงก์ดูได้) และ `Jimmy-archives/private`
- แอปใช้สิทธิ์ `drive` (เต็ม) เพื่อให้ปุ่ม **Sync จาก Drive** เห็นไฟล์/โฟลเดอร์ที่อาจารย์ใส่ใน `Jimmy-archives` เอง (Sync จะดูเฉพาะในโฟลเดอร์นี้)

## ตั้งค่าครั้งแรก

### 1. Firebase project ใหม่
1. https://console.firebase.google.com > Add project > ตั้งชื่อ เช่น `jimmy-archives` (แพ็กเกจ Spark ฟรี ไม่ต้องผูกบัตร)
2. Project settings > General > Your apps > ปุ่ม `</>` (Web) > ตั้งชื่อ > คัดลอกค่า config 6 ตัว
3. Build > Authentication > Get started > Sign-in method: เปิด **Google** และ **Anonymous** (Anonymous ใช้ให้มือถือผู้เล่นส่งคำตอบได้โดยไม่ต้องมีบัญชี)
4. Build > Firestore Database > Create database > เลือก production mode, location `asia-southeast1` (Singapore)
5. Firestore > Rules > ลบของเดิม วางทั้งไฟล์ `firestore.rules` > Publish

### 2. Google Drive (Google Cloud โปรเจกต์เดียวกับ Firebase)
1. https://console.cloud.google.com เลือกโปรเจกต์ `jimmy-archives`
2. APIs & Services > Library > เปิด **Google Drive API**
3. OAuth consent screen: User type External, ใส่ชื่อแอปและอีเมล, Scopes (Data access) เพิ่ม `.../auth/drive`, แล้วกด **Publish app** (In production) เพื่อไม่ให้การเชื่อมหมดอายุทุก 7 วัน
4. Credentials > OAuth 2.0 Client IDs > `Web client (auto created by Google Service)` > คัดลอก **Client ID** และ **Client secret** (ถ้าไม่เห็น secret กด Add secret แล้วคัดลอกทันที)

### 3. Vercel
1. โปรเจกต์ Jimmy Archives > Settings > Environment Variables: **ลบตัวแปร Supabase เดิม** แล้วใส่ 8 ตัวนี้

| ชื่อ | ค่า |
|---|---|
| NEXT_PUBLIC_FIREBASE_API_KEY | apiKey จากข้อ 1.2 |
| NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN | authDomain |
| NEXT_PUBLIC_FIREBASE_PROJECT_ID | projectId |
| NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET | storageBucket (ไม่ได้ใช้ แต่ใส่ไว้ได้) |
| NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID | messagingSenderId |
| NEXT_PUBLIC_FIREBASE_APP_ID | appId |
| NEXT_PUBLIC_GOOGLE_CLIENT_ID | Client ID จากข้อ 2.4 |
| GOOGLE_CLIENT_SECRET | Client secret จากข้อ 2.4 |

2. Deployments > Redeploy แล้วจดโดเมน เช่น `jimmy-archives.vercel.app`

### 4. ใส่โดเมนให้ Google รู้จัก
1. Firebase > Authentication > Settings > Authorized domains > Add domain: โดเมน Vercel
2. Google Cloud > Credentials > Web client > Authorized JavaScript origins > เพิ่ม `https://<โดเมน>` (ไม่ต้องเพิ่ม redirect URI)

### 5. เข้าใช้ครั้งแรก
1. เปิดแอป > ตั้งค่า > **เข้าสู่ระบบด้วย Google** ด้วยบัญชีของอาจารย์ **ก่อนแชร์ลิงก์ให้คนอื่น** (บัญชีแรกจะเป็น admin)
2. ตั้งค่า > **เชื่อม Drive** (ครั้งเดียว) แอปจะสร้างโฟลเดอร์ `Jimmy-archives/public` และ `/private` ให้เอง

## การใช้งาน
- **คลังไฟล์**: อัปโหลด (ส่งตรงเข้า Drive ทีละ 8 MB), เพิ่มลิงก์ Google Slides / Canva / Docs, สร้างโฟลเดอร์, เปลี่ยนชื่อ, ย้าย (ย้ายข้าม public / private ได้ สิทธิ์ใน Drive เปลี่ยนตามโฟลเดอร์), ลบ (ไฟล์ไปถังขยะ Drive กู้คืนได้ 30 วัน)
- **Live lecture และ quiz**: เลือก PDF / Google Slides / Canva > นำเสนอเต็มจอ (laser, ลูกศรซ้ายขวา, ปุ่ม L เปิดปิด laser, จับเวลา) > "เก็บไว้ใช้ offline" เก็บ PDF ไว้ในเบราว์เซอร์เครื่องนั้น
  - quiz ของ lecture อยู่ใต้สไลด์ กด "เปิดใช้งาน" > QR + PIN > เปิดจอโปรเจกเตอร์ > เริ่ม quiz
  - **ระหว่างเล่นต้องเปิดหน้า Live ค้างไว้** (เครื่องอาจารย์เป็นตัวนับเวลาและคิดคะแนน)
  - เลื่อนข้อแบบกดเองหรืออัตโนมัติ (5 วินาที) เปลี่ยนได้ระหว่างเล่น, ข้ามข้อได้, อันดับขึ้นบนจอทุก N ข้อตามที่ตั้งใน quiz
  - จบเกม: Export Excel แล้วกด "จบเกมและลบรูปผู้เล่น"
- **ใบงาน (worksheet)**: เพิ่มใบงาน (PDF) ที่หน้า lecture ในคลังไฟล์ ส่วน "ใบงาน" (เห็นเฉพาะ admin) > ในหน้า Live เลือก lecture > การ์ด "ใบงาน" ใต้สไลด์ > ติ๊กเลือกใบงาน (ได้หลายใบ น้องเลือกทำทีละใบ แต่ละใบส่งแยกไฟล์) และแบบการส่ง (กลุ่ม / รายคน / ได้ทั้งสองแบบ) > "เปิดรับใบงาน" > ขึ้น QR
  - น้องสแกนแล้วเขียน ไฮไลต์ พิมพ์ ใส่รูปบนใบงานในมือถือ > "บันทึกและส่ง" > กรอกชื่อกลุ่มหรือชื่อ > ได้ไฟล์ `<ชื่อใบงาน>-(<ชื่อ>)-<เวลา>.pdf` (ส่งซ้ำได้ เป็นไฟล์ใหม่ทุกครั้ง ต้นฉบับไม่ถูกแก้)
  - ใบงานอยู่ใน Drive ที่ `Jimmy-archives/private/worksheets/<กลุ่ม - lecture>` และงานที่น้องส่งอยู่ใน `_interactive` ข้างใน (ไม่ได้อยู่ในโฟลเดอร์ lecture เพราะ lecture Public เปิดดูโฟลเดอร์ได้ทุกคนที่มีลิงก์) น้องมองไม่เห็น และ Sync จาก Drive ไม่แตะ
  - ใบที่ส่งมาขึ้นในแกลเลอรีใต้การ์ด (เช็กทุก 5 วินาที) แตะเพื่อเปิดเต็มจอทีละใบ เขียนทับด้วยปากกาแดง/น้ำเงิน/ไฮไลต์ได้ (เขียนบนจออย่างเดียว ไม่บันทึกลงไฟล์) ลบได้ (ไปถังขยะ Drive)
  - ต้อง **เชื่อม Drive แบบถาวร** ไว้ (ตั้งค่า > เชื่อม Drive) และไฟล์ใบงานไม่ควรใหญ่เกิน ~3.5 MB (Vercel รับได้ครั้งละ 4.5 MB)
- **คะแนน**: ตามความเร็ว 500–1000 ต่อข้อ (ตอบทันทีได้ 1000 ตอบตอนหมดเวลาได้ 500) หรือคงที่ข้อละ 1000
- PowerPoint (.pptx) เก็บได้และเปิดดูแบบ Drive preview แต่ถ้าจะนำเสนอพร้อม laser ให้อัปโหลดเป็น PDF

## คลังข้อสอบ (/exam)
- **อาจารย์ (ไม่ต้อง log in)**: เปิดจากลิงก์ลับหรือ QR `/exam/<รหัส>` > ใส่หัวข้อ > เลือกไฟล์ .docx > ส่ง เครื่องของอาจารย์อ่านไฟล์เอง (ไม่ใช้ AI) แล้วบันทึกทั้งข้อสอบและไฟล์เดิม
- **ผู้ดูแล**: `/exam` เข้าได้เฉพาะเจ้าของแอปและอีเมล Google ที่เจ้าของเพิ่มไว้ (`config/examAdmins`) ผู้ดูแลไม่เห็นหน้าอื่นของแอป
- แต่ละรอบสอบมี table of spec, ลิงก์ และข้อสอบของตัวเอง นำเข้า spec จากไฟล์ Word ได้ (หัวข้อ + 24 ช่อง + รวม)
- กด "จบรอบ" แล้วลิงก์ปิดรับ ข้อที่ไม่ถูกเลือกเข้าคลังข้อเก่า รอบอื่นดึงไปดูได้จากปุ่มล่างสุดในแต่ละหัวข้อ ข้อที่ถูกใช้จะย้ายไปรอบนั้นและจำรอบเดิมไว้ใน `from` เลิกใช้แล้วกลับรอบเดิม
- ข้อที่ใช้สอบแล้วจะถูกจำข้อความไว้ใน `examused` เพื่อเตือนข้อซ้ำในรอบถัดไป
- **MEQ และ OSCE** (`examitems`): อาจารย์เลือกประเภทก่อนส่ง ใช้ลิงก์เดียวกับ MCQ ไฟล์เขียนแบบไหนก็ได้ แอปแยกตอน คำถาม คะแนน เวลา เฉลย หรือตารางให้คะแนนให้ จุดที่อ่านไม่ได้จะเตือนให้แก้ในแอป
  - กำหนดแค่จำนวนรวม ไม่แบ่งตามหัวข้อ ส่งออกเป็นรูปแบบเดียวกันทั้งหมด: MEQ ชุดนักศึกษา (1 ตอน = 1 หน้า ไม่มีชื่อเคสและเฉลย), OSCE โจทย์หน้าสถานี, OSCE ใบให้คะแนนของกรรมการ
- ทั้งหมดอยู่ใน Firestore ไม่ใช้ Google Drive **ต้อง Publish `firestore.rules` ใหม่ก่อนใช้งานครั้งแรก**
- ห้ามใส่ข้อสอบหรือ table of spec ลงใน repo นี้ เพราะเป็น repo สาธารณะ

## โควตาฟรีของ Firestore (Spark)
อ่าน 50,000 / เขียน 20,000 ครั้งต่อวัน เกม 200 คน 10 ข้อ ใช้ประมาณ อ่าน 10,000 / เขียน 5,000 ครั้ง

## ล้างของเดิม (ไม่บังคับ)
ตาราง `ja_*` และ bucket `ja-slides` ใน Supabase ของ Logbook ไม่ได้ใช้แล้ว ลบได้เมื่อแน่ใจ (แอปนี้ไม่แตะ Logbook อีก)
