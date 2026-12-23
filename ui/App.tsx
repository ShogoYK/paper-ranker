import { BackupMenu } from "@/backup/BackupMenu";
import { DialogsProvider, useDialogs } from "@/dialogs/DialogsProvider";
import { RecommendationView } from "@/views/RecommendationView";
import { TasksView } from "@/views/tasks/TasksView";
import { DeckProvider } from "@/views/recommendation/DeckProvider";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/theme/ThemeToggle";
import { Notice } from "@/components/Notice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function ErrorBanner() {
  const { error, dismissError } = useLibrary();
  if (!error) return null;
  return (
    <Notice
      action={
        <Button variant="ghost" size="sm" onClick={dismissError}>
          Fechar
        </Button>
      }
    >
      {error}
    </Notice>
  );
}

function Shell() {
  const dialogs = useDialogs();
  return (
    <div className="mx-auto flex min-h-screen max-w-[1150px] flex-col gap-4 px-6 pt-5 pb-7">
      <Tabs defaultValue="recommendation" className="gap-4">
        <header className="flex items-center gap-7 border-b border-muted pb-3">
          <h1 className="text-[13.5px] font-bold tracking-[0.22em] whitespace-nowrap uppercase [word-spacing:0.45em]">
            Paper <span className="text-brand">Ranker</span>
          </h1>
          <div className="flex-1">
            <TabsList variant="segmented">
              <TabsTrigger value="recommendation">Recomendação</TabsTrigger>
              <TabsTrigger value="tasks">Tarefas</TabsTrigger>
            </TabsList>
          </div>
          <ThemeToggle />
          <BackupMenu />
          <Button onClick={dialogs.create}>+ Nova tarefa</Button>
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
      <DeckProvider>
        <DialogsProvider>
          <Shell />
        </DialogsProvider>
      </DeckProvider>
    </LibraryProvider>
  );
}
