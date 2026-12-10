import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
      },
      colors: {
        navy: {
          900: "#0F2958",
          800: "#173773",
        },
        sdg: {
          5: "#FF3A21",
          8: "#A21942",
          16: "#00689D",
        },
      },
    },
  },
  plugins: [],
};

export default config;
