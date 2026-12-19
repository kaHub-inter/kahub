# Kahub.biz

หน้าร้าน PWA และ LINE Mini App (`app.kahub.biz`) สำหรับเว็บแอปและสินค้าดิจิทัลของ Kaka Digital รองรับการค้นหา กรองราคา/หมวดหมู่ เข้าสู่ระบบด้วย LINE LIFF ชำระเงินผ่าน **Stripe PromptPay (19 บาท)** และจัดการสิทธิ์การเปิดใช้งานแอปผ่าน **Neon Postgres + Vercel Serverless APIs**

## เปิดและทดสอบในเครื่อง

เปิดหน้าร้านแบบ static ด้วย Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

เปิด `http://127.0.0.1:8000` ใน Chrome

รันชุดทดสอบอัตโนมัติของระบบออเดอร์, Stripe webhook, Signature verification, Account isolation และ Access gate:

```sh
npm run test:mini-orders
```

## สถาปัตยกรรม Production

- **Frontend / PWA**: `index.html`, `store.js`, `sw.js`, `manifest.webmanifest`, `ui/*`
- **LINE Mini App / My App**: `my-app/index.html`, `my-app/orders.js` (LIFF channels แยก `developing` และ `published`)
- **Backend APIs (Vercel)**:
  - `api/mini-orders.js` → จัดการออเดอร์, สร้าง Stripe Checkout Session, อนุมัติ legacy manual orders และออก cookie สิทธิ์เปิดแอป (10 นาทีต่อการเปิด)
  - `api/stripe-webhook.js` → รับ webhook จาก Stripe (`checkout.session.completed`, `checkout.session.async_payment_succeeded`) พร้อมตรวจ HMAC signature และอัปเดตฐานข้อมูลแบบ idempotent
  - `middleware.js` + `payment/gate.js` → ป้องกันเส้นทาง `/apps/:path*`
- **Database**: Neon Postgres (`orders/schema.sql`), โหมด `developing` และ `published` แยกฐานข้อมูลกันผ่าน `orders/environment.js`

รายละเอียดการตั้งค่า Environment Variables, Stripe Payment Method Configuration, Webhook และเช็กลิสต์ก่อนเปิดใช้งานจริง ดูที่ [`orders/README.md`](./orders/README.md)

## การจัดการรายการแอป

- แก้รายการสินค้าหลักใน `store.js` และรายชื่อแอปที่รองรับการชำระเงินใน `payment/apps.js`
- เพิ่มลิงก์แอปภายนอกโดยเปิด `https://app.kahub.biz/manage.html` แล้วนำ JSON ที่คัดลอกไปอัปเดตใน `apps/catalog.json`

## โครงสร้าง UI

`store.css` โหลด `ui/tokens.css`, `ui/atoms.css`, `ui/molecules.css` และ `ui/layouts.css` ตามลำดับ และใช้ `ui/navigation.css` + `ui/nav.js` สำหรับแถบนำทางล่างบนมือถือ (`KAHUB`, `My App`, และปุ่ม `LINE` สีเขียว `#06C755`)
