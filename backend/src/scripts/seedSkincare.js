// Run from backend with node --import tsx src/scripts/seedSkincare.js [--apply]
import sharp from 'sharp';
import { and, eq, inArray } from 'drizzle-orm';
import { db, sql } from '../db/index.ts';
import { stores, categories, products } from '../db/schema.ts';
import { storePlan } from '../services/storePlan.js';

const categoryNames = {
  sunscreen: ['Sunscreen', 'ឡេការពារកម្ដៅថ្ងៃ'],
  cleanser: ['Cleanser', 'ផលិតផលលាងមុខ'],
  toner: ['Toner', 'ទឹកថែរក្សាស្បែក'],
  serum: ['Serum', 'សេរ៉ូម'],
  moisturizer: ['Moisturizer', 'ក្រែមផ្តល់សំណើម'],
};

const samples = [
  ['sunscreen', 'Solae', 'Daily Sun Milk', 'ឡេការពារកម្ដៅថ្ងៃ', '50 ml', 16, 20, 24, true, 'tube', '#f6c477', '#86441e',
    'A light sun milk with a silky finish in a travel tube.', 'ឡេការពារកម្ដៅថ្ងៃសាច់ស្រាល ក្នុងបំពង់ងាយស្រួលយកតាមខ្លួន។'],
  ['cleanser', 'Nami', 'Rice Foam Cleanser', 'ហ្វូមលាងមុខអង្ករ', '120 ml', 12, 0, 30, false, 'tube', '#e6d7b6', '#5b4939',
    'A creamy rice foam for your evening cleansing routine.', 'ហ្វូមអង្ករសាច់ទន់សម្រាប់លាងមុខពេលល្ងាច។'],
  ['toner', 'Mori', 'Green Tea Toner', 'ទឹកថែរក្សាស្បែកតែបៃតង', '150 ml', 14, 10, 18, false, 'bottle', '#afcfb1', '#275841',
    'A watery green tea toner for the step between cleansing and serum.', 'ទឹកថែរក្សាស្បែកតែបៃតង សម្រាប់ប្រើក្រោយលាងមុខ និងមុនលាបសេរ៉ូម។'],
  ['serum', 'Nami', 'Dew Drop Serum', 'សេរ៉ូមផ្តល់សំណើម', '30 ml', 22, 25, 12, true, 'dropper', '#a8d8ef', '#234c70',
    'A lightweight moisture serum in a glass bottle with a precision dropper.', 'សេរ៉ូមផ្តល់សំណើមសាច់ស្រាល ក្នុងដបកែវមានបំពង់បន្តក់។'],
  ['moisturizer', 'Mori', 'Cloud Gel Cream', 'ជែលក្រែមផ្តល់សំណើម', '50 g', 19, 0, 16, true, 'jar', '#b9dfd8', '#24554e',
    'A soft gel cream with a fresh finish in a compact jar.', 'ជែលក្រែមសាច់ទន់ផ្តល់អារម្មណ៍ស្រស់ស្រាយ ក្នុងកំប៉ុងតូច។'],
  ['serum', 'Solae', 'Peach Glow Serum', 'សេរ៉ូមផ្លែប៉េស', '30 ml', 24, 50, 9, false, 'dropper', '#f2b3aa', '#863e36',
    'A silky peach serum with a dewy finish for a morning routine.', 'សេរ៉ូមផ្លែប៉េសសាច់រលោង សម្រាប់ការថែរក្សាស្បែកពេលព្រឹក។'],
  ['moisturizer', 'Nami', 'Night Silk Cream', 'ក្រែមផ្តល់សំណើមពេលយប់', '60 g', 26, 0, 20, false, 'jar', '#c5bde9', '#4b3879',
    'A rich, velvety cream for the last step of your evening routine.', 'ក្រែមសាច់ទន់ក្រាស់សម្រាប់ជំហានចុងក្រោយនៃការថែរក្សាស្បែកពេលយប់។'],
];

// Self-contained WebP pack shots keep the sample catalog independent of external image hosts.
async function packshot(brand, title, size, shape, tint, ink) {
  const jar = shape === 'jar';
  const tube = shape === 'tube';
  const drop = shape === 'dropper';
  const width = jar ? 368 : tube ? 230 : 198;
  const top = jar ? 309 : tube ? 102 : drop ? 232 : 170;
  const label = jar ? 407 : tube ? 292 : drop ? 365 : 332;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="-320 0 640 640">
    <defs>
      <linearGradient id="bg" x2=".8" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${tint}" stop-opacity=".52"/></linearGradient>
      <linearGradient id="body"><stop stop-color="${ink}" stop-opacity=".54"/><stop offset=".07" stop-color="${tint}"/><stop offset=".24" stop-color="#fff" stop-opacity=".75"/><stop offset=".55" stop-color="${tint}"/><stop offset=".91" stop-color="${ink}" stop-opacity=".35"/><stop offset="1" stop-color="${tint}"/></linearGradient>
      <linearGradient id="cap"><stop stop-color="#c1bfb9"/><stop offset=".24" stop-color="white"/><stop offset=".85" stop-color="#dcd9d4"/><stop offset="1" stop-color="#efefed"/></linearGradient>
      <filter id="blur" x="-60%" y="-150%" width="240%" height="400%"><feGaussianBlur stdDeviation="12"/></filter>
    </defs>
    <rect x="-320" width="640" height="640" fill="white"/><rect x="-320" width="640" height="640" fill="url(#bg)"/>
    <circle cx="155" cy="130" r="220" fill="#fff" opacity=".36"/>
    <ellipse cx="38" cy="534" rx="${width*.64}" ry="14" fill="${ink}" opacity=".27" filter="url(#blur)"/>
    ${tube ? '<path d="M-115 102H115L77 474H-77Z" fill="url(#body)"/><path d="M-115 109H115" stroke="white" stroke-width="6"/><rect x="-78" y="474" width="156" height="60" rx="9" fill="url(#cap)"/>' :
    `<rect x="${-width/2}" y="${top}" width="${width}" height="${535-top}" rx="${jar?32:43}" fill="url(#body)"/>
    ${drop?'<rect x="-28" y="82" width="56" height="112" rx="28" fill="url(#cap)"/>':''}
    <rect x="${jar?-184:-70}" y="${top-67}" width="${jar?368:140}" height="74" rx="13" fill="url(#cap)"/>`}
    <g text-anchor="middle" fill="${ink}" font-family="Arial,sans-serif">
      <text y="${label-29}" font-family="Georgia,serif" font-size="39" letter-spacing="2">${brand}</text>
      <path d="M-28 ${label-9}h56" stroke="${ink}"/>
      <text y="${label+21}" font-size="16" font-weight="bold">${title}</text>
      <text y="${label+56}" font-size="13" letter-spacing="2">${size}</text>
      <text y="602" font-size="12" letter-spacing="5">SAMPLE COLLECTION</text>
    </g>
  </svg>`;
  const image = await sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
  return 'data:image/webp;base64,' + image.toString('base64');
}

async function seed() {
  const rows = await Promise.all(samples.map(async ([category, brand, name, km, size, price, discountPercentage, stock, isBestSeller, shape, tint, ink, description, descriptionKm], index) => ({
    category,
    sku: 'JEB-SKIN-00' + (index + 1),
    slug: 'jebjob-sample-' + name.toLowerCase().replaceAll(' ', '-'),
    title: brand + ' ' + name + ' · ' + size,
    titleKm: km + ' ' + brand + ' · ' + size,
    description: 'Sample product. ' + description,
    descriptionKm: 'ផលិតផលគំរូ។ ' + descriptionKm,
    price, discountPercentage, stock, isBestSeller,
    variants: [{ name: 'Brand', options: [brand] }],
    imageUrl: await packshot(brand, name, size, shape, tint, ink),
  })));
  return db.transaction(async tx => {
    const [store] = await tx.select({ id: stores.id, plan: stores.plan, planId: stores.planId })
      .from(stores).where(eq(stores.slug, 'jebjob')).for('update');
    if (!store) throw Error('JebJob not found');
    const { plan } = await storePlan({ plan: { ...store.plan, planId: store.planId || store.plan?.planId } });
    const existing = await tx.select({sku: products.sku, slug: products.slug})
      .from(products).where(eq(products.storeId, store.id));
    const pending = rows.filter(row => {
      const match = existing.find(p => p.sku === row.sku || p.slug === row.slug);
      if (match && (match.sku !== row.sku || match.slug !== row.slug)) throw Error('Product identifier conflict');
      return !match;
    });
    const cats = await tx.select().from(categories).where(eq(categories.storeId, store.id));
    const ids = new Map(cats.map(c => [c.slug, c.id]));
    const missing = [...new Set(pending.map(p => p.category))].filter(key => !ids.has(key));
    if (existing.length + pending.length > plan.maxProducts || cats.length + missing.length > plan.maxCategories)
      throw Error('Plan limit exceeded');
    if (!process.argv.includes('--apply')) return { preview: true, productsToAdd: pending.length, categoriesToAdd: missing };
    for (const slug of missing) {
      const [name, nameKm] = categoryNames[slug];
      const [cat] = await tx.insert(categories).values({ storeId: store.id, name, nameKm, slug, position: ids.size })
        .returning({id: categories.id});
      ids.set(slug, cat.id);
    }
    if (pending.length) await tx.insert(products).values(pending.map(({category, ...row}) => ({
      ...row, storeId: store.id, categoryId: ids.get(category),
    })));
    const saved = await tx.select().from(products).where(and(eq(products.storeId, store.id), inArray(products.sku, rows.map(p => p.sku))));
    if (saved.length !== rows.length || saved.some(p => !p.imageUrl || !p.categoryId))
      throw Error('Seed verification failed');
    return { inserted: pending.length, verified: saved.length, categoriesAdded: missing, totalProducts: existing.length + pending.length };
  });
}

try {
  console.log(await seed());
} catch (error) {
  console.error('Skincare seed failed:', error.cause?.code || error.code || error.message.split('\n')[0].slice(0,100));
  process.exitCode = 1;
} finally {
  await sql.end();
}

