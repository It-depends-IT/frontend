import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

function resolveOrigin(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const backendUrl = env.BACKEND_URL?.trim();
  const backendOrigin = resolveOrigin(backendUrl);

  return {
    plugins: [react()],
    server: backendUrl
      ? {
          proxy: {
            '/api': {
              target: backendUrl,
              changeOrigin: true,
              secure: false,
              xfwd: true,
              configure: (proxy) => {
                proxy.on('proxyReq', (proxyReq) => {
                  if (backendOrigin && proxyReq.getHeader('origin')) {
                    proxyReq.setHeader('origin', backendOrigin);
                  }
                });
              },
            },
          },
        }
      : undefined,
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './__tests__/setup.ts',
      include: ['__tests__/**/*.test.{ts,tsx}'],
    },
  };
});
