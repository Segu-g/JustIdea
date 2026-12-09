import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' にしておくと GitHub Pages のサブパス配下でもそのまま動く
export default defineConfig({ base: './', plugins: [react()], test: { environment: 'node' } });
