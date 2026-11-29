/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ranch: {
          forest: '#17392c',
          sage: '#71866d',
          cream: '#f4f1e8',
          ink: '#20372c',
          copper: '#a56845',
        },
      },
    },
  },
  plugins: [],
}
