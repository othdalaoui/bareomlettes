import {defaults,bases,getLine,addPrices,adaptSpec,stages,type Spec,type Base,type Recipe,type Order} from './model';
import {derive,type Tariff} from './pricing';
export const KEY='bareomlettes:demo:1';
type DemoOrder=Order&{mine:boolean};
type Data={revision:number,nextId:number,bases:Base[],products:Tariff[],recipes:Recipe[],orders:DemoOrder[]};
const example:Record<string,number>={classique:1.60,fermier:2.80,rond:.90,sandwich:2,complet:1.80,msemen:2.40,huile:24,oliveoil:92,champignons:60,tomate:8,oignon:7,poivron:12,patates:6,olives:28,gouda:110,brie:170,bleu:145,jben:72,cheddar:115,mozzarella:85,edam:90,khlii:205,kefta:108,poulet:65,dinde:86,merguez:95,thon:98,saumon:285,crevettes:135,ail:35,persil:.08,coriandre:.08,epices:.10};
function fresh():Data{
 return {nextId:1000,revision:1,bases:structuredClone(bases),recipes:[],orders:[],products:defaults.map(p=>{
 const lotSize=['g','ml'].includes(p.unit)?1000:1;
 const quote={lotPrice:example[p.id]??1,unit:p.unit,lotSize,source:'Exemple fictif',url:'',note:'Valeurs de démonstration modifiables sur cet appareil.',date:'',checked:'',estimated:true,yieldRate:1};
 return derive({...p,quote,conversion:1,compatible:true,cost:0,suggested:0,buyOverride:null,sellOverride:null});})};
}
let memory:Data|undefined;
let persistent=true;
try{localStorage.getItem(KEY)}catch{persistent=false}
export function isLocal(){return persistent}
function read():Data{
 const raw=persistent?localStorage.getItem(KEY):null;
 const db:Data=raw?JSON.parse(raw):!persistent&&memory?structuredClone(memory):fresh();
 // Unit prices are derived, never authoritative. Historical orders retain their snapshots.
 db.products=db.products.map(derive);
 return db;
}
// A restored mobile page may not receive a storage event while it is suspended.
export function watchPrices(onRefresh:()=>void) {
 const resume=()=>{ if(!document.hidden) onRefresh() };
 const storage=(e:StorageEvent)=>{if(e.key===KEY||e.key===null)resume()};
 window.addEventListener('storage',storage);
 window.addEventListener('focus',resume);
 window.addEventListener('pageshow',resume);
 document.addEventListener('visibilitychange',resume);
 return ()=>{
  window.removeEventListener('storage',storage);
  window.removeEventListener('focus',resume);
  window.removeEventListener('pageshow',resume);
  document.removeEventListener('visibilitychange',resume);
 }
}
function store(db:Data){
 if(!persistent){memory=db;return}
 try{localStorage.setItem(KEY,JSON.stringify(db))}catch{throw Error('Stockage plein. Réinitialise les données de démonstration.')}
}
export function clearDemo(){if(persistent)localStorage.removeItem(KEY);memory=undefined}
export function uid(){return crypto.randomUUID?.()??'demo-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
export async function demoApi(payload?:object){
 const data=read();
 const x=payload as any;
 let orderId='';
 if(x){
 if(x.revision!==undefined&&x.revision!==data.revision)throw Error('La carte a changé. Actualise la page.');
 switch(x.action){
 case 'prices':
 data.products=data.products.map(p=>derive({...p,...x.products.find((d:Tariff)=>d.id===p.id)}));
 if(data.products.some(p=>!p.compatible))throw Error('Vérifie les unités de tes ingrédients.');
 data.revision++;break;
 case 'save':{
 const name=x.name.trim();
 if(data.recipes.some(r=>r.id!==x.id&&r.name.toLowerCase()===name.toLowerCase()))throw Error('Ce nom existe déjà.');
 data.recipes=[{id:x.id||uid(),name,spec:x.spec},...data.recipes.filter(r=>r.id!==x.id)];break}
 case 'remove':data.recipes=data.recipes.filter(r=>r.id!==x.id);break;
 case 'order':{
 orderId=x.id;
 if(data.orders.some(o=>o.id===x.id))break;
 const lines=x.cart.map((s:Spec)=>getLine(s,data.products,data.bases));
 data.orders.unshift({id:x.id,number:'D-'+x.id.slice(0,7).toUpperCase(),created:Date.now(),name:x.name,status:stages[0],test:true,total:addPrices(lines),lines,mine:true});
 break}
 case 'status':{
 const o=data.orders.find(o=>o.id===x.id);
 if(o&&stages.includes(x.status))o.status=x.status;
 break}
 case 'upsertBase':{
 const i=data.bases.findIndex(b=>b.id===x.base.id);
 if(x.base.id===0)data.bases.push({...x.base,id:data.nextId++});
 else if(i>=0)data.bases[i]=x.base;
 else throw Error('Cette suggestion a été retirée.');
 data.revision++;break}
 case 'deleteBase':data.bases=data.bases.filter(b=>b.id!==x.id);data.revision++;break;
 case 'createProduct':{
 const {name,unit,group,step,lotSize,lotPrice,sellOverride}=x;
 if(data.products.some(p=>p.name.localeCompare(name,'fr',{sensitivity:'base'})===0))throw Error('Cet ingrédient existe déjà.');
 const quote={lotPrice,unit,lotSize,source:'Saisie locale',url:'',note:'Ingrédient de démonstration',date:'',checked:'',estimated:true,yieldRate:1};
 data.products.push(derive({id:'ing_'+uid(),name,unit,group,step,quote,buyOverride:null,sellOverride,price:null,cost:0,compatible:true,conversion:1,suggested:0}));
 data.revision++;break}
 case 'deleteProduct':
 data.products=data.products.filter(p=>p.id!==x.id);
 for(const b of data.bases){delete b.qty[x.id];delete b.qty['pain_'+x.id]}
 data.revision++;break;
 default:throw Error('Cette opération est indisponible en démonstration.');
 }
 store(data);
 }
 return {...data,owner:true,signedIn:true,orderId,recipes:data.recipes.map(r=>({...r,spec:adaptSpec(r.spec,data.bases,data.products)}))};
}
