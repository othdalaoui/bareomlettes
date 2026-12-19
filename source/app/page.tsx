'use client';
import {demoApi,uid} from './demo';
import {useEffect,useState,useRef, type CSSProperties} from 'react';
import {ShoppingBag,Heart,ReceiptText,RotateCcw,ChevronDown,Trash2,Check,Pencil,Plus,Minus,Store,X} from 'lucide-react';
import {defaults,byId,bases as initialBases,breads,breadName,breadStyle,adaptSpec,initialSpec,cooking,families,getLine,makeSpec,dh,measure,addPrices,productGroups,type Spec,type State,type Product,type Recipe,type Line} from './model';

const start:State={bases:initialBases,products:defaults,signedIn:false,owner:false,orders:[],recipes:[],revision:0};
type Modal='save'|'saved'|'cart'|'orders'|'base'|'delete'|'success'|'review'|'reset'|'none';
const showPrice=(n:number|null)=>n==null?'Tarif à définir':n===0?'Offert':dh(n);
function Photo({group,n,main=false}:{group:number,n:number,main?:boolean}){
 return <span aria-hidden="true" className={main?'photo dish':'photo'} style={{'--p':['0.8%','50%','99.2%'][n],'--r':group===0?'99%':'1%'} as CSSProperties}>{main&&<b>{families[group]}</b>}</span>
}
function Counter({label,count,onChange,min=0,max=100}:{label:string,count:number,onChange:(v:number)=>void,min?:number,max?:number}){
 return <div className="stepper"><button type="button" aria-label={'Retirer une dose · '+label} disabled={count<=min} onClick={()=>onChange(count-1)}><Minus size={19}/></button><output aria-label={label}>{count}</output><button type="button" aria-label={'Ajouter une dose · '+label} disabled={count>=max} onClick={()=>onChange(count+1)}><Plus size={19}/></button></div>
}
function Seg({labels,value,set,label,extra=''}:{labels:string[],value:number,set:(value:number)=>void,label:string,extra?:string}){
 return <div className={'seg '+extra} role="group" aria-label={label}>{labels.map((title,n)=><button type="button" key={n} aria-pressed={n===value} onClick={()=>set(n)}>{title}</button>)}</div>
}
function Detail({line,noTotal=false}:{line:Line,noTotal?:boolean}){
 return <>
 <div className="receiptRow"><span>Cuisson</span><b>{line.cook}</b></div>
 <div className="detailsGrid">
 <div className="itemRow headings"><span>Quantité</span><span>Ingrédient</span><span>Prix</span></div>
 {line.items.map((item,i)=>{
  const bread=item.location==='Pain';
  const serving=bread&&(item.id===line.bread?breadStyle(item.id!):'Dans le pain');
  return <div className="itemRow" key={i}>
   <span>{measure(item,item.count)}</span><span>{item.name}{serving&&<small>{serving}</small>}</span>
   <b>{item.price!==null?showPrice(item.price*item.count):'—'}</b></div>
 })}
 {!line.items.some(i=>i.location==='Pain')&&<p className="sub">Sans pain</p>}
 </div>
 {!noTotal&&<div className="block receiptRow grand"><b>Total</b><b>{showPrice(line.total)}</b></div>}</>
}
function same(a:Spec,b:Spec){
 return a.base===b.base&&a.egg===b.egg&&a.eggs===b.eggs&&a.cook===b.cook&&a.bread===b.bread&&[...new Set([...Object.keys(a.qty),...Object.keys(b.qty)])].every(k=>(a.qty[k]||0)===(b.qty[k]||0));
}
type Payload=State&{orderId?:string,error?:string};
async function api(data?:object):Promise<Payload>{return demoApi(data)}
export default function Home(){
 const [state,setState]=useState<State>(start),[spec,setSpec]=useState<Spec>(()=>makeSpec(21)),[cart,setCart]=useState<Spec[]>([]),[modal,setModal]=useState<Modal>('none');
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[issue,setIssue]=useState(''),[notice,setNotice]=useState(''),[network,setNetwork]=useState(''),[name,setName]=useState(''),[recipeName,setRecipeName]=useState(''),[saved,setSaved]=useState<Recipe|null>(null),[remove,setRemove]=useState<Recipe|null>(null),[edit,setEdit]=useState(-1),[orderId,setOrderId]=useState(''),[picker,setPicker]=useState(1);
 const dialog=useRef<HTMLDialogElement>(null),stamp=useRef(''),req=useRef(0),draft=useRef<Record<number,{spec:Spec,saved:Recipe|null}>>({});
 const {products,recipes,owner,signedIn,bases}=state;
 const current=useRef<State|null>(null),interacted=useRef(false);
 const price=(value:number|null)=>loading?'…':showPrice(value);
 const base=byId(spec.base,bases),family=base.group,line=getLine(spec,products,bases),view=cart.map(s=>getLine(s,products,bases)),total=addPrices(view);
 const others=view.filter((_,i)=>i!==edit);
 const previewTotal=addPrices([...others,line]);
 const totalLabel=others.length?(edit<0?'Panier après ajout':'Panier modifié'):'Total du plat';
 const mine=state.orders.filter(o=>(o as typeof o&{mine:boolean}).mine);
 const [expanded,setExpanded]=useState<string[]>([...productGroups]);
 const changed=!same(spec,makeSpec(spec.base,bases));
 const update=(change:Partial<Spec>)=>{interacted.current=true;setSpec({...spec,...change})};
 function dose(key:string,count:number){update({qty:{...spec.qty,[key]:count}})}
 function open(which:Modal){setIssue('');setModal(which)}
 function close(){open('none')}
 function alertUser(msg:string){setNotice(msg)}
 useEffect(()=>{const d=dialog.current;if(!d)return;if(modal==='none'){d.close()}else{if(!d.open)d.showModal();d.scrollTop=0}},[modal]);
 useEffect(()=>{if(!notice)return;const tm=setTimeout(()=>setNotice(''),3700);return()=>clearTimeout(tm)},[notice]);
 function sync(data:State){
  const old=current.current;
  if(!interacted.current&&(!old||data.revision!==old.revision))setSpec(initialSpec(1,data.bases));
  else if(!old||data.revision!==old.revision){
   const repair=(v:Spec)=>adaptSpec(v,data.bases,data.products);
   setSpec(repair);setCart(list=>list.map(repair));draft.current={};
   alertUser('La carte a changé. Vérifie les ingrédients et le total avant de commander.');
  }
  current.current=data;
  setState(data);setNetwork('');setLoading(false);
 }
 function refresh(){
  const n=++req.current;
  api().then(data=>{if(req.current===n)sync(data)}).catch(()=>{if(req.current===n){setNetwork('Lecture des données de test impossible.');setLoading(false)}})
 }
 useEffect(()=>{
  const reloadCard=()=>{ if(!['#tarifs','#recettes','#commandes'].includes(location.hash)) refresh() };
  refresh();
  window.addEventListener('focus',reloadCard);
  window.addEventListener('hashchange',reloadCard);
  window.addEventListener('storage',reloadCard);
  return ()=>{
   window.removeEventListener('focus',reloadCard);
   window.removeEventListener('hashchange',reloadCard);
   window.removeEventListener('storage',reloadCard);
  };
 },[]);
 useEffect(()=>{if(!['orders','success','cart'].includes(modal))return;const timer=setInterval(()=>{if(!busy&&!document.hidden)refresh()},12000);return()=>clearInterval(timer)},[modal,busy]);
 async function act(data:object,done:(result:Payload)=>void){
  if(busy)return;setBusy(true);setIssue('');req.current++;
  try{const v=await api(data);req.current++;sync(v);done(v)}catch(e){setIssue(e instanceof Error?e.message:'Réessaie dans un instant.');refresh()}finally{setBusy(false)}
 }
 function load(s:Spec,sr:Recipe|null=null){
  interacted.current=true;setSpec(adaptSpec(s,bases,products));setSaved(sr);close();
  const steps=productGroups.filter(g=>products.some(p=>p.group===g&&s.qty[p.id]));
  setExpanded([...new Set([...productGroups,...steps,...(Object.keys(s.qty).some(k=>k.startsWith('pain_')&&s.qty[k])?['Fromages dans le pain']:[])])]);
 }
 function switchFamily(n:number){
  if(n===family)return;
  draft.current[family]={spec,saved};const past=draft.current[n];if(past)load(past.spec,past.saved);else load(initialSpec(n,bases))
 }
 function choose(id:number){load(makeSpec(id,bases));alertUser('Ingrédients chargés. Ajuste les doses à ton goût.')}
 function prepareSave(){setRecipeName(saved?.name||'');open('save')}
 function save(asNew:boolean){
  if(!recipeName.trim()){setIssue('Choisis un nom pour ta recette.');return}
  act({action:'save',...(!asNew&&saved?{id:saved.id}:{}),name:recipeName,spec:{...spec,alias:undefined}},s=>{setSaved(s.recipes.find(r=>r.name===recipeName.trim())||null);close();alertUser('« '+recipeName.trim()+' » est dans Mes recettes.')})
 }
 function add(){
  if(edit<0&&cart.length>=20){open('cart');setIssue('Ton panier contient déjà 20 plats.');return}
  const itemSpec={...spec,alias:saved?.name||spec.alias};stamp.current='';setCart(edit<0?[...cart,itemSpec]:cart.map((item,i)=>i===edit?itemSpec:item));setEdit(-1);open('cart')
 }
 function order(){
  if(!name.trim()){setIssue('Indique un prénom pour le retrait.');return}
  if(!stamp.current)stamp.current=uid();
  act({action:'order',id:stamp.current,revision:state.revision,name:name.trim(),cart},v=>{setOrderId(v.orderId||'');stamp.current='';setCart([]);setEdit(-1);open('success')})
 }
 const ticket=<div className="bill">
  <div className="billScroll">
   <Photo group={family} n={spec.cook} main/>
   <div className="ticketBody"><div className="kicker">Ma commande</div><h3>{saved?.name|| (changed?'À ma façon':base.name)}</h3>
    {(saved||changed)&&base.id>0&&<p className="from">Inspirée de « {base.name} »</p>}
    <Detail line={line} noTotal/>
   </div>
  </div>
  <div className="billFooter">
   {others.length>0&&<div className="otherTotal">Ce plat <strong>{price(line.total)}</strong></div>}
   <div className="totalLine" aria-live="polite"><span>{totalLabel}</span><strong>{price(previewTotal)}</strong></div>
   <div className="buyLine"><button className="primary" onClick={add} disabled={busy||loading||!!network}>{edit<0?'Ajouter au panier':'Modifier le panier'}</button>
   <button className="saveicon" title="Sauvegarder ma recette" aria-label="Sauvegarder ma recette" onClick={prepareSave}><Heart size={21} fill={saved?'currentColor':'none'}/></button></div>
  </div>
 </div>;
 function ingredient(p:Product,pain=false){
  const key=pain?'pain_'+p.id:p.id,count=spec.qty[key]||0;
  const amount=p.price===null?null:p.price*(count||1);
  return <div key={key} className={'ingredient '+(count?'active':'')}>
   <div className="ingredientName"><strong>{p.name}</strong><span>{measure(p,count||1)}</span></div>
   <Counter label={p.name+(pain?' dans le pain':'')} count={count} onChange={v=>dose(key,v)}/>
   <span className="ingredientPrice" aria-label={(count?'Prix de la quantité choisie':'Prix par dose')+' · '+p.name}>{price(amount)}</span>
  </div>
 }
 const recipeGroups=productGroups.filter(g=>products.some(p=>p.group===g)).flatMap(g=>g==='Fromages'&&spec.bread!=='sans'?[g,'Fromages dans le pain']:[g]);
 const eggProduct=products.find(p=>p.id===spec.egg)!;
 const eggAmount=eggProduct.price===null?null:eggProduct.price*spec.eggs;
 return <>
 <header><div className="wrap top"><div className="brand"><img src="__ICON_DATA__" width="54" height="50" alt=""/><span>Le Bar à<br/><em>Omelettes</em></span></div>
 <nav>
 <button onClick={()=>open('saved')} title="Mes recettes" aria-label="Mes recettes"><Heart size={20}/><span>Mes recettes</span>{recipes.length>0&&<sup>{recipes.length}</sup>}</button>
 <button onClick={()=>open('orders')} aria-label="Mes commandes"><ReceiptText size={20}/><span>Mes commandes</span></button>
 {owner&&<a href="#tarifs" title="Back-office" aria-label="Back-office"><Store size={20}/><span>Back-office</span></a>}
 <button className="bag" onClick={()=>open('cart')} aria-label={'Panier · '+cart.length}><ShoppingBag size={20}/><span>Panier</span><b>{cart.length}</b></button>
 </nav></div></header>
 {network&&<button className="offline" onClick={refresh}>{network} Réessayer</button>}
 <main className="wrap">
 <article>
 <h1>Tes œufs, <i>à ta façon.</i></h1>
 <Seg labels={families} label="Choisir la formule" value={family} set={switchFamily} extra="formulas"/>
 <button className="picker choose" onClick={()=>{setPicker(family);open('base')}}><span>Suggestions</span><b>{base.name}{base.service!=='Au choix'&&<small> {base.service}</small>}</b></button>
 <section className="eggline">
  <div className="eggTypes"><div className="label">Type d’œufs</div><Seg label="Type d’œufs" labels={['Classiques','Fermiers']} value={spec.egg==='classique'?0:1} set={v=>update({egg:v?'fermier':'classique'})}/></div>
  <div className="eggCount"><div className="label">{eggProduct.step===1&&eggProduct.unit==='pièce'?'Nombre d’œufs':'Doses de '+measure(eggProduct)}</div>
   <div className="countLine"><Counter label="Œufs" min={1} max={10} count={spec.eggs} onChange={eggs=>update({eggs})}/><strong aria-live="polite">{price(eggAmount)}</strong></div>
  </div>
 </section>
 <section className="cooking"><h2>Quelle cuisson ?</h2><div id="cooks" role="group" aria-label="Cuisson">
 {cooking[family===0?0:1].map((label,n)=><button key={n} className="cook" aria-pressed={n===spec.cook} onClick={()=>update({cook:n})}><Photo group={family} n={n}/>{label}</button>)}</div></section>
 <section className="breads">
  <div className="extraHead"><h2>Le pain</h2>
  <button type="button" className="noneBread" aria-pressed={spec.bread==='sans'} onClick={()=>update({bread:'sans',qty:Object.fromEntries(Object.entries(spec.qty).filter(([k])=>!k.startsWith('pain_')))})}>{spec.bread==='sans'&&<Check size={16}/>}Sans pain</button></div>
  <div className="breadOptions" role="group" aria-label="Pain">
   {breads.filter(id=>id!=='sans'&&(id!=='sandwich'||family===1)).map(id=>{
    const food=products.find(p=>p.id===id)!;
    return <button type="button" key={id} aria-pressed={spec.bread===id} onClick={()=>update({bread:id})}>
      <b>{breadName(id)}</b><span>{breadStyle(id)}</span><strong>{price(food.price)}</strong>
    </button>
   })}
  </div>
 </section>
 <section id="extras"><div className="extraHead"><h2>Mes ingrédients</h2><button className="clear" onClick={()=>open('reset')}><RotateCcw size={15}/>Réinitialiser</button></div>
 <p id="tip">Le prix d’une dose s’affiche à droite. Il suit la quantité choisie.</p>
 {recipeGroups.map(group=>{
  const inside=group==='Fromages dans le pain';
  const rows=products.filter(p=>p.group===(inside?'Fromages':group));
  const count=rows.filter(p=>spec.qty[(inside?'pain_':'')+p.id]).length;
  const on=expanded.includes(group);
  return <div className="panel" key={group}><button className="groupbtn" onClick={()=>setExpanded(on?expanded.filter(g=>g!==group):[...expanded,group])} aria-expanded={on}>
  <span>{group==='Fromages'&&spec.bread!=='sans'?'Fromages dans le plat':group}</span>{count>0&&<b>{count}</b>}<ChevronDown size={20}/></button>
  {on&&rows.map(p=>ingredient(p,inside))}</div>
 })}
 </section>
 <button className="savebtn" onClick={prepareSave}><Heart size={18}/>Sauvegarder ma recette</button>
 <button className="primary" onClick={()=>open('review')}>Voir ma commande</button>
 <p className="foot">Le Bar à Omelettes · Casablanca<br/>Visuels de cuisson générés par IA</p>
 </article>
 <aside><div id="ticket">{ticket}</div></aside>
 </main>
 <div className="dock"><div className="dockInner"><div aria-live="polite">{others.length>0&&<small>Plat · {price(line.total)}</small>}<span>{totalLabel}</span><strong>{price(previewTotal)}</strong></div>
  <button className="primary" disabled={loading} onClick={()=>open('review')}><ShoppingBag size={19}/>Ma commande</button></div></div>
 {notice&&<div className="toast" role="status">{notice}</div>}
 <dialog className={'mode-'+modal} ref={dialog} aria-label="Détails de la commande" onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===dialog.current&&!busy)close()}}>
 <div className="pop"><button className="x" aria-label="Fermer" disabled={busy} onClick={close}><X/></button>
 {modal==='review'?ticket:<div className="inner">
{modal==='base'&&<>
 <h2>Les suggestions</h2><p>Choisis une composition et ajuste-la à ton goût.</p>
 <Seg label="Type de suggestion" labels={families} value={picker} set={setPicker}/>
 <button className="option" onClick={()=>choose(picker===0?-1:-2)}><div><b>À ma façon</b><small>Commencer sans garniture</small></div><Plus size={19}/></button>
 {bases.filter(b=>b.group===picker).map(b=>{
 const x=getLine(makeSpec(b.id,bases),products,bases);
 return <button key={b.id} className={'option '+(spec.base===b.id?'current':'')} onClick={()=>choose(b.id)}>
 <div><b>{b.name}</b><small>{b.service} · {b.eggs} œuf{b.eggs>1?'s':''} · {breadName(b.bread)}</small></div>
 {x.total!==null&&<b>{dh(x.total)}</b>}{spec.base===b.id&&<Check size={19}/>}</button>
 })}
 </>}
 {modal==='save'&&<><h2>Ma recette</h2>
 <p>Enregistre les ingrédients, les doses, la cuisson et le pain pour retrouver cette composition à ta prochaine commande.</p>
 <form onSubmit={e=>{e.preventDefault();save(!saved)}}>
 <label htmlFor="nom">Nom de la recette</label>
 <input id="nom" placeholder="Ex. Mon brunch du samedi" value={recipeName} maxLength={50} required onChange={e=>setRecipeName(e.target.value)}/>
 <button type="submit" className="primary" disabled={busy}>{busy?'Enregistrement…':saved?'Mettre à jour':'Sauvegarder'}</button>
 {saved&&<button type="button" className="savebtn" disabled={busy} onClick={()=>save(true)}>Enregistrer une copie sous un autre nom</button>}
 </form></>}
 {modal==='saved'&&<><h2>Mes recettes</h2>
 {recipes.length===0?<><p>Compose ton plat, donne-lui un nom et retrouve-le ici.</p><button className="primary" onClick={prepareSave}>Nommer ma composition</button></>:<p>Touche une recette pour la reprendre ou la modifier.</p>}
 {recipes.map(r=><div key={r.id} className="fav">
 <button className="option" onClick={()=>{load(r.spec,r);window.scrollTo(0,0);alertUser(r.adjusted?'La carte a changé. Vérifie ta composition.':'Recette chargée')}}>
 <div><b>{r.name}</b><small>{families[byId(r.spec.base,bases).group]} · {r.spec.eggs} œuf{r.spec.eggs>1?'s':''} · {getLine(r.spec,products,bases).cook}{r.adjusted?' · Composition à vérifier':''}</small></div></button>
 <button className="del" aria-label={'Supprimer '+r.name} onClick={()=>{setRemove(r);open('delete')}}><Trash2 size={18}/></button>
 </div>)}</>}
 {modal==='delete'&&remove&&<><h2>Supprimer la recette ?</h2><p>« {remove.name} » disparaîtra de tes recettes enregistrées.</p><div className="buttons"><button className="secondary" onClick={()=>open('saved')}>Annuler</button><button disabled={busy} className="primary" onClick={()=>act({action:'remove',id:remove.id},()=>{if(saved?.id===remove.id)setSaved(null);draft.current={};open('saved')})}>Supprimer</button></div></>}
 {modal==='reset'&&<><h2>Revenir à la recette de départ ?</h2><p>Tu retrouveras les doses prévues pour « {base.name} ». Tes recettes enregistrées seront conservées.</p><div className="buttons"><button className="secondary" onClick={close}>Annuler</button><button className="primary" onClick={()=>load(makeSpec(base.id,bases))}>Réinitialiser</button></div></>}
 {modal==='cart'&&<><div className="cartHead"><h2>Mon panier</h2>{cart.length>0&&<div className="totalLine" aria-live="polite"><span>Total du panier</span><strong>{showPrice(total)}</strong></div>}</div>
 {!cart.length?<><p>Ton panier est vide.</p><button className="primary" onClick={()=>open('review')}>Voir ma commande</button></>:<>
 {view.map((x,i)=><div className="cartline" key={i}>
 <details open={view.length===1}><summary><div>{x.family} · {x.name}{view.length>1&&<small>{showPrice(x.total)}</small>}</div></summary><Detail line={x} noTotal/></details>
 <div className="carttools">
 <button onClick={()=>{load(cart[i]);setEdit(i);window.scrollTo(0,0)}}><Pencil size={15}/>Modifier</button>
 <button onClick={()=>{stamp.current='';setCart(cart.filter((_,j)=>j!==i));if(edit===i)setEdit(-1);else if(edit>i)setEdit(edit-1)}}><Trash2 size={15}/>Retirer</button></div></div>)}
 <button className="savebtn" onClick={()=>{load(initialSpec(1,bases));draft.current={};setEdit(-1);window.scrollTo(0,0)}}><Plus size={18}/>Ajouter un autre plat</button>

 <form onSubmit={e=>{e.preventDefault();order()}}><label htmlFor="pickup">Prénom fictif pour le test</label><input id="pickup" required maxLength={50} value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Lina"/>
 <p className="explainer">{total===null?(owner?'Tarifs incomplets. Seule une commande test sera enregistrée dans le back-office.':'Les prix de certains articles ne sont pas encore définis.'):'Simulation sur cet appareil. Aucune commande ne sera envoyée.'}</p>
 <button type="submit" disabled={loading||busy||!!network||(!owner&&total===null)} className="primary">{busy?'Envoi…':total===null?'Simuler une commande':'Simuler la commande · '+dh(total)}</button></form>
 </>}</>}
 {(modal==='success'||modal==='orders')&&<>
 {modal==='success'?<><div className="confirmed"><Check size={26}/></div><h2>{mine.find(o=>o.id===orderId)?.test?'Test enregistré':'Commande simulée'}</h2></>:<h2>Mes commandes</h2>}
 {!mine.length&&<p>Tes commandes et leur avancement apparaîtront ici.</p>}
 {mine.filter(o=>modal==='orders'||o.id===orderId).map(o=><div key={o.id} className="statusbox">
 <div className="receiptRow"><b>{o.number}</b><mark>{o.status}</mark></div>
 <small>{o.test?'Test · ':''}{new Date(o.created).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Casablanca'})} · {o.name}</small>
 {o.lines.map((l,i)=><details key={i}><summary>{l.family} · {l.name}</summary><Detail line={l}/></details>)}
 <div className="receiptRow"><b>{o.lines.length} plat{o.lines.length>1?'s':''}</b><b>{showPrice(o.total)}</b></div>
 </div>)}
 <button className="primary" onClick={close}>Revenir à la carte</button>
 </>}
 {issue&&<p className="problem" role="alert">{issue}</p>}
 </div>}</div></dialog>
 </>;
}
