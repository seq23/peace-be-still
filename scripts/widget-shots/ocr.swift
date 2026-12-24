// Reads the words on a screenshot with Apple's on-device text recognition and prints them with their centres
// (0 to 1, from the top left): the home screen's edit buttons are not in the accessibility tree.
// https://developer.apple.com/documentation/vision/vnrecognizetextrequest
import AppKit
import Vision

guard let image = NSImage(contentsOfFile: CommandLine.arguments[1]),
      let picture = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
  fatalError("NAMED STOP OCR_NO_PICTURE")
}
let request = VNRecognizeTextRequest()
// .fast needs no neural engine, which a runner's virtual machine may not have.
request.recognitionLevel = .fast
request.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: picture).perform([request])
let words: [[String: Any]] = (request.results ?? []).compactMap { found in
  guard let text = found.topCandidates(1).first else { return nil }
  return ["text": text.string, "x": found.boundingBox.midX, "y": 1 - found.boundingBox.midY]
}
print(String(data: try JSONSerialization.data(withJSONObject: words), encoding: .utf8)!)
