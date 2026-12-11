import { defineConfig } from 'vite';

const fixViteEnvPlugin = () => ({
    name: 'fix-vite-env-defines',
    configureServer(server) {
        server.middlewares.use((req, _res, next) => {
            if (req.url && req.url.split('?')[0].endsWith('/node_modules/vite/dist/client/env.mjs')) {
                req.url = '/@vite/env';
            }
            next();
        });
    }
});

export default defineConfig({
    base: './',
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    phaser: ['phaser']
                }
            }
        },
    },
    server: {
        port: 8080,
        proxy: {
            '/ws': { target: 'ws://localhost:3000', ws: true }
        }
    },
    plugins: [
        fixViteEnvPlugin()
    ]
});
