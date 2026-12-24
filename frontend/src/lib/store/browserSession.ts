// Only a non-sensitive presence marker survives reload. Credentials stay in memory
// and in the server's HttpOnly cookie. Serialize rotations across same-origin tabs.
export function browserSession<T extends {token:string;_id:string}>(
  kind:'admin'|'customer',
  get:()=>T|null,
  apply:(user:T|null)=>void,
  ready:()=>void,
  getScope?:()=>string|null
){
  const scoped = kind === 'customer';
  const currentScope = () => scoped ? (getScope?.() || null) : null;
  const markerFor = (scope:string|null) =>
    scope ? `amatak-session-${kind}-${scope}` : `amatak-session-${kind}`;
  const marker = () => markerFor(currentScope());
  let revision=0;
  let refreshing: symbol | null = null;
  const request=(action:string, scope:string|null)=>fetch('/api/auth/'+action,{
    method:'POST',credentials:'include',cache:'no-store',
    headers:{
      'X-Amatak-Session':'1',
      'X-Amatak-Session-Type':kind,
      ...(scope ? {'X-Amatak-Store-Id':scope} : {}),
    },
    signal:AbortSignal.timeout(12000),
  });
  const locked=(lockName:string, run:()=>Promise<void>)=>navigator.locks
    ? navigator.locks.request(lockName,run) : run();
  function mark(value:boolean, scope=currentScope()){
    if (scoped && !scope) return;
    try {
      if(value) localStorage.setItem(markerFor(scope),'1');
      else localStorage.removeItem(markerFor(scope));
    } catch { /* Storage disabled */ }
  }
  function clear(scope=currentScope()){
    revision++;
    mark(false, scope);
    apply(null);
  }
  async function refresh(){
    if(refreshing) return;
    const scope=currentScope();
    // Customer sessions are strictly scoped to a store. Do not restore a global session.
    if (scoped && !scope) return;
    const initial=get();
    if(initial){
      try {
        const payload=initial.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
        if(JSON.parse(atob(payload)).exp*1000>Date.now()+120000) return;
      } catch { /* Revalidate with the server */ }
    } else {
      try {if(!localStorage.getItem(markerFor(scope))) return} catch {return}
    }
    const attempt = Symbol(); refreshing = attempt;
    const expected=revision;
    try{
      await locked(markerFor(scope), async()=>{
        if(revision!==expected || currentScope()!==scope) return;
        const response=await request('refresh', scope);
        if(revision!==expected || currentScope()!==scope) return;
        if(response.status===401){clear(scope);return}
        if(!response.ok) return;
        const data=await response.json();
        if(revision===expected && currentScope()===scope && data.token && data._id &&
           (!initial || data._id===initial._id) &&
           (!scope || data.storeId===scope))
          apply(data as T);
      });
    } catch { /* Retry on focus or next timer */ }
    finally {if (refreshing === attempt) refreshing = null}
  }
  if(typeof window!=='undefined'){
    try {
      const old=kind==='admin'?'auth-storage':'customer-auth-storage';
      if(localStorage.getItem(old)){
        localStorage.removeItem(old);
        if (!scoped) mark(true, null);
      }
      if (scoped) localStorage.removeItem('amatak-session-customer');
    } catch { /* Storage disabled */ }
    queueMicrotask(()=>void refresh().finally(ready));
    window.setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('storage',e=>{
      if(e.key===marker() && !e.newValue){revision++;apply(null)}
    });
  }
  return {
    login(user:T){
      const scope=currentScope();
      revision++;
      mark(true, scope);
      apply(user);
    },
    logout(){
      const scope=currentScope();
      clear(scope);
      if (scoped && !scope) return;
      void locked(markerFor(scope), async()=>{await request('logout', scope)}).catch(()=>console.warn('Session revocation could not be confirmed'));
    },
    async setScope(){
      revision++;
      refreshing=null;
      apply(null);
      await refresh();
    },
  };
}

