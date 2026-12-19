import { useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock3, ClipboardList, House, Layers, MoreHorizontal, Plus, RefreshCw, Sprout, X } from 'lucide-react'
import { BentoGrid } from '@/components/ui/bento-grid'
import type { Actions, Snapshot, Task } from './types'

function dateShort(date:string){
  return /^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+'T12:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short'}):'ยังไม่กำหนดวัน'
}
function Section({title,icon,action,children,className='',id}:{title:string;icon:ReactNode;action?:ReactNode;children:ReactNode;className?:string;id?:string}){
  return <section className={'mo-card '+className} id={id}><header className="mo-card-heading"><h2>{icon}{title}</h2>{action}</header>{children}</section>
}
function MoreLink({children,onClick}:{children:ReactNode;onClick:()=>void}){
  return <button className="mo-link" onClick={onClick}>{children}<ChevronRight size={17} aria-hidden="true"/></button>
}
function TaskRow({task,actions,future=false}:{task:Task;actions:Actions;future?:boolean}){
  return <article className={'mo-task '+(future?'mo-task-future':'')} data-task-id={task.id}>
    <button type="button" className={'mo-complete '+(task.status==='done'?'done':task.status==='failed'?'failed':'')} disabled={task.locked}
      aria-label={(task.locked?task.statusText:task.review?'ตรวจปริมาณและต้นทุน':'ทำเสร็จ')+': '+task.title+' · '+task.context}
      onClick={()=>actions.complete(task.id)}>
      {task.status==='done'?<Check aria-hidden="true"/>:task.status==='failed'?<X aria-hidden="true"/>:<Circle aria-hidden="true"/>}
    </button>
    <div className="mo-task-main">
      {future&&<button className="mo-date-tag" onClick={()=>actions.select(task.date)}>{dateShort(task.date)}</button>}
      <button className="mo-task-title" onClick={()=>actions.detail(task.id)}>{task.title}</button>
      <p className="mo-context">{task.context}</p>
      {task.review&&<span className="mo-review">ตรวจปริมาณและต้นทุน</span>}
      {task.status!=='planned'&&<span className={'mo-outcome '+(task.status==='failed'?'warning':'')}>{task.statusText}</span>}
    </div>
    <button className="mo-detail" aria-label={'ดูรายละเอียด: '+task.title} onClick={()=>actions.detail(task.id)}>
      {task.time&&<span><Clock3 size={15} aria-hidden="true"/>{task.time}</span>}<ChevronRight size={19} aria-hidden="true"/>
    </button>
  </article>
}
function TaskDisclosure({title,tasks,actions,tone=''}:{title:string;tasks:Task[];actions:Actions;tone?:string}){
  return tasks.length>0&&<details className={'mo-disclosure '+tone}><summary>{tone==='done'&&<Check size={18} aria-hidden="true"/>}<strong>{title} {tasks.length} งาน</strong><ChevronDown size={18} aria-hidden="true"/></summary><div>{tasks.map(task=><TaskRow key={task.id} task={task} actions={actions}/>)}</div></details>
}
export function Overview({model:m,actions:a}:{model:Snapshot;actions:Actions}){
  const [allUpcoming,setAllUpcoming]=useState(false)
  const [allProjects,setAllProjects]=useState(false)
  const [overdueOpen,setOverdueOpen]=useState(false)
  const isToday=m.selected===m.today
  const goSection=(id:string)=>{document.getElementById('magic-overview-root')?.shadowRoot?.getElementById(id)?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
  const openOverdue=()=>{setOverdueOpen(true);goSection('mo-overdue')}
  const showTasks=()=>goSection('mo-today')
  return <div className="mo" data-theme={m.dark?'dark':'light'}>
    <header className="mo-heading">
      <div><h1>ภาพรวมฟาร์ม</h1><p><CalendarDays size={17} aria-hidden="true"/>{m.dateLabel}{m.localPreview&&<span className="mo-preview">ข้อมูลตัวอย่าง</span>}</p></div>
      <div className="mo-heading-actions"><button className="mo-button secondary" onClick={()=>a.navigate('calendar')}><CalendarDays size={19} aria-hidden="true"/>ปฏิทินงาน</button><button className="mo-button primary" onClick={a.record}><Plus size={21} aria-hidden="true"/>บันทึกงาน</button></div>
    </header>

    <div className="mo-stats">
      <button onClick={()=>goSection('mo-plots')}><Sprout aria-hidden="true"/><span><small>แปลงที่กำลังปลูก</small><strong>{m.plots.length}<em> แปลง</em></strong></span></button>
      <button onClick={showTasks}><CalendarDays aria-hidden="true"/><span><small>{isToday?'งานวันนี้':'งานวันที่เลือก'}</small><strong>{m.total}<em> งาน</em></strong></span></button>
      <button onClick={()=>goSection('mo-projects')}><Layers aria-hidden="true"/><span><small>โครงการที่กำลังทำ</small><strong>{m.projects.length}<em> โครงการ</em></strong></span></button>
      <button className="mo-overdue-stat" onClick={openOverdue}><AlertTriangle aria-hidden="true"/><span><small>งานเลยกำหนด</small><strong>{m.overdue.length}</strong></span></button>
    </div>

    <section className="mo-week mo-card" aria-label="เลือกวันและแปลง">
      <div className="mo-week-heading"><div className="mo-week-nav"><button aria-label="สัปดาห์ก่อนหน้า" onClick={()=>a.shift(-7)}><ChevronLeft aria-hidden="true"/></button><span>{dateShort(m.week[0].date)} – {dateShort(m.week[6].date)}</span><button aria-label="สัปดาห์ถัดไป" onClick={()=>a.shift(7)}><ChevronRight aria-hidden="true"/></button>{!isToday&&<button className="mo-today-link" onClick={()=>a.select(m.today)}>วันนี้</button>}</div>
        {m.overdue.length>0&&<button className="mo-inline-overdue" aria-expanded={overdueOpen} onClick={()=>setOverdueOpen(!overdueOpen)}><AlertTriangle size={18} aria-hidden="true"/>เลยกำหนด {m.overdue.length} งาน<ChevronDown size={16} aria-hidden="true"/></button>}
        <label className="mo-filter"><span className="mo-sr">กรองแปลง</span><select aria-label="กรองแปลง" value={m.selectedPlot} onChange={e=>a.plotFilter(e.target.value)}><option value="">ทุกแปลง</option><option value="__central__">งานส่วนกลาง</option>{m.filterOptions.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <div className="mo-days" role="group" aria-label="วันในสัปดาห์">{m.week.map(d=><button key={d.date} className={d.date===m.selected?'selected':''} aria-pressed={d.date===m.selected} aria-current={d.date===m.today?'date':undefined} aria-label={d.label+' · '+d.count+' งาน'} onClick={()=>a.select(d.date)}><span>{d.day}</span><b>{d.number}</b><small>{d.date===m.today?'วันนี้':d.count?d.count+' งาน':'—'}</small></button>)}</div>
    </section>

    {m.overdue.length>0&&<section id="mo-overdue" className={'mo-overdue '+(overdueOpen?'expanded':'collapsed')}><button aria-expanded={overdueOpen} onClick={()=>setOverdueOpen(!overdueOpen)}><AlertTriangle size={20} aria-hidden="true"/><strong>เลยกำหนด {m.overdue.length} งาน</strong><span>{overdueOpen?'ย่อรายการ':'ดูงาน'}<ChevronDown size={17} aria-hidden="true"/></span></button>{overdueOpen&&<div className="mo-overdue-list">{m.overdue.map(task=><div key={task.id}><small>กำหนด {dateShort(task.date)}</small><TaskRow task={task} actions={a}/></div>)}</div>}</section>}

    <BentoGrid className="mo-grid">
      <Section id="mo-today" className="mo-today" title={isToday?'งานวันนี้':'งานวันที่ '+dateShort(m.selected)} icon={<CalendarDays aria-hidden="true"/>}>
        <p className="mo-task-summary">ทำแล้ว {m.done.length} จาก {m.total} งาน <span>· เหลือ {m.pending.length} งาน{m.failed.length?' · ทำบางส่วน / ไม่สำเร็จ '+m.failed.length+' งาน':''}</span></p>
        {m.pending.length?m.pending.map(task=><TaskRow key={task.id} task={task} actions={a}/>):<div className="mo-empty"><Check size={24} aria-hidden="true"/><p>{m.total?'ไม่มีงานรอทำในวันที่เลือก':'ยังไม่มีงานในวันที่เลือก'}</p>{!m.total&&<button className="mo-link" onClick={a.plan}><Plus size={17} aria-hidden="true"/>วางแผนงาน</button>}</div>}
        <TaskDisclosure title={isToday?'ทำแล้ววันนี้':'ทำแล้ว'} tasks={m.done} actions={a} tone="done"/>
        <TaskDisclosure title="ทำบางส่วน / ไม่สำเร็จ" tasks={m.failed} actions={a} tone="warning"/>
      </Section>

      <Section className="mo-upcoming" title="งานถัดไป" icon={<CalendarDays aria-hidden="true"/>} action={<MoreLink onClick={()=>a.navigate('calendar')}>ดูปฏิทิน</MoreLink>}>
        {m.upcoming.slice(0,allUpcoming?undefined:2).map(task=><TaskRow key={task.id} task={task} actions={a} future/>)}
        {!m.upcoming.length&&<p className="mo-empty">ยังไม่มีงานถัดไป</p>}
        {m.upcoming.length>2&&<button className="mo-more" onClick={()=>setAllUpcoming(!allUpcoming)}>{allUpcoming?'ย่อรายการ':'ดูอีก '+(m.upcoming.length-2)+' งาน'}<ChevronDown size={16} aria-hidden="true"/></button>}
        <TaskDisclosure title="ยังไม่กำหนดวัน" tasks={m.undated} actions={a}/>
      </Section>

      <Section id="mo-projects" className="mo-projects" title="โครงการที่กำลังทำ" icon={<Layers aria-hidden="true"/>} action={<MoreLink onClick={()=>a.navigate('projects')}>ดูทั้งหมด</MoreLink>}>
        {m.projects.slice(0,allProjects?undefined:3).map(p=><article className="mo-project" key={p.id}><button className="mo-project-title" onClick={()=>a.project(p.id)}><span><strong>{p.name}</strong><small>{p.code}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
          {p.percent===null?<p className="mo-muted">ยังไม่มีงานตามแผนสำหรับคำนวณ</p>:<><div className="mo-progress-caption"><span>งานตามแผน {p.done} จาก {p.total} งาน</span><b>{p.percent}%</b></div><progress max={100} value={p.percent} aria-label={'งานตามแผนที่ทำแล้ว: '+p.name}/></>}
          <p className="mo-project-note">บันทึกแล้ว {p.counts.done} กิจกรรม{p.counts.pendingData>0?' · ข้อมูลรอตรวจ '+p.counts.pendingData+' รายการ':''}{p.counts.failed>0?' · ไม่สำเร็จ '+p.counts.failed+' งาน':''}</p>
        </article>)}
        {!m.projects.length&&<div className="mo-empty"><p>ยังไม่มีโครงการในกลุ่มนี้</p><MoreLink onClick={()=>a.navigate('projects')}>ไปหน้าโครงการ</MoreLink></div>}
        {m.projects.length>3&&<button className="mo-more" onClick={()=>setAllProjects(!allProjects)}>{allProjects?'ย่อรายการ':'ดูอีก '+(m.projects.length-3)+' โครงการ'}</button>}
      </Section>

      <Section id="mo-plots" className="mo-plots" title="แปลงที่กำลังปลูก" icon={<Sprout aria-hidden="true"/>} action={<MoreLink onClick={()=>a.navigate('plots')}>ดูทั้งหมด</MoreLink>}>
        {m.plots.map(p=><button className="mo-plot" key={p.id} onClick={()=>a.plot(p.id)}><span className="mo-plot-icon"><Sprout aria-hidden="true"/></span><span><strong>{p.name}</strong>{p.cycles.map(c=><small key={c.id}>{c.label}</small>)}<small className="mo-plot-size">{p.size}</small></span><ChevronRight size={18} aria-hidden="true"/></button>)}
        {!m.plots.length&&<p className="mo-empty">ยังไม่มีรอบปลูกที่กำลังทำในกลุ่มนี้</p>}
      </Section>
    </BentoGrid>

    <footer className={'mo-save-status '+m.status.tone}><span role="status"><Circle size={8} fill="currentColor" aria-hidden="true"/>{m.status.text}</span>{!m.localPreview&&<button onClick={a.sync}><RefreshCw size={15} aria-hidden="true"/>ตรวจการซิงก์</button>}<button onClick={()=>a.navigate('reports')}>รายรับและต้นทุน<ArrowRight size={16} aria-hidden="true"/></button></footer>
    {m.receipt.length>0&&<aside className="mo-receipt" aria-label="ผลการบันทึก"><div><strong role="status">{m.status.text}</strong><button aria-label="ปิดข้อความบันทึก" onClick={a.dismissReceipt}><X size={18}/></button></div>{m.receipt.map(t=><button key={t.id} onClick={()=>a.detail(t.id)}>{t.title}<ChevronRight size={18}/></button>)}</aside>}

    <nav className="mo-bottom-nav" aria-label="เมนูมือถือ"><button aria-current="page" onClick={showTasks}><House aria-hidden="true"/><span>ภาพรวม</span></button><button onClick={()=>a.navigate('tasks')}><CalendarDays aria-hidden="true"/><span>กิจกรรม</span></button><button className="mo-record" onClick={a.record}><span><Plus aria-hidden="true"/></span><b>บันทึก</b></button><button onClick={()=>a.navigate('projects')}><ClipboardList aria-hidden="true"/><span>โครงการ</span></button><button onClick={a.menu}><MoreHorizontal aria-hidden="true"/><span>เพิ่มเติม</span></button></nav>
  </div>
}
