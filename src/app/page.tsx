'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { todayIndex, validDate, daysUntil, label, renewed, active, annual, forecast, type Plan, currencies, type Currency, yuan } from './billing';

const DAY = 86400000;
const money = (n:number) => '¥'+n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const color = (i:number)=>['#32755f','#9280c6','#d88a43','#5687ba','#b96872'][i%5];

type BillingCycle = 'monthly' | 'yearly';
import {useRates} from './useRates';
import {Brand} from './Brand';
const symbols = {CNY:'¥',USD:'$',EUR:'€',JPY:'JP¥',KRW:'₩',HKD:'HK$'};
const original = (p:Subscription)=>symbols[p.currency]+p.price.toLocaleString('zh-CN',{minimumFractionDigits:2});

type Subscription = {
  id: number;
  name: string;
  price: number;
  currency: Currency;
  cycle: BillingCycle;
  category: string;
  nextBillingDate: string;
  note?: string;
  anchorDay?: number;
  status?: Plan['status'];
};

type NewSubscriptionForm = Omit<Subscription, 'id'>;
type LegacySubscription = Partial<Subscription> & {
  id?: number | string;
  price?: number | string;
};

const initialSubscriptions: Subscription[] = [
  { id: 1, name: 'Spotify', price: 15, currency: 'USD', cycle: 'monthly', category: '影音', nextBillingDate: '2026-04-28', note: '' },
  { id: 2, name: 'Notion Plus', price: 96, currency: 'USD', cycle: 'yearly', category: '生产力', nextBillingDate: '2026-11-05', note: '' },
  { id: 3, name: 'iCloud+', price: 21, currency: 'CNY', cycle: 'monthly', category: '存储', nextBillingDate: '2026-04-21', note: '' },
];

const emptyForm: NewSubscriptionForm = { name: '', price: 0, currency: 'CNY', cycle: 'monthly', category: '', nextBillingDate: '', note: '' };
const STORAGE_KEY = 'subtrack.subscriptions';
function normalizeSubscription(item: LegacySubscription, index: number): Subscription | null {
  if (!item || typeof item !== 'object') return null;

  const rawName = typeof item.name === 'string' ? item.name.trim() : '';
  const rawPrice =
    typeof item.price === 'number'
      ? item.price
      : typeof item.price === 'string'
        ? Number(item.price)
        : NaN;
  const rawDate = typeof item.nextBillingDate === 'string' ? item.nextBillingDate : '';
  const cycle: BillingCycle = item.cycle === 'yearly' ? 'yearly' : 'monthly';
  const currency = item.currency ?? 'CNY';
  if (!currencies.includes(currency)) return null;
  const category = typeof item.category === 'string' && item.category.trim() ? item.category.trim() : '其他';
  const note = typeof item.note === 'string' ? item.note.trim() : '';

  if (!rawName || !Number.isFinite(rawPrice) || rawPrice <= 0 || !validDate(rawDate)) return null;

  const parsedId =
    typeof item.id === 'number'
      ? item.id
      : typeof item.id === 'string' && Number.isFinite(Number(item.id))
        ? Number(item.id)
        : Date.now() + index;

  return {
    id: parsedId,
    ...(item.status==='paused'||item.status==='cancelled'||item.status==='active'?{status:item.status}:{}),
    name: rawName,
    price: rawPrice,
    currency,
    cycle,
    category,
    nextBillingDate: rawDate,
    anchorDay: item.anchorDay && Number.isInteger(item.anchorDay) && item.anchorDay > 0 && item.anchorDay <= 31 ? item.anchorDay : undefined,
    note,
  };
}

export default function Page() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState<NewSubscriptionForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [hasLoadedFromStorage, setHasLoadedFromStorage] = useState(false);
  const [undo, setUndo] = useState<{before: Subscription; after: string} | null>(null);
  const [storageError, setStorageError] = useState('');
  const [demo, setDemo] = useState(false);
  const [search, setSearch] = useState('');
  const [todayTimestamp, setTodayTimestamp] = useState<number | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        const today = todayIndex();
        setSubscriptions(initialSubscriptions.map((item, i) => ({
          ...item, nextBillingDate: new Date(today + [3, 12, -1][i] * 86400000).toISOString().slice(0, 10),
        })));
        setDemo(true);
      } else {
        const data: unknown = JSON.parse(raw);
        if (!Array.isArray(data)) throw new Error();
        const restored = data.map((item, i) => normalizeSubscription(item, i));
        if (new Set(restored.map(p=>p?.id)).size!==restored.length || restored.some(item => !item)) throw new Error();
        setSubscriptions(restored as Subscription[]);
      }
      setHasLoadedFromStorage(true);
    } catch {
      setStorageError('无法读取本机记录，原数据已保留。请检查浏览器存储后刷新。');
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedFromStorage || demo) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(subscriptions));
      setStorageError('');
    } catch {
      setStorageError('未能保存，请先导出备份再离开。');
    }
  }, [hasLoadedFromStorage, subscriptions, demo]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      setHasLoadedFromStorage(false);
      setStorageError('其他标签页已更新账单，请刷新以使用最新记录。');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    function refreshDate() { setTodayTimestamp(todayIndex()); }
    refreshDate();
    const timer = window.setInterval(refreshDate, 60000);
    window.addEventListener('focus', refreshDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshDate);
    };
  }, []);

  const deleteSubscription = (id: number) => {
    if (!window.confirm('删除这条订阅记录？这不会取消实际订阅。')) return;
    setUndo(null);
    setSubscriptions((current) => current.filter((item) => item.id !== id));
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setShowAddForm(true);
  };

  const openEditModal = (subscription: Subscription) => {
    setEditingId(subscription.id);
    setFormData({
      name: subscription.name,
      price: subscription.price,
      currency: subscription.currency,
      cycle: subscription.cycle,
      category: subscription.category,
      nextBillingDate: subscription.nextBillingDate,
      note: subscription.note ?? '',
    });
    setShowAddForm(true);
  };

  const confirmRenewal = (item: Subscription) => {
    const next = renewed(item, todayIndex());
    if (!window.confirm(`确认「${item.name}」已续费至今？下次扣费日将更新为 ${next.nextBillingDate}。仅修改记录，不会发起付款。`)) return;
    setSubscriptions(current => current.map(row => row.id === item.id ? next : row));
    setUndo({ before: item, after: next.nextBillingDate });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { name, category, nextBillingDate, cycle, price, currency, note } = formData;
    if (!name.trim() || !category.trim() || !validDate(nextBillingDate) || price <= 0) return;
    setUndo(null);
    if (editingId !== null) {
      setSubscriptions((current) =>
        current.map((item) =>
          item.id === editingId
            ? { ...item, anchorDay: item.nextBillingDate === nextBillingDate && item.cycle === cycle ? item.anchorDay : undefined, name: name.trim(), category: category.trim(), nextBillingDate, cycle, price, currency, note: note?.trim() ?? '' }
            : item
        )
      );
    } else {
      const newSub: Subscription = {
        id: Date.now(),
        name: name.trim(),
        category: category.trim(),
        nextBillingDate,
        cycle,
        price,
        currency,
        note: note?.trim() ?? '',
      };
      setSubscriptions((current) => demo ? [newSub] : [newSub, ...current]);
      if (demo) setSkip([]);
      setDemo(false);
      setSearch('');
      setTab('全部');
    }
    setFormData(emptyForm);
    setEditingId(null);
    setShowAddForm(false);
  };

  const exportSubscriptions = () => {
    const payload = JSON.stringify(subscriptions, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    anchor.href = url;
    anchor.download = `subtrack-backup-${timestamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const fx = useRates();
  const {rates} = fx;
  const [unit,setUnit] = useState<Currency>('USD');
  const scaleFor = (c:Currency)=>c==='JPY'?100:c==='KRW'?1000:1;
  const [offset,setOffset] = useState(0);
  const [focusDay,setFocusDay] = useState<number|null>(null);
  const [skip,setSkip] = useState<number[]>([]);
  const [tab,setTab] = useState('全部');
  const [sim,setSim] = useState(false);
  if (todayTimestamp === null) return <main className="shell">正在读取订阅…</main>;
  const today = todayTimestamp;
  const now = new Date(today);
  const month = (delta:number) => Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+delta,1);
  const first = month(offset);
  const end = month(offset+1);
  const date = new Date(first);
  const plans = subscriptions.filter(active);
  const cost = (items:Subscription[]) => items.reduce((sum,p)=>sum+annual(p,rates),0);
  const total = cost(plans);
  const savings = cost(plans.filter(p=>skip.includes(p.id)));
  const due = plans.filter(p=>Date.parse(p.nextBillingDate)<today);
  const events = forecast(plans,today,first,end,rates);
  const sum = (list:typeof events)=>list.reduce((s,e)=>s+e.amount,0);
  const week = forecast(plans,today,today,today+7*DAY,rates);
  const selected = events.filter(e=>focusDay===null || e.day===focusDay);
  const groups = new Map<string,number>();
  plans.forEach(p=>groups.set(p.category,(groups.get(p.category)||0)+annual(p,rates)));
  const months = Array.from({length:6},(_,i)=>({
    label:(new Date(month(i)).getUTCMonth()+1)+'月',
    value:sum(forecast(plans,today,month(i),month(i+1),rates))
  }));
  const peak=Math.max(...months.map(m=>m.value));
  const breakdown=Array.from(groups).sort((a,b)=>b[1]-a[1]);
  let cursor=0;
  const slices=breakdown.map(([,value],i)=>{
    const start=cursor;
    cursor+=value/total*100;
    return color(i)+' '+start+'% '+cursor+'%';
  });
  const title = (p:Subscription)=>p.status==='paused'?'已暂停':p.status==='cancelled'?'已取消': '进行中';
  const rows = subscriptions.filter(p=>(tab==='全部'||title(p)===tab)&&p.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>Number(active(b))-Number(active(a))||a.nextBillingDate.localeCompare(b.nextBillingDate));
  function change(p:Subscription,status:NonNullable<Subscription['status']>) {
    if(!window.confirm('将「'+p.name+'」标记为'+title({...p,status})+'？仅更新本机记录，不会更改平台订阅。'))return;
    setSubscriptions(prev=>prev.map(x=>x.id===p.id?{...x,status}:x));
    setSkip(prev=>prev.filter(id=>id!==p.id));
    setTab('全部');
    setUndo(null);
  }
  return (
    <main className="shell">
      <nav><div className="logo"><span>↻</span>SubTrack <small>订迹</small></div>
        <div className="actions"><button onClick={exportSubscriptions} disabled={!hasLoadedFromStorage}>导出 JSON</button>
        <button className="primary" disabled={!hasLoadedFromStorage} onClick={openAddModal} aria-label="新增订阅">＋ 新增订阅</button></div>
      </nav>
      {storageError && <p role="alert">{storageError}</p>}
      {demo && <p className="notice">示例模式 · 可试用所有功能，修改不保存。新增首条订阅后自动清除示例。</p>}
      <header><div><small>OVERVIEW　/　{todayTimestamp && new Date(today).toISOString().slice(0,10)}</small><h1>订阅总览</h1></div>
      <button className="accent" aria-expanded={sim} onClick={()=>setSim(!sim)}>{sim?'收起模拟':'节省模拟 ↗'}</button></header>
      <div className="fx">
        <label>参考汇率 <select aria-label="查看外币汇率" value={unit} onChange={e=>setUnit(e.target.value as Currency)}>
          {currencies.filter(c=>c!=='CNY').map(c=><option key={c} value={c}>{scaleFor(c)} {c}</option>)}
        </select> ≈ <b>¥{(rates[unit]*scaleFor(unit)).toFixed(4)}</b></label>
        <span aria-live="polite">{fx.date?'ECB · '+fx.date:'暂用内置估算'} · {fx.status}{fx.date&&fx.status==='更新失败'?'，使用缓存':''}</span>
        <button onClick={fx.refresh} disabled={fx.status==='更新中'}>↻ 刷新</button>
      </div>
      <div className="summary">
        <section className="hero"><span>未来 7 天预计扣费</span><strong>{money(sum(week))}</strong><small>含今天 · 共 {week.length} 笔</small></section>
        <section>月均成本<strong>{money(total/12)}</strong><small>年付按 12 个月分摊</small></section>
        <section>年度成本<strong>{money(total)}</strong><small>{plans.length} 项进行中 · 按当前价格折算</small></section>
      </div>
      {sim && <section className="simulate">
        <div className="bar"><h2>如果停止续订…</h2><button onClick={()=>setSkip([])}>重置</button></div>
        <p>勾选想停掉的服务，按全年不再续订估算。不会修改账单或取消服务。</p>
        <div className="choices">{plans.length?plans.map(p=><label key={p.id}><input type="checkbox" checked={skip.includes(p.id)} onChange={()=>setSkip(prev=>prev.includes(p.id)?prev.filter(i=>i!==p.id):[...prev,p.id])}/>{p.name} · {money(annual(p,rates))}/年</label>):'暂无进行中的订阅'}</div>
        <div aria-live="polite">每年可省 <b>{money(savings)}</b>　降低 {total?(100*savings/total).toFixed(1):0}%　调整后每年 {money(total-savings)}</div>
      </section>}
      {due.length>0 && <a className="warning" href="#list" onClick={()=>{setTab('全部');setSearch('')}}>{due.length} 项扣费日已过，待核对。已计入成本，暂不计入扣费预测。　去核对 ↓</a>}
      <div className="panel">
        <section>
          <div className="bar"><h2>扣费日历</h2><div className="switcher">
            <button disabled={!offset} aria-label="上个月" onClick={()=>{setFocusDay(null);setOffset(offset-1)}}>‹</button>
            <button title="回到本月" onClick={()=>{setOffset(0);setFocusDay(null)}}>{date.getUTCFullYear()} 年 {date.getUTCMonth()+1} 月</button>
            <button disabled={offset>=12} aria-label="下个月" onClick={()=>{setFocusDay(null);setOffset(offset+1)}}>›</button>
          </div></div>
          <div className="calendar">{Array.from('一二三四五六日').map(w=><small key={w}>{w}</small>)}
            {Array.from({length:(end-first)/DAY},(_,i)=>{
              const day = first+i*DAY;
              const on = events.filter(e=>e.day===day);
              return <button key={day} style={i?{}:{gridColumnStart:(date.getUTCDay()+6)%7+1}} disabled={day<today}
                aria-label={i+1+'日，'+on.length+'笔预计扣费'} aria-pressed={focusDay===day} aria-current={day===today?'date':undefined}
                className={on.length?'charge':''} onClick={()=>setFocusDay(day===focusDay?null:day)}>
                {i+1}{on.length>0 && <em>{on.length} 笔</em>}</button>
            })}
          </div>
        </section>
        <section className="agenda">
          <div className="bar"><h2>{focusDay!==null?new Date(focusDay).getUTCDate()+' 日':offset?'全月':'本月剩余'}预计扣费</h2>
          {focusDay!==null && <button onClick={()=>setFocusDay(null)}>全部日期</button>}</div>
          <strong>{money(sum(selected))}</strong>
          {selected.map(({plan,amount,day})=><div className="entry" key={plan.id}><small>{new Date(day).getUTCDate()} 日</small><span>{plan.name}{plan.currency!=='CNY'&&<small>{original(plan)}</small>}</span><b>{money(amount)}</b></div>)}
          {!selected.length && <p>这段时间没有预计扣费。</p>}
          <p>按下次扣费日和续订周期推算，不含已过去的日期。年付在到期日一次计入。</p>
        </section>
      </div>
      <div className="insights">
        <section>
          <h2>月均成本构成</h2>
          {total>0?<div className="split">
            <div className="ring" style={{background:'conic-gradient('+slices.join(',')+')'}}>
              <div><small>月均支出</small><b>{money(total/12)}</b></div>
            </div>
            <div className="keylist">{breakdown.map(([name,value],i)=><div key={name}>
              <i style={{background:color(i)}}/><span>{name}</span><b>{money(value/12)}</b><small>{Math.round(value/total*100)}%</small>
            </div>)}</div>
          </div>:<p>添加进行中的订阅后查看分类。</p>}
        </section>
        <section className="outlook">
          <div className="bar"><h2>未来六个月扣费</h2><small>合计 {money(months.reduce((a,m)=>a+m.value,0))}</small></div>
          <div className="chart">{months.map(({label,value},i)=><button key={label} aria-pressed={offset===i}
            onClick={()=>{setOffset(i);setFocusDay(null);document.querySelector('.panel')?.scrollIntoView({block:'nearest'})}}>
            <b title={money(value)}>{value>=10000?(value/10000).toFixed(1)+'万':money(value).replace(/\.00$/,'')}</b>
            <i style={{height:peak?Math.max(value?3:0,100*value/peak):0}}/>
            <span>{label}</span></button>)}</div>
          <p>本月仅含剩余扣费，年付按到期日计入。点月份查看日历。</p>
        </section>
      </div>
      <section id="list">
        <div className="bar"><h2>我的订阅</h2><input type="search" aria-label="搜索订阅名称" placeholder="搜索订阅名称" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <div className="filters">{['全部','进行中','已暂停','已取消'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t}</button>)}</div>
        <fieldset disabled={!hasLoadedFromStorage}>
        {rows.map((p,i)=>{
          const left=daysUntil(p.nextBillingDate,today);
          const state=active(p)?label(left)||'还有 '+left+' 天':title(p);
          return <article key={p.id}>
            <div className="identity"><Brand name={p.name} color={color(i)}/><div><b>{p.name}</b><small>{p.category}</small></div></div>
            <div><b>{original(p)}</b> / {p.cycle==='monthly'?'月':'年'}{p.currency!=='CNY'&&<small>≈ {money(yuan(p,rates))}</small>}<small>{active(p)?'':'原定 '}{p.nextBillingDate}</small></div>
            <span className={active(p)&&left<=3?'hot':''}>{state}</span>
            <div className="controls">
              {active(p)&&left<=0 && <button className="accent" onClick={()=>confirmRenewal(p)}>确认已续费</button>}
              <details onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}
                onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.open=false}}>
                <summary aria-label={p.name+' 更多操作'}>···</summary>
                <div onClick={e=>{const menu=e.currentTarget.closest('details');if(menu)menu.open=false}}>
              <button onClick={()=>openEditModal(p)}>编辑</button>
              {active(p)?<button onClick={()=>change(p,'paused')}>暂停</button>:<button onClick={()=>change(p,'active')}>恢复</button>}
              {p.status!=='cancelled' && <button onClick={()=>change(p,'cancelled')}>标记取消</button>}
              <button onClick={()=>deleteSubscription(p.id)}>删除</button></div></details>
            </div>
            {p.note && <p className="memo">{p.note}</p>}
          </article>
        })}
        </fieldset>
        {!rows.length && <p>{search||tab!=='全部'?'没有匹配的订阅':'新增订阅，记录第一笔开支。'}</p>}
      </section>
      <footer><b>↻ SubTrack · 订迹</b><span>账单仅保存在此浏览器 · 汇率由 Frankfurter 提供，仅供估算</span><button onClick={exportSubscriptions} disabled={!hasLoadedFromStorage}>导出备份 ↓</button></footer>
      {showAddForm && hasLoadedFromStorage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 backdrop-blur-sm">
          <div className="max-h-[90dvh] overflow-y-auto w-full max-w-md rounded-2xl border border-white/40 bg-white/80 p-6 shadow-xl backdrop-blur-xl transition-all duration-300">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{editingId !== null ? '编辑订阅' : '新增订阅'}</h2>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setEditingId(null);
                  setFormData(emptyForm);
                }}
                className="text-sm text-[#777777] transition-all duration-300 hover:text-[#202020]"
              >
                关闭
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleSubmit}>
              <input
                required
                value={formData.name}
                onChange={(event) => setFormData((current) => ({ ...current, name: event.target.value }))}
                placeholder="订阅名称"
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              />
              <input
                required
                type="number"
                min={0.01}
                step="0.01"
                value={formData.price || ''}
                onChange={(event) => setFormData((current) => ({ ...current, price: Number(event.target.value) || 0 }))}
                placeholder="每期金额"
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              />
              <select
                value={formData.currency}
                onChange={(event) => setFormData((current) => ({ ...current, currency: event.target.value as Currency }))}
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              >
                {currencies.map(c=><option value={c} key={c}>{symbols[c]} {c}</option>)}
              </select>
              {formData.currency!=='CNY' && <div className="preview" aria-live="polite">每期约 {money(yuan(formData,rates))} · {fx.date||'内置估算'} {fx.status==='更新失败'&&fx.date?'缓存':''}</div>}
              <select
                value={formData.cycle}
                onChange={(event) => setFormData((current) => ({ ...current, cycle: event.target.value as BillingCycle }))}
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              >
                <option value="monthly">月付</option>
                <option value="yearly">年付</option>
              </select>
              <input
                required
                value={formData.category}
                onChange={(event) => setFormData((current) => ({ ...current, category: event.target.value }))}
                placeholder="分类"
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              />
              <label className="block text-sm">下次扣费日<input
                required
                type="date" min="1000-01-01" max="9999-12-31" aria-label="下次扣费日"
                value={formData.nextBillingDate}
                onChange={(event) => setFormData((current) => ({ ...current, nextBillingDate: event.target.value }))}
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              />
              </label><input
                value={formData.note ?? ''}
                onChange={(event) => setFormData((current) => ({ ...current, note: event.target.value }))}
                placeholder="备注（选填）"
                title="例如：为了整理相册，7天后需取消"
                className="h-10 w-full rounded-md border border-[#e8e8e8] px-3 text-sm outline-none transition-all duration-300 focus:border-[#d4d4d4]"
              />
              <p className="-mt-1 text-[11px] text-[#8a949f]">例如：为了整理相册，7天后需取消</p>

              <button
                type="submit"
                className="mt-2 h-10 w-full rounded-md border border-[#e5e5e5] bg-[#151515] text-sm font-medium text-white transition-all duration-300 hover:opacity-90"
              >
                {editingId !== null ? '保存修改' : '添加订阅'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {undo && hasLoadedFromStorage && <div role="status" className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-[#203448] px-4 py-3 text-sm text-white shadow-lg">
        <span className="min-w-0 break-words">{undo.before.name} 下次扣费日已更新为 {undo.after}</span>
        <button className="shrink-0 underline" onClick={() => {
          setSubscriptions(rows => rows.map(row => row.id === undo.before.id ? undo.before : row));
          setUndo(null);
        }}>撤销</button>
        <button aria-label="关闭提示" onClick={() => setUndo(null)}>×</button>
      </div>}
    </main>
  );
}
