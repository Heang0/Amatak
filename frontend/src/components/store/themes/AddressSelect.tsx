'use client';

type Option<T> = { value: T; label: string };

export default function AddressSelect<T>({
  options,
  value,
  onChange,
  placeholder,
}: {
  options: Option<T>[];
  value: Option<T> | null;
  onChange: (option: Option<T> | null) => void;
  placeholder: string;
}) {
  const selectedIndex = value
    ? options.findIndex(option => option.value === value.value)
    : -1;

  return (
    <select
      aria-label={placeholder}
      value={selectedIndex < 0 ? '' : String(selectedIndex)}
      onChange={(event) => {
        const next = event.currentTarget.value;
        onChange(next === '' ? null : options[Number(next)] ?? null);
      }}
      className="block w-full min-w-0 h-10 cursor-pointer rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-base font-normal leading-6 text-gray-900 outline-none transition-colors focus:border-black dark:border-white/15 dark:bg-[#111318] dark:text-white dark:focus:border-white"
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {options.map((option, index) => (
        <option key={index} value={String(index)}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
