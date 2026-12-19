'use client';

import {useId, useRef, useState, type FormEvent} from 'react';
import {Plus, X} from 'lucide-react';
import {productGroups, units, dh} from '../model';
import css from './NewIngredient.module.css';

export type CreateIngredient = {
  action: 'createProduct';
  name: string;
  group: string;
  unit: string;
  step: number;
  lotSize: number;
  lotPrice: number;
  sellOverride: number | null;
};

const blank = {
  name: '', group: String(productGroups[0] ?? ''), unit: 'g',
  lotSize: '', lotPrice: '', step: '', sellOverride: ''
};
type Field = keyof typeof blank;
type Amount = 'lotSize' | 'lotPrice' | 'step' | 'sellOverride';

function parseAmount(raw: string, max: number, sale = false) {
  const text = raw.trim().replace(',', '.');
  const pattern = sale ? /^(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/ : /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;
  const value = Number(text);
  return pattern.test(text) && value >= (sale ? 0 : 0.01) && value <= max ? value : null;
}

export default function NewIngredient({locked,commit}: {
  locked: boolean;
  commit: (change: CreateIngredient) => Promise<void>;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState(blank);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const changed = (Object.keys(blank) as Field[]).some(key => form[key] !== blank[key]);

  const name = form.name.trim();
  const lotSize = parseAmount(form.lotSize, 1000000);
  const lotPrice = parseAmount(form.lotPrice, 99999);
  const step = parseAmount(form.step, 5000);
  const sellOverride = parseAmount(form.sellOverride, 9999.99, true);
  const manual = form.sellOverride.trim() !== '';
  const cost = lotSize && lotPrice && step ? lotPrice * step / lotSize : null;
  const suggested = cost === null ? null : cost * 2.5;
  const applied = manual ? sellOverride : suggested;
  const errors: Partial<Record<Field, string>> = {};
  if (!name || name.length > 50) errors.name = 'Indique un nom de 1 à 50 caractères.';
  if (!form.group) errors.group = 'Choisis une catégorie.';
  if (step === null) errors.step = 'De 0,01 à 5 000, avec 2 décimales maximum.';
  if (lotSize === null) errors.lotSize = 'De 0,01 à 1 000 000, avec 2 décimales maximum.';
  if (lotPrice === null) errors.lotPrice = 'De 0,01 à 99 999 DH, avec 2 décimales maximum.';
  if (manual && sellOverride === null) errors.sellOverride = 'De 0 à 9 999,99 DH, avec 6 décimales maximum.';

  function open() {
    if (locked || saving) return;
    setForm(blank);
    setSubmitted(false);
    setError('');
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
  }

  function cancel() {
    if (saving) return;
    if (!changed || window.confirm('Abandonner la création de cet ingrédient ?')) dialog.current?.close();
  }

  function change(key: Field, value: string) {
    setError('');
    setForm(previous => ({...previous, [key]: value}));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || locked) return;
    setSubmitted(true);
    const first = Object.keys(errors)[0];
    if (first || step === null || lotSize === null || lotPrice === null) {
      const invalid = event.currentTarget.elements.namedItem(first);
      if (invalid instanceof HTMLElement) invalid.focus();
      return;
    }
    setSaving(true);
    setError('');
    try {
      await commit({action: 'createProduct', name, group: form.group, step, unit: form.unit, lotPrice, lotSize, sellOverride});
      dialog.current?.close();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Enregistrement impossible. Réessaie dans un instant.');
    } finally {
      setSaving(false);
    }
  }

  function inputProps(key: Field) {
    const invalid = submitted && !!errors[key];
    return {
      name: key, value: form[key], 'aria-invalid': invalid, disabled: saving,
      'aria-describedby': invalid ? id+'-'+key+'-error' : undefined,
      onChange: (event: {target: {value: string}}) => change(key, event.target.value)
    };
  }

  function fieldError(key: Field) {
    return submitted && errors[key] && <span className={css.error} id={id+'-'+key+'-error'}>{errors[key]}</span>;
  }

  function amount(key: Amount, label: string, placeholder: string) {
    return <label>
      <span>{label}</span>
      <input type="text" autoComplete="off" inputMode="decimal" placeholder={placeholder}
        required={key !== 'sellOverride'} {...inputProps(key)} />
      {fieldError(key)}
    </label>;
  }

  return <>
    <button className={css.launch} type="button" disabled={locked} onClick={open}
      aria-haspopup="dialog" aria-controls={id}>
      <Plus size={18} aria-hidden="true" /> Ajouter un ingrédient
    </button>
    <dialog ref={dialog} className={css.modal} id={id} aria-labelledby={id+'-title'}
      onCancel={e=>{e.preventDefault();cancel()}}
      onClick={e=>{if (e.target === dialog.current) cancel()}}>
      <form noValidate onSubmit={save} className={css.form}>
        <div className={css.header}>
          <h2 id={id+'-title'}>Ajouter un ingrédient</h2>
          <button type="button" disabled={saving} className={css.close} onClick={cancel} aria-label="Fermer"><X size={21} aria-hidden="true"/></button>
        </div>
        <div className={css.fields}>
          <label className={css.full}>
            <span>Nom de l’ingrédient</span>
            <input type="text" autoComplete="off" required maxLength={50} placeholder="Ex. Feta" {...inputProps('name')}/>
            {fieldError('name')}
          </label>
          <label>
            <span>Catégorie</span>
            <select {...inputProps('group')}>{productGroups.map(group => <option key={group}>{group}</option>)}</select>
            {fieldError('group')}
          </label>
          <label>
            <span>Unité du lot et de la dose</span>
            <select {...inputProps('unit')}>{units.map(unit => <option key={unit}>{unit}</option>)}</select>
          </label>
          {amount('lotSize', 'Quantité du lot ('+form.unit+')', form.unit==='g' || form.unit==='ml' ? 'Ex. 1000' : 'Ex. 12')}
          {amount('lotPrice', 'Prix d’achat du lot (DH)', 'Ex. 120')}
          <p className={css.full}>Le prix d’achat est saisi manuellement. Cet ingrédient n’a pas de référence web pour l’actualisation des prix.</p>
          {amount('step', 'Quantité par dose ('+form.unit+')', form.unit==='g' || form.unit==='ml' ? 'Ex. 10' : 'Ex. 1')}
          {amount('sellOverride', 'Mon prix / dose (DH)', 'Automatique')}
          <p className={css.full}>Laisse le prix de vente vide pour appliquer le prix conseillé. Saisis <strong>0</strong> pour offrir la dose.</p>
          <div className={css.prices} aria-live="polite" aria-atomic="true">
            <div><span>Coût par dose</span><b>{cost === null ? '—' : dh(cost)}</b></div>
            <div><span>Prix conseillé × 2,5</span><b>{suggested === null ? '—' : dh(suggested)}</b></div>
            <div><span>Vente par dose</span><b>{applied === null ? '—' : applied === 0 ? 'Offert' : dh(applied)}</b></div>
          </div>
        </div>
        <div className={css.footer}>
          {error && <p role="alert" className={css.error}>{error}</p>}
          {submitted && Object.keys(errors).length > 0 && <p role="alert" className={css.error}>Vérifie les champs signalés.</p>}
          <div className={css.actions}>
            <button type="button" disabled={saving} className={css.cancel} onClick={cancel}>Annuler</button>
            <button type="submit" disabled={saving || locked} className={css.submit}>{saving ? 'Ajout en cours…' : 'Ajouter à la carte'}</button>
          </div>
        </div>
      </form>
    </dialog>
  </>;
}
