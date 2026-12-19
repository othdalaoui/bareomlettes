'use client';

import { useEffect, useRef, useState } from 'react';
import { Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { breadStyle, cooking, dh, families, getLine, makeSpec, measure, type Base } from '../model';
import type { Tariff } from '../pricing';
import css from './RecipeBook.module.css';

type Change = {action:'upsertBase'; base:Base} | {action:'deleteBase'; id:number};
type Props = {
  bases:Base[];
  tariffs:Tariff[];
  locked:boolean;
  onEditor:(open:boolean)=>void;
  commit:(change:Change)=>Promise<void>;
};
const services = ['Au choix', 'Petit-déjeuner', 'Déjeuner', 'Goûter'];
const fold = (s:string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe');
const money = (v:number|null) => v == null || !Number.isFinite(v) ? '—' : v === 0 ? 'Offert' : dh(v);
const breadTitle = (p:Tariff) => p.name+' · '+breadStyle(p.id).toLowerCase();

function totals(b:Base, tariffs:Tariff[], egg:string) {
  const spec = {...makeSpec(b.id,[b]),egg};
  const line = getLine(spec,tariffs,[b]);
  const cost = line.items.reduce((sum,item)=>{
    const t = tariffs.find(p=>p.id===item.id) ?? tariffs.find(p=>p.name===item.name);
    return sum+(t?.cost ?? NaN)*item.count;
  },0);
  return {cost:money(cost),sale:money(line.total)};
}

function blank(tariffs:Tariff[]):Base {
  const qty:Record<string,number> = {};
  for (const id of ['huile','epices']) if (tariffs.some(p=>p.id===id)) qty[id]=1;
  return {id:0,name:'',service:services[0],group:1,eggs:2,egg:'classique',cook:1,
    bread:tariffs.some(p=>p.id==='rond') ? 'rond' : 'sans',qty};
}

function Ingredients({draft,tariffs,change}:{draft:Base; tariffs:Tariff[]; change:(qty:Base['qty'])=>void}) {
  const [term,setTerm] = useState('');
  const [onlyUsed,setOnlyUsed] = useState(false);
  const groups = Array.from(new Set(tariffs.map(p=>p.group))).filter(g=>g!=='Œufs' && g!=='Pains');
  const sections = groups.map(group=>({title:group, prefix:'', products:tariffs.filter(p=>p.group===group)}));
  if (draft.bread!=='sans') sections.push({title:'Fromages dans le pain', prefix:'pain_', products:tariffs.filter(p=>p.group==='Fromages')});
  const filtered = sections.map(group=>({...group,products:group.products.filter(p=>
    (!onlyUsed || !!draft.qty[group.prefix+p.id]) && fold(group.title+' '+p.name).includes(fold(term))
  )})).filter(section=>section.products.length);
  function setAmount(key:string,n:number) {
    if (!Number.isInteger(n) || n < 0 || n > 100) return;
    const next={...draft.qty};
    if (!n) delete next[key]; else next[key]=n;
    change(next);
  }
  const count = Object.values(draft.qty).filter(n=>n>0).length;
  return <section className={css.ingredients}>
    <h3>Ingrédients</h3>
    <p className={css.hint}>Le bouton + ajoute une dose. Mets la quantité à zéro pour retirer un ingrédient.</p>
    <div className={css.tools}>
      <input type="search" placeholder="Chercher un ingrédient" aria-label="Chercher un ingrédient dans la recette" value={term} onChange={e=>setTerm(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
      <button type="button" className={css.soft} aria-pressed={onlyUsed} onClick={()=>setOnlyUsed(!onlyUsed)}>{onlyUsed?'Voir tout':'Sélection'} <span>{count}</span></button>
    </div>
    {!filtered.length && <div className={css.empty}>Aucun ingrédient à afficher. <button type="button" onClick={()=>{setTerm('');setOnlyUsed(false)}}>Tout afficher</button></div>}
    {filtered.map(section=><section className={css.group} key={section.title}>
      <h4>{section.title}</h4>
      {section.products.map(p=>{
        const key=section.prefix+p.id;
        const n=draft.qty[key]||0;
        const article=p.name+(section.prefix?' dans le pain':'');
        return <div className={css.food} data-active={n>0} key={key}>
          <div><strong>{p.name}</strong><small>{measure(p)} / dose{n>1?' · '+measure(p,n):''}</small></div>
          <div className={css.stepper}>
            <button type="button" disabled={!n} aria-label={'Retirer une dose de '+article} onClick={()=>setAmount(key,n-1)}><Minus size={16}/></button>
            <input type="number" min={0} max={100} step={1} inputMode="numeric" aria-label={'Doses de '+article} placeholder="0" value={n||''} onFocus={e=>e.target.select()} onChange={e=>setAmount(key,Number(e.target.value))}/>
            <button type="button" disabled={n>=100} aria-label={'Ajouter une dose de '+article} onClick={()=>setAmount(key,n+1)}><Plus size={16}/></button>
          </div>
          <strong className={css.amount}>{n ? money(p.price===null ? null : p.price*n) : '—'}</strong>
          <button className={css.clear} type="button" aria-label={'Retirer '+article+' de la recette'} disabled={!n} onClick={()=>setAmount(key,0)}><X size={16}/></button>
        </div>;
      })}
    </section>)}
  </section>;
}

export default function RecipeBook({bases,tariffs,locked,commit,onEditor}:Props) {
  const [term,setTerm]=useState('');
  const [draft,setDraft]=useState<Base|null>(null);
  const [remove,setRemove]=useState<Base|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const initial=useRef('');
  const open=!!(draft||remove);
  useEffect(()=>{
    if(!open) return;
    onEditor(true);
    return ()=>onEditor(false);
  },[open,onEditor]);
  const dirty=draft!==null && JSON.stringify(draft)!==initial.current;
  useEffect(()=>{
    if(!open) return;
    const d=dialog.current!;
    d.showModal();
    const old=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{d.close();document.body.style.overflow=old};
  },[open]);
  useEffect(()=>{
    if(!dirty || busy) return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty,busy]);
  useEffect(()=>{
    if(!notice) return;
    const timer=window.setTimeout(()=>setNotice(''),4200);
    return ()=>window.clearTimeout(timer);
  },[notice]);
  function edit(base:Base) {
    const next={...base,egg:base.egg??'classique',cook:base.cook??1,qty:{...base.qty}};
    initial.current=JSON.stringify(next);
    setNotice('');setError('');setDraft(next);
  }
  function cancel() {
    if(busy || (dirty && !window.confirm('Abandonner les modifications de cette recette ?'))) return;
    setDraft(null);setRemove(null);setError('');
  }
  function patch(change:Partial<Base>) {
    if(!draft || busy) return;
    const next={...draft,...change};
    if(next.group===0 && next.bread==='sandwich') next.bread='sans';
    if(next.bread==='sans') next.qty=Object.fromEntries(Object.entries(next.qty).filter(([key])=>!key.startsWith('pain_')));
    setError('');setDraft(next);
  }
  async function submit() {
    if(busy || locked) return;
    if(draft && !draft.name.trim()){setError('Donne un nom à cette recette.');return}
    setBusy(true);setError('');
    try {
      if(draft){
        await commit({action:'upsertBase',base:{...draft,name:draft.name.trim()}});
        setTerm('');setNotice('« '+draft.name.trim()+' » '+(draft.id?'mise à jour.':'ajoutée à la carte.'));
      }else if(remove){
        await commit({action:'deleteBase',id:remove.id});
        setNotice('« '+remove.name+' » supprimée de la carte.');
      }
      setDraft(null);setRemove(null);
    }catch(e){
      setError(e instanceof Error ? e.message : 'Impossible d’enregistrer. Tes modifications restent disponibles.');
    }finally{setBusy(false)}
  }
  const personalized=tariffs.filter(t=>t.buyOverride!=null||t.sellOverride!=null).length;
  const fixed=tariffs.filter(t=>t.sellOverride!=null).length;
  const shown=bases.filter(b=>fold([b.name,b.service,families[b.group]].join(' ')).includes(fold(term)));
  const estimate=draft && totals(draft,tariffs,draft.egg??'classique');
  const breads=tariffs.filter(p=>p.group==='Pains' && (draft?.group!==0 || p.id!=='sandwich'));
  return <div className={css.book}>
    <div className={css.intro}>
      <p>Prix des {bases.length} recette{bases.length===1?'':'s'} avec les tarifs de ce navigateur. <a href="#tarifs">{personalized ? personalized+' article'+(personalized===1?' personnalisé':'s personnalisés') : 'Tarifs de démonstration'}</a>{fixed>0&&' · '+fixed+' prix de vente fixé'+(fixed>1?'s':'')+' par dose'}</p>
      <button type="button" className={css.primary} disabled={locked||busy} onClick={()=>edit(blank(tariffs))}><Plus size={18}/>Nouvelle recette</button>
    </div>
    <input className={css.search} type="search" value={term} placeholder="Rechercher une recette ou un service" aria-label="Rechercher une recette ou un service" onChange={e=>setTerm(e.target.value)}/>
    {!!notice && <p className={css.notice} role="status">{notice}</p>}
    {!shown.length && <div className={css.empty}>{bases.length?'Aucune recette trouvée.':'Ajoute ta première recette pour la proposer aux clients.'}</div>}
    {families.map((family,i)=>{
      const rows=shown.filter(b=>b.group===i);
      if(!rows.length) return null;
      return <section className={css.card} key={family}>
        <div className={css.head}><h2>{i===0?'Mkilas':'Omelettes'} <small>{rows.length}</small></h2><span>Œufs classiques</span><span>Œufs fermiers</span><span/></div>
        {rows.map(b=><article className={css.row} key={b.id}>
          <div className={css.info}>
            <strong>{b.name}</strong>
            <p>{b.service} · {b.eggs} œuf{b.eggs>1?'s':''} {b.egg==='fermier'?'fermier':'classique'}{b.eggs>1?'s':''}</p>
            <p>{cooking[i][b.cook??1]} · {tariffs.find(p=>p.id===b.bread)?.name || 'Sans pain'}</p>
          </div>
          {['classique','fermier'].map(egg=>{
            const amount=totals(b,tariffs,egg);
            return <div className={css.variant} key={egg}>
              <b>{egg==='classique'?'Œufs classiques':'Œufs fermiers'}</b>
              <div><span>Coût</span>{amount.cost}</div>
              <div><span>Vente</span><strong>{amount.sale}</strong></div>
            </div>;
          })}
          <div className={css.actions}>
            <button type="button" className={css.soft} disabled={locked||busy} aria-label={'Modifier '+b.name+' · '+b.service} onClick={()=>edit(b)}><Pencil size={15}/>Modifier</button>
            <button type="button" className={css.trash} disabled={locked||busy} aria-label={'Supprimer '+b.name+' · '+b.service} title="Supprimer" onClick={()=>{setNotice('');setError('');setRemove(b)}}><Trash2 size={17}/><span>Supprimer</span></button>
          </div>
        </article>)}
      </section>;
    })}
    <dialog ref={dialog} aria-labelledby="book-title" className={css.dialog} data-delete={!!remove} onCancel={e=>{e.preventDefault();cancel()}}>
      {open && <form className={css.form} onSubmit={e=>{e.preventDefault();void submit()}}>
        <div className={css.title}>
          <h2 id="book-title">{remove?'Supprimer la recette ?':draft?.id?'Modifier la recette':'Nouvelle recette'}</h2>
          <button type="button" className={css.icon} aria-label="Fermer" disabled={busy} onClick={cancel}><X size={21}/></button>
        </div>
        <div className={css.scroll}>
          {remove && <p>« <strong>{remove.name}</strong> » ({families[remove.group]}, {remove.service.toLowerCase()}) disparaîtra de la carte. Les ingrédients et les commandes passées seront conservés.</p>}
          {draft && <fieldset className={css.fields} disabled={busy}>
            <label className={css.wide}>Nom de la recette<input required autoComplete="off" maxLength={50} placeholder="Ex. Gouda et champignons" value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
            <label>Préparation<select value={draft.group} onChange={e=>patch({group:Number(e.target.value)})}>{families.map((f,i)=><option key={f} value={i}>{f}</option>)}</select></label>
            <label>Service<select value={draft.service} onChange={e=>patch({service:e.target.value})}>{services.map(s=><option key={s}>{s}</option>)}</select></label>
            <label>Nombre d’œufs<select value={draft.eggs} onChange={e=>patch({eggs:Number(e.target.value)})}>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
            <label>Type d’œufs<select value={draft.egg} onChange={e=>patch({egg:e.target.value})}><option value="classique">Classiques</option><option value="fermier">Fermiers</option></select></label>
            <label>Cuisson<select value={draft.cook} onChange={e=>patch({cook:Number(e.target.value)})}>{cooking[draft.group].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
            <label className={css.bread}>Pain<select value={draft.bread} onChange={e=>patch({bread:e.target.value})}><option value="sans">Sans pain</option>{breads.map(p=><option key={p.id} value={p.id}>{breadTitle(p)}</option>)}</select></label>
            <Ingredients draft={draft} tariffs={tariffs} change={qty=>patch({qty})}/>
          </fieldset>}
        </div>
        <div className={css.foot}>
          {error && <p role="alert" className={css.error}>{error}</p>}
          {estimate && <div aria-live="polite" className={css.live}>
            <span>Coût <strong>{estimate.cost}</strong></span>
            <span>Vente <strong>{estimate.sale}</strong></span>
          </div>}
          <div className={css.actions}>
            <button type="button" className={css.soft} disabled={busy} onClick={cancel}>Annuler</button>
            <button type="submit" className={remove?css.danger:css.primary} disabled={busy||locked}>{busy?'En cours…':remove?'Supprimer':'Enregistrer'}</button>
          </div>
        </div>
      </form>}
    </dialog>
  </div>;
}
