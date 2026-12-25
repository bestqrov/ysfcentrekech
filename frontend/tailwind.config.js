const plugin = require('tailwindcss/plugin');

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './pages/**/*.{js,ts,jsx,tsx,mdx}',
        './components/**/*.{js,ts,jsx,tsx,mdx}',
        './app/**/*.{js,ts,jsx,tsx,mdx}',
    ],
    darkMode: 'class',
    theme: {
        extend: {
            // Palettes driven by CSS variables (defaults in globals.css), so the
            // main colour can be changed in Paramètres › Thème — see lib/theme.ts
            colors: {
                primary: Object.fromEntries(SHADES.map(k => [k, `rgb(var(--c-primary-${k}) / <alpha-value>)`])),
                blue: Object.fromEntries(SHADES.map(k => [k, `rgb(var(--c-blue-${k}) / <alpha-value>)`])),
                indigo: Object.fromEntries(SHADES.map(k => [k, `rgb(var(--c-indigo-${k}) / <alpha-value>)`])),
            },
            fontFamily: {
                sans: ['var(--app-font)'],
            },
        },
    },
    plugins: [
        // phone: → small screens only. Never applies when printing (receipts,
        // registration sheets), whatever the paper width.
        plugin(({ addVariant }) => addVariant('phone', '@media screen and (max-width: 639px)')),
    ],
}
