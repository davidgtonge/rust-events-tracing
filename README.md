# rust-events-tracing

Keystroke boundary tracing demo for the [Make TypeScript Boring](https://dave.tonge.org/articles/make-ts-boring/) article.

A minimal text input whose state lives in a Rust/Wasm engine behind engine-shell. Each keystroke is timed across:

- main thread encode → worker
- Wasm `handle_input`
- worker → main round-trip
- CBOR decode, patch apply, Preact re-render

Built on [@dtonge/engine-shell](https://github.com/davidgtonge/engine-shell).

## Commands

```bash
npm install
npm run dev       # http://localhost:5174
npm run build     # dist/ (set GITHUB_PAGES=true for GitHub Pages base path)
```

## Live demo

https://davidgtonge.github.io/rust-events-tracing/

## Deploy (GitHub Pages)

1. Create the repo `davidgtonge/rust-events-tracing` and push this tree (`git submodule update --init` required).
2. In repo **Settings → Pages**, set source to **GitHub Actions**.
3. Push to `main` — `.github/workflows/deploy-pages.yml` builds Wasm and publishes `dist/`.
