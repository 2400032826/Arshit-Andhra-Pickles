/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        maroon: {
          900: '#4A0E17',
          700: '#6B1220',
          600: '#8A1B2D',
        },
        gold: {
          500: '#C9A24B',
          300: '#E6CF8F',
        },
        cream: {
          50: '#FFFBF2',
          100: '#F7EEDC',
        },
        ink: {
          900: '#2A1A17',
          600: '#6B5A55',
        },
        veg: {
          600: '#1E7B34',
        },
        nonveg: {
          600: '#C62828',
        },
        leaf: {
          700: '#2F5D3A',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
        telugu: ['"Noto Sans Telugu"', '"Inter"', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        btn: '12px',
        pill: '999px',
      },
      boxShadow: {
        warm: '0 6px 24px -4px rgba(107, 18, 32, 0.09)',
        'warm-lg': '0 14px 36px -6px rgba(74, 14, 23, 0.12)',
        'warm-sm': '0 2px 10px -2px rgba(107, 18, 32, 0.08)',
      },
      maxWidth: {
        container: '1200px',
      },
    },
  },
  plugins: [],
};
