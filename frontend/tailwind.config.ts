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
          DEFAULT: "#22c55e",
          muted: "#14532d",
        },
        bear: {
          DEFAULT: "#ef4444",
          muted: "#7f1d1d",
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
