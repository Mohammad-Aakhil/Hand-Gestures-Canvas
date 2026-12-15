import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const WASM_DIR = path.resolve('node_modules/@mediapipe/tasks-vision/wasm')
const WASM_ROUTE = '/mediapipe/wasm'
// The SIMD build plus the fallback for browsers without WASM SIMD.
const WASM_FILES = [
  'vision_wasm_internal.js',
  'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js',
  'vision_wasm_nosimd_internal.wasm',
]

/**
 * Serves MediaPipe's WASM runtime straight from node_modules, byte for byte.
 * The loader is a classic script, so it must not go through Vite's module
 * transform. Serving it from the installed package also keeps the runtime
 * version identical to the JS API version.
 */
function mediapipeWasm() {
  return {
    name: 'mediapipe-wasm',
    configureServer(server) {
      server.middlewares.use(WASM_ROUTE, (req, res, next) => {
        const name = path.basename((req.url ?? '').split('?')[0])
        if (!WASM_FILES.includes(name)) return next()
        res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')
        fs.createReadStream(path.join(WASM_DIR, name)).pipe(res)
      })
    },
    generateBundle() {
      for (const name of WASM_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `${WASM_ROUTE.slice(1)}/${name}`,
          source: fs.readFileSync(path.join(WASM_DIR, name)),
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), mediapipeWasm()],
})
