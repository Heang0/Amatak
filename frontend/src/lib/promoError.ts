export function promoErrorMessage(message: string, isKm: boolean) {
  if (!isKm) return message;
  const minimum = /^Minimum purchase of (\$\d+(?:\.\d+)?) required$/.exec(message);
  return minimum
    ? `សូមទិញទំនិញចាប់ពី ${minimum[1]} ឡើងទៅ ដើម្បីប្រើកូដបញ្ចុះតម្លៃនេះ។`
    : message;
}
