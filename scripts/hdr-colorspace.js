// ---- Jimmy Archives: HDR pictures (Display P3 / BT.2020 with a PQ or HLG curve, as Keynote on Mac writes them) ----
// pdf.js shows their raw numbers, which looks like a grey veil. Here they are brought down to a normal screen (sRGB):
// with the picture profile's own table (what Preview uses), or a similar curve when the profile has no table.
const HDR_CURVE = [0, 0, 0.594, 0.0026, 2.775, 0.012, 9.025, 0.0274, 24.567, 0.08, 60.362, 0.1744, 113.491, 0.288, 208.198, 0.471, 308.985, 0.621, 456.037, 0.7008, 670.472, 0.8588, 983.378, 1.1532, 1440.814, 1.638, 1744.036, 2.0112, 1e4, 11.14]; // nits, linear screen value (1 = white)
const HDR_TO_SRGB = { 1: [1, 0, 0, 0, 1, 0, 0, 0, 1], 9: [1.6605, -0.5876, -0.0728, -0.1246, 1.1329, -0.0083, -0.0182, -0.1006, 1.1187], 12: [1.2249, -0.2247, 0, -0.042, 1.0419, 0, -0.0197, -0.0786, 1.0979] };
const HDR_XYZ50 = [3.1339, -1.6169, -0.4906, -0.9788, 1.9161, 0.0335, 0.0719, -0.229, 1.4052]; // XYZ (D50) to linear sRGB
class HdrIccCS extends ColorSpace {
  static #gamma = null;
  #run;
  constructor(icc, info) {
    super("ICCBased", 3);
    this.#run = HdrIccCS.#fromTable(icc, info) || HdrIccCS.#fromCurve(info);
    HdrIccCS.#gamma ||= Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055); });
  }
  static detect(b, numComps) {
    if (numComps !== 3 || b.length < 144) return null;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(128), tags = {};
    for (let i = 0; i < n && 144 + i * 12 <= b.length; i++) { const p = 132 + i * 12; tags[String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3])] = v.getUint32(p + 4); }
    const c = tags.cicp;
    if (!c || c + 12 > b.length || (b[c + 9] !== 16 && b[c + 9] !== 18) || !HDR_TO_SRGB[b[c + 8]]) return null;
    return { v, tags, prim: b[c + 8], hlg: b[c + 9] === 18 };
  }
  static #fromTable(b, { v, tags }) {
    try {
      const T = tags.A2B0;
      if (!T || v.getUint32(T) !== 0x6d414220 || b[T + 8] !== 3 || b[T + 9] !== 3) return null;
      const oB = v.getUint32(T + 12), oMx = v.getUint32(T + 16), oM = v.getUint32(T + 20), oC = v.getUint32(T + 24), oA = v.getUint32(T + 28);
      if (oB || oM || !oMx || !oC || !oA || String.fromCharCode(...b.subarray(20, 24)) !== "XYZ ") return null;
      const g = b[T + oC], wide = b[T + oC + 16] === 2, C = T + oC + 20;
      if (g < 2 || b[T + oC + 1] !== g || b[T + oC + 2] !== g) return null;
      const curves = [];
      for (let k = 0, p = T + oA; k < 3; k++) {
        if (v.getUint32(p) !== 0x63757276) return null;
        const n = v.getUint32(p + 8);
        if (n === 1) return null;
        curves.push(Float32Array.from({ length: 4097 }, (_, i) => {
          if (!n) return (i / 4096) * (g - 1);
          const q = (i / 4096) * (n - 1), j = Math.min(n - 2, q | 0), f = q - j;
          return ((v.getUint16(p + 12 + 2 * j) * (1 - f) + v.getUint16(p + 14 + 2 * j) * f) / 65535) * (g - 1);
        }));
        p += 12 + 2 * n; p = T + (((p - T) + 3) & ~3);
      }
      const M = Array.from({ length: 12 }, (_, i) => v.getInt32(T + oMx + 4 * i) / 65536), X = HDR_XYZ50, s = 65535 / 32768; // PCS XYZ: 1.0 is stored as 32768/65535
      const m = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => s * (X[r * 3] * M[c] + X[r * 3 + 1] * M[3 + c] + X[r * 3 + 2] * M[6 + c])));
      const off = [0, 1, 2].map(r => s * (X[r * 3] * M[9] + X[r * 3 + 1] * M[10] + X[r * 3 + 2] * M[11]));
      const lut = new Float32Array(g * g * g * 3);
      for (let i = 0; i < lut.length; i += 3) {
        const t = [0, 1, 2].map(k => (wide ? v.getUint16(C + 2 * (i + k)) / 65535 : b[C + i + k] / 255));
        for (let r = 0; r < 3; r++) lut[i + r] = m[r * 3] * t[0] + m[r * 3 + 1] * t[1] + m[r * 3 + 2] * t[2] + off[r];
      }
      const [cr, cg, cb] = curves, dr = g * g * 3, dg = g * 3;
      return (r, gg, bl, out) => {
        const x = cr[(r * 4096 + 0.5) | 0], y = cg[(gg * 4096 + 0.5) | 0], z = cb[(bl * 4096 + 0.5) | 0];
        const i = Math.min(g - 2, x | 0), j = Math.min(g - 2, y | 0), k = Math.min(g - 2, z | 0), fx = x - i, fy = y - j, fz = z - k, o = i * dr + j * dg + k * 3;
        for (let c = 0; c < 3; c++) {
          const q = o + c, a = lut[q] + (lut[q + 3] - lut[q]) * fz, d = lut[q + dg] + (lut[q + dg + 3] - lut[q + dg]) * fz;
          const e = lut[q + dr] + (lut[q + dr + 3] - lut[q + dr]) * fz, h = lut[q + dr + dg] + (lut[q + dr + dg + 3] - lut[q + dr + dg]) * fz;
          const u = a + (d - a) * fy; out[c] = u + (e + (h - e) * fy - u) * fx;
        }
      };
    } catch { return null; }
  }
  static #fromCurve({ prim, hlg }) {
    const nits = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 4096;
      if (hlg) return x <= 0.5 ? (x * x) / 3 : (Math.exp((x - 0.55991073) / 0.17883277) + 0.28466892) / 12;
      const p = x ** (32 / 2523);
      return 1e4 * (Math.max(p - 0.8359375, 0) / (18.8515625 - 18.6875 * p)) ** (16384 / 2610);
    }), T = HDR_CURVE, m = HDR_TO_SRGB[prim];
    const tone = n => { let k = 2; while (k < T.length - 2 && T[k] < n) k += 2; return T[k - 1] + ((T[k + 1] - T[k - 1]) * (n - T[k - 2])) / (T[k] - T[k - 2]); };
    return (r, g, b, out) => {
      r = nits[(r * 4096 + 0.5) | 0]; g = nits[(g * 4096 + 0.5) | 0]; b = nits[(b * 4096 + 0.5) | 0];
      if (hlg) { const k = 1000 * Math.max(1e-6, 0.2627 * r + 0.678 * g + 0.0593 * b) ** 0.2; r *= k; g *= k; b *= k; }
      const mix = 0.374 * Math.max(r, g, b) + 0.626 * ((r + g + b) / 3), k = mix > 0 ? tone(mix) / mix : 0;
      for (let c = 0; c < 3; c++) out[c] = k * (m[c * 3] * r + m[c * 3 + 1] * g + m[c * 3 + 2] * b);
    };
  }
  getRgbItem(src, srcOffset, dest, destOffset) {
    const o = [0, 0, 0], c = i => Math.min(1, Math.max(0, src[srcOffset + i]));
    this.#run(c(0), c(1), c(2), o);
    for (let i = 0; i < 3; i++) dest[destOffset + i] = HdrIccCS.#gamma[(Math.min(1, Math.max(0, o[i])) * 4096 + 0.5) | 0];
  }
  getRgbBuffer(src, srcOffset, count, dest, destOffset, bits, alpha01) {
    const both = alpha01 && dest.buffer === src.buffer; // same memory in and out: read from a copy, and fill the alpha
    if (both) { src = src.slice(srcOffset, srcOffset + count * 3); srcOffset = 0; }
    const s = 1 / ((1 << bits) - 1), o = [0, 0, 0], G = HdrIccCS.#gamma, run = this.#run;
    for (let n = 0; n < count; n++, srcOffset += 3, destOffset += 3 + alpha01) {
      run(src[srcOffset] * s, src[srcOffset + 1] * s, src[srcOffset + 2] * s, o);
      for (let i = 0; i < 3; i++) { const v = o[i]; dest[destOffset + i] = G[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096 + 0.5) | 0]; }
      if (both) dest[destOffset + 3] = 255;
    }
  }
  getOutputLength(inputLength, alpha01) { return ((inputLength / 3) * (3 + alpha01)) | 0; }
}
