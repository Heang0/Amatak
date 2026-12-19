interface ProductSalePriceProps {
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
  priceClassName: string;
  locale?: string;
}

export default function ProductSalePrice({
  price,
  originalPrice,
  discountPercentage = 0,
  priceClassName,
  locale,
}: ProductSalePriceProps) {
  const hasDiscount = Number(discountPercentage) > 0 && Number(originalPrice) > Number(price);

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <p className={priceClassName}>${Number(price ?? 0).toFixed(2)}</p>
      {hasDiscount && (
        <>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 line-through">
            ${Number(originalPrice).toFixed(2)}
          </p>
          <span className="whitespace-nowrap text-[11px] sm:text-xs leading-relaxed font-bold text-red-600 dark:text-red-400">
            {locale === 'km' ? `បញ្ចុះ ${discountPercentage}%` : `${discountPercentage}% OFF`}
          </span>
        </>
      )}
    </div>
  );
}
