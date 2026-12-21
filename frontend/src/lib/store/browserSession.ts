// Only a non-sensitive presence marker survives reload. Credentials stay in memory
// and in the server's HttpOnly cookie. Serialize rotations across same-origin tabs.
export function browserSession<T extends {token:string;_id:string}>(
  kind:'admin'|'customer', get:()=>T|null, apply:(user:T|null)=>void, ready:()=>void
){
  const marker='amatak-session-'+kind;
  let revision=0;
  let refreshing=false;
  const request=(action:string)=>fetch('/api/auth/'+action,{
    method:'POST',credentials:'include',cache:'no-store',
    headers:{'X-Amatak-Session':'1','X-Amatak-Session-Type':kind},
    signal:AbortSignal.timeout(12000),
  });
  const locked=(run:()=>Promise<void>)=>navigator.locks
    ? navigator.locks.request(marker,run) : run();
  function mark(value:boolean){
    try {
      if(value) localStorage.setItem(marker,'1');
      else localStorage.removeItem(marker);
    } catch { /* Storage disabled */ }
  }
  function clear(){
    revision++;
    mark(false);
    apply(null);
  }
  async function refresh(){
    if(refreshing) return;
    const initial=get();
    if(initial){
      try {
        const payload=initial.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
        if(JSON.parse(atob(payload)).exp*1000>Date.now()+120000) return;
      } catch { /* Revalidate with the server */ }
    } else {
      try {if(!localStorage.getItem(marker)) return} catch {return}
    }
    refreshing=true;
    const expected=revision;
    try{
      await locked(async()=>{
        if(revision!==expected) return;
        const response=await request('refresh');
        if(revision!==expected) return;
        if(response.status===401){clear();return}
        if(!response.ok) return;
        const data=await response.json();
        if(revision===expected && data.token && data._id && (!initial || data._id===initial._id))
          apply(data as T);
      });
    } catch { /* Retry on focus or next timer */ }
    finally {refreshing=false}
  }
  if(typeof window!=='undefined'){
    try {
      const old=kind==='admin'?'auth-storage':'customer-auth-storage';
      if(localStorage.getItem(old)){
        localStorage.removeItem(old);
        mark(true);
      }
    } catch { /* Storage disabled */ }
    queueMicrotask(()=>void refresh().finally(ready));
    window.setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('storage',e=>{
      if(e.key===marker && !e.newValue){revision++;apply(null)}
    });
  }
  return {
    login(user:T){revision++;mark(true);apply(user)},
    logout(){
      clear();
      void locked(async()=>{await request('logout')}).catch(()=>console.warn('Session revocation could not be confirmed'));
    },
  };
}
