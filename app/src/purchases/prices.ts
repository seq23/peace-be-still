import { useEffect, useState } from 'react';
import { usePurchases } from './provider';
import { plansFrom } from './revenuecat';

/** The store's own monthly and yearly prices (the web preview's read-only double on the preview), never hard-coded.
 * Null until the store answers, when it cannot, and for someone already paid: a screen then shows no price at all. */
export function usePlanPrices(): { monthly: string; yearly: string } | null {
  const { paid, store, preview } = usePurchases();
  const [prices, setPrices] = useState<{ monthly: string; yearly: string } | null>(null);
  useEffect(() => {
    if (paid) return;
    let live = true;
    const plans = preview ? preview.getOfferings().then(v => plansFrom(v)) : store?.getOfferings().then(v => plansFrom(v));
    void plans?.then(p => { if (live) setPrices(p ? { monthly: p.monthly.product.priceString, yearly: p.yearly.product.priceString } : null); }, () => {});
    return () => { live = false; };
  }, [paid, store, preview]);
  return paid ? null : prices;
}
