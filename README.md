# Jiffy Branch Summary & Admin CRUD

เว็บแอปพลิเคชันสรุปข้อมูลสาขา Jiffy แยกตามเขตดูแล (Region) และ District พร้อมแผนที่ประเทศไทยแบบโต้ตอบ ค้นหา ส่งออก Excel/PDF และหน้า **Admin CRUD** สำหรับเพิ่ม/แก้ไข/ลบข้อมูลสาขาทั้งหมดแบบเรียลไทม์บน **Supabase**

## ฟีเจอร์หลัก
- **แผนที่และแดชบอร์ด (`/`)**: แสดง KPI รวม, แยกตามเขตดูแล, จังหวัดที่มีสาขามากสุด 6 อันดับ, แผนที่ประเทศไทย (ทั้งประเทศ & ขยายกรุงเทพฯ/ปริมณฑล), ค้นหาสาขา, ส่งออก Excel (`.xlsx`) และพิมพ์ PDF
- **แท็บสรุป**: กรองตามเขตดูแลและ District พร้อมกราฟแท่งและตารางรายละเอียดทุกสาขา
- **หน้า Admin CRUD (`/admin`)**: เพิ่ม แก้ไข ลบ ข้อมูลสาขาทั้งหมด รวมถึงตั้งค่าวันที่รายงาน และรองรับสถานะ **`สาขาเปิดใหม่`** (แทนที่ `New`)

## การตั้งค่า Environment Variables
คัดลอก `.env.example` เป็น `.env.local` แล้วระบุค่า Supabase:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_your_key
```

## การรันในเครื่อง
```bash
npm install
npm run dev
```
