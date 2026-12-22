import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "@/App";
import type { Snapshot } from "@/api/types";
import { bootTheme, DARK_QUERY } from "@/theme/theme";
import { mockCommands, type Handlers } from "./ipc";

export function renderApp({ snapshot, handlers = {} }: { snapshot: Snapshot; handlers?: Handlers }) {
  const { calls } = mockCommands({ get_snapshot: () => snapshot, ...handlers });
  const user = userEvent.setup();
  bootTheme(localStorage, window.matchMedia(DARK_QUERY));
  const view = render(<App />);
  return { user, calls, ...view };
}
