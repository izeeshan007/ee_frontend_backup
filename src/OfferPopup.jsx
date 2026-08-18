
import React,{useEffect,useState} from 'react';
const KEY='ee_offer_last_shown_v3';
const DAY=24*60*60*1000;
export default function OfferPopup(){
  const [open,setOpen]=useState(false);
  const [left,setLeft]=useState(10*60);
  useEffect(()=>{
    let show=false;
    try{
      const last=Number(localStorage.getItem(KEY)||0);
      if(Date.now()-last>=DAY){localStorage.setItem(KEY,String(Date.now()));show=true;}
    }catch{show=true}
    if(show)setOpen(true);
  },[]);
  useEffect(()=>{
    if(!open)return;
    const timer=setInterval(()=>setLeft(v=>v>0?v-1:0),1000);
    return()=>clearInterval(timer);
  },[open]);
  if(!open)return null;
  const mm=String(Math.floor(left/60)).padStart(2,'0'),ss=String(left%60).padStart(2,'0');
  const activate=()=>{try{window.EE?.activateOfferAndGoCart?.();window.eeNavigatePage?.('cart');}catch{}setOpen(false)};
  return <div className="ee-offer-overlay" onClick={()=>setOpen(false)}><div className="ee-offer-modal"><button className="ee-offer-close" onClick={()=>setOpen(false)}>×</button><div className="ee-offer-pill">⚠ WAIT! DON’T LEAVE YET</div><h2>BUY 3, PAY FOR <span>2</span></h2><p>Add any 3 fragrances to your cart — the lowest-priced perfume is free.</p><div className="ee-coupon"><small>Offer code</small><strong>BUY3@2</strong><span>Choose any 3 perfumes and the lowest-priced one is removed from the payable total.</span></div><div className="ee-count"><b>⏱ OFFER WINDOW</b><div><strong>{mm}</strong><em>:</em><strong>{ss}</strong></div><small>MINS&nbsp;&nbsp;&nbsp;&nbsp;SECS</small></div><button className="ee-offer-cta" onClick={activate}>🛍 GRAB THE OFFER NOW</button></div></div>;
}
