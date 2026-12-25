import { createContext, useEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

export const ROW_ACTIONS_HIDDEN_UNTIL_REVEALED =
  "opacity-0 group-data-[revealed=true]:opacity-100 group-data-[layout=touch]:opacity-100";

export const COARSE_POINTER_QUERY = "(pointer: coarse)";

function subscribeToPointer(onChange: () => void) {
  const media = window.matchMedia(COARSE_POINTER_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const primaryPointerIsCoarse = () => window.matchMedia(COARSE_POINTER_QUERY).matches;

export const RowMenuOpenChange = createContext<(open: boolean) => void>(() => {});

type InputKind = "keyboard" | "pointer";

function useLatestInputKind() {
  const latest = useRef<InputKind>("keyboard");
  useEffect(() => {
    const keyboard = () => (latest.current = "keyboard");
    const pointer = () => (latest.current = "pointer");
    document.addEventListener("keydown", keyboard, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("keydown", keyboard, true);
      document.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
  return latest;
}

export interface RowReveal<T extends HTMLElement> {
  revealed: boolean;
  rowProps: {
    ref: RefObject<T | null>;
    "data-revealed": boolean;
    "data-layout": "overlay" | "touch";
    onPointerEnter(event: ReactPointerEvent): void;
    onPointerLeave(event: ReactPointerEvent): void;
    onFocus(event: FocusEvent<T>): void;
    onBlur(event: FocusEvent<T>): void;
    onPointerDown(event: ReactPointerEvent): void;
  };
  spendTapOnReveal(): boolean;
  actionsProps: {
    "data-row-actions": true;
    onPointerDownCapture(event: ReactPointerEvent): void;
    onClickCapture(event: MouseEvent): void;
  };
  onMenuOpenChange(open: boolean): void;
}

export function useRowReveal<T extends HTMLElement>(): RowReveal<T> {
  const row = useRef<T | null>(null);
  const [pointerInside, setPointerInside] = useState(false);
  const [keyboardFocusInside, setKeyboardFocusInside] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tapped, setTapped] = useState(false);
  const swallowNextClick = useRef(false);
  const lastPointer = useRef<string | null>(null);
  const latestInput = useLatestInputKind();
  const coarse = useSyncExternalStore(subscribeToPointer, primaryPointerIsCoarse);
  const revealed = pointerInside || keyboardFocusInside || tapped || menuOpen;

  useEffect(() => {
    if (!tapped) return;
    const tapAway = (event: PointerEvent) => {
      if (!row.current?.contains(event.target as Node)) setTapped(false);
    };
    document.addEventListener("pointerdown", tapAway);
    return () => document.removeEventListener("pointerdown", tapAway);
  }, [tapped]);

  return {
    revealed,
    rowProps: {
      ref: row,
      "data-revealed": revealed,
      "data-layout": coarse ? "touch" : "overlay",
      onPointerEnter: (event) => event.pointerType !== "touch" && setPointerInside(true),
      onPointerLeave: (event) => event.pointerType !== "touch" && setPointerInside(false),
      onFocus: (event) => {
        if (event.currentTarget.contains(event.target)) setKeyboardFocusInside(latestInput.current === "keyboard");
      },
      onBlur: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocusInside(false);
      },
      onPointerDown: (event) => {
        lastPointer.current = event.pointerType;
      },
    },
    spendTapOnReveal: () => {
      if (lastPointer.current !== "touch") return false;
      setTapped(true);
      return !coarse && !revealed;
    },
    actionsProps: {
      "data-row-actions": true,
      onPointerDownCapture: (event) => {
        swallowNextClick.current = event.pointerType === "touch" && !coarse && !revealed;
        if (swallowNextClick.current) event.stopPropagation();
      },
      onClickCapture: (event) => {
        if (!swallowNextClick.current) return;
        swallowNextClick.current = false;
        event.preventDefault();
        event.stopPropagation();
        setTapped(true);
      },
    },
    onMenuOpenChange: setMenuOpen,
  };
}
