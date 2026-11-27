/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        garden: {
          dark: "#0b1a10",
          card: "#12281b",
          border: "#1f442d",
          accent: "#2ecc71",
          gold: "#f1c40f",
        },
      },
    },
  },
  plugins: [],
};
