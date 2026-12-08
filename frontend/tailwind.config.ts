import type { Config } from "tailwindcss";

const config: Config = {
  safelist: ["avizor-text-gold-hover", "pl-immersive"],
  content: [
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // Acento cromo: reemplaza a emerald
        accent: {
          "100": "#f0f2f8",
          "200": "#e0e4f0",
          "300": "#ccd0e8",
          "400": "#b8bcd8",
          "500": "#9ea4c0",
          "600": "#7a80a4",
          "950": "#16182a",
        },
        bull: {
          DEFAULT: "#1a7a40",
          muted: "#d1f0de",
        },
        bear: {
          DEFAULT: "#c0392b",
          muted: "#fce8e6",
        },
        gold: {
          DEFAULT: "#b8860b",
          light: "#f5e6b8",
          dark: "#7a5800",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular"],
      },
      boxShadow: {
        terminal: "0 0 0 1px rgba(56,56,74,0.9), 0 18px 50px -24px rgba(0,0,0,0.6)",
      },
    },
  },
  plugins: [],
};

export default config;
