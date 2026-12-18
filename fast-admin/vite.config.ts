import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

function safeSvelteKitFetchPlugin(): Plugin {
  return {
    name: 'safe-sveltekit-window-fetch',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = id.split('?')[0].replace(/\\/g, '/');
      if (!cleanId.endsWith('@sveltejs/kit/src/runtime/client/fetcher.js')) {
        return null;
      }
      if (!code.includes('window.fetch =')) {
        return null;
      }
      const patched = code
        .replace(
          /\twindow\.fetch = \(input, init\) => \{/g,
          '\ttry { window.fetch = (input, init) => {'
        )
        .replace(
          /\t\treturn native_fetch\(input, init\);\r?\n\t\};/g,
          (match) => `${match} } catch {}`
        );
      return patched === code ? null : { code: patched, map: null };
    }
  };
}

export default defineConfig({
  plugins: [safeSvelteKitFetchPlugin(), tailwindcss(), sveltekit()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false
  }
});
