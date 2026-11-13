import "./polyfills";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "@solana/wallet-adapter-react-ui/styles.css";

// Отключаем StrictMode для предотвращения повторного уничтожения контекста Phaser
ReactDOM.createRoot(document.getElementById("root")!).render(
  <App />
);
