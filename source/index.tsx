import {createRoot} from 'react-dom/client';
import {useEffect,useState,useRef} from 'react';
import Client from './app/page';
import Admin from './app/admin/page';
import {clearDemo,isLocal} from './app/demo';
import './app/globals.css';
import './sandbox.css';

// Direct links without fragments also work in messaging apps and in-app browsers.
const link = new URL(window.location.href);
const section = link.searchParams.get('admin');
if(section && ['tarifs','recettes','commandes'].includes(section)){
 if(!link.hash) link.hash=section;
 link.searchParams.delete('admin');
 try{window.history.replaceState(window.history.state,'',link.href)}
 catch{if(!window.location.hash) window.location.hash=section}
}
function management(){return ['#tarifs','#recettes','#commandes'].includes(window.location.hash)}
function App(){
 const [admin,setAdmin]=useState(management);
 const leave=useRef<null|(()=>void)>(null);
 useEffect(()=>{
 const changed=()=>{
  if(!management() && leave.current){
   // Keep the admin mounted while the user decides whether to save.
   location.replace('#tarifs');
   leave.current();
   return;
  }
  setAdmin(management());window.scrollTo(0,0)
 };
 window.addEventListener('hashchange',changed);
 return ()=>window.removeEventListener('hashchange',changed)
 },[]);
 return <>
 <div className="demo-ribbon">
 <div><b>Démo</b> <span>{isLocal()?'Données locales':'Session temporaire'}<em> · Aucune commande réelle</em></span></div>
 <div><a href={admin?'#carte':'#tarifs'}>{admin?'Carte':'Gestion'}</a>
 <button type="button" onClick={()=>{if(confirm('Effacer uniquement tes commandes, recettes et réglages de démonstration sur cet appareil ?')){clearDemo();location.reload()}}}>Effacer les essais</button></div>
 </div>
 <div hidden={admin}>{!admin&&<style>__CLIENT_CSS__</style>}<Client/></div>
 {admin&&<Admin leave={leave}/>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>)
