import adapterNode from '@sveltejs/adapter-node';
import adapterVercel from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: isVercel
      ? adapterVercel()
      : adapterNode({
          out: 'build'
        }),
    csrf: {
      trustedOrigins: ['*']
    }
  }
};

export default config;
