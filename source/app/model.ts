import rawBases from './bases.json';
export type Product={id:string,name:string,group:string,step:number,unit:string,price:number|null};
export type Base={name:string,service:string,group:number,id:number,eggs:number,bread:string,egg?:string,cook?:number,qty:Record<string,number>};
export const bases=rawBases as unknown as Base[];
export const families=['Mkila','Omelette'];
export const cooking=[['Jaune coulant','Jaune crémeux','Jaune ferme'],['Baveuse','Moelleuse','Bien cuite']];
export const units=['g','ml','pièce','c. à café','c. à soupe','dose'];
const list:Product[]=[];
function group(group:string,rows:[string,string,number?,string?][]){
 for(const [id,name,step=10,unit='g'] of rows)list.push({id,name,group,unit,step,price:null})
}
group('Œufs',[['classique','Œuf classique',1,'pièce'],['fermier','Œuf fermier',1,'pièce']]);
group('Pains',[['sandwich','Pain sandwich',1,'pièce'],['rond','Pain rond',1,'pièce'],['msemen','Msemen',1,'pièce'],['complet','Pain complet',1,'pièce']]);
group('Ingrédients de base',[['huile','Huile de cuisson',5,'ml'],['oliveoil','Huile d’olive',5,'ml']]);
group('Légumes',[['champignons','Champignons'],['tomate','Tomate'],['oignon','Oignon'],['poivron','Poivron vert'],['patates','Pommes de terre'],['olives','Olives vertes',5]]);
group('Fromages',[['gouda','Gouda'],['brie','Brie'],['bleu','Bleu'],['jben','Jben'],['cheddar','Cheddar'],['mozzarella','Mozzarella'],['edam','Edam']]);
group('Viandes',[['khlii','Khlii'],['kefta','Viande hachée'],['poulet','Poulet'],['dinde','Dinde fumée'],['merguez','Saucisses de bœuf']]);
group('Poissons et fruits de mer',[['thon','Thon égoutté'],['saumon','Saumon fumé',5],['crevettes','Crevettes']]);
group('Condiments',[['persil','Persil',1,'c. à café'],['coriandre','Coriandre',1,'c. à café'],['ail','Ail',1],['epices','Sel, poivre et cumin',1,'dose']]);
export const defaults=list;
export const isIngredient=(p:Product)=>p.group!=='Œufs'&&p.group!=='Pains';
export const productGroups=[...new Set(list.filter(isIngredient).map(p=>p.group))];
export const breads=['sandwich','rond','msemen','complet','sans'];
export const breadName=(key:string)=>list.find(p=>p.id===key)?.name||'Sans pain';
export const breadStyle=(id:string)=>id==='sandwich'?'Omelette à l’intérieur':id==='sans'?'':'À part';
export type Spec={alias?:string,base:number,cook:number,egg:string,eggs:number,bread:string,qty:Record<string,number>,group?:number};
export type Recipe={id:string,name:string,spec:Spec,adjusted?:boolean};
export type Item={id?:string,name:string,count:number,step:number,unit:string,price:number|null,location:string};
export type Line={name:string,family:string,cook:string,items:Item[],total:number|null,bread?:string};
export type Order={id:string,number:string,created:number,name:string,status:string,test:boolean,total:number|null,lines:Line[]};
export type State={signedIn:boolean,owner:boolean,revision:number,recipes:Recipe[],orders:Order[],products:Product[],bases:Base[]};
// Custom compositions remain available even when the last named suggestion is deleted.
export function blank(group:number):Base{
 return {id:group===0?-1:-2,name:'À ma façon',group,service:'Au choix',eggs:2,bread:'rond',qty:{}};
}
export const byId=(id:number,book:Base[]=bases):Base=>book.find(b=>b.id===id)??blank(id===-1||bases.find(b=>b.id===id)?.group===0?0:1);
export function makeSpec(id:number,book:Base[]=bases):Spec{
 const b=byId(id,book);
 return {base:b.id,group:b.group,cook:b.cook??1,egg:b.egg??'classique',eggs:b.eggs,bread:b.bread,qty:{...b.qty}};
}
export function initialSpec(group:number,book:Base[]):Spec{
 const match=book.find(b=>b.id===(group===0?8:21)&&b.group===group)??book.find(b=>b.group===group);
 return makeSpec(match?.id??blank(group).id,book);
}
export function validKeys(products:Product[]){
 return new Set(products.filter(isIngredient).flatMap(p=>p.group==='Fromages'?[p.id,'pain_'+p.id]:[p.id]));
}
// Repair saved personal dishes after the menu changes. Do not mutate their snapshots.
export function adaptSpec(spec:Spec,book:Base[],products:Product[]):Spec{
 const b=book.find(v=>v.id===spec.base);
 const group=spec.group??b?.group??byId(spec.base).group;
 const base=b&&group===b.group?b.id:blank(group).id;
 const bread=spec.bread==='batbout'||(group===0&&spec.bread==='sandwich')?'rond':spec.bread;
 const keys=validKeys(products);
 const qty=Object.fromEntries(Object.entries(spec.qty).filter(([k,v])=>keys.has(k)&&v>0&&(bread!=='sans'||!k.startsWith('pain_'))));
 return {...spec,base,group,bread,qty};
}
export const dh=(n:number)=>n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:6})+' DH';
export const measure=(p:{step:number,unit:string},count=1)=>{const n=Math.round(p.step*count*100)/100;return n.toLocaleString('fr-FR')+' '+p.unit+(n>1&&['dose','pièce'].includes(p.unit)?'s':'')};
export function addPrices(data:{total:number|null}[]){return data.some(x=>x.total===null)?null:data.reduce((n,x)=>n+x.total!,0)}
export function getLine(spec:Spec,products:Product[],book:Base[]=bases):Line{
 const b=byId(spec.base,book),items:Item[]=[];
 function add(p:Product|undefined,count:number,loc='Plat'){
  if(p&&count>0)items.push({id:p.id,name:p.name,count,step:p.step,unit:p.unit,price:p.price,location:loc});
 }
 add(products.find(p=>p.id===spec.egg),spec.eggs);
 for(const p of products.filter(isIngredient))add(p,spec.qty[p.id]);
 if(spec.bread!=='sans'){
  add(products.find(p=>p.id===spec.bread),1,'Pain');
  for(const p of products.filter(x=>x.group==='Fromages'))add(p,spec.qty['pain_'+p.id],'Pain');
 }
 const total=items.some(i=>i.price===null)?null:items.reduce((a,i)=>a+i.count*i.price!,0);
 const changed=Object.keys({...b.qty,...spec.qty}).some(k=>(spec.qty[k]||0)!==(b.qty[k]||0));
 return {name:spec.alias||(changed?'À ma façon':b.name),family:families[b.group],cook:cooking[b.group][spec.cook],items,total,bread:spec.bread}
}
export const stages=['Reçue','En cuisine','Prête','Retirée','Annulée'];
