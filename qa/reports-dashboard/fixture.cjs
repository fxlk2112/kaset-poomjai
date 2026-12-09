// Synthetic report data. Keeps the seven original incomplete QA records intact.
const {buildFixture:baseFixture} = require('../main-overview/fixture.cjs');

function buildFixture() {
  const state = baseFixture();
  const add = (id,date,plot,round,data) => {
    state.tasks.push({
      id:'reports-' + id, date, doneDate:date, status:'done', type:'work',
      plotId:plot == null ? '' : state.plots[plot].id,
      cycleId:plot == null ? '' : 'demo-cycle-' + (round === 1 ? 'old-' : 'active-') + plot,
      cost:0, revenue:0, costItems:[], ...data
    });
  };
  const costs = [
    ['jul-a','2026-07-28',0,1,'ค่าเตรียมแปลง','labor',1200],
    ['aug-a','2026-08-08',0,1,'ใส่ปุ๋ยรอบแรก','fertilizer',560,14,'กก.'],
    ['aug-b','2026-08-15',1,1,'ค่าแรงดูแลแปลง','labor',3100],
    ['sep-b','2026-09-05',1,1,'ค่าสารดูแลแปลง','chemical',480,250,'มล.'],
    ['sep-c','2026-09-07',2,1,'ค่าวัสดุแปลง C','materials',2350,5,'ชิ้น'],
    ['oct-a','2026-10-30',0,2,'ค่าเมล็ดรอบใหม่','seed',1400,3,'กก.'],
    ['nov-a','2026-11-16',0,2,'ใส่ปุ๋ยรอบสอง','fertilizer',1750,35,'กก.'],
    ['nov-c','2026-11-22',2,2,'ค่าสารดูแลแปลง','chemical',260,190,'มล.'],
    ['dec-b','2026-12-03',1,2,'ใส่ปุ๋ยผัก','fertilizer',800,16,'กก.'],
    ['dec-central','2026-12-05',null,0,'ค่าไฟฟ้าส่วนกลาง','utilities',425]
  ];
  for (const [id,date,plot,round,title,category,cost,qty,unit] of costs) {
    add(id,date,plot,round,{title,type:'expense',cost,costCat:category,
      costItems:[{name:title,category,totalCost:cost,...(qty ? {qty,unit} : {})}]});
  }
  const harvests = [
    ['corn-first','2026-09-18',0,1,420,10],
    ['greens-first','2026-09-19',1,1,65,21],
    ['corn-second','2026-11-28',0,2,650,12],
    ['greens-second','2026-12-06',1,2,110,20]
  ];
  for (const [id,date,plot,round,qty,price] of harvests) {
    add(id,date,plot,round,{title:'เก็บเกี่ยวผลผลิต',type:'harvest',incomeMode:'harvest',
      harvestQty:qty,harvestUnit:'กก.',harvestUnitPrice:price,revenue:qty * price});
  }
  state.stock.push(
    {id:'reports-stock-tray',name:'ถาดเพาะตัวอย่าง',category:'อุปกรณ์',unit:'ชิ้น',qty:20,openQty:0,avgCost:35},
    {id:'reports-stock-seed',name:'เมล็ดพันธุ์ตัวอย่าง',category:'เมล็ดพันธุ์',unit:'ถุง',qty:4,openQty:0,avgCost:120},
    {id:'reports-stock-missing',name:'วัสดุตัวอย่างรอราคา',category:'อุปกรณ์',unit:'ชิ้น',qty:8,openQty:0,avgCost:0}
  );
  const sales = [
    ['2026-09-24','ลูกค้าตัวอย่าง A','ปุ๋ยตัวอย่าง QA',4,450,250,20],
    ['2026-10-26','ลูกค้าตัวอย่าง B','ถาดเพาะตัวอย่าง',12,840,420,0],
    ['2026-11-10','ลูกค้าตัวอย่าง A','เมล็ดพันธุ์ตัวอย่าง',8,1440,960,100],
    ['2026-11-21','ลูกค้าตัวอย่าง C','ปุ๋ยตัวอย่าง QA',8,960,400,0],
    ['2026-12-06','ลูกค้าตัวอย่าง B','ถาดเพาะตัวอย่าง',6,420,210,20],
    ['2026-12-07','ลูกค้าตัวอย่าง C','วัสดุใบขายเดิม',1,200,null,0],
    ['2026-12-08','ลูกค้าตัวอย่าง A','ใบขายยกเลิก',1,5000,500,0,'void']
  ];
  state.sales = sales.map(([date,customer,name,qty,total,cost,discount,status],i) => ({
    id:'reports-sale-' + i, no:i + 1, date, customer, discount, status:status || 'active',
    items:[{name,qty,total,price:total / qty,...(cost === null ? {} : {costTotal:cost})}]
  }));
  return state;
}

module.exports = {buildFixture};
