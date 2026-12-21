/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        gw: {
          fundo: '#080808',
          painel: '#181818',
          texto: '#F5F5F5',
          suave: '#A5A5A5',
          destaque: '#FF8C00',
          hq: '#C81919',
          livro: '#198C3C',
          emprestado: '#5F5F5F',
          cabecalho: '#2D2D37',
          borda: '#464652',
        },
      },
      fontFamily: {
        sans: ['Segoe UI', 'Inter', 'system-ui', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
