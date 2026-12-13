import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

// El lector de fotos (OCR) funciona dentro del navegador con archivos servidos por el propio CRM:
// se copian a public/ocr al arrancar y al compilar (public/ocr no se sube a git).
const ocr = () => ({
  name: 'copiar-ocr',
  buildStart() {
    const copias = [
      ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
      ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
      ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
      ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
      ['node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz', 'lang/spa.traineddata.gz'],
    ]
    for (const [de, a] of copias) {
      const fin = join('public/ocr', a)
      mkdirSync(dirname(fin), { recursive: true })
      copyFileSync(de, fin)
    }
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ocr()],
  server: {
    host: true,
  },
})
