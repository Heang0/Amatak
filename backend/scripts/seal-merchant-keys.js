import {sql} from '../src/db/index.ts';
import {sealKey,openKey} from '../src/utils/merchantKeys.js';

try {
  const apply = process.argv.includes('--apply');
  const count = await sql.begin(async tx=>{
    const rows=await tx`select id,payment_settings->>'cutluyApiKey' as key from stores
      where coalesce(payment_settings->>'cutluyApiKey','') <> '' for update`;
    let pending=0;
    for(const row of rows) {
      if(row.key.startsWith('v1:')) {
        openKey(row.key,row.id);
        continue;
      }
      const sealed=sealKey(row.key,row.id);
      pending++;
      if(apply) await tx`update stores set payment_settings=jsonb_set(payment_settings,
        '{cutluyApiKey}',to_jsonb(${sealed}::text)) where id=${row.id}`;
    }
    return pending;
  });
  console.log(count,apply ? 'merchant keys encrypted' : 'merchant keys pending encryption');
} catch {
  console.error('Key migration failed. Verify database access and encryption key.');
  process.exitCode=1;
} finally {
  await sql.end();
}
