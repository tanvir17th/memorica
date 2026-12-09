import type { Config } from "tailwindcss";

/**
 * Tailwind v3.4 is pinned on purpose: the legacy site was built against the
 * v3 Play CDN, and v4 changes default border colour, shadow/blur/radius scales
 * and several utilities. Staying on v3 keeps the port pixel-identical.
 * See docs/DECISIONS.md (D-04).
 */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#1D1F7C",
          ink: "#1E1B4B",
          plum: "#47164e",
          violet: "#6D28D9",
          "violet-dark": "#5B21B6",
          magenta: "#ad42c9",
          orchid: "#a948cc",
          "orchid-dark": "#8130b6",
          lavender: "#F9F7FF",
          lilac: "#ede5fa",
          mist: "#f1ecfb",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "sans-serif"],
        display: ["var(--font-playfair)", "serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
