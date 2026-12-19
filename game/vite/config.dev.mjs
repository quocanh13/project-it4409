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
        // Online play (?online=<room>) talks to the game server (../server, port 9400) through the dev server.
        proxy: {
            '/ws': { target: 'ws://127.0.0.1:9400', ws: true }
        }
    },
    plugins: [
        fixViteEnvPlugin()
    ]
});
