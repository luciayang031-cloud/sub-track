import {catalog} from '../../brands';

async function icons(country:keyof typeof catalog) {
  const entries=Object.entries(catalog[country]);
  const ids=entries.map(([,id])=>id).join(',');
  const res=await fetch('https://itunes.apple.com/lookup?country='+country+'&id='+ids,{
    next:{revalidate:86400},signal:AbortSignal.timeout(5500)
  });
  if(!res.ok) throw Error('App Store lookup failed');
  const {results}=await res.json();
  const urls:Record<string,string>={};
  for(const item of results){
    const match=entries.find(([,id])=>id===item.trackId);
    const src=item.artworkUrl100;
    if(match && typeof src==='string' && /^https:\/\/[a-z0-9-]+\.mzstatic\.com\//i.test(src)) urls[match[0]]=src;
  }
  return urls;
}

export async function GET(){
  const lists=await Promise.allSettled([icons('us'),icons('cn')]);
  const data=Object.assign({},...lists.map(r=>r.status==='fulfilled'?r.value:{}));
  return Response.json(data,{headers:{'Cache-Control':lists.every(r=>r.status==='fulfilled')?'public, max-age=3600, s-maxage=86400':'no-store'}});
}
