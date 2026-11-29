// THE DEVICE GATE's store, JS side (scripts/device-gate/seam/README.md). In the gate build only, connectStore()
// (app/src/purchases/revenuecat.ts, patched by seam.patch) returns this instead of RevenueCat: the same PurchaseStore
// shape the paid screen and PurchasesProvider already use, answered by Apple's local test store (ios/ here).
// "paid" is the entitlement only when StoreKit itself lists a verified, unexpired subscription; anything else
// (no answer, an error, nothing bought) is the free lane. RevenueCat's server is not in this path.
import { requireNativeModule } from 'expo-modules-core';
import products from '../../src/config/products.json';
import type { PurchaseStore } from '../../src/purchases/revenuecat';

type Native = {
  start(): Promise<string>;
  products(ids: string[]): Promise<{ id: string; priceString: string; period: string; perMonth: string | null; intro: boolean }[]>;
  purchase(id: string): Promise<'purchased' | 'unverified' | 'cancelled' | 'pending' | 'failed'>;
  entitlements(): Promise<string[]>;
  sync(): Promise<void>;
};
type Info = { entitlements: { active: Record<string, { isActive: boolean; identifier: string }> } };

const ids = [products.products.yearly.id, products.products.monthly.id];

export async function gateStore(): Promise<PurchaseStore> {
  const native = requireNativeModule<Native>('PBSGateStoreKit');
  await native.start();
  let user = '$gate-anonymous';
  const listeners = new Set<(info: Info) => void>();
  const info = async (): Promise<Info> => {
    const owned = (await native.entitlements()).filter(id => ids.includes(id));
    return { entitlements: { active: owned.length ? { [products.entitlement]: { isActive: true, identifier: products.entitlement } } : {} } };
  };
  const tell = async () => { const i = await info(); listeners.forEach(l => l(i)); return i; };
  const store = {
    async getOfferings() {
      const found = await native.products(ids);
      const pkg = (plan: 'yearly' | 'monthly') => {
        const p = found.find(f => f.id === products.products[plan].id);
        return p && {
          identifier: plan === 'yearly' ? '$rc_annual' : '$rc_monthly',
          product: { identifier: p.id, subscriptionPeriod: p.period, introPrice: p.intro ? {} : null, priceString: p.priceString, pricePerMonthString: p.perMonth },
        };
      };
      const availablePackages = [pkg('yearly'), pkg('monthly')].filter(Boolean);
      return { current: { identifier: products.offering, availablePackages } };
    },
    getCustomerInfo: info,
    async getAppUserID() { return user; },
    async logIn(id: string) { user = id; return { customerInfo: await info(), created: false }; },
    async restorePurchases() { await native.sync(); return tell(); },
    addCustomerInfoUpdateListener(l: (info: Info) => void) { listeners.add(l); },
    removeCustomerInfoUpdateListener(l: (info: Info) => void) { return listeners.delete(l); },
    async invalidateCustomerInfoCache() {},
    async buy(pkg: { product: { identifier: string } }) {
      const outcome = await native.purchase(pkg.product.identifier).catch(() => 'failed' as const);
      if (outcome === 'cancelled') return { outcome: 'cancelled' as const };
      if (outcome === 'pending') return { outcome: 'pending' as const };
      if (outcome !== 'purchased') return { outcome: 'failed' as const };
      const i = await tell();
      return { outcome: i.entitlements.active[products.entitlement] ? 'active' as const : 'unconfirmed' as const, info: i };
    },
  };
  return store as unknown as PurchaseStore;
}
