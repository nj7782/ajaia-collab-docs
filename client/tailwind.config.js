/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#FAF9F6',
          warm: '#F7F6F3',
          stone: '#F2F0EC',
        },
        ink: {
          DEFAULT: '#111110',
          secondary: '#57534E',
          muted: '#8C877E',
        },
        obsidian: {
          DEFAULT: '#141413',
          hover: '#292927',
        },
        hairline: 'rgba(17, 17, 16, 0.08)',
        accent: {
          DEFAULT: '#B45309',
          soft: 'rgba(180, 83, 9, 0.12)',
        },
      },
      fontFamily: {
        display: ['Newsreader', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        paper: '0 1px 2px rgba(0,0,0,0.03), 0 12px 32px rgba(0,0,0,0.04)',
        modal: '0 8px 40px rgba(17,17,16,0.12), 0 2px 8px rgba(17,17,16,0.04)',
      },
      letterSpacing: {
        display: '-0.025em',
      },
      borderRadius: {
        pill: '9999px',
        control: '10px',
      },
    },
  },
  plugins: [],
};
