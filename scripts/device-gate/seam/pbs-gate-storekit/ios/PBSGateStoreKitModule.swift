// THE DEVICE GATE's store (scripts/device-gate/seam/README.md): in the gate build only, the app buys from Apple's
// local test store instead of RevenueCat. The test store is the .storekit file the gate puts in
// Documents/pbs-gate/PeaceBeStill.storekit; SKTestSession loads it, as Xcode does for a scheme's StoreKit
// configuration. Dialogs stay ON: the App Store sheet a person sees is drawn and tapped (by point, read with OCR).
// No file, or a session that will not start: start() throws, and the app's paid screen says prices are unavailable.
import ExpoModulesCore
import StoreKit
import StoreKitTest
import UIKit

public class PBSGateStoreKitModule: Module {
  static var session: SKTestSession?

  static func folder() -> URL {
    URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Documents/pbs-gate", isDirectory: true)
  }

  public func definition() -> ModuleDefinition {
    Name("PBSGateStoreKit")

    // Starts the test session once per launch. A "reset" file (written by the gate before a check's first launch)
    // clears every test transaction, so no check starts as a member because of another check's purchase.
    AsyncFunction("start") { () throws -> String in
      if Self.session != nil { return "running" }
      let file = Self.folder().appendingPathComponent("PeaceBeStill.storekit")
      guard FileManager.default.fileExists(atPath: file.path) else {
        throw Exception(name: "NoStoreKitFile", description: "no test store file at \(file.path)")
      }
      let session = try SKTestSession(contentsOf: file)
      session.disableDialogs = false
      session.askToBuyEnabled = false
      let reset = Self.folder().appendingPathComponent("reset")
      if FileManager.default.fileExists(atPath: reset.path) {
        session.clearTransactions()
        try? FileManager.default.removeItem(at: reset)
      }
      Self.session = session
      NSLog("pbs-gate storekit session started from %@", file.path)
      return "started"
    }

    AsyncFunction("products") { (ids: [String]) async throws -> [[String: Any]] in
      let products = try await Product.products(for: ids)
      return products.map { p in
        let unit = p.subscription?.subscriptionPeriod.unit
        let value = p.subscription?.subscriptionPeriod.value ?? 0
        let period = unit == .year ? "P\(value)Y" : unit == .month ? "P\(value)M" : unit == .week ? "P\(value)W" : "P\(value)D"
        let perMonth: String? = unit == .year ? (p.price / Decimal(12 * value)).formatted(p.priceFormatStyle) : nil
        return ["id": p.id, "priceString": p.displayPrice, "period": period,
                "perMonth": perMonth as Any, "intro": p.subscription?.introductoryOffer != nil]
      }
    }

    // Opens the App Store sheet for one product; the outcome as the app's own store layer names it.
    AsyncFunction("purchase") { (id: String) async throws -> String in
      guard let product = try await Product.products(for: [id]).first else { return "failed" }
      let result: Product.PurchaseResult
      if #available(iOS 18.2, *), let scene = await MainActor.run(body: {
        UIApplication.shared.connectedScenes.first { $0.activationState == .foregroundActive } as? UIWindowScene
      }) {
        result = try await product.purchase(confirmIn: scene)
      } else {
        result = try await product.purchase()
      }
      switch result {
      case .success(let verification):
        guard case .verified(let transaction) = verification else { return "unverified" }
        await transaction.finish()
        return "purchased"
      case .userCancelled: return "cancelled"
      case .pending: return "pending"
      @unknown default: return "failed"
      }
    }

    // The product ids this Apple Account is entitled to now (verified, not revoked, not expired).
    AsyncFunction("entitlements") { () async -> [String] in
      var ids: [String] = []
      for await verification in Transaction.currentEntitlements {
        if case .verified(let t) = verification, t.revocationDate == nil, (t.expirationDate ?? .distantFuture) > Date() { ids.append(t.productID) }
      }
      return ids
    }

    // Restore Purchases: asks the store for this account's transactions again.
    AsyncFunction("sync") { () async throws -> Void in
      try await AppStore.sync()
    }
  }
}
