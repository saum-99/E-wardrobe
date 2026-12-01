/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1a1f1c',
        mist: '#e8ece7',
        linen: '#f3f5f1',
        olive: '#4a5d3a',
        stone: '#6b7268',
      },
      fontFamily: {
        display: ['"Syne"', 'sans-serif'],
        body: ['"Source Sans 3"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
