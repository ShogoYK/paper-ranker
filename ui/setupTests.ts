import "@testing-library/jest-dom/vitest";
import { clearMocks } from "@tauri-apps/api/mocks";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverStub;
Element.prototype.scrollIntoView = () => {};
Element.prototype.hasPointerCapture = () => false;
Element.prototype.releasePointerCapture = () => {};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 21, 9));
});

afterEach(() => {
  clearMocks();
  localStorage.clear();
  vi.useRealTimers();
});
