/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#00ed64',
          'primary-hover': '#00b545',
          'primary-focus': '#008c34',
          'on-primary': '#001e2b',
          success: '#00ed64',
        },
        ink: '#001e2b',
        'ink-muted': '#1c2d38',
        'ink-subtle': '#3d4f5b',
        'ink-tertiary': '#5c6c7a',
        canvas: '#ffffff',
        'surface-1': '#f9fbfa',
        'surface-2': '#f4f7f6',
        'surface-3': '#001e2b',
        'surface-4': '#e3fcef',
        hairline: '#e1e5e8',
        'hairline-strong': '#c1ccd6',
        'hairline-tertiary': '#eceff1',
        overlay: 'rgba(0,30,43,0.6)',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['Source Code Pro', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        'linear-xs': '4px',
        'linear-sm': '6px',
        'linear-md': '8px',
        'linear-lg': '12px',
        'linear-xl': '16px',
        'linear-xxl': '24px',
        'linear-full': '9999px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
