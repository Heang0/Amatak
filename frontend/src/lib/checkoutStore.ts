export interface CheckoutStore {
  _id: string;
  name: string;
  deliverySettings?: {
    standardDeliveryFee?: number;
    isFreeDeliveryEnabled?: boolean;
    freeDeliveryThreshold?: number;
  };
  plan?: {
    planId?: {
      price?: number;
    };
  };
}

let pending:
  | {
      slug: string;
      expires: number;
      request: Promise<CheckoutStore>;
    }
  | undefined;

export function loadCheckoutStore(slug: string) {
  if (pending?.slug === slug && pending.expires > Date.now()) {
    return pending.request;
  }

  const fetchOnce = async (): Promise<CheckoutStore> => {
    const controller = new AbortController();

    const timer = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch(
        "/api/checkout-store/" + encodeURIComponent(slug),
        {
          method: "GET",
          signal: controller.signal,
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Store unavailable (${response.status})`);
      }

      const data = await response.json();
      const storeId = data._id || data.id;

      if (!storeId) {
        throw new Error("Missing store ID");
      }

      return {
        _id: storeId,
        name: data.name,
        deliverySettings: data.deliverySettings,
        plan: data.plan,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const request = fetchOnce()
    .catch(() => fetchOnce())
    .catch((error) => {
      console.error("[CheckoutStore] Failed:", error);
      throw error;
    });

  pending = {
    slug,
    expires: Date.now() + 15000,
    request,
  };

  request.catch(() => {
    if (pending?.request === request) {
      pending = undefined;
    }
  });

  return request;
}

export function prepareSkincareCheckout(slug: string) {
  void loadCheckoutStore(slug).catch(() => {});

  void import("@/app/[locale]/store/[slug]/checkout/themes/CheckoutPageSkincareClean").catch(
    () => {},
  );
}
