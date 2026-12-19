import { defineConfig } from 'vite';
import { execSync } from 'child_process';

/** The commit the game is built from: a replay is exact only on the same code (see ReplayControls). */
const gameVersion = () => {
    try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() }
    catch { return 'dev' }
};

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
    define: { __GAME_VERSION__: JSON.stringify(gameVersion()) },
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
            '/ws': { target: 'ws://127.0.0.1:9400', ws: true },
            '/api': { target: 'http://127.0.0.1:9400' }
        }
    },
    plugins: [
        fixViteEnvPlugin()
    ]
});
