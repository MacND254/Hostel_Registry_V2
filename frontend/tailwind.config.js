/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#1C2B39",
        inkSoft: "#2C3E50",
        paper: "#F6F1E4",
        paperDark: "#EDE4CE",
        brass: "#B0812E",
        brassDim: "#8C6A26",
        stampRed: "#9C3B2E",
        stampGreen: "#3F6B4A",
        line: "#D8CCA9",
      },
      fontFamily: {
        serif: ["Georgia", "serif"],
        sans: ["'Segoe UI'", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
}
