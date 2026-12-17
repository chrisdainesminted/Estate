import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Pages fade into each other. A browser decides this before the stylesheet at
// the end of <head> is in, so the rule goes at the top of every page.
const pageFade = {
  name: 'page-fade',
  transformIndexHtml: () => [{ tag: 'style', children: '@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}', injectTo: 'head-prepend' }],
};

export default defineConfig({
  // Relative asset paths so the build also works when hosted under a sub-path.
  base: './',
  plugins: [react(), tailwindcss(), pageFade],
  build: {
    chunkSizeWarningLimit: 800,
    // The homepage at /, the app at /app/, and the public pages beside them.
    rollupOptions: { input: { home: 'index.html', app: 'app/index.html', rent: 'rent/index.html', listing: 'listing/index.html', homes: 'homes/index.html', terms: 'terms/index.html', privacy: 'privacy/index.html', about: 'about/index.html', contact: 'contact/index.html', partners: 'partners/index.html', methods: 'methods/index.html', lenders: 'lenders/index.html', sell: 'sell/index.html', account: 'account/index.html' } },
  },
  test: {
    environment: 'node',
  },
});
