import type {Product} from './model';
export type Quote={lotPrice:number,lotSize:number,unit:string,yieldRate:number,source:string,url:string,date:string,checked:string,note:string,estimated:boolean,saltUrl?:string};
export type Tariff=Product&{quote:Quote,buyOverride:number|null,sellOverride:number|null,conversion:number,cost:number,suggested:number,compatible:boolean};
export const multiplier=2.5;
export function derive(p:Tariff):Tariff{
 const q=p.quote;
 const spoon=p.unit==='c. à café'?1:p.unit==='c. à soupe'?3:0;
 const conversion=p.unit===q.unit?1:spoon*(q.unit==='ml'?5:['persil','coriandre'].includes(p.id)?2:0);
 const compatible=conversion>0;
 const cost=(p.buyOverride??q.lotPrice)*conversion*p.step/(q.lotSize*q.yieldRate);
 const suggested=cost*multiplier;
 return {...p,conversion,compatible,cost,suggested,price:compatible?(p.sellOverride??suggested):null};
}
