# Magic UI for FARMULTIMATE

ชุด React สำหรับนำคอมโพเนนต์ Magic UI มาใช้กับเว็บเดิมในขั้นถัดไป ติดตั้งจริงด้วย registry ทางการ ไม่ใช่เพียงภาพตัวอย่าง

เว็บหลักยังเป็น HTML/JavaScript เดิม ชุดนี้แยก build อยู่ใต้ `ui/` และไม่ได้รวมใน production release หน้าทดสอบคอมโพเนนต์ยังแยกจากข้อมูลฟาร์ม ส่วนสำเนาภาพรวมที่เชื่อมข้อมูลเดิมอยู่ใน `src/overview/` ตามคำสั่งด้านล่าง

## สำเนาหน้าภาพรวมฟาร์ม

```powershell
npm run ui:overview:build
npm run preview
```

เปิด `http://127.0.0.1:4173/overview-magic.html?projectPreview=1` เพื่อใช้บัญชี preview ในเครื่องเดียวกับเว็บเดิม ถ้าบัญชีนี้ไม่มีข้อมูล จะแสดงหน้าว่างตามจริง ไม่เติมข้อมูลสมมติให้อัตโนมัติ

- `index.html` เดิมคงอยู่; `overview-magic.html` และ `ui/dist-overview/` สร้างใหม่ได้ด้วยคำสั่ง build และไม่ commit
- `js/magic-overview-bridge.js` อ่าน `S`, `overviewModel`, `projectPlanProgress` เดิม ปุ่มบันทึกเรียก handlers เดิมที่ตรวจปริมาณและต้นทุนก่อนยืนยัน
- React/Tailwind อยู่ใน ShadowRoot ไม่กระจาย CSS ไปยังฟอร์มและหน้าระบบเดิม
- สำเนาไม่ลงทะเบียน service worker ใหม่ และไม่มี backend URL ภายนอกหรือระบบบัญชี/ต้นทุนแยก
- ใช้ข้อมูลของบัญชีและ origin ที่เปิดอยู่ ไม่ดึงข้อมูลบัญชี production มาที่ localhost อัตโนมัติ

สำหรับข้อมูลตัวอย่างและการทดสอบ save/load ผ่าน API ในเครื่อง: ดู `../qa/magic-overview/README.md` และเปิด `http://127.0.0.1:4201/` เมื่อ QA server ทำงาน

## เปิดใช้งาน

จาก root ของ repository:

```powershell
npm run ui:install
npm run ui:dev
```

- Development: `http://127.0.0.1:4190/`
- ตรวจ TypeScript: `npm run ui:check`
- Build: `npm run ui:build` → `ui/dist/`
- ตรวจไฟล์ที่ build แล้ว: `npm run ui:preview` → `http://127.0.0.1:4191/`

ใช้ Node.js 20.19+ ในสาย 20 หรือ 22.12+; ครั้งนี้ตรวจด้วย Node 24.14.0 และ npm 11.14.1 ส่วน dependencies ล็อกไว้ใน `package-lock.json`

Preview ทั้งสองโหมด bind เฉพาะ loopback และ `strictPort` ไม่เปิด LAN ไม่เปลี่ยน firewall

## ส่วนที่ติดตั้ง

| ส่วนประกอบ | ไฟล์ | แหล่งที่มา |
|---|---|---|
| Bento Grid / Bento Card | `src/components/ui/bento-grid.tsx` | [Magic UI](https://magicui.design/docs/components/bento-grid) |
| Animated Circular Progress Bar | `src/components/ui/animated-circular-progress-bar.tsx` | [Magic UI](https://magicui.design/docs/components/animated-circular-progress-bar) |
| Button | `src/components/ui/button.tsx` | [shadcn/ui](https://ui.shadcn.com/docs/components/button), dependency ของ Bento |

ติดตั้งด้วย `shadcn@4.24.1 add @magicui/bento-grid @magicui/animated-circular-progress-bar --yes` และกำหนด registry ใน `components.json` เป็น `https://magicui.design/r/{name}.json` คอมโพเนนต์ต้นทางเก็บเป็น source ที่แก้ไขต่อได้ ตามรูปแบบการติดตั้งของ Magic UI

React 19.3.1, Vite 8.4.1, Tailwind 4.3.5 และ TypeScript 7.0.2 อยู่ในแพ็กเกจนี้เท่านั้น `class-variance-authority` เพิ่มโดยตรงตาม import ของ Button

ถ้าต้องการเพิ่มคอมโพเนนต์ในอนาคต ให้รันภายในโฟลเดอร์ `ui` เช่น:

```powershell
npx --yes shadcn@4.24.1 add @magicui/file-tree
```

ตรวจ diff, dependencies, build และหน้าจอใหม่ทุกครั้งก่อนนำไปใช้จริง เก็บ MIT notices ที่ `licenses/magic-ui.txt` และ `licenses/shadcn-ui.txt`

## ขอบเขตของหน้าทดสอบ

`src/App.tsx` ทดสอบเฉพาะการ render การ์ดและปรับค่าตัวอย่าง 0–100 ในหน่วยความจำ โหลดใหม่กลับเป็น 60% ไม่มี API, localStorage, service worker, บัญชี, การบันทึกงาน, ต้นทุน หรือสต็อก

สีเขียวและขอบการ์ดอยู่ใน `src/styles.css` เฉพาะ preview นี้ รองรับ `prefers-reduced-motion` และปุ่มขนาดอย่างน้อย 44px

สำเนา overview มี mount/unmount, CSS isolation และเชื่อม handlers เดิมแล้ว เปอร์เซ็นต์ใช้ `projectPlanProgress` ของระบบเดิม; ค่าว่างแสดงว่าไม่มีงานตามแผน ไม่แสดง `null%` ก่อนรวมเป็น production ยังต้องนำ copy entry/build เข้ากระบวนการ release ตาม scope ที่อนุมัติ

ไม่เพิ่ม root workspace หรือเปลี่ยนคำสั่ง `npm run check` เดิม งานติดตั้งนี้เพิ่มเพียงคำสั่ง `ui:*` สำหรับใช้งานแพ็กเกจแยก

คู่มือทางการ: [Magic UI installation](https://magicui.design/docs/installation), [shadcn + Vite](https://ui.shadcn.com/docs/installation/vite)
