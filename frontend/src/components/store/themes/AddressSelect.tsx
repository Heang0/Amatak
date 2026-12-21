'use client';

import Select from 'react-select';

type Option<T> = { value: T; label: string };

export default function AddressSelect<T>({ options, value, onChange, placeholder }: {
  options: Option<T>[];
  value: Option<T> | null;
  onChange: (option: Option<T> | null) => void;
  placeholder: string;
}) {
  // Render outside the scrolling form and its backdrop filter, retaining store colors.
  const portal = typeof document === 'undefined' ? null : document.getElementById('store-dialogs') || document.body;
  return (
    <Select<Option<T>, false>
      aria-label={placeholder}
      options={options}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      getOptionValue={option => typeof option.value === 'string' ? option.value : option.label}
      menuPortalTarget={portal}
      menuPosition="fixed"
      menuPlacement="auto"
      maxMenuHeight={240}
      minMenuHeight={150}
      menuShouldScrollIntoView={false}
      styles={{
        menuPortal: base => ({ ...base, zIndex: 1000 }),
        control: (base, state) => ({
          ...base, minHeight: 46, borderRadius: 12, backgroundColor: 'var(--paper)',
          borderColor: state.isFocused ? 'var(--skin-accent)' : 'var(--line)',
          boxShadow: 'none', '&:hover': { borderColor: 'var(--skin-accent)' },
        }),
        input: base => ({ ...base, color: 'var(--ink)', fontSize: 16 }),
        singleValue: base => ({ ...base, color: 'var(--ink)' }),
        menu: base => ({
          ...base, borderRadius: 12, overflow: 'hidden', backgroundColor: 'var(--paper)',
          border: '1px solid var(--line)', boxShadow: '0 8px 28px rgb(0 0 0 / 14%)',
        }),
        menuList: base => ({ ...base, overscrollBehavior: 'contain' }),
        option: (base, state) => ({
          ...base, cursor: 'pointer', padding: '12px 14px',
          color: state.isSelected ? 'var(--skin-contrast)' : 'var(--ink)',
          backgroundColor: state.isSelected ? 'var(--skin-accent)' : state.isFocused ? 'var(--wash)' : 'transparent',
        }),
      }}
    />
  );
}
