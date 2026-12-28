import { DARK_QUERY } from "@/theme/theme";
import { COARSE_POINTER_QUERY } from "@/components/useRowReveal";

type ChangeListener = (event: MediaQueryListEvent) => void;

const answers = new Map<string, boolean>();
const listeners = new Map<string, Set<ChangeListener>>();

function listenersOf(query: string): Set<ChangeListener> {
  const known = listeners.get(query) ?? new Set<ChangeListener>();
  listeners.set(query, known);
  return known;
}

function createMediaQueryList(query: string): MediaQueryList {
  return {
    media: query,
    get matches() {
      return answers.get(query) ?? false;
    },
    onchange: null,
    addEventListener: (_type: string, listener: ChangeListener) => listenersOf(query).add(listener),
    removeEventListener: (_type: string, listener: ChangeListener) => listenersOf(query).delete(listener),
    addListener: (listener: ChangeListener) => listenersOf(query).add(listener),
    removeListener: (listener: ChangeListener) => listenersOf(query).delete(listener),
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;
}

function answer(query: string, matches: boolean) {
  answers.set(query, matches);
  const event = { matches, media: query } as MediaQueryListEvent;
  for (const listener of [...listenersOf(query)]) listener(event);
}

export function installMatchMedia() {
  window.matchMedia = createMediaQueryList;
}

export const setSystemDark = (dark: boolean) => answer(DARK_QUERY, dark);

export const setPrimaryPointerCoarse = (coarse: boolean) => answer(COARSE_POINTER_QUERY, coarse);

export function resetMedia() {
  answers.clear();
  listeners.clear();
}
