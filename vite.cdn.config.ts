import { defineConfig } from 'vite';
import { resolve } from 'path';

/** The page's `echarts`, or nothing — naming the bare global throws on a page without it, before any widget is defined. */
const ECHARTS = '(globalThis.echarts||{})';

/**
 * CDN build: IIFE bundle for <script> tag usage.
 * Bundles lit, `@formdown/core` and all widgets. Only echarts remains external.
 *
 * Usage: npm run build:cdn
 */
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/cdn.ts'),
      formats: ['iife'],
      name: 'UWidgets',
      fileName: () => 'u-widgets.global.js',
    },
    rollupOptions: {
      external: ['echarts', /^echarts\//],
      output: {
        globals: {
          'echarts': ECHARTS,
          'echarts/core': ECHARTS,
          'echarts/charts': ECHARTS,
          'echarts/components': ECHARTS,
          'echarts/features': ECHARTS,
          'echarts/renderers': ECHARTS,
        },
      },
      treeshake: false,
    },
    target: 'es2021',
    sourcemap: true,
    minify: true,
  },
});
