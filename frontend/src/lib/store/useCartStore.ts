import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  cartItemId: string; // Composite key: productId + variants
  productId: string;
  title: string;
  titleKm?: string;
  price: number;
  quantity: number;
  stock?: number;
  imageUrl?: string;
  selectedVariants?: Record<string, string>;
}

interface CartState {
  activeStoreId: string | null;
  cartsByStore: Record<string, CartItem[]>;
  items: CartItem[];
  setActiveStore: (storeId: string | null) => void;
  addItem: (item: Omit<CartItem, 'cartItemId'>) => boolean;
  editItem: (id: string, quantity: number, variants: Record<string, string>, stock?: number) => boolean;
  removeItem: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  clearCart: () => void;
  getTotalPrice: () => number;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  isDrawerOpen: boolean;
  setDrawerOpen: (isOpen: boolean) => void;
}

// Helper to generate a unique ID for a cart item based on its variants
const generateCartItemId = (productId: string, variants?: Record<string, string>) => {
  if (!variants || Object.keys(variants).length === 0) return productId;
  // Sort keys to ensure consistent IDs regardless of object key order
  const variantString = Object.keys(variants)
    .sort()
    .map((k) => `${k}:${variants[k]}`)
    .join('-');
  return `${productId}-${variantString}`;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => {
      const setItems = (items: CartItem[]) => {
        const storeId = get().activeStoreId;
        if (storeId) {
          set({ items, cartsByStore: { ...get().cartsByStore, [storeId]: items } });
        } else {
          set({ items });
        }
      };

      return {
        activeStoreId: null,
        cartsByStore: {},
        items: [],
        _hasHydrated: false,
        isDrawerOpen: false,
        setDrawerOpen: (isOpen) => set({ isDrawerOpen: isOpen }),
        setHasHydrated: (state) => set({ _hasHydrated: state }),
        setActiveStore: (storeId) => {
          const normalized = storeId ? storeId.trim().toLowerCase() : null;
          if (get().activeStoreId === normalized) {
            set({ items: normalized ? get().cartsByStore[normalized] || [] : [] });
            return;
          }
          set({
            activeStoreId: normalized,
            items: normalized ? get().cartsByStore[normalized] || [] : [],
            isDrawerOpen: false,
          });
        },
        addItem: (item) => {
          const items = get().items;
          const cartItemId = generateCartItemId(item.productId, item.selectedVariants);
          const existingItem = items.find((i) => i.cartItemId === cartItemId);
          const currentProductQty = items
            .filter((i) => i.productId === item.productId)
            .reduce((sum, i) => sum + i.quantity, 0);

          if (item.stock !== undefined) {
            if (item.stock <= 0 || currentProductQty + item.quantity > item.stock) {
              return false;
            }
          }

          if (existingItem) {
            setItems(
              items.map((i) =>
                i.cartItemId === cartItemId
                  ? { ...i, quantity: i.quantity + item.quantity, stock: item.stock ?? i.stock }
                  : i.productId === item.productId && item.stock !== undefined
                  ? { ...i, stock: item.stock }
                  : i
              )
            );
          } else {
            setItems([...items, { ...item, cartItemId }]);
          }
          return true;
        },
        editItem: (id, quantity, variants, stock) => {
          const items = get().items;
          const current = items.find(item => item.cartItemId === id);
          if (!current || !Number.isSafeInteger(quantity) || quantity < 1) return false;
          const limit = stock ?? current.stock;
          const otherQty = items.reduce((sum, item) =>
            item.productId === current.productId && item !== current ? sum + item.quantity : sum, 0);
          if (limit !== undefined && otherQty + quantity > limit) return false;
          const cartItemId = generateCartItemId(current.productId, variants);
          const match = items.find(item => item !== current && item.cartItemId === cartItemId);
          const updated = { ...current, selectedVariants: variants, cartItemId, quantity: quantity + (match?.quantity ?? 0), stock: limit };
          setItems(items.filter(item => item !== match).map(item =>
            item === current ? updated : item.productId === current.productId ? { ...item, stock: limit } : item
          ));
          return true;
        },
        removeItem: (cartItemId) => {
          setItems(get().items.filter((i) => i.cartItemId !== cartItemId));
        },
        updateQuantity: (cartItemId, quantity) => {
          const items = get().items;
          const target = items.find((i) => i.cartItemId === cartItemId);
          if (!target) return;

          let nextQuantity = Math.max(1, quantity);
          if (target.stock !== undefined) {
            const otherVariantsQty = items
              .filter((i) => i.productId === target.productId && i.cartItemId !== cartItemId)
              .reduce((sum, i) => sum + i.quantity, 0);
            const maxForThisItem = Math.max(1, target.stock - otherVariantsQty);
            nextQuantity = Math.min(nextQuantity, maxForThisItem);
          }

          setItems(
            items.map((i) =>
              i.cartItemId === cartItemId ? { ...i, quantity: nextQuantity } : i
            )
          );
        },
        clearCart: () => setItems([]),
        getTotalPrice: () => {
          return get().items.reduce((total, item) => total + item.price * item.quantity, 0);
        },
      };
    },
    {
      name: 'cart-storage',
      version: 2,
      partialize: (state) => ({ cartsByStore: state.cartsByStore }),
      migrate: () => ({ cartsByStore: {} }),
      onRehydrateStorage: (initialState) => (state, error) => {
        if (error) console.error('Cart storage hydration failed:', error);
        const hydratedState = state || initialState;
        hydratedState.setActiveStore(hydratedState.activeStoreId);
        hydratedState.setHasHydrated(true);
      },
    }
  )
);
