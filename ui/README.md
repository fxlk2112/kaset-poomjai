# Magic UI for FARMULTIMATE

ชุด React สำหรับนำคอมโพเนนต์ Magic UI มาใช้กับเว็บเดิมในขั้นถัดไป ติดตั้งจริงด้วย registry ทางการ ไม่ใช่เพียงภาพตัวอย่าง

เว็บหลักยังเป็น HTML/JavaScript เดิม ชุดนี้แยก build และ CSS อยู่ใต้ `ui/` จึงยังไม่เปลี่ยนหน้าภาพรวมฟาร์ม ไม่เชื่อมบัญชีหรืออ่าน/เขียนข้อมูลฟาร์ม และไม่ได้รวมใน production release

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

ก่อนใช้บนหน้าภาพรวมจริง ต้องทำงาน integration แยก: mount/unmount ในส่วนที่กำหนด, จำกัด CSS ไม่ให้กระทบเว็บเดิม, ใช้ข้อมูลและ handlers เดิม, ตรวจ bundle/cache และ same-origin release pipeline คอมโพเนนต์แสดงเปอร์เซ็นต์ของ upstream ปัดเป็นจำนวนเต็ม จึงต้องกำหนดรูปแบบทศนิยม/ค่าว่างตามข้อมูลจริงเมื่อเชื่อมโครงการ

ไม่เพิ่ม root workspace หรือเปลี่ยนคำสั่ง `npm run check` เดิม งานติดตั้งนี้เพิ่มเพียงคำสั่ง `ui:*` สำหรับใช้งานแพ็กเกจแยก

คู่มือทางการ: [Magic UI installation](https://magicui.design/docs/installation), [shadcn + Vite](https://ui.shadcn.com/docs/installation/vite)
