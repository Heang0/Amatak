export function getDiscountedPrice(price: number, discountPercentage: number = 0): number {
  const basePrice = Number(price);
  const percentage = Number(discountPercentage);

  if (!Number.isFinite(basePrice) || !Number.isFinite(percentage) || percentage <= 0) {
    return basePrice;
  }

  return Number((basePrice * (1 - Math.min(percentage, 100) / 100)).toFixed(2));
}
