// Makes the PDF worker used by the app: pdfjs-dist's own worker + HDR picture support (hdr-colorspace.js).
// Run after updating pdfjs-dist: node scripts/build-pdf-worker.mjs   (then update ASSETS in lib/pdf.js and next.config.mjs)
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const root = new URL('..', import.meta.url).pathname, pkg = root + 'node_modules/pdfjs-dist/'
const v = JSON.parse(readFileSync(pkg + 'package.json')).version, out = `${root}public/pdfjs-${v}-hdr1/`
let s = readFileSync(pkg + 'legacy/build/pdf.worker.mjs', 'utf8')
const put = (from, to) => { if (s.split(from).length !== 2) throw new Error('pdf.js changed, check: ' + from); s = s.replace(from, () => to) }
put('class CmykICCBasedCS extends IccColorSpace {', readFileSync(root + 'scripts/hdr-colorspace.js', 'utf8') + '\nclass CmykICCBasedCS extends IccColorSpace {')
put('          if (IccColorSpace.isUsable) {\n            try {\n              const iccCS = new IccColorSpace(stream.getBytes(), "ICCBased", numComps);',
  `          const iccBytes = stream.getBytes(), hdr = HdrIccCS.detect(iccBytes, numComps);
          if (hdr) {
            const hdrCS = new HdrIccCS(iccBytes, hdr);
            if (isRef) globalColorSpaceCache.set(null, cs[1], hdrCS);
            return hdrCS;
          }
          if (IccColorSpace.isUsable) {
            try {
              const iccCS = new IccColorSpace(iccBytes, "ICCBased", numComps);`)
s = s.replace(/\n\/\/# sourceMappingURL=.*/, '')
mkdirSync(out, { recursive: true })
for (const d of ['wasm', 'iccs']) cpSync(pkg + d, out + d, { recursive: true })
writeFileSync(out + 'pdf.worker.full.mjs', s)
execFileSync('npx', ['--yes', 'esbuild@0.25.0', out + 'pdf.worker.full.mjs', '--minify', '--format=esm', '--legal-comments=inline', '--target=safari16.4,chrome110', '--outfile=' + out + 'pdf.worker.min.mjs'], { stdio: 'inherit' })
execFileSync('rm', [out + 'pdf.worker.full.mjs'])
