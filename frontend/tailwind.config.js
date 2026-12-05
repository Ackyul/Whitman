/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Paleta oficial WILLMAN: Azul Real / Azul Noche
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
    },
  },
  plugins: [],
};
