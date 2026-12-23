import type { Config } from 'tailwindcss';

/**
 * A warm, muted palette. These colours replace Tailwind's own, so nothing
 * brighter can slip in. Status colours come as a text colour and a tint.
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      white: '#FFFFFF',
      /** The page behind the panels. */
      ground: '#FAF7F2',
      /** Chips, hover and the sidebar. */
      soft: '#F1EBE1',
      line: '#E0D7CA',
      ink: '#241F1A',
      muted: '#6B6157',
      accent: { DEFAULT: '#8A4630', hover: '#713824', tint: '#F3E4DB' },
      good: { DEFAULT: '#4F6B45', tint: '#E7ECDF' },
      attention: { DEFAULT: '#8F6420', tint: '#F5E8CF' },
      urgent: { DEFAULT: '#9A3B2A', tint: '#F5DFD8' },
      info: { DEFAULT: '#5E574E', tint: '#EFE9E0' },
    },
    extend: {
      // From this width on, a lead's summary and email fit side by side.
      screens: { wide: '1400px' },
    },
  },
  plugins: [],
};

export default config;
