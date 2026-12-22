'use client';

import { createContext, useContext } from 'react';

type StoreCatalogState = {
  hasMoreProducts: boolean;
  loadingMoreProducts: boolean;
  loadMoreProducts: () => Promise<boolean>;
};

const StoreCatalogContext = createContext<StoreCatalogState>({
  hasMoreProducts: false,
  loadingMoreProducts: false,
  loadMoreProducts: async () => false,
});

export const StoreCatalogProvider = StoreCatalogContext.Provider;

export function useStoreCatalog() {
  return useContext(StoreCatalogContext);
}
