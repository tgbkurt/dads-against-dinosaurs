import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const page = (name) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [react()],
  build: {
    // two pages: the game (index.html) and the Vancouver diorama (vancouver.html)
    rolldownOptions: { input: { game: page('./index.html'), vancouver: page('./vancouver.html') } },
  },
});
