export const metadata = { title: 'Privacy · Jimmy Archives' }
// Short privacy note (linked from the Google sign-in / Drive permission screen).
export default function Privacy() {
  return (
    <div className="card nw" style={{ lineHeight: 1.7 }}>
      <h1 style={{ fontSize: '1.3rem', marginBottom: 10 }}>Privacy policy · นโยบายความเป็นส่วนตัว</h1>
      <p>Jimmy Archives เป็นคลัง lecture และวิดีโอสำหรับการเรียนการสอนศัลยศาสตร์ ดูแลโดย นพ.ภานุพงษ์ ใหม่คำ</p>
      <ul>
        <li>ผู้เยี่ยมชมอ่านเนื้อหาได้โดยไม่ต้องมีบัญชี แอปไม่เก็บข้อมูลส่วนตัวของผู้เยี่ยมชม</li>
        <li>ผู้เล่น Live quiz ใส่ชื่อเล่นและถ่ายรูปเพื่อใช้เป็นรูปโปรไฟล์ชั่วคราว รูปจะถูกลบเมื่อจบเกม เหลือเพียงชื่อเล่นและคะแนน</li>
        <li>สิทธิ์ Google Drive (drive.file) ใช้เฉพาะบัญชีผู้ดูแล เพื่อเก็บไฟล์ lecture ในโฟลเดอร์ Jimmy-archives แอปเห็นเฉพาะไฟล์ที่แอปสร้างเอง</li>
        <li>ไม่มีการขายหรือส่งต่อข้อมูลให้บุคคลอื่น</li>
      </ul>
      <p className="hint">Visitors need no account. Quiz players give a nickname and a temporary photo, deleted when the game ends. Google Drive access (drive.file) is used only by the admin to store lecture files. No data is sold or shared.</p>
    </div>
  )
}
