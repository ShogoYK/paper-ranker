import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type Row } from "@tanstack/react-table";
import { openTasks, prerequisiteLabelOf, tagsOfTask, titleOf, userTags } from "@/api/snapshot";
import type { RankedTask, TaskId } from "@/api/types";
import { ROW_ACTIONS_HIDDEN_UNTIL_REVEALED, RowMenuOpenChange, useRowReveal } from "@/components/useRowReveal";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";
import { taskColumns } from "./columns";
import { FilterBar } from "./FilterBar";
import { matchesFilters, withoutUnknownTags } from "./filters";
import { loadViewState, saveViewState, type TasksViewState } from "./viewState";

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

export function TasksView() {
  const { snapshot } = useLibrary();
  const dialogs = useDialogs();
  const tags = useMemo(() => userTags(snapshot), [snapshot]);
  const [view, setView] = useState<TasksViewState>(() => loadViewState(localStorage, tags.map((tag) => tag.id)));
  const [search, setSearch] = useState("");

  useEffect(() => {
    const known = tags.map((tag) => tag.id);
    setView((current) => {
      const filters = withoutUnknownTags(current.filters, known);
      return filters === current.filters ? current : { ...current, filters };
    });
  }, [tags]);

  useEffect(() => saveViewState(localStorage, view), [view]);

  const rows = useMemo(
    () => openTasks(snapshot).filter((ranked) => matchesFilters(ranked, view.filters, search)),
    [snapshot, view.filters, search],
  );
  const columns = useMemo(
    () => taskColumns({ titleOf: titleOf(snapshot), prerequisiteLabel: prerequisiteLabelOf(snapshot), onEdit: dialogs.edit, tagsOf: (task) => tagsOfTask(snapshot, task) }),
    [snapshot, dialogs],
  );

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
        tags={tags}
        search={search}
        onFilters={(filters) => setView((current) => ({ ...current, filters }))}
        onSearch={setSearch}
      />
      <div className="overflow-x-auto rounded-xl border bg-card px-2.5 py-1.5">
        <table className="w-full border-separate border-spacing-0 text-[13.5px]">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted ? ARIA_SORT[sorted] : undefined}
                      className={cn(
                        "border-b px-2 py-2.5 text-left text-[11px] font-bold tracking-[0.1em] whitespace-nowrap text-muted-foreground uppercase",
                        header.column.id === "actions" && "w-[230px]",
                      )}
                    >
                      {header.column.id === "actions" ? (
                        <span className="sr-only">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                      ) : header.column.getCanSort() ? (
                        <button className="inline-flex items-center gap-1 uppercase hover:text-foreground" onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" && <ArrowUp aria-hidden="true" className="size-3 text-brand" />}
                          {sorted === "desc" && <ArrowDown aria-hidden="true" className="size-3 text-brand" />}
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
              <TaskTableRow key={row.id} row={row} onEdit={dialogs.edit} />
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-3 py-6 text-center text-muted-foreground">Nenhuma tarefa com esses filtros.</p>}
      </div>
    </div>
  );
}

const CELL = "h-11 border-t border-muted px-2 whitespace-nowrap group-first:border-t-0 group-data-[revealed=true]:bg-muted group-data-[revealed=true]:first:rounded-l-lg group-data-[revealed=true]:last:rounded-r-lg";

function TaskTableRow({ row, onEdit }: { row: Row<RankedTask>; onEdit: (id: TaskId) => void }) {
  const { rowProps, actionsProps, onMenuOpenChange } = useRowReveal<HTMLTableRowElement>();
  const id = row.original.task.id;
  const editUnlessInteractive = (event: MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as Element;
    if (event.currentTarget.contains(target) && !target.closest("button")) onEdit(id);
  };
  return (
    <tr
      {...rowProps}
      className="group cursor-pointer"
      onClick={(event) => {
        rowProps.onClick();
        editUnlessInteractive(event);
      }}
    >
      {row.getVisibleCells().map((cell) => {
        const content = flexRender(cell.column.columnDef.cell, cell.getContext());
        if (cell.column.id === "title") {
          return (
            <th key={cell.id} scope="row" className={cn(CELL, "max-w-[220px] text-left font-normal")}>
              {content}
            </th>
          );
        }
        if (cell.column.id === "actions") {
          return (
            <td key={cell.id} className={cn(CELL, "text-right")}>
              <div
                {...actionsProps}
                className={cn("inline-flex", ROW_ACTIONS_HIDDEN_UNTIL_REVEALED)}
              >
                <RowMenuOpenChange.Provider value={onMenuOpenChange}>{content}</RowMenuOpenChange.Provider>
              </div>
            </td>
          );
        }
        return (
          <td key={cell.id} className={CELL}>
            {content}
          </td>
        );
      })}
    </tr>
  );
}
