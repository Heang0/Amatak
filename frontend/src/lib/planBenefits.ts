export interface PricingPlan {
  _id: string;
  name: string;
  nameKm?: string;
  price: number;
  annualDiscountPercentage?: number;
  durationDays: number;
  maxCategories?: number;
  maxProducts?: number;
  maxOrders?: number;
  hasAnalytics?: boolean;
  hasCustomDomain?: boolean;
  hasPrioritySupport?: boolean;
}

export function planBenefits(plan: PricingPlan, isKm: boolean) {
  const isFree = plan.price === 0;
  const benefits = [
    isFree
      ? (isKm ? 'មុខងារមូលដ្ឋានមានកំណត់' : 'Limited access to basic features')
      : (isKm ? 'ចូលប្រើមុខងារមូលដ្ឋានទាំងអស់' : 'Access to all basic features'),
  ];

  const { maxCategories } = plan;
  if (Number.isFinite(maxCategories)) {
    benefits.push(isKm ? `ប្រភេទទំនិញរហូតដល់ ${maxCategories}` : `Up to ${maxCategories} Categories`);
  }

  if (Number.isFinite(plan.maxProducts)) {
    benefits.push(isKm ? `ទំនិញរហូតដល់ ${plan.maxProducts}` : `Up to ${plan.maxProducts} Products`);
  }
  if (isFree) {
    benefits.push(isKm ? '0 ការបញ្ជាទិញអនឡាញក្នុងមួយខែ' : '0 online orders/month');
  } else if (Number.isFinite(plan.maxOrders)) {
    benefits.push(isKm ? `ការបញ្ជាទិញរហូតដល់ ${plan.maxOrders} ក្នុងមួយខែ` : `Up to ${plan.maxOrders} orders/month`);
  }

  if (plan.hasCustomDomain) benefits.push(isKm ? 'ដូមែនផ្ទាល់ខ្លួន' : 'Custom domain');
  if (plan.hasAnalytics) {
    benefits.push(isKm ? 'របាយការណ៍វិភាគកម្រិតខ្ពស់' : 'Advanced Analytics');
  }
  if (plan.hasPrioritySupport) {
    benefits.push(isKm ? 'ការគាំទ្រអាទិភាព ២៤/៧' : '24/7 Priority Support');
  }
  if (isFree) {
    benefits.push(isKm ? 'មិនមានសិទ្ធិទទួលការទូទាត់អនឡាញ ABA/KHQR និង Telegram' : 'No ABA/KHQR online payments or Telegram integration');
  } else {
    benefits.push(isKm ? 'អតិថិជនអាចទូទាត់តាម KHQR' : 'Accept Customer KHQR Payments');
    benefits.push(isKm ? 'ភ្ជាប់ការជូនដំណឹង Telegram' : 'Telegram notifications');
  }
  return benefits;
}
