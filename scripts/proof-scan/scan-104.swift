import AppKit
import Vision

// Which listing pictures show the made-for-you row, an "own words" line, or the Chinese word for sleep aid.
// Usage: scan <root dir> [<picture path under root> ...]   (no paths: every png under the root)
let args = Array(CommandLine.arguments.dropFirst())
let rootPath = args[0]
let want: [(String, String)] = [
  ("row", "made for (you|me)|(^| )para ti( |$)|为你定制|為你訂製|為你定製|나를 위한|나를 위해"),
  ("own-words", "your own words|your words|tus propias palabras|tus palabras|내 말로|你自己的话|你自己的話|用自己的话|用自己的話"),
  ("sleep-aid", "助眠"),
  ("price-or-soon", "\\$\\s?[0-9]|[0-9]\\.99|US\\$|₩\\s?[0-9]|¥\\s?[0-9]|coming soon|próximamente|출시 예정|即将推出|即將推出"),
]
let res = try want.map { ($0.0, try NSRegularExpression(pattern: $0.1, options: [.caseInsensitive])) }
let root = URL(fileURLWithPath: rootPath)
var files = Array(args.dropFirst())
if files.isEmpty {
  let en = FileManager.default.enumerator(atPath: root.path)!
  while let p = en.nextObject() as? String { if p.hasSuffix(".png") { files.append(p) } }
}
files.sort()
var read = 0, hits: [String] = []
for f in files {
  autoreleasepool {
    guard let ns = NSImage(contentsOf: root.appendingPathComponent(f)),
          let cg = ns.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("UNREADABLE", f); return }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    let path = "/" + rootPath + "/" + f
    if path.contains("zh-CN") || path.contains("zh-Hans") || path.contains("zhHans") { req.recognitionLanguages = ["zh-Hans", "en-US"] }
    else if path.contains("zh-TW") || path.contains("zh-Hant") || path.contains("zhHant") { req.recognitionLanguages = ["zh-Hant", "en-US"] }
    else if path.contains("/ko/") || path.contains("ko-KR") { req.recognitionLanguages = ["ko-KR", "en-US"] }
    else if path.contains("es-US") || path.contains("es-MX") { req.recognitionLanguages = ["es-ES", "en-US"] }
    else { req.recognitionLanguages = ["en-US"] }
    do { try VNImageRequestHandler(cgImage: cg, options: [:]).perform([req]) } catch { print("OCR FAILED", f, "ERROR:", error); return }
    let lines = (req.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    if lines.isEmpty { print("NO TEXT", f); return }
    read += 1
    let spaced = lines.joined(separator: " "), tight = lines.joined()
    print("TEXT", f, "|", spaced)
    for (name, re) in res {
      let found = [spaced, tight].compactMap { s -> String? in
        guard let m = re.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)), let r = Range(m.range, in: s) else { return nil }
        let a = s.index(r.lowerBound, offsetBy: -20, limitedBy: s.startIndex) ?? s.startIndex
        let b = s.index(r.upperBound, offsetBy: 20, limitedBy: s.endIndex) ?? s.endIndex
        return String(s[a..<b])
      }.first
      if let found = found { hits.append(name + " | " + f + " | " + found) }
    }
  }
}
print("ROOT \(rootPath): pictures \(files.count), read \(read), hits \(hits.count)")
for h in hits { print(h) }
if read != files.count { exit(1) }
