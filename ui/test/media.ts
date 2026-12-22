type ChangeListener = (event: MediaQueryListEvent) => void;

const listeners = new Set<ChangeListener>();
let systemDark = false;

function createMediaQueryList(query: string): MediaQueryList {
  const answersDark = query === "(prefers-color-scheme: dark)";
  return {
    media: query,
    get matches() {
      return answersDark && systemDark;
    },
    onchange: null,
    addEventListener: (_type: string, listener: ChangeListener) => {
      if (answersDark) listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: ChangeListener) => {
      listeners.delete(listener);
    },
    addListener: (listener: ChangeListener) => {
      if (answersDark) listeners.add(listener);
    },
    removeListener: (listener: ChangeListener) => {
      listeners.delete(listener);
    },
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;
}

export function installMatchMedia() {
  window.matchMedia = createMediaQueryList;
}

export function setSystemDark(dark: boolean) {
  systemDark = dark;
  const event = { matches: dark, media: "(prefers-color-scheme: dark)" } as MediaQueryListEvent;
  for (const listener of [...listeners]) listener(event);
}

export function resetSystemTheme() {
  systemDark = false;
  listeners.clear();
}
