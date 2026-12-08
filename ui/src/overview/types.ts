export interface Task {
  id: string; title: string; date: string; status: string; statusText: string;
  review: boolean; locked: boolean; time: string; context: string;
}
export interface Snapshot {
  today:string; selected:string; dateLabel:string; selectedPlot:string; localPreview:boolean; dark:boolean;
  status:{tone:string;text:string}; filterOptions:{id:string;name:string}[];
  week:{date:string;day:string;number:number;label:string;count:number}[];
  pending:Task[]; done:Task[]; failed:Task[]; overdue:Task[]; upcoming:Task[]; undated:Task[]; total:number;
  projects:{id:string;name:string;code:string;total:number;done:number;percent:number|null;counts:{done:number;pendingData:number;failed:number}}[];
  plots:{id:string;name:string;size:string;cycles:{id:string;label:string}[]}[];
  receipt:Task[];
}
export interface Actions {
  select(date:string):void; shift(days:number):void; plotFilter(id:string):void;
  complete(id:string):void; detail(id:string):void; record():void; plan():void;
  project(id:string):void; plot(id:string):void; navigate(key:string):void;
  menu():void; sync():void; dismissReceipt():void;
}
export interface Renderer {
  mount(host:HTMLElement,snapshot:Snapshot,actions:Actions):void;
  unmount():void;
}
declare global {
  interface Window { MagicOverviewBridge:{connect(renderer:Renderer):void} }
}
