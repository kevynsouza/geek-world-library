import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, o front e o back rodam em portas diferentes.
// O backend pode ser trocado pela variável de ambiente VITE_API_PROXY.
const alvo = process.env.VITE_API_PROXY || 'http://localhost:3000';

const proxy = {
  '/api': { target: alvo, changeOrigin: true },
  '/assets': { target: alvo, changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
