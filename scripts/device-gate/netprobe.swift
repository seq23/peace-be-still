// THE DEVICE GATE's network probe (scripts/device-gate/sim.ts probe()): built for the iOS Simulator and run INSIDE it
// with `simctl spawn`, so each fetch goes through the phone's own URLSession, DNS and trust service (trustd), as the
// app's do. Gate run 46259503516: the phone's trustd stopped answering for ~3 minutes ("asked to evaluate TLS Trust",
// no result, then -1200 on every host) while the runner's own network was fine, so only a probe on the phone sees it.
//   netprobe <url>...   one line per URL: "<url> <HTTP status>" or "<url> error <domain> <code> <description>".
// Any HTTP answer is reached (a 404 or 405 still proves DNS, TLS and the host). Exit 0 only when every URL answered.
import Foundation

let cfg = URLSessionConfiguration.ephemeral
cfg.timeoutIntervalForRequest = 20
cfg.timeoutIntervalForResource = 25
cfg.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
let session = URLSession(configuration: cfg)
var failed = false
let urls = Array(CommandLine.arguments.dropFirst())
if urls.isEmpty { print("netprobe: no URL given"); exit(2) }
for u in urls {
  guard let url = URL(string: u) else { print("\(u) error bad URL"); failed = true; continue }
  let done = DispatchSemaphore(value: 0)
  var line = "\(u) error no answer in 30 s"
  session.dataTask(with: url) { _, resp, err in
    if let h = resp as? HTTPURLResponse { line = "\(u) \(h.statusCode)" }
    else {
      let e = err.map { $0 as NSError }
      line = "\(u) error \(e?.domain ?? "none") \(e?.code ?? 0) \(e?.localizedDescription ?? "no answer and no error")"
    }
    done.signal()
  }.resume()
  if done.wait(timeout: .now() + 30) == .timedOut { failed = true }
  if !line.hasPrefix("\(u) ") || line.contains(" error ") { failed = true }
  print(line)
}
exit(failed ? 1 : 0)
