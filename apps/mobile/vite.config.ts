import { defineConfig } from 'vite';
import uniModule from '@dcloudio/vite-plugin-uni';

const uni =
  (
    uniModule as unknown as {
      default?: typeof uniModule;
    }
  ).default ?? uniModule;

export default defineConfig({
  plugins: [uni()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
