const {buildFixture:base}=require('../main-overview/fixture.cjs');
function buildFixture(){
  const state=base();
  const picture=(label,color)=>'data:image/svg+xml;base64,'+Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560"><rect width="800" height="560" fill="${color}"/><path d="M400 440V180M400 300Q260 300 260 180Q400 160 400 300M400 240Q540 240 540 120Q400 120 400 240" fill="none" stroke="#0c6848" stroke-width="22"/><text x="400" y="510" text-anchor="middle" font-size="30" font-family="sans-serif" fill="#123b2d">SYNTHETIC QA · ${label}</text></svg>`).toString('base64');
  const photos=[picture('PHOTO 1','#d7eddf'),picture('PHOTO 2','#ecedce')];
  state.stock[0].photos=photos;
  for(let i=1;i<=60;i++)state.stock.push({id:'appearance-stock-'+i,name:'วัสดุ QA '+String(i).padStart(2,'0'),code:'QA-'+i,unit:'กก.',qty:0,openQty:0,avgCost:10,category:'ปุ๋ย',photos:[]});
  for(let i=1;i<=65;i++)state.tasks.push({id:'appearance-history-'+i,title:'ตรวจแปลง QA '+String(i).padStart(2,'0'),type:'inspect',status:'done',date:'2026-12-01',doneDate:'2026-12-01',plotId:'demo-plot-1',cycleId:'demo-cycle-active-0',projectId:'',cost:0,costItems:[],revenue:0,note:'ข้อมูลสมมติสำหรับทดสอบการแสดงผล',donePhotos:i===1?photos:[]});
  return state;
}
module.exports={buildFixture};
