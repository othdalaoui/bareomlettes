'use client';

import {demoApi,watchPrices} from '../demo';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import css from './Admin.module.css';
import {Trash2} from 'lucide-react';
import RecipeBook from './RecipeBook';
import NewIngredient, {type CreateIngredient} from './NewIngredient';
import {units, isIngredient, breadStyle, measure, getLine, makeSpec, type Base, type Order} from '../model';
import {derive, type Tariff} from '../pricing';

const statuses = ['Reçue', 'En cuisine', 'Prête', 'Retirée', 'Annulée'] as const;

type Status = typeof statuses[number];
type Draft = { step: string; buy: string; sell: string; unit: string };
type Menu = { bases:Base[]; owner: boolean; signedIn: boolean; revision: number; products: Tariff[]; orders: Order[] };
const money = (v: number | null) => v === null ? 'Non chiffré' : v === 0 ? 'Offert' : v.toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 6}) + ' DH';
const qty = (v: number) => v.toLocaleString('fr-FR', {maximumFractionDigits: 4});
const time = (v: number) => new Date(v).toLocaleString('fr-FR', {timeZone: 'Africa/Casablanca', day: 'numeric', month: 'short', hour: '2-digit', minute:'2-digit'});
const clean = (v: string) => v.trim().replace(',', '.');
const fold = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const formatPrecise = new Intl.NumberFormat('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 6});
const exact = (v: number | null) => v === null || !Number.isFinite(v) ? '—' : formatPrecise.format(v) + ' DH';
const sale = (v: number | null) => v === 0 ? 'Offert' : exact(v);
function frenchDate(value: string) {
  if (!value) return 'non précisée';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('fr-FR', {timeZone: 'Africa/Casablanca',day:'numeric',month:'short',year:'numeric'});
}
function valid(raw: string, field: 'step' | 'buy' | 'sell') {
  const v = clean(raw);
  if (!v) return field !== 'step';
  const pattern = field === 'sell' ? /^(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/ : /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;
  return pattern.test(v) && Number(v) >= (field === 'sell' ? 0 : 0.01) &&
    Number(v) <= (field === 'buy' ? 99999 : field === 'sell' ? 9999.99 : 5000);
}
const editable = (n: number | null) => n == null ? '' : String(n).replace('.', ',');
function draft(p: Tariff): Draft {
  return {step: editable(p.step), buy: editable(p.buyOverride), sell: editable(p.sellOverride), unit: p.unit};
}
function recalculate(p: Tariff, row: Draft) {
  const badStep = !valid(row.step, 'step');
  const badBuy = !valid(row.buy, 'buy');
  const badSell = !valid(row.sell, 'sell');
  const item = derive({...p, step: badStep ? p.step : Number(clean(row.step)), unit: row.unit,
    buyOverride: badBuy || !clean(row.buy) ? null : Number(clean(row.buy)),
    sellOverride: badSell || !clean(row.sell) ? null : Number(clean(row.sell))});
  const badUnit = !units.includes(row.unit) || !item.compatible;
  return {base:p, item, row, badStep, badBuy, badSell, badUnit, problem:badStep || badBuy || badSell || badUnit};
}
type PriceRow = ReturnType<typeof recalculate>;
function Ingredient({entry, change, disabled, modified, onRemove, locked}: {
  onRemove:(p:Tariff)=>void; locked:boolean;
  entry: PriceRow; change:(p: Tariff, field:keyof Draft, value:string)=>void; disabled:boolean; modified:boolean;
}) {
  const {base,item:p,row,badStep,badBuy,badSell,badUnit,problem} = entry;
  const q = p.quote;
  const showCost = !badStep && !badBuy && !badUnit;
  const lot = qty(q.lotSize) + ' ' + q.unit + (q.lotSize>1 && (q.unit==='pièce' || q.unit==='dose') ? 's' : '');
  const manual = p.sellOverride != null;
  const [expanded, setExpanded] = useState(false);
  const articleId = 'source-'+p.id;
  const autoPrice = showCost ? formatPrecise.format(p.suggested) : '—';
  const dose = badUnit || badStep ? 'la dose' : qty(p.step)+' '+p.unit;
  const status = badSell ? 'À corriger' : !manual ? 'Auto' : p.sellOverride === 0 ? 'Offert' : 'Prix fixé';
  return <article className={css.article} data-dirty={modified} data-error={problem} aria-label={p.name}>
    <div className={css.priceSummary}>
      <div className={css.nameCol}>
        <button type="button" className={css.sourceButton} aria-expanded={expanded} aria-controls={articleId}
          aria-label={'Référence de '+p.name} onClick={()=>setExpanded(!expanded)}>
          <b>{p.name}</b>
          <span>{!q.url?'Saisie manuelle':q.estimated ? 'Estimation' : 'Référence'} <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
        </button>
        {isIngredient(p)&&<button className={css.dropIngredient} type="button" title="Supprimer l’ingrédient" aria-label={'Supprimer l’ingrédient '+p.name} onClick={()=>onRemove(p)} disabled={locked}><Trash2 size={17}/></button>}
      </div>
      <div className={css.doseFields}>
        <label><span>Quantité</span><input type="text" aria-label={'Quantité par dose de '+p.name} disabled={disabled} autoComplete="off" inputMode="decimal" value={row.step} aria-invalid={badStep} onChange={e=>change(base,'step',e.target.value)}/></label>
        <label><span>Unité</span><select aria-label={'Unité de '+p.name} aria-invalid={badUnit} disabled={disabled} value={row.unit} onChange={e=>change(base,'unit',e.target.value)}>{units.map(unit=><option key={unit}>{unit}</option>)}</select></label>
      </div>
      <div className={css.buyCol}>
        <label><span>Achat du lot</span><span className={css.priceField}>
          <input aria-label={'Prix d’achat du lot de '+p.name+' en DH'} type="text" disabled={disabled} autoComplete="off" inputMode="decimal" placeholder={formatPrecise.format(q.lotPrice)} value={row.buy} aria-invalid={badBuy} onChange={e=>change(base,'buy',e.target.value)}/><b>DH</b>
        </span></label>
        <div className={css.underField}><span>{lot}</span>{p.buyOverride !== null && <button type="button" disabled={disabled} aria-label={'Reprendre le prix d’achat de référence pour '+p.name} onClick={()=>change(base,'buy','')}>Réf.</button>}</div>
      </div>
      <div className={css.comparison}>
        <div><span>Coût</span><strong>{showCost ? exact(p.cost) : '—'}</strong></div>
        <div><span>Conseillé</span><strong>{showCost ? exact(p.suggested) : '—'}</strong></div>
      </div>
      <div className={css.sellCol} data-fixed={manual}>
        <label><span>Mon prix / dose</span><span className={css.priceField}>
          <input aria-label={'Mon prix par dose de '+p.name+' en DH'} type="text" disabled={disabled} autoComplete="off" inputMode="decimal" enterKeyHint="done"
            placeholder={autoPrice} value={row.sell} aria-invalid={badSell} aria-describedby={'mode-'+p.id} onChange={e=>change(base,'sell',e.target.value)}/>
          <b>DH</b>
        </span></label>
        <div className={css.underField} id={'mode-'+p.id}>
          <span>{status}{!manual && !badSell && showCost ? ' · '+dose : ''}</span>
          {(manual || badSell) && <button type="button" aria-label={'Revenir au prix automatique pour '+p.name} disabled={disabled} onClick={()=>change(base,'sell','')}>Auto</button>}
        </div>
      </div>
      {problem && <p role="alert" className={css.inputError}>
        {badStep && 'Saisis entre 0,01 et 5 000 avec deux décimales maximum. '}
        {badUnit && 'Choisis une unité compatible avec le lot en '+q.unit+'. '}
        {badBuy && 'Achat de 0,01 à 99 999 DH avec deux décimales maximum. '}
        {badSell && 'Vente de 0 à 9 999,99 DH avec six décimales maximum.'}
      </p>}
    </div>
    <div id={articleId} className={css.source} hidden={!expanded}>
      <div>{q.url && /^https?:\/\//i.test(q.url) ? <a target="_blank" rel="noreferrer" href={q.url}>{q.source}</a> : <strong>{q.source}</strong>}
        {q.saltUrl && <> · <a target="_blank" rel="noreferrer" href={q.saltUrl}>Prix du sel</a></>}
        {q.estimated && <small>Estimation</small>}</div>
      <p>Référence de <b>{money(q.lotPrice)}</b> pour {lot}. Rendement de {qty(100*q.yieldRate)} %.</p>
      <p>{q.date ? 'Prix du '+frenchDate(q.date) : 'Exemple pour la démonstration'}{q.checked ? ' · Vérifié le '+frenchDate(q.checked) : ''}</p>
      {q.note && <p>{q.note}</p>}
      {p.compatible && p.unit !== q.unit && <p>1 {p.unit} correspond à {qty(p.conversion)} {q.unit}.</p>}
      <p>Coût matière de {dose} <b>{showCost ? exact(p.cost) : '—'}</b> · Conseillé <b>{showCost ? exact(p.suggested) : '—'}</b> · Vente <b>{problem ? 'À corriger' : sale(p.price)}</b></p>
    </div>
  </article>;
}
function errorMessage(e: unknown) {
  return e instanceof Error && !(e instanceof TypeError) ? e.message : 'Connexion impossible. Vérifie ton réseau puis réessaie.';
}
async function request(body?:object):Promise<Menu>{return demoApi(body)}
const active = (o: Order) => o.status !== 'Annulée' && o.status !== 'Retirée';
function priceReport(next:Menu, before?:Menu) {
  const count=next.bases.length;
  const title=count===1?'1 recette recalculée':count+' recettes recalculées';
  if (!before) return title+'.';
  const changed=next.bases.filter(b=>{
    const spec=makeSpec(b.id,next.bases);
    return ['classique','fermier'].some(egg=>{
      const item={...spec,egg};
      return getLine(item,next.products,next.bases).total !== getLine(item,before.products,next.bases).total;
    });
  }).length;
  if(!changed) return title+'. Les prix de vente restent identiques.';
  return title+' · '+(changed===1?'1 recette change de prix.':changed+' recettes changent de prix.');
}

export default function AdminPage({leave}:{leave:RefObject<null|(()=>void)>}) {
  const [tab, setTab] = useState<'prices' | 'recipes' | 'orders'>('prices');
  useEffect(() => {
    const readTab = () => setTab(window.location.hash === '#recettes' ? 'recipes' : window.location.hash === '#commandes' ? 'orders' : 'prices');
    readTab();
    window.addEventListener('hashchange', readTab);
    return () => window.removeEventListener('hashchange', readTab);
  }, []);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [toRemove,setToRemove]=useState<Tariff|null>(null);
  const [catalogError,setCatalogError]=useState('');
  const [catalogStatus,setCatalogStatus]=useState('');
  const removeDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=removeDialog.current;
    if(!d)return;
    if(toRemove&&!d.open)d.showModal();
    if(!toRemove&&d.open)d.close();
  },[toRemove]);
  useEffect(()=>{
    if(!catalogStatus)return;
    const t=window.setTimeout(()=>setCatalogStatus(''),5000);
    return ()=>window.clearTimeout(t);
  },[catalogStatus]);
  const [priceError, setPriceError] = useState('');
  const [fetchError, setFetchError] = useState('');
  const [orderError, setOrderError] = useState('');
  const [saved, setSaved] = useState(false);
  const [report,setReport] = useState('');
  const [editingRecipe,setEditingRecipe] = useState(false);
  const leaveDialog=useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState('');
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => setSaved(false), 8000);
    return () => window.clearTimeout(timeout);
  }, [saved]);
  const [loading, setLoading] = useState(false);
  const [fresh, setFresh] = useState(0);
  const [conflict, setConflict] = useState(false);
  const [filter, setFilter] = useState('');
  const [group, setGroup] = useState('');
  const [mode, setMode] = useState('all');
  const [orderFilter, setOrderFilter] = useState('Toutes');
  const [customer, setCustomer] = useState('');
  const sequence = useRef(0);
  const dirty = Object.keys(edits).length;
  const accept = useCallback((next: Menu, reset = false) => {
    setFetchError('');
    setFresh(Date.now());
    if (reset || !next.owner || !dirty) {
      setMenu(next);
      setEdits({});
      setConflict(false);
      return;
    }
    if (next.revision === menu?.revision) {
      setMenu(next);
    } else {
      setConflict(true);
      setMenu(prev => prev ? {...prev, orders: next.orders} : next);
    }
  }, [dirty, menu?.revision]);
  const refresh = useCallback(async (discard = false, silent = false) => {
    const token = ++sequence.current;
    if(!silent)setLoading(true);
    try {
      const data = await request();
      if (token === sequence.current) {
        accept(data, discard);
        return data;
      }
    } catch (err) {
      if (token === sequence.current) setFetchError(errorMessage(err));
    } finally {
      if (token === sequence.current) setLoading(false);
    }
  }, [accept]);
  const owner = menu?.owner;
  useEffect(()=>{
    if(!owner || saving || editingRecipe || toRemove) return;
    const update=()=>{void refresh(false,true)};
    const stop=watchPrices(update);
    // Recheck after a tab change or when an editor has just closed.
    update();
    return stop;
  },[owner,refresh,editingRecipe,saving,toRemove,tab]);
  useEffect(() => {
    if (saving || owner === false || (owner && tab !== 'orders')) return;
    const first = window.setTimeout(() => void refresh(), 0);
    const tick = owner ? window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 10000) : undefined;
    return () => {window.clearTimeout(first); window.clearInterval(tick);};
  }, [owner, tab, saving, refresh]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {e.preventDefault(); e.returnValue = '';};
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const products = menu?.owner ? menu.products : [];
  const orders = menu?.orders ?? [];
  const entries = products.map(p => recalculate(p, edits[p.id] ?? draft(p)));
  const invalid = entries.filter(entry => entry.problem).map(entry => entry.item);
  const groups = Array.from(new Set(products.map(p => p.group)));
  const shown = entries.filter(({item:p,problem}) => (!group || p.group === group) &&
    (mode === 'all' || (mode === 'manual' && (p.buyOverride !== null || p.sellOverride !== null || !!edits[p.id])) ||
      (mode === 'fixed' && (p.sellOverride !== null || !!edits[p.id])) || (mode === 'auto' && (p.sellOverride === null || !!edits[p.id])) || (mode === 'estimate' && p.quote.estimated) || (mode === 'invalid' && problem)) &&
    fold([p.name,p.group,p.quote.source].join(' ')).includes(fold(filter.trim())));
  const selected = orders.filter(o => (orderFilter === 'Toutes' || (orderFilter === 'En cours' ? active(o) : o.status === orderFilter))
    && fold(o.name + ' ' + o.number).includes(fold(customer.trim())));
  function change(p: Tariff, field: keyof Draft, value: string) {
    // Ignore a pending order refresh if a first price edit arrived meanwhile.
    ++sequence.current;
    setLoading(false);
    setSaved(false); setPriceError('');
    setEdits(previous => {
      const next = {...previous};
      const row = {...(previous[p.id] ?? draft(p)), [field]: value};
      const original = draft(p);
      if (row.buy === original.buy && row.sell === original.sell && row.step === original.step && row.unit === original.unit) delete next[p.id];
      else next[p.id] = row;
      return next;
    });
  }
  function resetEdits() {
    if (dirty && !window.confirm('Abandonner les changements de tarifs et de doses non enregistrés ?')) return;
    setPriceError(''); setSaved(false);
    if (conflict) void refresh(true);
    else setEdits({});
  }
  async function submit(id?: string, status?: Status) {
    if (!menu?.owner || saving || (!id && (invalid.length || !dirty || conflict))) return;
    ++sequence.current;
    setLoading(false); setSaving(id || 'prices');
    if (id) setOrderError(''); else {setPriceError(''); setSaved(false);}
    try {
      const next = await request(id ? {action:'status', id, status} : {
        action:'prices', revision: menu.revision, products: entries.map(({item:{id,unit,step,buyOverride,sellOverride}})=>({id,unit,step,buyOverride,sellOverride}))
      });
      accept(next, !id);
      if (!id) {
        setReport(priceReport(next,menu));setSaved(true);setMode('all');
      }
      return true;
    } catch (err) {
      if (id) setOrderError(errorMessage(err));
      else {setPriceError(errorMessage(err)); void refresh();}
    } finally {setSaving('');}
  }
  const blocked=!!(invalid.length || saving || loading || conflict);
  async function showRepriced(){
    if(blocked)return;
    if(dirty){
      if(!await submit())return;
    }else{
      const next=await refresh();
      if(!next)return;
      setReport(priceReport(next));setSaved(true);
    }
    window.location.hash='recettes';
    setTab('recipes');
    window.scrollTo(0,0);
  }
  useLayoutEffect(()=>{
    if(!dirty)return;
    leave.current=()=>{
      setTab('prices');
      const dialog=leaveDialog.current;
      if(dialog&&!dialog.open)dialog.showModal();
    };
    return ()=>{leave.current=null};
  },[dirty,leave]);
  async function saveAndReturn(){
    if(!await submit())return;
    leaveDialog.current?.close();
    leave.current=null;
    window.location.hash='carte';
  }
  const locked=!!(dirty||saving||conflict||loading);
  const affected=toRemove?menu?.bases.filter(b=>b.qty[toRemove.id]||b.qty['pain_'+toRemove.id])??[]:[];
  async function commit(change:CreateIngredient|{action:'deleteProduct';id:string}|{action:'upsertBase';base:Base}|{action:'deleteBase';id:number}){
    if(!menu?.owner||locked)throw new Error('Enregistre ou annule les modifications des tarifs avant de continuer.');
    ++sequence.current;setSaving('catalog');setPriceError('');setCatalogError('');setSaved(false);
    try{
      const next=await request({...change,revision:menu.revision});
      accept(next,true);
      if(change.action==='createProduct'){
        clearFilters();setFilter(change.name);setCatalogStatus('« '+change.name+' » ajouté aux ingrédients.');
      }
      if(change.action==='deleteProduct'){
        setCatalogStatus('« '+toRemove?.name+' » retiré de la carte.');setToRemove(null);
        clearFilters();
      }
    }catch(e){
      if(errorMessage(e).includes('La carte a changé'))await refresh();
      throw e;
    }finally{setSaving('')}
  }
  const clearFilters = () => {setFilter('');setGroup('');setMode('all');};
  return <div className={css.shell}>
    <header className={css.head}>
      <div className={css.top}>
        <div className={css.brand}>
          <svg viewBox="0 0 44 44" width="42" height="42" aria-hidden="true"><path fill="#fffcf4" d="M16 3C25-1 40 11 40 24c0 11-9 17-21 17C4 41 0 30 5 19 8 12 9 7 16 3Z"/><circle fill="#ffbe33" cx="22" cy="24" r="10"/></svg>
          <span>Le Bar à Omelettes</span>
        </div>
        <a href="#carte" className={css.return}>Carte client</a>
      </div>
    </header>
    <main className={css.main}>
      {!menu ? <section className={css.private}>
        <h1>{fetchError ? 'Chargement interrompu' : 'Chargement du menu…'}</h1>
        {fetchError && <><p role="alert">{fetchError}</p><button className={css.primary} disabled={loading} onClick={() => void refresh()}>Réessayer</button></>}
      </section> : !menu.owner ? <section className={css.private}>
        <p className={css.kicker}>Administration</p><h1>Accès privé</h1>
        <p>Seul le propriétaire du site peut modifier les tarifs et suivre les commandes.</p>
        <a href="#carte" className={css.primary}>Retour au formulaire</a>
      </section> : <>
        <div className={css.title}>
          <div><p className={css.kicker}>Administration</p><h1>{tab === 'prices' ? 'Tarifs et doses' : tab === 'recipes' ? 'Mes recettes' : 'Commandes'}</h1></div>
          <nav className={css.nav} aria-label="Gestion">
            <button aria-pressed={tab === 'prices'} onClick={() => {window.location.hash = 'tarifs'; setTab('prices')}}>Tarifs{dirty > 0 && <span>{dirty}</span>}</button>
            <button aria-pressed={tab === 'recipes'} onClick={() => {window.location.hash = 'recettes'; setTab('recipes')}}>Recettes</button>
            <button aria-pressed={tab === 'orders'} onClick={() => {window.location.hash = 'commandes'; setTab('orders')}}>Commandes<span>{orders.filter(active).length}</span></button>
          </nav>
        </div>
        {fetchError && <div className={css.warning} role="alert">{fetchError} <button disabled={!!saving || loading} onClick={() => void refresh()}>Réessayer</button></div>}
        <dialog ref={leaveDialog} className={css.removeDialog} aria-label="Tarifs en attente">
          <h2>Tarifs en attente</h2>
          <p>{priceError || (conflict ? 'Les tarifs ont changé dans un autre onglet. Vérifie tes saisies avant de continuer.' : invalid.length ? 'Corrige les valeurs signalées avant de revenir à la carte.' : 'Enregistre tes modifications pour appliquer les nouveaux prix aux recettes et au panier.')}</p>
          <div className={css.actions}>
            <button className={css.secondary} onClick={()=>leaveDialog.current?.close()}>Revoir les tarifs</button>
            {!invalid.length&&!conflict&&<button className={css.applyPrice} disabled={blocked} onClick={()=>void saveAndReturn()}>Enregistrer et revenir</button>}
          </div>
        </dialog>
        {tab==='recipes' && saved && <p role="status" className={css.calcReport}>{report}</p>}
        {tab==='recipes' && !!dirty && !blocked && <div className={css.applyPreview}>
          <span>Aperçu avec tes nouveaux tarifs. Enregistre-les pour mettre à jour la carte client.</span>
          <button className={css.primary} onClick={()=>void submit()}>Enregistrer et recalculer</button>
        </div>}
        {tab==='recipes' && !!dirty && (invalid.length>0 || conflict) && <div role="alert" className={css.warning}>Prix provisoires. Vérifie les <a href="#tarifs">tarifs en attente</a> avant de les appliquer.</div>}
        {tab==='recipes' && !!priceError && <div role="alert" className={css.warning}>{priceError}</div>}
        {tab === 'prices' ? <>
          <div className={css.rateIntro}>
            <div>
              <p>Les recettes reprennent les tarifs de chaque dose. <strong>Mon prix / dose</strong> reste prioritaire sur le calcul automatique.</p>
              <details className={css.helpDetails}>
                <summary>Comment fonctionne le prix automatique ?</summary>
                <p>Le prix conseillé est égal au coût matière × 2,5, sans arrondi. L’affichage est limité à six décimales.</p>
                <p>Pour le réactiver, efface ton prix ou touche <strong>Auto</strong>. Saisis <strong>0</strong> pour offrir la dose.</p>
                <p>Tu peux aussi saisir ton prix d’achat pour le lot indiqué. Un champ d’achat vide reprend la valeur de démonstration. Les mises à jour conservent tes prix manuels.</p>
              </details>
            </div>
            <div><button className={css.applyPrice} disabled={blocked} onClick={()=>void showRepriced()}>{dirty?'Enregistrer et voir les prix':'Recalculer les recettes'}</button>
              <button className={css.secondary} disabled={!!saving || loading} onClick={()=>{setSaved(false);void refresh()}}>{loading ? 'Lecture…' : 'Relire les tarifs locaux'}</button>
              {fresh>0 && <small aria-live="polite">Lu le {time(fresh)}</small>}
            </div>
          </div>
          {conflict && <div className={css.warning} role="alert">Les tarifs ont changé ailleurs. Copie tes modifications avant de recharger la carte. <button onClick={resetEdits}>Recharger</button></div>}
          <div className={css.ingredientsBar}>
            <h2>Ingrédients <small>({products.length})</small></h2>
            <NewIngredient commit={commit} locked={locked}/>
          </div>
          {!!dirty&&<p className={css.changeNote}>Enregistre ou annule tes changements avant d’ajouter ou de supprimer un ingrédient.</p>}
          {catalogStatus&&<p role="status" className={css.catalogNotice}>{catalogStatus}</p>}
          <dialog ref={removeDialog} className={css.removeDialog} aria-label="Supprimer un ingrédient" onCancel={e=>{e.preventDefault();if(!saving)setToRemove(null)}}>
           {toRemove&&<>
            <h2>Supprimer « {toRemove.name} » ?</h2>
            <p>Cet ingrédient disparaîtra de la carte et de ses recettes. L’historique des commandes sera conservé.</p>
            {affected.length>0&&<p><b>{affected.length} recette{affected.length>1?'s':''} à mettre à jour</b><br/>{affected.map(b=>b.name).join(', ')}</p>}
            {catalogError&&<p role="alert" className={css.inputError}>{catalogError}</p>}
            <div><button type="button" disabled={!!saving} className={css.secondary} onClick={()=>setToRemove(null)}>Annuler</button>
            <button type="button" disabled={locked} className={css.primary} onClick={()=>void commit({action:'deleteProduct',id:toRemove.id}).catch(e=>setCatalogError(errorMessage(e)))}>Supprimer</button></div>
           </>}
          </dialog>
          <div className={css.filters}>
            <input type="search" aria-label="Rechercher un ingrédient" placeholder="Ingrédient ou source" value={filter} onChange={e => setFilter(e.target.value)} />
            <select aria-label="Groupe d’ingrédients" value={group} onChange={e => setGroup(e.target.value)}><option value="">Tous les groupes</option>{groups.map(g => <option key={g} value={g}>{g}</option>)}</select>
            <select aria-label="Origine du tarif" value={mode} onChange={e=>setMode(e.target.value)}>
              <option value="all">Tous les tarifs</option><option value="fixed">Prix de vente fixés</option><option value="auto">Prix de vente auto</option><option value="manual">Tous les tarifs personnalisés</option><option value="estimate">Estimations</option><option value="invalid">À corriger</option>
            </select>
          </div>
          {!shown.length && <p className={css.empty}>Aucun ingrédient à afficher. <button onClick={clearFilters}>Tout afficher</button></p>}
          {groups.map(g => {
            const list = shown.filter(entry => entry.item.group === g);
            return list.length ? <section key={g} className={css.card}>
              <div className={css.priceGroup}>
                <h2>{g}</h2><div className={css.doseFields}><span>Quantité</span><span>Unité</span></div><span>Achat du lot</span>
                <div className={css.comparison}><span>Coût / dose</span><span>Conseillé × 2,5</span></div><span>Mon prix / dose</span>
              </div>
              {list.map(entry=><Ingredient entry={entry} key={entry.item.id} locked={locked} onRemove={p=>{setCatalogError('');setToRemove(p)}} disabled={!!saving} modified={!!edits[entry.item.id]} change={change}/>)}
            </section> : null;
          })}
          <div className={css.saveBar} data-pinned={!!(dirty || saving || priceError || saved || invalid.length)}>
            <div aria-live="polite" className={css.message}>
              {invalid.length ? <button className={css.errText} onClick={()=>{clearFilters();setMode('invalid');window.scrollTo({top:0,behavior:'smooth'})}}>À corriger — {invalid.map(p=>p.name).join(', ')}</button> :
                priceError ? <span className={css.errText}>{priceError}</span> : saved ? <span>{report} <a className={css.viewPrices} href="#recettes" onClick={()=>window.scrollTo(0,0)}>Voir les recettes</a></span> :
                  dirty ? dirty + (dirty > 1 ? ' articles modifiés' : ' article modifié') : shown.length + ' / ' + products.length + ' ingrédients'}
            </div>
            <div className={css.actions}>
              <button disabled={!dirty || !!saving || loading} className={css.secondary} onClick={resetEdits}>Annuler</button>
              <button className={css.primary} disabled={!dirty || !!saving || !!invalid.length || conflict || loading} onClick={()=>void submit()}>{saving ? 'Enregistrement…' : 'Enregistrer et recalculer'}</button>
            </div>
          </div>
        </> : tab === 'recipes' ? <RecipeBook onEditor={setEditingRecipe} bases={menu.bases} tariffs={entries.map(e=>e.item)} locked={locked} commit={commit}/> : <>
          <div className={css.sync}>
            <p>Actualisation automatique toutes les 10 s{fresh ? ' · ' + time(fresh) : ''}</p>
            <button className={css.secondary} disabled={!!saving || loading} onClick={()=>void refresh()}>{loading ? 'Actualisation…' : 'Actualiser'}</button>
          </div>
          <div className={css.filters}>
            <input type="search" placeholder="Prénom ou numéro" aria-label="Prénom ou numéro de commande" value={customer} onChange={e=>setCustomer(e.target.value)}/>
            <select aria-label="Filtrer par statut" value={orderFilter} onChange={e=>setOrderFilter(e.target.value)}>{['Toutes','En cours',...statuses].map(status => <option key={status}>{status}</option>)}</select>
          </div>
          {orderError && <p role="alert" className={css.warning}>{orderError}</p>}
          {!selected.length && <div className={css.empty}>{orders.length ? 'Aucune commande pour ces critères.' : 'Les nouvelles commandes apparaîtront ici.'}</div>}
          {selected.map(o => <article key={o.id} className={css.card}>
            <div className={css.orderHeader}>
              <div><p className={css.mini}>N° {o.number} · {time(o.created)}</p><h2>{o.name}</h2>{(o.test || o.total===null) && <span className={css.tag}>Commande test</span>}</div>
              <div className={css.orderActions}><strong>{money(o.total)}</strong>
                <select aria-label={'Statut de la commande '+o.number} value={o.status} disabled={!!saving} data-status={o.status} onChange={e=>void submit(o.id,e.target.value as Status)}>{statuses.map(status=><option key={status}>{status}</option>)}</select>
              </div>
            </div>
            {o.lines.map((line,i)=><div className={css.line} key={i}>
              <div className={css.lineTitle}><h3>{line.name}</h3><strong>{sale(line.total)}</strong></div>
              <p className={css.mini}>{[line.family,line.cook].filter(Boolean).join(' · ')}</p>
              <ul>{line.items.map((it,j)=><li key={j}>
                <span>{measure(it,it.count)}</span>
                <div><span>{it.name}</span>{it.location==='Pain' && <small>{line.bread&&it.id===line.bread?breadStyle(line.bread):line.bread?'Dans le pain':'Avec le pain'}</small>}</div>
                <span>{it.price===null ? 'Prix absent' : sale(it.count * it.price)}</span>
              </li>)}</ul>
            </div>)}
          </article>)}
        </>}
      </>}
    </main>
  </div>;
}
