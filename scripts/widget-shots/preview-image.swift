// Draws the picture older Android phones (11 and below) show for the widget: its own colours and its quiet line,
// one per app language (app/assets/widget-preview/). Run again if that line changes:
//   swift scripts/widget-shots/preview-image.swift
import AppKit

let side = 330 // 110dp at three pixels each, the widget's size
let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../app")
let out = root.appendingPathComponent("assets/widget-preview")
try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)

func colour(_ hex: Int) -> NSColor {
  NSColor(srgbRed: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1)
}

for language in ["en", "es", "ko", "zh-Hans", "zh-Hant"] {
  let data = try Data(contentsOf: root.appendingPathComponent("src/i18n/\(language).json"))
  // The file also holds lists, so only this one value is read as text.
  guard let strings = try JSONSerialization.jsonObject(with: data) as? [String: Any], let line = strings["widget.quiet"] as? String else {
    fatalError("no quiet line in \(language)")
  }
  let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: side, pixelsHigh: side, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!.retagging(with: .sRGB)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
  colour(0xF4F0E6).setFill()
  NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: side, height: side), xRadius: 72, yRadius: 72).fill()
  let paragraph = NSMutableParagraphStyle()
  paragraph.alignment = .center
  let text = NSAttributedString(string: line, attributes: [
    .font: NSFont.systemFont(ofSize: 44), .foregroundColor: colour(0x0E1A22), .paragraphStyle: paragraph, .languageIdentifier: language,
  ])
  let width = CGFloat(side - 72)
  let height = ceil(text.boundingRect(with: NSSize(width: width, height: CGFloat(side)), options: [.usesLineFragmentOrigin]).height)
  text.draw(with: NSRect(x: 36, y: (CGFloat(side) - height) / 2, width: width, height: height), options: [.usesLineFragmentOrigin])
  NSGraphicsContext.restoreGraphicsState()
  let file = out.appendingPathComponent("\(language).png")
  try bitmap.representation(using: .png, properties: [:])!.write(to: file)
  print("wrote \(language).png: \(line)")
}
