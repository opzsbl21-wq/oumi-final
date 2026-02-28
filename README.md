# 🚀 OUMI BAND — Agent Platform

## วิธีติดตั้งและ run (ทำตามลำดับ)

---

### STEP 1 — ติดตั้ง Node.js
ดาวโหลดที่ https://nodejs.org → เลือก **LTS** → ติดตั้งปกติ
```
กวดสอบ: เปิด CMD แล้ว run:
node -v   ← ต้องเห็นเลข version
npm -v    ← ต้องเห็นเลข version
```

---

### STEP 2 — Run SQL ใน Supabase
1. เข้า https://supabase.com → project ของคุณ
2. คลิก **SQL Editor** (แถบซ้าย)
3. Run ไฟล์ตามลำดับ:
   - `sql/01_schema.sql` → copy ทั้งหมด → paste → **Run**
   - `sql/02_functions.sql` → copy → paste → **Run**
   - `sql/03_rls.sql` → copy → paste → **Run**

---

### STEP 3 — ตั้งค่า .env.local
1. Copy ไฟล์ `.env.example` → เปลี่ยนชื่อเป็น `.env.local`
2. เข้า Supabase → **Settings** → **API**
3. ใส่ค่า:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co   ← Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...            ← anon public key
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...                ← service_role key
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

---

### STEP 4 — ติดตั้ง packages
เปิด CMD ใน folder นี้ แล้ว run:
```
npm install
```
รอจนเสร็จ (ประมาณ 1-2 นาที)

---

### STEP 5 — Run!
```
npm run dev
```
เปิด browser → http://localhost:3000

---

### STEP 6 — สร้าง Admin account
1. ไปที่ http://localhost:3000/register
2. สมัครด้วย email ตัวเอง
3. ไป Supabase → Table Editor → `profiles`
4. หา record ของตัวเอง → เปลี่ยน `agent_rank` เป็น `admin`

---

### STEP 7 — Deploy ขึ้น Vercel (ใช้งานจริง)
```
npm install -g vercel
vercel
```
ตั้งค่า Environment Variables ใน Vercel Dashboard → Settings → Environment Variables

---

## โครงสร้างไฟล์

```
oumi-final/
├── sql/
│   ├── 01_schema.sql     ← รัน Supabase ก่อน
│   ├── 02_functions.sql  ← รันอันดับ 2
│   └── 03_rls.sql        ← รันอันดับ 3
├── app/
│   ├── login/page.tsx     ← หน้า Login
│   ├── register/page.tsx  ← หน้าสมัคร + referral code
│   └── dashboard/
│       ├── layout.tsx     ← Sidebar + auth guard
│       ├── page.tsx       ← Overview + Agent Card
│       ├── orders/        ← จัดการออเดอร์
│       ├── products/      ← สินค้า + tier pricing
│       ├── team/          ← Team tree + commission
│       ├── wallet/        ← กระเป๋า + ถอนเงิน
│       ├── assets/        ← Marketing kit
│       ├── lms/           ← Courses
│       └── rewards/       ← แลก points
├── lib/supabase.ts        ← Supabase client + types
├── .env.example           ← Copy → .env.local
└── package.json
```

---

## ถ้าเจอ Error

**Error: Cannot find module** → run `npm install` ก่อน

**Error: Invalid API key** → ตรวจสอบ `.env.local` ว่าใส่ค่าถูก

**Error: relation does not exist** → ยังไม่ได้ run SQL ใน Supabase

**หน้าจอขาว/redirect loop** → ลบ `.next` folder แล้ว run `npm run dev` ใหม่

---

ติดปัญหาส่วนไหน บอกได้เลยครับ!
