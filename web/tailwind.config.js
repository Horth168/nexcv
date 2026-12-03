/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#101827', 800: '#1B2537', 700: '#26324A' },
        brand: { DEFAULT: '#356AE6', 600: '#2A58C7', 50: '#EEF3FD', 100: '#DCE6FB' },
        soft: '#F8FAFC',
        slate2: '#64748B',
        gold: { DEFAULT: '#C7A66A', 50: '#FAF5EC' },
        success: '#15966A',
      },
      fontFamily: {
        sans: ['"Inter Variable"', '"Noto Sans Khmer Variable"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(16,24,39,.06), 0 8px 24px rgba(16,24,39,.06)' },
    },
  },
  plugins: [],
}
