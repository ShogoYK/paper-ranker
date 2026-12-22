import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { bootTheme, DARK_QUERY } from "./theme/theme";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Elemento #root não encontrado em index.html");

bootTheme(localStorage, window.matchMedia(DARK_QUERY));

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
