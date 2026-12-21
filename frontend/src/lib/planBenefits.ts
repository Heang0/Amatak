export interface PricingPlan {
  _id: string;
  name: string;
  nameKm?: string;
  price: number;
  durationDays: number;
  maxCategories?: number;
  maxProducts?: number;
  maxOrders?: number;
  hasAnalytics?: boolean;
  hasCustomDomain?: boolean;
  hasPrioritySupport?: boolean;
}

export function planBenefits(plan: PricingPlan, isKm: boolean) {
  const benefits = [isKm ? 'ចូលប្រើមុខងារមូលដ្ឋានទាំងអស់' : 'Access to all basic features'];

  const { maxCategories } = plan;
  if (Number.isFinite(maxCategories)) {
    benefits.push(isKm ? `ប្រភេទទំនិញរហូតដល់ ${maxCategories}` : `Up to ${maxCategories} Categories`);
  }

  if (Number.isFinite(plan.maxProducts)) {
    benefits.push(isKm ? `ទំនិញរហូតដល់ ${plan.maxProducts}` : `Up to ${plan.maxProducts} Products`);
  }
  if (plan.price === 0 && Number.isFinite(plan.maxOrders)) {
    benefits.push(isKm ? `លក់តាម POS តែប៉ុណ្ណោះ រហូតដល់ ${plan.maxOrders} ដង/ខែ` : `POS only · Up to ${plan.maxOrders} sales/month`);
  } else if (Number.isFinite(plan.maxOrders)) {
    benefits.push(isKm ? `ការបញ្ជាទិញរហូតដល់ ${plan.maxOrders}/ខែ` : `Up to ${plan.maxOrders} Orders/month`);
  }

  if (plan.hasCustomDomain) benefits.push(isKm ? 'ដូមែនផ្ទាល់ខ្លួន' : 'Custom domain');
  if (plan.hasAnalytics) {
    benefits.push(isKm ? 'របាយការណ៍វិភាគកម្រិតខ្ពស់' : 'Advanced Analytics');
  }
  if (plan.hasPrioritySupport) {
    benefits.push(isKm ? 'ការគាំទ្រអាទិភាព ២៤/៧' : '24/7 Priority Support');
  }
  if (plan.price > 0) {
    benefits.push(isKm ? 'អតិថិជនអាចទូទាត់តាម KHQR' : 'Accept Customer KHQR Payments');
  }
  return benefits;
}
