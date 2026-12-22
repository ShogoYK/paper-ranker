import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable } from "@tanstack/react-table";
import { allTasks, prerequisiteLabelOf, titleOf } from "@/api/snapshot";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";
import { taskColumns } from "./columns";
import { FilterBar } from "./FilterBar";
import { matchesFilters } from "./filters";
import { loadViewState, saveViewState, type TasksViewState } from "./viewState";

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

export function TasksView() {
  const { snapshot } = useLibrary();
  const dialogs = useDialogs();
  const [view, setView] = useState<TasksViewState>(() => loadViewState(localStorage));
  const [search, setSearch] = useState("");

  useEffect(() => saveViewState(localStorage, view), [view]);

  const rows = useMemo(
    () => allTasks(snapshot).filter((ranked) => matchesFilters(ranked, view.filters, search)),
    [snapshot, view.filters, search],
  );
  const columns = useMemo(
    () => taskColumns({ titleOf: titleOf(snapshot), prerequisiteLabel: prerequisiteLabelOf(snapshot), onEdit: dialogs.edit }),
    [snapshot, dialogs],
  );
  const editUnlessInteractive = (event: MouseEvent<HTMLTableRowElement>, id: string) => {
    const target = event.target as Element;
    if (event.currentTarget.contains(target) && !target.closest("button")) dialogs.edit(id);
  };

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting: view.sorting },
    onSortingChange: (updater) =>
      setView((current) => ({
        ...current,
        sorting: (typeof updater === "function" ? updater(current.sorting) : updater) as TasksViewState["sorting"],
      })),
    sortDescFirst: false,
    enableMultiSort: false,
    getRowId: (ranked) => ranked.task.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        filters={view.filters}
        search={search}
        onFilters={(filters) => setView((current) => ({ ...current, filters }))}
        onSearch={setSearch}
      />
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full border-collapse text-sm">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b bg-muted text-left text-muted-foreground">
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted ? ARIA_SORT[sorted] : undefined}
                      className="px-3 py-2 font-semibold whitespace-nowrap"
                    >
                      {header.column.getCanSort() ? (
                        <button className="inline-flex items-center gap-1 hover:underline" onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" && <ArrowUp aria-hidden="true" className="size-3.5 text-muted-foreground" />}
                          {sorted === "desc" && <ArrowDown aria-hidden="true" className="size-3.5 text-muted-foreground" />}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={cn("cursor-pointer border-b last:border-b-0 hover:bg-muted", row.original.task.status === "done" && "text-muted-foreground")}
                onClick={(event) => editUnlessInteractive(event, row.original.task.id)}
              >
                {row.getVisibleCells().map((cell) =>
                  cell.column.id === "title" ? (
                    <th key={cell.id} scope="row" className="min-w-40 px-3 py-2 text-left font-normal">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </th>
                  ) : (
                    <td key={cell.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-3 py-6 text-center text-muted-foreground">Nenhuma tarefa com esses filtros.</p>}
      </div>
    </div>
  );
}
