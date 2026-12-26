import Foundation
import AVFoundation
import CoreVideo
import CoreMedia
import CoreText
import CoreGraphics

// PadiMi interconnected business system - software-rendered 3D animation
// Output: renders/padimi-3d-system.mp4

let W = 2560
let H = 1440
let FPS: Int32 = 30
let RES_SCALE = Double(H) / 1080.0
let FRAMES = 900 // 30 seconds

// MARK: - Vec3

struct V3 {
    var x: Double, y: Double, z: Double
    init(_ x: Double = 0, _ y: Double = 0, _ z: Double = 0) { self.x = x; self.y = y; self.z = z }
}

func add(_ a: V3, _ b: V3) -> V3 { V3(a.x + b.x, a.y + b.y, a.z + b.z) }
func sub(_ a: V3, _ b: V3) -> V3 { V3(a.x - b.x, a.y - b.y, a.z - b.z) }
func mul(_ a: V3, _ s: Double) -> V3 { V3(a.x * s, a.y * s, a.z * s) }
func dot(_ a: V3, _ b: V3) -> Double { a.x * b.x + a.y * b.y + a.z * b.z }
func cross(_ a: V3, _ b: V3) -> V3 {
    V3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}
func len(_ a: V3) -> Double { (a.x * a.x + a.y * a.y + a.z * a.z).squareRoot() }
func norm(_ a: V3) -> V3 { let l = len(a); return l < 1e-9 ? a : mul(a, 1.0 / l) }
func lerp(_ a: V3, _ b: V3, _ t: Double) -> V3 { add(a, mul(sub(b, a), t)) }

func fract(_ x: Double) -> Double { x - floor(x) }
func hash(_ n: Double) -> Double { fract(sin(n * 127.1 + 311.7) * 43758.5453) }

// MARK: - Frame buffer (BGRA)

var buf = [UInt8](repeating: 0, count: W * H * 4)

let BG_R: Double = 0, BG_G: Double = 0, BG_B: Double = 0

func clearBuffer() {
    var row = [UInt8](repeating: 0, count: W * 4)
    var i = 0
    while i < row.count {
        row[i] = UInt8(BG_B)
        row[i + 1] = UInt8(BG_G)
        row[i + 2] = UInt8(BG_R)
        row[i + 3] = 255
        i += 4
    }
    row.withUnsafeBytes { r in
        buf.withUnsafeMutableBytes { b in
            for y in 0..<H {
                memcpy(b.baseAddress! + y * W * 4, r.baseAddress!, W * 4)
            }
        }
    }
}

@inline(__always)
func blend(_ px: Int, _ py: Int, _ r: Double, _ g: Double, _ b: Double, _ a: Double) {
    if px < 0 || px >= W || py < 0 || py >= H { return }
    let i = (py * W + px) * 4
    let nr = Double(buf[i + 2]) + r * a
    let ng = Double(buf[i + 1]) + g * a
    let nb = Double(buf[i]) + b * a
    buf[i + 2] = UInt8(min(255, max(0, nr)))
    buf[i + 1] = UInt8(min(255, max(0, ng)))
    buf[i] = UInt8(min(255, max(0, nb)))
}

func glow(_ sx: Double, _ sy: Double, _ color: V3, _ intensity: Double, _ radiusIn: Double) {
    let radius = radiusIn * RES_SCALE
    let x0 = Int(sx.rounded())
    let y0 = Int(sy.rounded())
    let r = Int(ceil(radius))
    if r < 1 { blend(x0, y0, color.x, color.y, color.z, intensity); return }
    var dy = -r
    while dy <= r {
        var dx = -r
        while dx <= r {
            let d2 = Double(dx * dx + dy * dy)
            let w = exp(-d2 / (radius * radius))
            if w > 0.02 { blend(x0 + dx, y0 + dy, color.x, color.y, color.z, intensity * w) }
            dx += 1
        }
        dy += 1
    }
}

// MARK: - Camera

struct Camera {
    var eye: V3
    var target: V3
    var fwd: V3 { norm(sub(target, eye)) }
    var right: V3 { norm(cross(fwd, V3(0, 1, 0))) }
    var up: V3 { cross(right, fwd) }

    func project(_ p: V3) -> (Double, Double, Double)? {
        let d = sub(p, eye)
        let z = dot(d, fwd)
        if z < 0.25 { return nil }
        let x = dot(d, right)
        let y = dot(d, up)
        let f = (Double(H) / 2.0) / tan(22.5 * Double.pi / 180.0)
        return (Double(W) / 2.0 + f * x / z, Double(H) / 2.0 - f * y / z, z)
    }
}

// MARK: - Drawing 3D primitives

let NEON = V3(57, 255, 20)
let SILVER = V3(167, 169, 172)
let WHITE = V3(235, 255, 230)

func drawLine3D(_ cam: Camera, _ a: V3, _ b: V3, _ color: V3, _ intensity: Double, glowRadius: Double = 0.7) {
    guard let pa = cam.project(a), let pb = cam.project(b) else { return }
    let dx = pb.0 - pa.0
    let dy = pb.1 - pa.1
    let steps = max(1, Int(max(abs(dx), abs(dy))))
    let depth = (pa.2 + pb.2) * 0.5
    let fade = 1.6 / (1.0 + depth * 0.22)
    let k = intensity * fade
    for s in 0...steps {
        let t = Double(s) / Double(steps)
        glow(pa.0 + dx * t, pa.1 + dy * t, color, k, glowRadius)
    }
}

func drawPoint3D(_ cam: Camera, _ p: V3, _ color: V3, _ intensity: Double, _ radius: Double) {
    guard let pp = cam.project(p) else { return }
    let fade = 1.6 / (1.0 + pp.2 * 0.22)
    glow(pp.0, pp.1, color, intensity * fade, radius)
}

func bezier(_ a: V3, _ c: V3, _ b: V3, _ t: Double) -> V3 {
    let u = 1 - t
    return add(add(mul(a, u * u), mul(c, 2 * u * t)), mul(b, t * t))
}

// MARK: - Scene

let LABELS_ENV = ["Sales", "Finance", "Operations", "Customers"]

let ENV: [V3] = [
    V3(2.4, 1.5, 1.1),
    V3(-2.5, 0.9, -0.9),
    V3(-1.7, -1.9, 1.2),
    V3(2.0, -1.5, -1.3)
]


func textWidth(_ line: CTLine) -> Double {
    var a: CGFloat = 0, d: CGFloat = 0, l: CGFloat = 0
    let w = CTLineGetTypographicBounds(line, &a, &d, &l)
    return Double(w)
}

func drawLabels(_ items: [(String, Double, Double, Double, Double, Double)]) {
    let sorted = items.sorted { $0.3 > $1.3 }
    let cs = CGColorSpaceCreateDeviceRGB()
    buf.withUnsafeMutableBytes { raw in
        guard let ctx = CGContext(data: raw.baseAddress, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue) else { return }
        for (text, sx, sy, depth, alpha, scale) in sorted {
            if alpha < 0.02 { continue }
            let size = min(64.0, max(12.0, 24.0 * (9.0 / depth))) * scale * RES_SCALE
            let font = CTFontCreateWithName("Menlo-Bold" as CFString, CGFloat(size.rounded()), nil)
            let attrs: [NSAttributedString.Key: Any] = [
                kCTFontAttributeName as NSAttributedString.Key: font,
                kCTForegroundColorAttributeName as NSAttributedString.Key: CGColor(red: 57.0 / 255, green: 255.0 / 255, blue: 20.0 / 255, alpha: alpha)
            ]
            let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attrs))
            let w = textWidth(line)
            ctx.textPosition = CGPoint(x: (sx - w / 2).rounded(), y: (Double(H) - sy).rounded())
            CTLineDraw(line, ctx)
        }
    }
}


struct AIWindow { let start: Double; let end: Double; let kind: Int }

let AI_WINDOWS: [AIWindow] = {
    var out: [AIWindow] = []
    var cursor = 0.07
    var i = 0
    while i < 10 {
        let h1 = hash(Double(i) * 5.3 + 0.7)
        let h2 = hash(Double(i) * 9.1 + 2.3)
        let h3 = hash(Double(i) * 13.7 + 4.1)
        let dur = 0.030 + h1 * 0.050
        if cursor + dur > 0.93 { break }
        out.append(AIWindow(start: cursor, end: cursor + dur, kind: Int(h2 * 3.0) % 3))
        cursor += dur + 0.05 + h3 * 0.09
        i += 1
    }
    return out
}()

func aiState(_ t: Double) -> (Double, Double) {
    for w in AI_WINDOWS {
        if t >= w.start && t <= w.end {
            let u = (t - w.start) / (w.end - w.start)
            let edge = min(1.0, min(u, 1 - u) / 0.22)
            switch w.kind {
            case 1: return (edge, 0.5 + 0.9 * edge)
            case 2: return (edge * ((sin(t * 190) > 0) ? 1.0 : 0.12), 1.0)
            default: return (edge, 1.0)
            }
        }
    }
    return (0, 1)
}

func renderFrame(_ t: Double) {
    clearBuffer()

    let theta = 2 * Double.pi * t + 0.4 * sin(2 * Double.pi * 2 * t)
    let radius = 7.6 + 0.7 * sin(2 * Double.pi * 2 * t)
    let eyeY = 1.5 + 1.0 * sin(2 * Double.pi * 3 * t)
    let eye = V3(radius * cos(theta), eyeY, radius * sin(theta))
    let target = V3(0.3 * sin(2 * Double.pi * t), 0.25 * cos(2 * Double.pi * 2 * t), 0)
    let cam = Camera(eye: eye, target: target)

    // soft ambient core halo
    if let cp = cam.project(V3(0, 0, 0)) {
        glow(cp.0, cp.1, NEON, 0.10, 26)
        glow(cp.0, cp.1, WHITE, 0.06, 10)
    }

    // core wireframe rings
    for ring in 0..<3 {
        var prev: V3? = nil
        for s in 0...72 {
            let a = Double(s) / 72.0 * 2 * Double.pi
            var p = V3(0.62 * cos(a), 0.62 * sin(a), 0)
            // rotate ring by time + ring axis
            let rx = 2 * Double.pi * 3 * t + Double(ring) * 0.9
            let p1 = V3(p.x, p.y * cos(rx) - p.z * sin(rx), p.y * sin(rx) + p.z * cos(rx))
            let ry = 2 * Double.pi * 2 * t + Double(ring) * 1.7
            p = V3(p1.x * cos(ry) + p1.z * sin(ry), p1.y, -p1.x * sin(ry) + p1.z * cos(ry))
            if let q = prev { drawLine3D(cam, q, p, NEON, 0.34, glowRadius: 0.5) }
            prev = p
        }
    }

    // core point cloud
    for i in 0..<70 {
        let g = Double(i) * 2.399963
        let y = 1 - 2 * (Double(i) + 0.5) / 70.0
        let r = (max(0, 1 - y * y)).squareRoot()
        var p = V3(r * cos(g), y, r * sin(g))
        p = mul(p, 0.58)
        let a1 = 2 * Double.pi * 2 * t
        let p1 = V3(p.x, p.y * cos(a1) - p.z * sin(a1), p.y * sin(a1) + p.z * cos(a1))
        let a2 = 2 * Double.pi * t
        let p2 = V3(p1.x * cos(a2) + p1.z * sin(a2), p1.y, -p1.x * sin(a2) + p1.z * cos(a2))
        drawPoint3D(cam, p2, WHITE, 0.40, 1.1)
    }

    // environment nodes: octahedron wireframe + center + orbiting electron
    let octa: [V3] = [V3(1, 0, 0), V3(-1, 0, 0), V3(0, 1, 0), V3(0, -1, 0), V3(0, 0, 1), V3(0, 0, -1)]
    let octaEdges: [(Int, Int)] = [(0, 2), (0, 3), (0, 4), (0, 5), (1, 2), (1, 3), (1, 4), (1, 5), (2, 4), (4, 3), (3, 5), (5, 2)]

    for (i, base) in ENV.enumerated() {
        let rot = 2 * Double.pi * 2 * t + Double(i) * 1.3
        let s: Double = 0.42
        var verts: [V3] = []
        for v in octa {
            var p = mul(v, s)
            let p1 = V3(p.x, p.y * cos(rot) - p.z * sin(rot), p.y * sin(rot) + p.z * cos(rot))
            p = V3(p1.x * cos(rot * 0.7) + p1.z * sin(rot * 0.7), p1.y, -p1.x * sin(rot * 0.7) + p1.z * cos(rot * 0.7))
            verts.append(add(base, p))
        }
        for (a, b) in octaEdges {
            drawLine3D(cam, verts[a], verts[b], SILVER, 0.30, glowRadius: 0.5)
        }
        drawPoint3D(cam, base, SILVER, 0.55, 2.6)
        // orbiting electron
        let ea = 2 * Double.pi * 3 * t + Double(i) * 1.9
        let eoff = V3(0.75 * cos(ea), 0.45 * sin(ea * 1.3), 0.75 * sin(ea))
        drawPoint3D(cam, add(base, eoff), NEON, 0.60, 1.6)
    }

    // core -> environment pathways, anchored on geometry surfaces
    for (i, node) in ENV.enumerated() {
        let dir = norm(node)
        let start = mul(dir, 0.70)
        let end = sub(node, mul(dir, 0.46))
        let mid = lerp(start, end, 0.5)
        let ctrl = add(mid, mul(norm(mid), 0.32))
        var prev = bezier(start, ctrl, end, 0)
        for s in 1...48 {
            let u = Double(s) / 48.0
            let p = bezier(start, ctrl, end, u)
            drawLine3D(cam, prev, p, NEON, 0.16, glowRadius: 0.5)
            prev = p
        }
        for k in 0..<3 {
            let u = fract(t * 4 + Double(i) * 0.23 + Double(k) * 0.33)
            let p = bezier(start, ctrl, end, u)
            drawPoint3D(cam, p, NEON, 0.75, 1.6)
            let p2 = bezier(start, ctrl, end, max(0, u - 0.04))
            drawPoint3D(cam, p2, NEON, 0.25, 0.9)
        }
    }

    // inter-environment links, anchored on geometry
    for i in 0..<ENV.count {
        let a = ENV[i]
        let b = ENV[(i + 1) % ENV.count]
        let dir = norm(sub(b, a))
        let start = add(a, mul(dir, 0.46))
        let end = sub(b, mul(dir, 0.46))
        let mid = lerp(start, end, 0.5)
        let ctrl = add(mid, mul(norm(mid), 0.55))
        var prev = bezier(start, ctrl, end, 0)
        for s in 1...36 {
            let u = Double(s) / 36.0
            let p = bezier(start, ctrl, end, u)
            drawLine3D(cam, prev, p, SILVER, 0.10, glowRadius: 0.45)
            prev = p
        }
        let u = fract(t * 3 + Double(i) * 0.25)
        drawPoint3D(cam, bezier(start, ctrl, end, u), SILVER, 0.40, 1.1)
    }

    // depth dust
    for i in 0..<90 {
        let h1 = hash(Double(i) * 3.1 + 0.5)
        let h2 = hash(Double(i) * 7.7 + 1.5)
        let h3 = hash(Double(i) * 11.3 + 2.5)
        var p = V3((h1 - 0.5) * 10, (h2 - 0.5) * 7, (h3 - 0.5) * 10)
        p = add(p, V3(sin(2 * Double.pi * 2 * t + Double(i)) * 0.15, cos(2 * Double.pi * 2 * t + Double(i)) * 0.15, 0))
        drawPoint3D(cam, p, SILVER, 0.10, 0.8)
    }

    // labels locked to 3D objects
    var labels: [(String, Double, Double, Double, Double, Double)] = []
    for (i, base) in ENV.enumerated() {
        if let pp = cam.project(base) { labels.append((LABELS_ENV[i], pp.0, pp.1 - 18, pp.2, 1.0, 1.0)) }
    }
    let ai = aiState(t)
    if ai.0 > 0.02, let cp = cam.project(V3(0, 0, 0)) {
        labels.append(("AI", cp.0, cp.1 + 10, cp.2, ai.0, ai.1))
    }
    drawLabels(labels)
}

// MARK: - Encode

let outPath = "renders/padimi-3d-system.mp4"
try? FileManager.default.createDirectory(atPath: "renders", withIntermediateDirectories: true)
let outURL = URL(fileURLWithPath: outPath)
try? FileManager.default.removeItem(at: outURL)

let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
let settings: [String: Any] = [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: W,
    AVVideoHeightKey: H,
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 20_000_000,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel
    ]
]
let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
input.expectsMediaDataInRealTime = false
let attrs: [String: Any] = [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: W,
    kCVPixelBufferHeightKey as String: H
]
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: attrs)
writer.add(input)
writer.startWriting()
writer.startSession(atSourceTime: .zero)

for frame in 0..<FRAMES {
    while !input.isReadyForMoreMediaData { usleep(2000) }
    renderFrame(Double(frame) / Double(FRAMES))
    var pb: CVPixelBuffer?
    if let pool = adaptor.pixelBufferPool {
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb)
    }
    guard let pixelBuffer = pb else { fatalError("no pixel buffer") }
    CVPixelBufferLockBaseAddress(pixelBuffer, [])
    if let base = CVPixelBufferGetBaseAddress(pixelBuffer) {
        let dst = base.assumingMemoryBound(to: UInt8.self)
        _ = buf.withUnsafeBytes { src in
            memcpy(dst, src.baseAddress, buf.count)
        }
    }
    CVPixelBufferUnlockBaseAddress(pixelBuffer, [])
    adaptor.append(pixelBuffer, withPresentationTime: CMTime(value: CMTimeValue(frame), timescale: FPS))
}

input.markAsFinished()
let sem = DispatchSemaphore(value: 0)
writer.finishWriting { sem.signal() }
sem.wait()

if writer.status == .completed {
    print("done: \(outPath)")
} else {
    print("failed: \(writer.status.rawValue) \(writer.error?.localizedDescription ?? "")")
    exit(1)
}
