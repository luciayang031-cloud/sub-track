import {useEffect, useState} from 'react';
import {endpoint, fallback, parseRates} from './billing';

const key = 'subtrack.fx.ecb.v1';
export function useRates() {
  const [quote,setQuote] = useState({date:'',rates:fallback});
  const [status,setStatus] = useState('更新中');
  const [revision,reload] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    let pending = false;
    let lastDate = '';
    try {
      const cached = parseRates(JSON.parse(localStorage.getItem(key) || 'null'));
      lastDate = cached.date;
      setQuote(cached);
    } catch { /* Cache is optional. */ }
    async function refresh(){
      if (pending) return;
      pending=true;
      setStatus('更新中');
      for(const url of ['/api/rates',endpoint]){
        if(controller.signal.aborted) return;
        try {
          const res = await fetch(url,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6500)])});
          if(!res.ok) continue;
          const data = await res.json();
          const next = parseRates(data);
          if(controller.signal.aborted) return;
          if(next.date<lastDate) continue;
          lastDate=next.date;
          setQuote(next);
          setStatus('已更新');
          try {localStorage.setItem(key,JSON.stringify(data))} catch { /* Keep in memory. */ }
          pending=false;
          return;
        } catch { /* Retry directly if proxy fails. */ }
      }
      if(!controller.signal.aborted) setStatus('更新失败');
      pending=false;
    }
    refresh();
    const timer=window.setInterval(refresh,3600000);
    return ()=>{controller.abort();window.clearInterval(timer)};
  },[revision]);
  return {...quote,status,refresh:()=>reload(n=>n+1)};
}
