import { bringToFront, reconcileDeck } from "./deck";

test("an empty deck takes the core order", () => {
  expect(reconcileDeck([], ["a", "b"])).toEqual(["a", "b"]);
});

test("a session swap survives a new snapshot", () => {
  expect(reconcileDeck(["b", "a"], ["a", "b"])).toEqual(["b", "a"]);
});

test("when the front task leaves, the one right behind takes over", () => {
  expect(reconcileDeck(["b", "a", "c"], ["a", "c"])).toEqual(["a", "c"]);
});

test("a task started now enters at the end", () => {
  expect(reconcileDeck(["b", "a"], ["a", "b", "c"])).toEqual(["b", "a", "c"]);
});

test("bringing a task to the front swaps it with the first", () => {
  expect(bringToFront(["a", "b", "c"], "c")).toEqual(["c", "b", "a"]);
});

test("bringing an unknown task to the front changes nothing", () => {
  expect(bringToFront(["a", "b"], "z")).toEqual(["a", "b"]);
});
