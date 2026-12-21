const digit = new RegExp("\\p{Nd}", "u");
const symbol = new RegExp("[\\p{P}\\p{S}]", "u");

export function passwordHint(km: boolean) {
  return km
    ? "យ៉ាងតិច ៦ តួអក្សរ រួមមានលេខយ៉ាងតិច ១ និងនិមិត្តសញ្ញាយ៉ាងតិច ១ (ឧ. ! @ #)។"
    : "Use at least 6 characters, including a number and a symbol (such as ! @ #).";
}

export function passwordError(password: string, km: boolean) {
  if (new TextEncoder().encode(password).length > 72) {
    return km
      ? "សូមកាត់បន្ថយពាក្យសម្ងាត់ឱ្យនៅត្រឹម ៧២ បៃ។"
      : "Shorten your password to 72 bytes or fewer.";
  }
  return Array.from(password).length >= 6 &&
    digit.test(password) &&
    symbol.test(password)
    ? ""
    : passwordHint(km);
}
