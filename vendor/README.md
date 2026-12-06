Vendored official sql.js 1.14.0 distribution from upstream gh-pages commit 616b137c081c061a2b3866148141b4fe10bb23e7 (package.json version 1.14.0). JS blob 309c867a2df3c90bb98806d1c852b5f77ec616dc; WASM blob f6487ca37a0d13d27420a6b6c7d6d2b516a1108e. MIT license included. CI verifies both blob hashes and tests the vendored runtime directly. No CDN, npm download, or server needed at app runtime.

- `qrcode.js` comes from qrcode-generator 1.4.4 (MIT).
- `ocr/tesseract.min.js` and `ocr/worker.min.js` come from Tesseract.js 6.0.1. The embedded, non-SIMD LSTM WASM core is tesseract.js-core 6.1.2. The gzip-compressed English model comes from tessdata_fast 4.1.0. OCR assets are Apache-2.0 licensed and loaded on demand from the Pages origin.
