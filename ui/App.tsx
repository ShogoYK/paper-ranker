import { BackupMenu } from "@/backup/BackupMenu";
import { DialogsProvider, useDialogs } from "@/dialogs/DialogsProvider";
import { RecommendationView } from "@/views/RecommendationView";
import { TasksView } from "@/views/tasks/TasksView";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/theme/ThemeToggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function ErrorBanner() {
  const { error, dismissError } = useLibrary();
  if (!error) return null;
  return (
    <div role="alert" className="flex items-center justify-between gap-4 border-l-4 border-destructive bg-card px-4 py-3">
      <p>{error}</p>
      <Button variant="ghost" size="sm" onClick={dismissError}>
        Fechar
      </Button>
    </div>
  );
}

function Shell() {
  const dialogs = useDialogs();
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-4 px-6 py-5">
      <Tabs defaultValue="recommendation" className="gap-4">
        <header className="flex items-end justify-between gap-6 border-b pb-3">
          <h1 className="font-title text-2xl font-semibold tracking-tight">Paper Ranker</h1>
          <div className="flex items-center gap-4">
            <TabsList>
              <TabsTrigger value="recommendation">Recomendação</TabsTrigger>
              <TabsTrigger value="tasks">Tarefas</TabsTrigger>
            </TabsList>
            <ThemeToggle />
            <BackupMenu />
            <Button onClick={dialogs.create}>+ Nova tarefa</Button>
          </div>
        </header>
        <ErrorBanner />
        <TabsContent value="recommendation">
          <RecommendationView />
        </TabsContent>
        <TabsContent value="tasks">
          <TasksView />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function App() {
  return (
    <LibraryProvider>
      <DialogsProvider>
        <Shell />
      </DialogsProvider>
    </LibraryProvider>
  );
}
