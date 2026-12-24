"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CheckoutStore } from "@/lib/checkoutStore";

type StoreData = CheckoutStore & {
  branding?: {
    primaryColor?: string;
    themeStyle?: string;
  };
};

const CheckoutStoreContext = createContext<StoreData | null>(null);

export default function CheckoutStoreProvider({
  store,
  children,
}: {
  store: StoreData;
  children: ReactNode;
}) {
  return (
    <CheckoutStoreContext.Provider value={store}>

{children}
    </CheckoutStoreContext.Provider>
  );
}

export function useCheckoutStore() {
  return useContext(CheckoutStoreContext);
}
