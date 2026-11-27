/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        hud: {
          bg: 'rgba(4, 12, 20, 0.72)',
          panel: 'rgba(8, 22, 34, 0.85)',
          cyan: '#46e0ff',
          sky: '#38bdf8',
          teal: '#19d3c5',
          amber: '#ffb347',
          solar: '#f59e0b',
          violet: '#a78bfa',
          danger: '#ff5470',
          text: '#cfeef7',
          dim: '#5f8ba0',
        },
      },
      fontFamily: {
        display: ['Orbitron', 'sans-serif'],
        hud: ['Rajdhani', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Cascadia Code', 'Consolas', 'monospace'],
      },
      boxShadow: {
        hud: '0 0 12px rgba(70, 224, 255, 0.25), inset 0 0 12px rgba(70, 224, 255, 0.06)',
      },
    },
  },
  plugins: [],
}
