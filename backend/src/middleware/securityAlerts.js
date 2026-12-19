import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';

const counters = new Map();
export function monitorSecurity(req,res,next) {
  res.once('finish',()=>{
    const status = res.statusCode;
    const admin = req.path === '/api/auth/superadmin-login' || req.originalUrl.split('?')[0] === '/api/auth/superadmin-login';
    const event = status >= 500 ? 'server_error' : status === 429 ? 'rate_limit' :
      admin && status >= 400 ? 'admin_login_denied' : status === 401 || status === 403 ? 'access_denied' : null;
    if (!event) return;
    const now = Date.now();
    let row = counters.get(event);
    if (!row || now-row.start >= 300000) {
      row={start:now,count:0};
      counters.set(event,row);
    }
    row.count++;
    const threshold={server_error:3,rate_limit:1,admin_login_denied:3,access_denied:20}[event];
    if (row.count !== threshold) return;
    const message = JSON.stringify({event,windowSeconds:300,count:row.count,requestId:req.requestId});
    console.warn(message);
    if (process.platform === 'win32') {
      execFile('powershell.exe',['-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('../../scripts/notify.ps1',import.meta.url))],
        {windowsHide:true,timeout:10000,env:{...process.env,AMATAK_EVENT:message}},
        err=>{if(err)console.warn('Windows notification unavailable')});
    }
    if (process.env.SECURITY_ALERT_CHAT_ID && process.env.TELEGRAM_BOT_TOKEN) {
      fetch('https://api.telegram.org/bot'+process.env.TELEGRAM_BOT_TOKEN+'/sendMessage',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(6000),
        body:JSON.stringify({chat_id:process.env.SECURITY_ALERT_CHAT_ID,text:'Amatak security alert '+message})
      }).then(r=>{if(!r.ok)console.warn('Alert delivery failed')}).catch(()=>console.warn('Alert delivery failed'));
    }
  });
  next();
}
