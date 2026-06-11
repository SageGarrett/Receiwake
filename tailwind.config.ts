import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1a1a2e",
        paper: "#f7f6f2",
        mist: "#e8e6df",
        accent: "#3d6b8e",
        "accent-light": "#5a8fb5",
        warn: "#c97b3a",
        danger: "#b94040",
        success: "#3a7a5a",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
