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

test("invalid entries are dropped and valid ones kept", () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      version: 1,
      sorting: [{ id: "colunaAntiga", desc: false }, { id: "deadline", desc: true }, { id: "pages", desc: "sim" }],
      filters: { urgency: [2, 9, 5], importance: [0, 4, "5"], extra: "talvez", status: ["done", "archived"] },
    }),
  );
  expect(loadViewState(localStorage)).toEqual({
    sorting: [{ id: "deadline", desc: true }],
    filters: { urgency: [5], importance: [4], extra: "all", status: ["done"] },
  });
});

test("a saved state comes back the same", () => {
  const state: TasksViewState = {
    sorting: [{ id: "time", desc: false }],
    filters: { urgency: [1, 3], importance: [5], extra: "only", status: ["pending", "done"] },
  };
  saveViewState(localStorage, state);
  expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ version: 1 });
  expect(loadViewState(localStorage)).toEqual(state);
});

test("the default hides done tasks and sorts nothing", () => {
  expect(DEFAULT_VIEW_STATE).toEqual({
    sorting: [],
    filters: { urgency: [], importance: [], extra: "all", status: ["pending", "inProgress"] },
  });
});
