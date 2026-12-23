import { DEFAULT_VIEW_STATE, loadViewState, saveViewState, type TasksViewState } from "./viewState";

const KEY = "paper-ranker:tasks-view";

test("missing or unreadable saved state falls back to the default", () => {
  expect(loadViewState(localStorage)).toEqual(DEFAULT_VIEW_STATE);
  localStorage.setItem(KEY, "{");
  expect(loadViewState(localStorage)).toEqual(DEFAULT_VIEW_STATE);
  localStorage.setItem(KEY, JSON.stringify({ version: 0, sorting: [{ id: "title", desc: true }] }));
  expect(loadViewState(localStorage)).toEqual(DEFAULT_VIEW_STATE);
  localStorage.setItem(KEY, "null");
  expect(loadViewState(localStorage)).toEqual(DEFAULT_VIEW_STATE);
});

test("a state saved before the Tag column and without Fila and Status falls back to the default", () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({ version: 1, sorting: [{ id: "deadline", desc: true }, { id: "queue", desc: false }], filters: { urgency: [5], status: ["done"], extra: "only" } }),
  );
  expect(loadViewState(localStorage)).toEqual(DEFAULT_VIEW_STATE);
});

test("invalid entries are dropped and valid ones kept", () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      version: 2,
      sorting: [{ id: "status", desc: true }, { id: "deadline", desc: true }, { id: "pages", desc: "sim" }],
      filters: { urgency: [2, 9, 5], importance: [0, 4, "5"], tag: "only", status: ["done"] },
    }),
  );
  expect(loadViewState(localStorage)).toEqual({
    sorting: [{ id: "deadline", desc: true }],
    filters: { urgency: [5], importance: [4], tag: "only" },
  });
  localStorage.setItem(KEY, JSON.stringify({ version: 2, sorting: [{ id: "queue", desc: true }], filters: { tag: "talvez" } }));
  expect(loadViewState(localStorage)).toEqual(DEFAULT_VIEW_STATE);
});

test("a saved state comes back the same", () => {
  const state: TasksViewState = {
    sorting: [{ id: "tag", desc: false }],
    filters: { urgency: [1, 3], importance: [5], tag: "none" },
  };
  saveViewState(localStorage, state);
  expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ version: 2 });
  expect(loadViewState(localStorage)).toEqual(state);
});

test("the default filters nothing and sorts nothing", () => {
  expect(DEFAULT_VIEW_STATE).toEqual({ sorting: [], filters: { urgency: [], importance: [], tag: "all" } });
});
