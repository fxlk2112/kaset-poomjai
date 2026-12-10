import { useState } from "react"
import { Check, LayoutDashboard, Minus, Plus, Sprout } from "lucide-react"
import { BentoCard, BentoGrid } from "@/components/ui/bento-grid"
import { AnimatedCircularProgressBar } from "@/components/ui/animated-circular-progress-bar"
import { Button } from "@/components/ui/button"

// Component installation preview only. No farm store, API, or persistence.
export function App() {
  const [completed, setCompleted] = useState(6)
  const total = 10
  const percent = (completed / total) * 100

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-semibold tracking-wide">
            <Sprout className="size-6 text-primary" aria-hidden="true" />
            FARMULTIMATE SOLUTIONS
          </p>
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">
            <Check className="size-4" aria-hidden="true" />
            ทดสอบในเครื่อง
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Magic UI พร้อมใช้งาน</h1>
        <p className="max-w-2xl leading-7 text-muted-foreground">
          หน้าทดสอบส่วนประกอบสำหรับเว็บฟาร์ม ใช้ข้อมูลตัวอย่างเท่านั้น
          ยังไม่ได้เชื่อมข้อมูลหรือเปลี่ยนหน้าภาพรวมฟาร์ม
        </p>
      </header>

      <BentoGrid className="auto-rows-auto grid-cols-1 md:grid-cols-3">
        <BentoCard
          name="การ์ดภาพรวม"
          description="จัดส่วนงานให้แยกชัด และเรียงเป็นคอลัมน์เดียวบนมือถือ"
          Icon={LayoutDashboard}
          href="https://magicui.design/docs/components/bento-grid"
          cta="คู่มือ Bento Grid"
          className="col-span-1 min-h-80 border bg-card shadow-sm md:col-span-2 [&_h3]:text-foreground [&_p]:text-muted-foreground [&_svg]:text-primary [&_a]:min-h-11"
          background={
            <div className="m-5 grid grid-cols-3 gap-3" aria-hidden="true">
              <div className="col-span-2 h-24 rounded-xl border bg-secondary" />
              <div className="h-24 rounded-xl border bg-muted" />
            </div>
          }
        />
        <section aria-labelledby="progress-heading" className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 id="progress-heading" className="text-xl font-semibold">ความคืบหน้าตัวอย่าง</h2>
          <div
            role="progressbar"
            aria-label="งานตัวอย่างที่เสร็จแล้ว"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`เสร็จ ${completed} จาก ${total} งาน (${percent}%)`}
            className="my-5 flex justify-center"
          >
            <AnimatedCircularProgressBar
              value={percent}
              gaugePrimaryColor="var(--primary)"
              gaugeSecondaryColor="var(--border)"
              className="size-32"
            />
          </div>
          <p aria-live="polite" className="text-center text-sm text-muted-foreground">
            เสร็จ {completed} จาก {total} งาน ({percent}%)
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" className="min-h-11" disabled={completed === 0} onClick={() => setCompleted((value) => Math.max(0, value - 1))}>
              <Minus aria-hidden="true" /> ลดตัวอย่าง
            </Button>
            <Button className="min-h-11" disabled={completed === total} onClick={() => setCompleted((value) => Math.min(total, value + 1))}>
              <Plus aria-hidden="true" /> เพิ่มตัวอย่าง
            </Button>
          </div>
        </section>
      </BentoGrid>

      <footer className="rounded-xl border bg-secondary/50 p-4 text-sm leading-7 text-secondary-foreground">
        ติดตั้ง Bento Grid และ Animated Circular Progress Bar จาก Magic UI
        พร้อมปุ่มจาก shadcn/ui • ค่าตัวอย่างจะเริ่มใหม่เมื่อโหลดหน้าอีกครั้ง
      </footer>
    </main>
  )
}
