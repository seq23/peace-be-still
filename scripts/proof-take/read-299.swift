import AppKit
import Vision

// Throwaway (not for merging). Run inside the captured tree; argument 1 is a checkout of the commit BEFORE the take
// (the approved pictures). It (1) reads every new picture for the made-for-you row, a price, "coming soon", an
// "own words" line and the Chinese sleep-aid word; (2) compares every picture with the approved one, pixels and words;
// (3) draws sheet.jpg: the 21 that carried the row, then every other picture that differs, approved beside new.
let fm = FileManager.default
let old = CommandLine.arguments[1]
let want: [(String, String, Bool)] = [  // name, pattern, fails the run
  ("row", "made for (you|me)|(^| )para ti( |$)|为你定制|為你訂製|為你定製|나를 위한|나를 위해", true),
  ("price-or-soon", "\\$\\s?[0-9]|[0-9]\\.99|US\\$|₩\\s?[0-9]|¥\\s?[0-9]|coming soon|próximamente|출시 예정|即将推出|即將推出", true),
  ("own-words", "your own words|your words|tus propias palabras|tus palabras|내 말로|你自己的话|你自己的話|用自己的话|用自己的話", false),
  ("sleep-aid", "助眠", false),
]
let res = try want.map { ($0.0, try NSRegularExpression(pattern: $0.1, options: [.caseInsensitive]), $0.2) }

func image(_ path: String) -> CGImage? {
  guard let ns = NSImage(contentsOfFile: path) else { return nil }
  return ns.cgImage(forProposedRect: nil, context: nil, hints: nil)
}
func words(_ cg: CGImage, _ f: String) -> [String]? {
  let req = VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  if f.contains("zh-CN") || f.contains("zh-Hans") { req.recognitionLanguages = ["zh-Hans", "en-US"] }
  else if f.contains("zh-TW") || f.contains("zh-Hant") { req.recognitionLanguages = ["zh-Hant", "en-US"] }
  else if f.contains("/ko/") || f.contains("ko-KR") { req.recognitionLanguages = ["ko-KR", "en-US"] }
  else if f.contains("es-US") || f.contains("es-MX") { req.recognitionLanguages = ["es-ES", "en-US"] }
  else { req.recognitionLanguages = ["en-US"] }
  do { try VNImageRequestHandler(cgImage: cg, options: [:]).perform([req]) } catch { print("OCR FAILED", f, error); return nil }
  return (req.results ?? []).compactMap { $0.topCandidates(1).first?.string }
}
func pixels(_ cg: CGImage) -> [UInt8] {
  var buf = [UInt8](repeating: 0, count: cg.width * cg.height * 4)
  buf.withUnsafeMutableBytes { p in
    let ctx = CGContext(data: p.baseAddress, width: cg.width, height: cg.height, bitsPerComponent: 8, bytesPerRow: cg.width * 4,
                        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.draw(cg, in: CGRect(x: 0, y: 0, width: cg.width, height: cg.height))
  }
  return buf
}
// Share of pixels that visibly changed, and the box around them (top-left origin).
func delta(_ a: CGImage, _ b: CGImage) -> (Double, String) {
  let pa = pixels(a), pb = pixels(b), w = a.width, h = a.height
  var n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0
  for y in 0..<h {
    for x in 0..<w {
      let i = (y * w + x) * 4
      if abs(Int(pa[i]) - Int(pb[i])) > 32 || abs(Int(pa[i+1]) - Int(pb[i+1])) > 32 || abs(Int(pa[i+2]) - Int(pb[i+2])) > 32 {
        n += 1; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y)
      }
    }
  }
  return (Double(n) / Double(w * h), n == 0 ? "-" : "x \(x0)-\(x1) y \(y0)-\(y1) of \(w)x\(h)")
}
// Words compared without spacing and without clock times.
func norm(_ lines: [String]) -> String {
  lines.joined().replacingOccurrences(of: "[0-9]{1,2}:[0-9]{2}", with: "T", options: .regularExpression)
    .replacingOccurrences(of: "\\s", with: "", options: .regularExpression)
}
func pngs(_ base: String) -> [String] {
  var out: [String] = []
  for root in ["store/app-store", "store/google-play/main", "store/google-play/custom"] {
    let en = fm.enumerator(atPath: base + "/" + root)!
    while let p = en.nextObject() as? String { if p.hasSuffix(".png") && !p.hasSuffix("icon-512.png") { out.append(root + "/" + p) } }
  }
  return out.sorted()
}

// The 21 pictures that carried the made-for-you row on the approved capture.
var list: [String] = []
for size in ["APP_IPHONE_65", "APP_IPHONE_67"] {
  list.append("store/app-store/en-US/\(size)/07-psalms.png")
  list.append("store/app-store/es-MX/\(size)/05-stories.png")
  list.append("store/app-store/es-MX/\(size)/07-psalms.png")
}
list.append("store/google-play/main/es-US/phone/05-stories.png")
for p in ["grief/en-US/phone/04-nights", "grief/es-US/phone/04-nights", "imagination-nights/en-US/phone/03-nights",
          "imagination-nights/en-US/phone/08-free", "mi-refugio/es-US/phone/04-stories", "psalm-nights/en-US/phone/02-psalms",
          "psalm-nights/en-US/phone/04-books", "psalm-nights/en-US/phone/08-free", "psalm-nights/es-US/phone/02-psalms",
          "psalm-nights/es-US/phone/08-free", "whispered-bible/en-US/phone/02-psalms", "whispered-bible/en-US/phone/04-books",
          "whispered-bible/en-US/phone/06-stories", "young-faith/en-US/phone/07-stories"] {
  list.append("store/google-play/custom/\(p).png")
}

let now = pngs("."), before = pngs(old)
var broken = 0, fails: [String] = [], notes: [String] = [], differs: [String] = [], same = 0
for f in before where !now.contains(f) { print("GONE", f); broken += 1 }
for f in now {
  autoreleasepool {
    guard let cg = image(f), let lines = words(cg, f) else { print("UNREADABLE", f); broken += 1; return }
    if lines.isEmpty { print("NO TEXT", f) }
    let spaced = lines.joined(separator: " "), tight = lines.joined()
    for (name, re, hard) in res {
      let found = [spaced, tight].compactMap { s -> String? in
        guard let m = re.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)), let r = Range(m.range, in: s) else { return nil }
        let a = s.index(r.lowerBound, offsetBy: -20, limitedBy: s.startIndex) ?? s.startIndex
        let b = s.index(r.upperBound, offsetBy: 20, limitedBy: s.endIndex) ?? s.endIndex
        return String(s[a..<b])
      }.first
      if let found = found { if hard { fails.append("\(name) | \(f) | \(found)") } else { notes.append("\(name) | \(f) | \(found)") } }
    }
    guard before.contains(f), let was = image(old + "/" + f) else { print("NEW", f); broken += 1; return }
    if was.width != cg.width || was.height != cg.height { print("SIZE", f, was.width, was.height, "->", cg.width, cg.height); broken += 1; return }
    let (share, box) = delta(was, cg)
    var textSame = true, gone: [String] = [], added: [String] = []
    if share > 0 {
      guard let wasLines = words(was, f) else { broken += 1; return }
      textSame = norm(wasLines) == norm(lines)
      gone = wasLines.filter { l in !norm(lines).contains(norm([l])) }
      added = lines.filter { l in !norm(wasLines).contains(norm([l])) }
    }
    let changed = share > 0.0005 || !textSame
    let row = String(format: "%.3f%% pixels, words %@, box %@", share * 100, textSame ? "same" : "differ", box)
    if list.contains(f) { print("OF21", f, "|", row, "| gone:", gone.joined(separator: " / "), "| added:", added.joined(separator: " / ")) }
    else if changed { differs.append(f); print("DIFFERS", f, "|", row, "| gone:", gone.joined(separator: " / "), "| added:", added.joined(separator: " / ")) }
    else { same += 1 }
  }
}
print("COUNT new \(now.count), approved \(before.count), the 21, others unchanged \(same), others differing \(differs.count)")
for h in fails { print("FAIL-WORDS", h) }
for h in notes { print("NOTE", h) }
print("COUNT fail-words \(fails.count), notes \(notes.count)")

// The sheet: seven of the 21 per row; then the others that differ, three approved|new pairs per row.
let w = 360, h = 780, label = 44, per = 7
var cells: [(Int, Int, String, String)] = []  // column, row, path, title
for (i, p) in list.enumerated() { cells.append((i % per, i / per, p, "\(i + 1).")) }
var top = (list.count + per - 1) / per
for (i, p) in differs.enumerated() {
  let col = (i % 3) * 2, row = top + i / 3
  cells.append((col, row, old + "/" + p, "APPROVED"))
  cells.append((col + 1, row, p, "NEW"))
}
top += (differs.count + 2) / 3
let size = NSSize(width: w * per, height: (h + label) * top)
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(size.width), pixelsHigh: Int(size.height), bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
NSColor.white.setFill(); NSRect(origin: .zero, size: size).fill()
var drawn = 0
for (col, row, path, title) in cells {
  let x = col * w, y = Int(size.height) - row * (h + label)
  let short = path.replacingOccurrences(of: old + "/", with: "").replacingOccurrences(of: "store/", with: "")
    .replacingOccurrences(of: "/phone", with: "").replacingOccurrences(of: ".png", with: "")
  let parts = short.split(separator: "/").map(String.init)
  let font: [NSAttributedString.Key: Any] = [.font: NSFont.boldSystemFont(ofSize: 14), .foregroundColor: NSColor.red]
  ("\(title) " + parts.dropLast().joined(separator: "/")).draw(at: NSPoint(x: x + 4, y: y - 19), withAttributes: font)
  parts.last!.draw(at: NSPoint(x: x + 4, y: y - 38), withAttributes: font)
  autoreleasepool {
    guard let cg = image(path) else { print("SHEET MISSING", path); broken += 1; return }
    // keep each picture's own shape inside its cell
    let scale = min(Double(w - 8) / Double(cg.width), Double(h - 4) / Double(cg.height))
    let dw = Double(cg.width) * scale, dh = Double(cg.height) * scale
    NSImage(cgImage: cg, size: .zero).draw(in: NSRect(x: Double(x + 4), y: Double(y - label) - dh, width: dw, height: dh))
    drawn += 1
  }
}
NSGraphicsContext.restoreGraphicsState()
try rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8])!.write(to: URL(fileURLWithPath: "sheet.jpg"))
print("SHEET drawn \(drawn) of \(cells.count); the 21 listed \(list.count)")
if drawn != cells.count || list.count != 21 || broken > 0 || !fails.isEmpty { print("RESULT FAIL broken \(broken) fail-words \(fails.count)"); exit(1) }
print("RESULT PASS")
