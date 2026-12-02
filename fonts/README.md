# Bundled typography

The app self-hosts the following Fontsource packages through Vite; WOFF2 files are bundled into `dist/assets` and cached by the service worker:

- Be Vietnam Pro — headings and key controls; SIL Open Font License 1.1. Copyright Lâm Bảo, Tony Le, ViệtAnh Nguyễn.
- Nunito — body text; SIL Open Font License 1.1. Copyright The Nunito Project Authors.

Both families include `latin` and `vietnamese` subsets. `npm run verify:fonts` checks the packaged subset CSS, referenced WOFF2 files, and every character in the Vietnamese coverage sample before release.

Upstream packages: `@fontsource/be-vietnam-pro` and `@fontsource/nunito` (Fontsource, version 5.3.x). The package distributions include their OFL license texts.
