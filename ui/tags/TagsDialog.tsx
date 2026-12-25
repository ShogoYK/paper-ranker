import { useRef, useState } from "react";
import { allTasks, extraTag, userTags } from "@/api/snapshot";
import type { Tag } from "@/api/types";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { nextTagColor } from "@/form/tagColors";
import { useLibrary } from "@/library/LibraryProvider";
import { ConfirmDeleteTag } from "./ConfirmDeleteTag";
import { NewTagRow } from "./NewTagRow";
import { EDITING_FIELD, TagRow } from "./TagRow";

export function TagsDialog({ onClose }: { onClose: () => void }) {
  const library = useLibrary();
  const { snapshot } = library;
  const [deleting, setDeleting] = useState<Tag | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [draftKey, setDraftKey] = useState<number | null>(null);
  const draftsOpened = useRef(0);
  const usage = (tag: Tag) => allTasks(snapshot).filter((ranked) => ranked.task.tags.includes(tag.id)).length;

  const openDraft = () => {
    draftsOpened.current += 1;
    setDraftKey(draftsOpened.current);
  };
  const closeDraft = (key: number) => setDraftKey((current) => (current === key ? null : current));

  const deleteTag = async (tag: Tag) => {
    setDeleting(null);
    const outcome = await library.deleteTag(tag.id);
    setFailure(outcome.kind === "failed" ? outcome.message : null);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] gap-0 overflow-y-auto rounded-[14px] bg-card px-6 pt-[22px] pb-5 sm:max-w-[560px]"
        onEscapeKeyDown={(event) => {
          if ((event.target as Element | null)?.closest(EDITING_FIELD)) event.preventDefault();
        }}
      >
        <DialogHeader className="mb-3 gap-1.5">
          <DialogTitle className="font-title text-[22px] font-semibold">Tags</DialogTitle>
          <DialogDescription className="text-[12.5px]">A cor vale para a etiqueta nas duas telas.</DialogDescription>
        </DialogHeader>
        <TagRow tag={extraTag(snapshot)} system />
        <div className="my-2 border-t border-muted" />
        {userTags(snapshot).map((tag) => (
          <TagRow key={tag.id} tag={tag} system={false} onDelete={() => setDeleting(tag)} />
        ))}
        {draftKey !== null && <NewTagRow key={draftKey} color={nextTagColor(snapshot.tags)} onFinished={() => closeDraft(draftKey)} />}
        <div className="mt-2.5">
          <Button type="button" variant="outline" onClick={openDraft}>
            + Nova tag
          </Button>
        </div>
        {failure && (
          <div className="mt-3">
            <Notice>{failure}</Notice>
          </div>
        )}
        <DialogFooter className="mt-5">
          <Button type="button" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
      {deleting && <ConfirmDeleteTag tag={deleting} usage={usage(deleting)} onCancel={() => setDeleting(null)} onConfirm={() => void deleteTag(deleting)} />}
    </Dialog>
  );
}
