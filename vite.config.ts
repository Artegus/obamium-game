import { defineConfig } from 'vite';

// https://vitejs.dev/config/
export default defineConfig({
	// rutas relativas: el build funciona igual en GitHub Pages (/obamium-game/) que en la raíz
	base: './',
	server: { host: true },
	// three.js por sí solo ronda los 600 kB minificado
	build: { chunkSizeWarningLimit: 900 },
});
