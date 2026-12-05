import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Paleta oficial WILLMAN: Azul Real / Azul Noche (mantiene el token burgundy para compatibilidad)
        burgundy: {
          50: '#eef5ff',
          100: '#d9e8ff',
          200: '#bcd6ff',
          300: '#8ebbff',
          400: '#5996ff',
          500: '#296eff',
          600: '#1450eb',
          700: '#0c3cc9',
          800: '#082d99',
          850: '#06247d',
          900: '#041a5e',
          950: '#020f3b',
        },
        // Acento oficial WILLMAN: Amarillo Escudo
        lionGold: {
          300: '#fef08a',
          400: '#fde047',
          500: '#ffd400',
          600: '#eab308',
          700: '#ca8a04',
        }
      },
      boxShadow: {
        'burgundy-glow': '0 0 25px -5px rgba(8, 45, 153, 0.45)',
        'gold-glow': '0 0 25px -5px rgba(255, 212, 0, 0.45)',
      }
    },
  },
  plugins: [],
};
export default config;
