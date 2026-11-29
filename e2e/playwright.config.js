import { defineConfig } from '@playwright/test';

export default defineConfig({
    forbidOnly: Boolean(process.env.CI),
    use: { baseURL: 'http://127.0.0.1:4173' },
    webServer: {
        // Run from the backend dir so tsx (a backend dependency) resolves; the app now
        // imports .ts modules, so it must be started through the tsx loader.
        command: 'node --import tsx tests/browser-server.js',
        cwd: '../backend',
        url: 'http://127.0.0.1:4173/api/health',
    },
});
