# The gate seam (device gate build only)

`.github/workflows/device-gate.yml` copies `pbs-gate-storekit/` into `app/modules/` and applies `seam.patch` (one
branch at the top of `connectStore()` in `app/src/purchases/revenuecat.ts`) before it builds the **gate** app, with
`EXPO_PUBLIC_PBS_GATE=1`. Main's app sources never carry either, so no store build can: the workflow also greps the
store app for the module's name and the StoreKitTest framework and stops (`GATE_SEAM_IN_STORE_APP`) if it finds them.

- `PeaceBeStill.storekit`: Apple's local test store, made from `app/src/config/products.json` (the yearly and monthly
  plans at their US prices, one subscription group). No real money and no Apple server.
- `pbs-gate-storekit/ios`: starts `SKTestSession` on that file (dialogs on, so the App Store sheet a person sees is
  drawn), lists the products, buys with StoreKit 2, reads `Transaction.currentEntitlements`, restores with `AppStore.sync()`.
- `pbs-gate-storekit/index.ts`: the same `PurchaseStore` shape RevenueCat gives the app; paid only when StoreKit lists a
  verified, unexpired subscription.
