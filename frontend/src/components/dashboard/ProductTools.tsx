'use client';

import {useState} from 'react';
import {clearAdminCache} from '@/lib/cache/adminCache';

const url = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000')+'/api/';
const headings = ['ID','Title','Title KM','Price','Stock','Discount %','Original stock'];
type Change = {id:string; row:number; title?:string; fields:Record<string,string|number>};
type Product = {id:string; title:string; title_km:string|null; price:number; stock:number; discount_percentage:number};
const values = (p:Product)=>[p.id,p.title,p.title_km||'',p.price,p.stock,p.discount_percentage];
const control = 'rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm disabled:opacity-50 dark:border-white/20 dark:bg-[#13161F]';

export function ProductTools({km,token,storeId,selected,onSaved}:{
  km:boolean; token:string; storeId:string; selected:string[]; onSaved:()=>void;
}){
  const t=(en:string,kh:string)=>km?kh:en;
  const [pending,review]=useState<Change[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,notify]=useState('');
  const [field,choose]=useState('price');
  const [value,setValue]=useState('');
  const headers={Authorization:'Bearer '+token};
  async function catalog():Promise<Product[]> {
    const res=await fetch(url+'merchant/catalog',{headers,cache:'no-store'});
    if(!res.ok) throw Error();
    return res.json();
  }
  async function excel(file?:File){
    setBusy(true);
    review([]);
    notify('');
    let row=0;
    try {
      const products=await catalog();
      if(!file){
        const {default:write}=await import('write-excel-file/browser');
        await write([headings,...products.map(p=>[...values(p),p.stock])]).toFile('products.xlsx');
        return;
      }
      if(file.size>2000000 || !file.name.toLowerCase().endsWith('.xlsx')) throw Error();
      const {readSheet}=await import('read-excel-file/browser');
      const [header,...rows]=await readSheet(file);
      if(!header || header.length!==headings.length || headings.some((v,i)=>header[i]!==v) || rows.length>2000) throw Error();
      const existing=new Map(products.map(p=>[p.id,p]));
      const seen=new Set<string>();
      const updates:Change[]=[];
      for(let i=0;i<rows.length;i++){
        const cells=rows[i];
        row=i+2;
        if(cells.every(cell=>cell==null || cell==='')) continue;
        const [key,title,kh,price,stock,discount,originalStock]=cells;
        const id=String(key??'').trim();
        if((id && (!existing.has(id)||seen.has(id))) || typeof title!=='string'||!title.trim() ||
          (kh!=null && typeof kh!=='string') || typeof price!=='number'||!Number.isFinite(price)||price<0 ||
          typeof stock!=='number'||!Number.isInteger(stock)||stock<0||stock>2147483647 ||
          (discount!=null && (typeof discount!=='number'||discount<0||discount>100))) throw Error();
        seen.add(id);
        const prior=existing.get(id);
        const fields:Change['fields']={title:title.trim(),titleKm:String(kh??'').trim(),price,stock,discountPercentage:Number(discount??0)};
        if(prior){
          if(typeof originalStock!=='number' || !Number.isInteger(originalStock)) throw Error();
          const old=values(prior);
          // A sale after export must not turn an unchanged quantity into a restock.
          old[4]=originalStock;
          Object.keys(fields).forEach((k,j)=>{if(fields[k]===old[j+1]) delete fields[k]});
          if ('stock' in fields) fields.expectedStock=originalStock;
        }
        if(Object.keys(fields).length) updates.push({id,row,title,fields});
      }
      review(updates);
      if(!updates.length) notify(t('No changes','គ្មានការកែប្រែ'));
    }catch{
      notify(row?t('Check Excel row ','សូមពិនិត្យជួរដេក ')+row:t('Could not process the file. Use the exported .xlsx template, up to 2 MB and 2,000 rows.','សូមប្រើគំរូ .xlsx ដែលបាននាំចេញ មិនលើស ២ MB និង ២០០០ ជួរ។'));
    }finally{setBusy(false)}
  }
  async function save(changes:Change[]){
    setBusy(true);
    let saved=0;
    let reason='';
    for(const change of changes){
      notify((saved+1)+' / '+changes.length);
      try{
        const res=await fetch(url+'products'+(change.id?'/'+encodeURIComponent(change.id):''),{
          method:change.id?'PUT':'POST',headers:{...headers,'Content-Type':'application/json'},
          body:JSON.stringify(change.id?change.fields:{...change.fields,storeId}),
        });
        if(!res.ok){
          const data=await res.json().catch(()=>({}));
          reason=data.message || String(res.status);
          break;
        }
        saved++;
      }catch{reason=t('Check connection and refresh before retrying.','ពិនិត្យការតភ្ជាប់ រួចផ្ទុកឡើងវិញ។');break}
    }
    notify(t('Saved ','បានរក្សាទុក ')+saved+'/'+changes.length+(reason?' · '+(changes[saved]?.row?'#'+changes[saved].row+' ':'')+reason:''));
    review([]);
    setBusy(false);
    if(saved){clearAdminCache();onSaved()}
  }
  const valid=value!=='' && Number.isFinite(+value) && +value>=0 && (field!=='stock'||(Number.isInteger(+value)&&+value<=2147483647)) && (field!=='discountPercentage'||+value<=100);
  const added=pending.filter(c=>!c.id).length;
  return <fieldset disabled={busy} className="min-w-0 space-y-3 border border-gray-200 bg-white p-4 text-sm dark:border-white/10 dark:bg-[#13161F] dark:text-white">
    <div className="flex flex-wrap gap-2">
      <button className={control} onClick={()=>excel()}>{t('Export Excel','នាំចេញ Excel')}</button>
      <label className={control+' relative cursor-pointer focus-within:ring-2'}>{t('Import Excel','នាំចូល Excel')}
        <input className="absolute inset-0 w-full cursor-pointer opacity-0" type="file" accept=".xlsx" onChange={e=>{
          const f=e.target.files?.[0];e.target.value='';if(f) void excel(f);
        }}/>
      </label>
    </div>
    <p className="text-gray-500 dark:text-gray-400">{t('Use the export as a template. Leave ID blank for new products. Keep IDs and Original stock unchanged when updating products.','ប្រើឯកសារនាំចេញជាគំរូ។ ទុក ID ទទេសម្រាប់ទំនិញថ្មី និងរក្សា ID និង Original stock ដើម្បីកែប្រែទំនិញចាស់។')}</p>
    {pending.length>0 ? <div className="flex flex-wrap items-center gap-3">
      <details className="w-full">
        <summary className="cursor-pointer">{t('Review rows','ពិនិត្យជួរដេក')}</summary>
        <ul className="max-h-52 divide-y overflow-auto dark:divide-white/10">
          {pending.map(c=><li className="py-2 [overflow-wrap:anywhere]" key={c.row}>
            <b>#{c.row} · {c.title}</b> · {Object.entries(c.fields).filter(([k])=>k!=='expectedStock').map(([k,v])=>k+' = '+v).join(' · ')}
          </li>)}
        </ul>
      </details>
      <strong>{t('New','ថ្មី')} {added} · {t('Updates','កែប្រែ')} {pending.length-added}</strong>
      <button className="bg-[#d93d30] p-2 text-white rounded-xl" onClick={()=>save(pending)}>{t('Save import','រក្សាទុក')}</button>
      <button onClick={()=>review([])}>{t('Cancel','បោះបង់')}</button>
    </div> : selected.length>0 && <div className="flex flex-wrap items-center gap-2">
      <strong>{selected.length} {t('selected','បានជ្រើស')}</strong>
      <select className={control} value={field} onChange={e=>{choose(e.target.value);setValue('')}}>
        <option value="price">{t('Price','តម្លៃ')}</option><option value="stock">{t('Stock','ស្តុក')}</option>
        <option value="discountPercentage">{t('Discount','បញ្ចុះតម្លៃ')} %</option>
      </select>
      <input type="number" min="0" step="any" aria-label={field} className={control+' w-28'} value={value} onChange={e=>setValue(e.target.value)}/>
      <button disabled={!valid} className="bg-[#d93d30] p-2 text-white disabled:opacity-50 rounded-xl" onClick={()=>save(selected.map(id=>({id,row:0,fields:{[field]:Number(value)}})))}>{t('Apply to selected','អនុវត្ត')}</button>
    </div>}
    <p role="status">{busy?t('Processing… ','កំពុងដំណើរការ… ')+message:message}</p>
  </fieldset>;
}
