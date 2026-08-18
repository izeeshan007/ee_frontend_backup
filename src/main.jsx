
import React,{useEffect,useRef,useState,useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import ProductPage from './ProductPage';
import JournalPage from './JournalPage';
import OfferPopup from './OfferPopup';
import HomeEnhancements from './HomeEnhancements';
import './app.css';

function backendUrl(){
  return import.meta.env.VITE_BACKEND_BASE_URL ||
    ((location.hostname==='localhost'||location.hostname==='127.0.0.1')
      ? 'http://localhost:5000'
      : 'https://eternal-essence-backend.onrender.com');
}
function slugify(value){
  return String(value||'').trim().toLowerCase()
    .replace(/&/g,' and ')
    .replace(/[^a-z0-9]+/g,'_')
    .replace(/^_+|_+$/g,'');
}
function categorySlug(product){
  return String(product?.type||product?.category||'perfume').toLowerCase().includes('attar') ? 'attars' : 'perfumes';
}
function productSlug(product){
  const base=slugify(product?.name||'product');
  return categorySlug(product)==='attars' ? `${base}_attar` : base;
}
function productPath(product){
  return `/products/${categorySlug(product)}/${productSlug(product)}`;
}
function journalPath(slug){return `/journal/${slug}`;}
function pagePath(page, hash=''){
  const routes={home:'/', collection:'/collections', 'custom-set':'/custom-set','perfume-card':'/perfume-card','about':'/about','contact':'/contact','cart':'/cart','orders':'/orders','account':'/account','profile':'/profile'};
  if(page==='home' && hash) return `/?${hash}`;
  return routes[page] || '/';
}

function LegacyShell({active,page,onReady,productOnly=false,collectionOnly=false}){
  const ref=useRef(null); const hooked=useRef(false);
  useEffect(()=>{
    let cancelled=false;
    async function mount(){
      if(!ref.current) return;
      try{
        const r=await fetch('/legacy/legacy-body.html');
        const markup=await r.text();
        if(cancelled)return;
        ref.current.innerHTML=markup;
        // The deployed logo asset is case-sensitive (`EE.webp`). Normalize the
        // two legacy header/footer references before the old scripts render.
        ref.current.querySelectorAll('img[src="/products/ee.webp"]').forEach(img=>{img.src='/products/EE.webp';});
        const home=document.getElementById('page-home');
        if(home && !document.getElementById('ee-home-react-mount')){
          const mount=document.createElement('div');
          mount.id='ee-home-react-mount';
          const filterBar=document.getElementById('filter-bar');
          if(filterBar) home.insertBefore(mount,filterBar);
          else home.appendChild(mount);
        }
        window.__EE_CONFIG__={BACKEND_BASE_URL:backendUrl()};
        window.__EE_IMAGE_BASE__='/products/';
        window.__EE_CARD_BASE__='/card/';
        const add=(src)=>new Promise((resolve,reject)=>{
          const s=document.createElement('script'); s.src=src; s.async=false; s.onload=resolve; s.onerror=reject; document.body.appendChild(s);
        });
        try{
          await add('https://checkout.razorpay.com/v1/checkout.js');
          await add('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
          await add('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
          await add('/legacy/assets/js/index.496a4899fd.js');
          await add('/legacy/assets/js/index.75993714cf.js');
          await add('/legacy/assets/js/index.3563c0bc19.js');
        }catch(e){console.error('Legacy asset load failed',e)}
        if(!window.EE){
          await new Promise(resolve=>{
            const done=()=>{window.removeEventListener('ee:ready',done);resolve()};
            window.addEventListener('ee:ready',done,{once:true});
            setTimeout(done,8000);
          });
        }
        if(cancelled)return;
        // Bridge old page switching into clean React paths.
        const legacySwitch=window.switchPage;
        if(legacySwitch && !hooked.current){
          let preserveInitialRoute=productOnly||collectionOnly;
          const wrapped=function(pageId){
            const hash=location.hash||'';
            legacySwitch(pageId);
            const query=(pageId==='home' && hash.startsWith('#home?')) ? hash.slice('#home?'.length) : '';
            // Preserve a direct product URL only for the first legacy
            // home-shell mount; every later navigation must update the route.
            if(!(preserveInitialRoute && pageId==='home')){
              const p=pagePath(pageId,query);
              history.replaceState({},'',p);
              window.dispatchEvent(new CustomEvent('ee:route',{detail:{path:p}}));
            }
            preserveInitialRoute=false;
          };
          window.switchPage=wrapped;
          window.eeNavigatePage=(pageId)=>wrapped(pageId);
          hooked.current=true;
        }
        try{ window.switchPage?.(page||'home'); }catch{}
        if((page||'home')==='home' && !collectionOnly && !new URLSearchParams(location.search).get('collection')){
          document.getElementById('filter-bar')?.classList.add('ee-catalog-hidden');
          document.getElementById('collection-section')?.classList.add('ee-catalog-hidden');
        }
        try{
          const cat=initialCategory();
          if(cat && (page==='home' || collectionOnly)) window.setCategory?.(cat,true);
          if(collectionOnly){
            const state=collectionStateFromLocation();
            window.setCategory?.(state.kind,true);
            const gender=document.getElementById('gender-filter');
            const search=document.getElementById('search-input');
            if(gender)gender.value=state.gender||'';
            if(search)search.value=state.search||'';
            window.applyFilters?.();
          }
        }catch{}
        // Intercept legacy hash links so /cart, /about etc are real routes.
        if(!hooked.current || !ref.current.dataset.eeNavBound){
          document.addEventListener('click',(ev)=>{
            const a=ev.target.closest?.('a[href^="#"]');
            if(!a) return;
            const href=a.getAttribute('href')||'';
            const key=href.slice(1).split('?')[0];
            if(['home','custom-set','perfume-card','about','contact','cart','orders','account','profile'].includes(key)){
              ev.preventDefault();
              window.eeNavigatePage?.(key);
            }
          },true);
          ref.current.dataset.eeNavBound='1';
        }
        window.eeNavigateToProduct=(id)=>{
          const p=window.EE?.findProduct?.(id);
          if(p){ window.scrollTo(0,0); history.pushState({},'',productPath(p)); window.dispatchEvent(new CustomEvent('ee:route',{detail:{path:location.pathname}})); }
        };
        // Product cards in the legacy grid still called the old modal directly.
        // Route them through React so size images, the scent panel and page layout apply.
        if(window.openModal && !window.__eeProductModalBridge){
          window.openModal=(productOrId)=>{
            const product=typeof productOrId==='object' ? productOrId : window.EE?.findProduct?.(productOrId);
            if(product) window.eeNavigateToProduct(product.id||product._id);
          };
          window.__eeProductModalBridge=true;
        }
        // Legacy collection links use pushState, so make their filter update immediate.
        const legacyCategory=window.goToCategory;
        if(legacyCategory && !window.__eeCategoryBridge){
          window.goToCategory=(category)=>{const state={gender:document.getElementById('gender-filter')?.value||'',search:document.getElementById('search-input')?.value||''};history.pushState({},'',collectionPath(category,state));document.getElementById('filter-bar')?.classList.remove('ee-catalog-hidden');document.getElementById('collection-section')?.classList.remove('ee-catalog-hidden');window.setCategory?.(category,true); window.applyFilters?.(); window.scrollTo(0,0); window.dispatchEvent(new CustomEvent('ee:route',{detail:{path:location.pathname+location.search}}));};
          window.__eeCategoryBridge=true;
        }
        window.eeNavigateCollection=(category='all')=>{
          const normalized=String(category||'all').toLowerCase().includes('attar')?'Attar':String(category||'all').toLowerCase().includes('perfume')?'Perfume':'all';
          history.pushState({},'',collectionPath(normalized,{}));
          document.getElementById('filter-bar')?.classList.remove('ee-catalog-hidden');
          document.getElementById('collection-section')?.classList.remove('ee-catalog-hidden');
          window.setCategory?.(normalized,true); window.applyFilters?.(); window.scrollTo(0,0);
          window.dispatchEvent(new CustomEvent('ee:route',{detail:{path:location.pathname+location.search}}));
        };
        const profileButton=document.getElementById('nav-profile-btn');
        if(profileButton&&!profileButton.dataset.eeProfileBound){
          profileButton.addEventListener('click',ev=>{ev.preventDefault();ev.stopImmediatePropagation();window.eeNavigatePage?.('profile');},true);
          profileButton.dataset.eeProfileBound='1';
        }
        window.eeNavigateToJournal=(slug)=>{const path=journalPath(slug);history.pushState({},'',path);window.scrollTo(0,0);window.dispatchEvent(new CustomEvent('ee:route',{detail:{path}}));};
        window.eeProductPath=(id)=>{const p=window.EE?.findProduct?.(id); return p?productPath(p):'/';};
        onReady?.();
      }catch(e){console.error('Legacy shell boot failed',e); onReady?.()}
    }
    mount();
    return()=>{cancelled=true};
  },[]);

  useEffect(()=>{
    if(active && window.switchPage){
      try{ window.switchPage(page||'home'); }catch{}
      window.scrollTo(0,0);
    }
  },[active,page]);
  return <div ref={ref} className={`${active?'ee-legacy-root':'ee-legacy-root ee-hidden'}${productOnly?' ee-product-shell':''}${collectionOnly?' ee-collection-shell':''}`}/>;
}

function productFromRoute(path){
  const m=path.match(/^\/products\/(perfumes|attars)\/([^/]+)\/?$/i);
  if(m) return {category:m[1].toLowerCase(),slug:decodeURIComponent(m[2])};
  const old=path.match(/^\/product\/([^/]+)\/?$/i);
  if(old) return {legacyId:decodeURIComponent(old[1])};
  return null;
}
function journalFromRoute(path){const m=path.match(/^\/journal\/([^/]+)\/?$/i);return m?decodeURIComponent(m[1]):null;}
function pageFromLocation(){
  const path=location.pathname;
  const map={'/cart':'cart','/orders':'orders','/account':'account','/profile':'profile','/about':'about','/contact':'contact','/custom-set':'custom-set','/perfume-card':'perfume-card'};
  if(path==='/collection') return 'collection';
  if(/^\/collections(?:\/|$)/i.test(path)) return 'collection';
  if(map[path]) return map[path];
  const hash=(location.hash||'').replace(/^#/,'').split('?')[0];
  return ['cart','orders','account','profile','about','contact','custom-set','perfume-card','collection'].includes(hash)?hash:'home';
}
function initialCategory(){
  const q=new URLSearchParams(location.search).get('cat');
  if(q)return q;
  const h=location.hash||'';
  return h.startsWith('#home?')?new URLSearchParams(h.slice('#home?'.length)).get('cat'):'';
}
function collectionStateFromLocation(){
  const parts=location.pathname.split('/').filter(Boolean).map(v=>decodeURIComponent(v).toLowerCase());
  const kind=parts[1]==='attar'?'Attar':parts[1]==='perfume'?'Perfume':'all';
  const facet=parts[2]||'';
  const state={gender:'',search:''};
  if(facet==='for-him')state.gender='Male';
  else if(facet==='for-her')state.gender='Female';
  else if(facet==='unisex')state.gender='Unisex';
  else if(facet==='fresh-attars')state.search='fresh';
  else if(facet==='woody-oud')state.search='oud';
  else if(facet==='sweet-musky')state.search='musk';
  return {...state,kind};
}
function collectionPath(category='all',state={}){
  const kind=String(category||state.kind||'all').toLowerCase().includes('attar')?'attar':String(category||state.kind||'').toLowerCase().includes('perfume')?'perfume':'';
  if(!kind)return '/collections';
  if(state.gender)return `/collections/${kind}/${state.gender==='Male'?'for-him':state.gender==='Female'?'for-her':'unisex'}`;
  if(state.search)return `/collections/${kind}/${String(state.search).includes('oud')?'woody-oud':String(state.search).includes('musk')?'sweet-musky':'fresh-attars'}`;
  return `/collections/${kind}`;
}

function findProductByRoute(route){
  const list=window.EE?.getProducts?.()||[];
  if(route?.legacyId){
    return list.find(p=>String(p.id||p._id).replace(/^db_/,'')===String(route.legacyId).replace(/^db_/,''));
  }
  if(!route) return null;
  const toSlug=v=>slugify(v);
  return list.find(p=>{
    const cat=categorySlug(p);
    const slug=productSlug(p);
    return cat===route.category && slug===route.slug;
  })||null;
}

function App(){
  const [path,setPath]=useState(location.pathname+location.search);
  const [legacyReady,setLegacyReady]=useState(false);
  const sync=()=>setPath(location.pathname+location.search);
  useEffect(()=>{
    const onPop=sync; const onRoute=sync; const onHash=sync;
    window.addEventListener('popstate',onPop); window.addEventListener('hashchange',onHash); window.addEventListener('ee:route',onRoute);
    return()=>{window.removeEventListener('popstate',onPop);window.removeEventListener('hashchange',onHash);window.removeEventListener('ee:route',onRoute)};
  },[]);
  const route=productFromRoute(path);
  const journalSlug=journalFromRoute(path);
  const product=route ? findProductByRoute(route) : null;
  const isProduct=!!route;
  const isJournal=!!journalSlug;
  const page=pageFromLocation();
  const isCollection=page==='collection' && !isProduct;

  // Once legacy data is ready, refresh product resolution so direct links work.
  useEffect(()=>{ if(legacyReady) setPath(location.pathname+location.search); },[legacyReady]);

  const handleLegacyReady=useCallback(()=>setLegacyReady(true),[]);
  const navigateHome=()=>{
    history.pushState({},'', '/');
    setPath('/');
    window.dispatchEvent(new CustomEvent('ee:route',{detail:{path:'/'}}));
  };
  return <>
    <LegacyShell active page={isProduct||isJournal?'home':(isCollection?'home':page)} collectionOnly={isCollection} productOnly={isProduct||isJournal} onReady={handleLegacyReady}/>
    {!isProduct && !isJournal && !isCollection && legacyReady && document.getElementById('ee-home-react-mount') &&
      createPortal(<HomeEnhancements/>,document.getElementById('ee-home-react-mount'))}
    {isProduct && (legacyReady ? <ProductPage product={product} route={route} onBack={navigateHome}/> : <div className="ee-loading"><div className="spinner"></div><p>Loading fragrance…</p></div>)}
    {isJournal && (legacyReady ? <JournalPage slug={journalSlug} onBack={navigateHome}/> : <div className="ee-loading"><div className="spinner"></div><p>Loading journal...</p></div>)}
    <OfferPopup/>
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
