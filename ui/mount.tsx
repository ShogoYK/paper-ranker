import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import App from "./App";
import { bootTheme, DARK_QUERY } from "./theme/theme";

export function mountApp(container: HTMLElement): Root {
  bootTheme(localStorage, window.matchMedia(DARK_QUERY));
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return root;
}
