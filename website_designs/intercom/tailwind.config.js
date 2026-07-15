/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#111111',
          'primary-hover': '#000000',
          'primary-focus': '#313130',
          'on-primary': '#ffffff',
          success: '#0bdf50',
        },
        ink: '#111111',
        'ink-muted': '#626260',
        'ink-subtle': '#7b7b78',
        'ink-tertiary': '#9c9fa5',
        canvas: '#f5f1ec',
        'surface-1': '#ffffff',
        'surface-2': '#ebe7e1',
        'surface-3': '#111111',
        'surface-4': '#313130',
        hairline: '#d3cec6',
        'hairline-strong': '#ebe7e1',
        'hairline-tertiary': '#c8c2b8',
        overlay: 'rgba(0,0,0,0.4)',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        'linear-xs': '4px',
        'linear-sm': '6px',
        'linear-md': '8px',
        'linear-lg': '12px',
        'linear-xl': '16px',
        'linear-xxl': '24px',
        'linear-pill': '9999px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
