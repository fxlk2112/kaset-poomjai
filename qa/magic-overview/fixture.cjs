const {buildOverviewDemo}=require('../farm-overview/fixture.cjs');
const {buildFixture:buildMissingFixture}=require('../high-integrity/fixture.cjs');
function buildFixture(){
  const s=buildOverviewDemo(),today='2026-12-08';
  const shift=date=>{if(!date)return date;const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+11);return d.toISOString().slice(0,10);};
  s.tasks.forEach(t=>{t.date=shift(t.date);t.doneDate=shift(t.doneDate);t.planTracked=true;});
  s.tasks=s.tasks.filter(t=>t.id!=='overview-done-b-3');
  s.tasks.push({id:'overview-undated',title:'ตรวจอุปกรณ์ในแปลง B',type:'work',date:'',status:'planned',planTracked:true,plotId:'demo-plot-2',cycleId:'demo-cycle-active-1',projectId:'overview-project-1',projectStageId:'stage-1',cost:0,revenue:0,costItems:[]});
  s.projects[1].name='ติดตามการเจริญเติบโตแปลง B';s.projects[1].kind='work';
  s.stock=[{id:'magic-stock',name:'ปุ๋ยตัวอย่าง QA',category:'ปุ๋ยเคมี',unit:'กก.',packageSize:'1 กก.',qty:10,openQty:0,avgCost:50}];
  Object.assign(s.tasks.find(t=>t.id==='overview-fertilizer'),{stockId:'magic-stock',qty:1,unit:'กก.',cost:50,costItems:[{stockId:'magic-stock',name:'ปุ๋ยตัวอย่าง QA',category:'fertilizer',stockMode:'package',qty:1,unit:'กก.',unitCost:50,totalCost:50}]});
  const missing=buildMissingFixture();s.tasks.push(...missing.tasks.filter(t=>t.id.startsWith('missing-')));
  s.projects.push({...missing.projects[0],status:'done'});
  s.settings={...s.settings};
  return s;
}
module.exports={buildFixture};
