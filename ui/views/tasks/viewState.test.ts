import { DEFAULT_VIEW_STATE, loadViewState, saveViewState, type TasksViewState } from "./viewState";

const KEY = "paper-ranker:tasks-view";
const KNOWN = ["fichamento", "teoria"];
const load = () => loadViewState(localStorage, KNOWN);
const store = (value: unknown) => localStorage.setItem(KEY, JSON.stringify(value));

test("missing or unreadable saved state falls back to the default", () => {
  expect(load()).toEqual(DEFAULT_VIEW_STATE);
  localStorage.setItem(KEY, "{");
  expect(load()).toEqual(DEFAULT_VIEW_STATE);
  store({ version: 0, sorting: [{ id: "title", desc: true }] });
  expect(load()).toEqual(DEFAULT_VIEW_STATE);
  localStorage.setItem(KEY, "null");
  expect(load()).toEqual(DEFAULT_VIEW_STATE);
});

test("a state saved before the Tag column and without Fila and Status falls back to the default", () => {
  store({ version: 1, sorting: [{ id: "deadline", desc: true }, { id: "queue", desc: false }], filters: { urgency: [5], status: ["done"], extra: "only" } });
  expect(load()).toEqual(DEFAULT_VIEW_STATE);
});

test("v2 state with tag \"none\" becomes extra \"none\"", () => {
  store({ version: 2, sorting: [{ id: "deadline", desc: true }], filters: { urgency: [5], importance: [4], tag: "none" } });
  expect(load()).toEqual({ sorting: [{ id: "deadline", desc: true }], filters: { urgency: [5], importance: [4], extra: "none", tags: [], tagMode: "any" } });
});

test("sorting by tag is dropped", () => {
  store({ version: 2, sorting: [{ id: "tag", desc: false }], filters: { tag: "only" } });
  expect(load().sorting).toEqual([]);
  store({ version: 3, sorting: [{ id: "tag", desc: true }], filters: {} });
  expect(load().sorting).toEqual([]);
});

test("deleted tag ids are dropped on load", () => {
  store({ version: 3, sorting: [], filters: { tags: ["teoria", "sumiu", 7, "fichamento"], tagMode: "all" } });
  expect(load().filters).toMatchObject({ tags: ["teoria", "fichamento"], tagMode: "all" });
});

test("invalid entries are dropped and valid ones kept", () => {
  store({
    version: 3,
    sorting: [{ id: "status", desc: true }, { id: "deadline", desc: true }, { id: "pages", desc: "sim" }],
    filters: { urgency: [2, 9, 5], importance: [0, 4, "5"], extra: "only", tags: "teoria", tagMode: "talvez", status: ["done"] },
  });
  expect(load()).toEqual({
    sorting: [{ id: "deadline", desc: true }],
    filters: { urgency: [5], importance: [4], extra: "only", tags: [], tagMode: "any" },
  });
  store({ version: 3, sorting: [{ id: "queue", desc: true }], filters: { extra: "talvez" } });
  expect(load()).toEqual(DEFAULT_VIEW_STATE);
});

test("a saved state comes back the same", () => {
  const state: TasksViewState = {
    sorting: [{ id: "pages", desc: false }],
    filters: { urgency: [1, 3], importance: [5], extra: "none", tags: ["teoria"], tagMode: "all" },
  };
  saveViewState(localStorage, state);
  expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ version: 3 });
  expect(load()).toEqual(state);
});

test("the default filters nothing and sorts nothing", () => {
  expect(DEFAULT_VIEW_STATE).toEqual({ sorting: [], filters: { urgency: [], importance: [], extra: "all", tags: [], tagMode: "any" } });
});
