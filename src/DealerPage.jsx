import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Building2,ChevronLeft,ChevronRight,FileDown,LogOut,Search,ShieldCheck,Store} from 'lucide-react';

const TOKEN_KEY='ee_dealer_token_v1';
const money=value=>`₹${Math.round(Number(value||0)).toLocaleString('en-IN')}`;
const pdfMoney=value=>`Rs. ${Math.round(Number(value||0)).toLocaleString('en-IN')}`;
const PERFUME_SIZES=[
  {value:8,unit:'ml',priceMultiplier:.278557114228},{value:20,unit:'ml',priceMultiplier:.6993987},{value:30,unit:'ml',priceMultiplier:1},{value:50,unit:'ml',priceMultiplier:1.4008},{value:100,unit:'ml',priceMultiplier:2.4028},
  {value:30,unit:'ml Gift',priceMultiplier:1.2},{value:50,unit:'ml Gift',priceMultiplier:1.601},{value:100,unit:'ml Gift',priceMultiplier:2.6032}
];
const ATTAR_SIZES=[{value:3,unit:'ml',priceMultiplier:1},{value:6,unit:'ml',priceMultiplier:1.85},{value:8,unit:'ml',priceMultiplier:2.3},{value:12,unit:'ml',priceMultiplier:3.2}];
const productType=product=>String(product?.type||product?.category||'Perfume').toLowerCase().includes('attar')?'Attar':'Perfume';
const sizeKey=size=>`${Number(size?.value||0)}ml${String(size?.unit||'').toLowerCase().includes('gift')?'gift':''}`;
const factorKey=size=>String(size?.unit||'').toLowerCase().includes('gift')?`gift${Number(size.value)}`:`ml${Number(size.value)}`;
const sizeLabel=size=>`${size.value} ${size.unit}`;
function getSizes(product){
  const canonical=productType(product)==='Attar'?ATTAR_SIZES:PERFUME_SIZES;
  const supplied=Array.isArray(product?.sizes)?product.sizes:[];
  const suppliedByKey=new Map(supplied.map(size=>[sizeKey(size),size]));
  const merged=canonical.map(size=>({...size,...(suppliedByKey.get(sizeKey(size))||{})}));
  const canonicalKeys=new Set(canonical.map(sizeKey));
  return[...merged,...supplied.filter(size=>!canonicalKeys.has(sizeKey(size)))];
}
function imageUrl(name){
  if(!name)return'/products/placeholder.webp';
  if(String(name).startsWith('http'))return name;
  return`/products/${String(name).split('/').pop().replace(/\.(png|jpe?g)$/i,'.webp')}`;
}
function perfumeVariantIndex(size){
  const map={'8ml':1,'20ml':2,'30ml':3,'50ml':4,'100ml':5,'30mlgift':6,'50mlgift':7,'100mlgift':8};
  return map[sizeKey(size)]??0;
}
function variantSources(product,size,sizeIndex){
  const images=Array.isArray(product?.images)&&product.images.length?product.images:[product?.image].filter(Boolean);
  const first=images[0]||product?.image;
  if(productType(product)==='Attar')return[...new Set([images[sizeIndex],images[0],first].filter(Boolean).map(imageUrl))];
  const index=perfumeVariantIndex(size),exact=images[index];
  if(!first)return[imageUrl(`common${index}.webp`),'/products/placeholder.webp'];
  const raw=String(first),dot=raw.lastIndexOf('.'),base=(dot<0?raw:raw.slice(0,dot)).replace(/\(\d+\)$/,''),ext=dot<0?'.webp':raw.slice(dot);
  const candidates=[exact,index===6?first:null,`${base}${Number(size.value)}${ext}`,index?`${base}(${index})${ext}`:null,index?`common${index}.webp`:null,first];
  return[...new Set(candidates.filter(Boolean).map(imageUrl))];
}
function VariantImage({sources,alt}){
  const[index,setIndex]=useState(0);
  useEffect(()=>setIndex(0),[sources.join('|')]);
  return <img loading="lazy" src={sources[index]||'/products/placeholder.webp'} alt={alt} onError={()=>setIndex(current=>Math.min(current+1,sources.length-1))}/>;
}

function VariantCarousel({product,prices,activeIndex,setActiveIndex,cardIndex}){
  const rootRef=useRef(null),[paused,setPaused]=useState(false),[visible,setVisible]=useState(true);
  useEffect(()=>{
    if(!rootRef.current||!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'120px'});
    observer.observe(rootRef.current);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(paused||!visible||prices.length<2)return;
    const delay=3300+(cardIndex%5)*240;
    const timer=setInterval(()=>setActiveIndex(current=>(current+1)%prices.length),delay);
    return()=>clearInterval(timer);
  },[paused,visible,prices.length,cardIndex,setActiveIndex]);
  useEffect(()=>{if(activeIndex>=prices.length)setActiveIndex(0);},[activeIndex,prices.length,setActiveIndex]);
  const current=prices[activeIndex]||prices[0];
  const move=direction=>setActiveIndex(index=>(index+direction+prices.length)%prices.length);
  if(!current)return null;
  return <div ref={rootRef} className="dealer-card-carousel" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)} onFocusCapture={()=>setPaused(true)} onBlurCapture={()=>setPaused(false)}>
    <VariantImage sources={variantSources(product,current,activeIndex)} alt={`${product.name} ${sizeLabel(current)}`}/>
    <span className="dealer-type-overlay">{productType(product)}</span><span className="dealer-size-overlay">{sizeLabel(current)}</span>
    {prices.length>1&&<><button type="button" className="dealer-carousel-arrow previous" aria-label={`Previous size of ${product.name}`} onClick={()=>move(-1)}><ChevronLeft/></button><button type="button" className="dealer-carousel-arrow next" aria-label={`Next size of ${product.name}`} onClick={()=>move(1)}><ChevronRight/></button></>}
    <div className="dealer-carousel-position" aria-live="polite"><b>{activeIndex+1}</b><span>/</span>{prices.length}</div>
    <div className="dealer-carousel-dots" aria-hidden="true">{prices.map((row,index)=><i className={index===activeIndex?'active':''} key={`dot-${sizeKey(row)}-${index}`}/>)}</div>
  </div>;
}

function loadCatalogueImage(sources){
  return new Promise(resolve=>{
    const candidates=[...sources];
    const attempt=()=>{
      const src=candidates.shift();
      if(!src){resolve(null);return;}
      const image=new Image();
      image.crossOrigin='anonymous';
      image.onload=()=>{
        try{
          const width=420,height=300,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
          canvas.width=width;canvas.height=height;
          const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
          const drawWidth=image.naturalWidth*scale,drawHeight=image.naturalHeight*scale;
          ctx.fillStyle='#f1efe7';ctx.fillRect(0,0,width,height);
          ctx.drawImage(image,(width-drawWidth)/2,(height-drawHeight)/2,drawWidth,drawHeight);
          resolve(canvas.toDataURL('image/jpeg',.82));
        }catch{attempt();}
      };
      image.onerror=attempt;image.src=src;
    };
    attempt();
  });
}

async function exportDealerCatalogue(products,dealer,setStatus){
  const JsPDF=window.jspdf?.jsPDF;
  if(!JsPDF)throw new Error('PDF tools are still loading. Please try again in a moment.');
  if(!products.length)throw new Error('No products match the current filters.');
  const doc=new JsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true});
  const imageCache=new Map();
  for(let productIndex=0;productIndex<products.length;productIndex+=1){
    const product=products[productIndex];
    if(productIndex)doc.addPage('a4','landscape');
    setStatus(`Preparing ${productIndex+1} of ${products.length}: ${product.name}`);
    const sizes=getSizes(product);
    const rows=sizes.map(size=>{const website=Math.round(Number(product.price||0)*Number(size.priceMultiplier||1));const factor=Number(dealer.priceFactors?.[factorKey(size)]??dealer.priceFactor??1);return{...size,website,dealer:Math.round(website*factor)};});
    doc.setFillColor(9,16,10);doc.rect(0,0,297,22,'F');
    doc.setTextColor(232,198,75);doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('ETERNAL ESSENCE  /  PRIVATE TRADE COLLECTION',14,9);
    doc.setTextColor(255,255,255);doc.setFontSize(15);doc.text(String(product.name||'Fragrance').toUpperCase(),14,17);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(`${productType(product)}  •  ${product.gender||'Unisex'}  •  ${product.season||'All Season'}  •  ${dealer.displayName}`,283,15,{align:'right'});
    const columns=4,tileWidth=64,tileHeight=44,gap=4,startX=14,startY=28;
    for(let index=0;index<rows.length;index+=1){
      const row=rows[index],sources=variantSources(product,row,index),cacheKey=sources.join('|');
      let data=imageCache.get(cacheKey);
      if(data===undefined){data=await loadCatalogueImage(sources);imageCache.set(cacheKey,data);}
      const x=startX+(index%columns)*(tileWidth+gap),y=startY+Math.floor(index/columns)*(tileHeight+10);
      doc.setDrawColor(220,214,197);doc.setFillColor(245,243,236);doc.rect(x,y,tileWidth,tileHeight,'FD');
      if(data)doc.addImage(data,'JPEG',x,y,tileWidth,tileHeight,undefined,'FAST');
      doc.setFillColor(9,16,10);doc.rect(x,y+tileHeight-7,tileWidth,7,'F');doc.setTextColor(238,202,75);doc.setFontSize(7);doc.setFont('helvetica','bold');doc.text(sizeLabel(row).toUpperCase(),x+3,y+tileHeight-2.4);
      doc.setTextColor(255,255,255);doc.text(`${pdfMoney(row.website)}  /  ${pdfMoney(row.dealer)}`,x+tileWidth-3,y+tileHeight-2.4,{align:'right'});
    }
    const tableY=startY+Math.ceil(rows.length/columns)*(tileHeight+10)+2;
    if(typeof doc.autoTable==='function')doc.autoTable({startY:tableY,margin:{left:14,right:14},head:[['Size','Website selling price','Dealer price']],body:rows.map(row=>[sizeLabel(row),pdfMoney(row.website),pdfMoney(row.dealer)]),theme:'grid',styles:{fontSize:7,cellPadding:2.3,textColor:[34,38,34]},headStyles:{fillColor:[12,19,13],textColor:[232,198,75],fontStyle:'bold'},alternateRowStyles:{fillColor:[248,246,240]},columnStyles:{0:{cellWidth:70},1:{halign:'right'},2:{halign:'right',fontStyle:'bold',textColor:[137,99,6]}}});
    doc.setTextColor(100,100,95);doc.setFont('helvetica','normal');doc.setFontSize(6.5);doc.text(`Generated ${new Date().toLocaleString('en-IN')}  •  Confidential dealer pricing  •  Page ${productIndex+1} of ${products.length}`,14,204);
  }
  doc.setProperties({title:`${dealer.displayName} - Eternal Essence Trade Catalogue`,subject:'Filtered dealer price catalogue',author:'Eternal Essence'});
  const suffix=new Date().toISOString().slice(0,10);
  doc.save(`eternal-essence-dealer-catalogue-${suffix}.pdf`);
}
function useProducts(ready){
  const[products,setProducts]=useState([]);
  useEffect(()=>{const sync=()=>setProducts(window.EE?.getProducts?.()||[]);sync();const timer=setInterval(sync,500);return()=>clearInterval(timer);},[ready]);
  return products;
}

function RateCard({product,priceFactors,fallbackFactor,cardIndex}){
  const[activeIndex,setActiveIndex]=useState(0);
  const sizes=getSizes(product);
  const prices=sizes.map(size=>{const website=Math.round(Number(product.price||0)*Number(size.priceMultiplier||1));const factor=Number(priceFactors?.[factorKey(size)]??fallbackFactor??1);return{...size,website,dealer:Math.round(website*factor)};});
  const lead=prices[activeIndex]||prices[0];
  return <article className="dealer-product-card">
    <VariantCarousel product={product} prices={prices} activeIndex={activeIndex} setActiveIndex={setActiveIndex} cardIndex={cardIndex}/>
    <div className="dealer-product-copy"><small>{product.family||'Signature fragrance'}</small><h3>{product.name}</h3>
      <div className="dealer-product-meta"><span>{product.gender||'Unisex'}</span><span>{product.season||'All Season'}</span><span>{product.time||'Day/Night'}</span></div>
      <p>{product.description||product.inspiredBy||'Eternal Essence fragrance profile.'}</p>
      <div className="dealer-lead-rate"><div><span>Website price</span><del>{money(lead.website)}</del></div><div><span>Your dealer rate</span><strong>{money(lead.dealer)}</strong></div><em>{sizeLabel(lead)}</em></div>
      <details><summary>View all regular &amp; gift size rates</summary><div className="dealer-size-table"><div className="head"><b>SIZE</b><b>WEBSITE</b><b>DEALER</b></div>{prices.map((row,index)=><div key={`${sizeKey(row)}-${index}`}><span>{sizeLabel(row)}</span><del>{money(row.website)}</del><strong>{money(row.dealer)}</strong></div>)}</div></details>
    </div>
  </article>;
}

export default function DealerPage({backendBase,legacyReady}){
  const[token,setToken]=useState(()=>sessionStorage.getItem(TOKEN_KEY)||'');
  const[dealer,setDealer]=useState(null),[loading,setLoading]=useState(!!token),[error,setError]=useState('');
  const[dealerId,setDealerId]=useState(''),[password,setPassword]=useState('');
  const[query,setQuery]=useState(''),[type,setType]=useState('all'),[gender,setGender]=useState('all');
  const[pdfBusy,setPdfBusy]=useState(false),[pdfStatus,setPdfStatus]=useState('');
  const products=useProducts(legacyReady);
  const request=async(path,options={})=>{const response=await fetch(`${backendBase}${path}`,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...(options.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error(data.error||'Request failed.'),{status:response.status});return data;};
  useEffect(()=>{if(!token){setLoading(false);setDealer(null);return;}let active=true;setLoading(true);request('/api/dealer/session').then(data=>{if(active){setDealer(data.dealer);setError('');}}).catch(err=>{if(active){if(err.status===401){sessionStorage.removeItem(TOKEN_KEY);setToken('');}setError(err.message);}}).finally(()=>active&&setLoading(false));return()=>{active=false};},[token]);
  const login=async event=>{event.preventDefault();setLoading(true);setError('');try{const response=await fetch(`${backendBase}/api/dealer/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dealerId,password})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Sign in failed.');sessionStorage.setItem(TOKEN_KEY,data.token);setPassword('');setDealer(data.dealer);setToken(data.token);}catch(err){setError(err.message);}finally{setLoading(false);}};
  const logout=()=>{sessionStorage.removeItem(TOKEN_KEY);setToken('');setDealer(null);setPassword('');};
  const downloadPdf=async()=>{setPdfBusy(true);setPdfStatus('Preparing filtered catalogue…');setError('');try{await exportDealerCatalogue(filtered,dealer,setPdfStatus);setPdfStatus('PDF downloaded successfully.');}catch(err){setError(err.message);setPdfStatus('');}finally{setPdfBusy(false);}};
  const filtered=useMemo(()=>products.filter(product=>{const haystack=`${product.name||''} ${product.family||''} ${product.inspiredBy||''} ${product.gender||''} ${product.season||''} ${(product.accords||[]).join?.(' ')||product.accords||''}`.toLowerCase();return(!query||haystack.includes(query.toLowerCase()))&&(type==='all'||productType(product)===type)&&(gender==='all'||product.gender===gender);}),[products,query,type,gender]);
  if(loading&&!dealer)return <div className="dealer-loading"><div className="spinner"/><p>Securing your dealer portal…</p></div>;
  if(!dealer)return <main className="dealer-login-page"><a href="/" className="dealer-home-link">← Return to Eternal Essence</a><section className="dealer-login-card"><div className="dealer-login-mark"><ShieldCheck/><span>AUTHORISED TRADE ACCESS</span></div><h1>Dealer Portal</h1><p>Sign in with the dealer ID and password issued by Eternal Essence.</p><form onSubmit={login}><label>Dealer ID<input value={dealerId} onChange={event=>setDealerId(event.target.value)} autoComplete="username" required/></label><label>Password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} autoComplete="current-password" required/></label>{error&&<div className="dealer-error">{error}</div>}<button disabled={loading}>{loading?'SIGNING IN…':'OPEN TRADE COLLECTION'}</button></form><small>Credentials are unique to each authorised dealer. Do not share them.</small></section></main>;
  return <main className="dealer-portal"><header className="dealer-header"><a href="/" className="dealer-brand"><img src="/products/ee.webp" alt=""/><span><b>ETERNAL ESSENCE</b><small>TRADE COLLECTION</small></span></a><div className="dealer-identity"><span><Building2/> {dealer.displayName}</span><button onClick={logout}><LogOut/> Sign out</button></div></header>
    <section className="dealer-hero dealer-hero-private"><div><span><Store/> AUTHORISED DEALER RATE PORTAL</span><h1>Your complete trade collection,<br/>priced for every size.</h1><p>Every regular and premium gift variant is shown with its current website price and your private dealer rate.</p></div></section>
    <section className="dealer-controls"><label><Search/><input placeholder="Search name, gender, season or accord" value={query} onChange={event=>setQuery(event.target.value)}/></label><select value={type} onChange={event=>setType(event.target.value)}><option value="all">All products</option><option value="Perfume">Perfumes</option><option value="Attar">Attars</option></select><select value={gender} onChange={event=>setGender(event.target.value)}><option value="all">All genders</option><option value="Male">For Him</option><option value="Female">For Her</option><option value="Unisex">Unisex</option></select><button type="button" className="dealer-pdf-button" onClick={downloadPdf} disabled={pdfBusy}><FileDown/>{pdfBusy?'BUILDING PDF…':'DOWNLOAD PDF'}</button><b>{filtered.length} PRODUCTS</b></section>
    {pdfStatus&&<div className={`dealer-pdf-status ${pdfBusy?'busy':'success'}`}>{pdfStatus}</div>}
    {error&&<div className="dealer-inline-error">{error}</div>}
    <section className="dealer-grid">{filtered.map((product,index)=><RateCard key={`${product._id||product.id||product.name}-${index}`} product={product} priceFactors={dealer.priceFactors} fallbackFactor={dealer.priceFactor} cardIndex={index}/>)}</section>
    {!products.length&&<div className="dealer-empty">The fragrance catalogue is loading…</div>}
    <footer className="dealer-footer"><ShieldCheck/><span>Confidential dealer pricing · Rates follow current website selling prices and update when catalogue prices change.</span></footer>
  </main>;
}
