import type { MouseEvent } from "react";
import type { RankedTask } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useLibrary } from "@/library/LibraryProvider";

function ArticleGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-3.5"
    >
      <path d="M9 2.5h4.5V7" />
      <path d="M13.5 2.5 7 9" />
      <path d="M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" />
    </svg>
  );
}

function useOpenArticle(ranked: RankedTask) {
  const library = useLibrary();
  const { id, title, article } = ranked.task;
  return {
    article,
    label: `Abrir artigo de ${title}`,
    open: (event: MouseEvent) => {
      event.stopPropagation();
      void library.openArticle(id);
    },
  };
}

export function ArticleIconButton({ ranked }: { ranked: RankedTask }) {
  const { article, label, open } = useOpenArticle(ranked);
  if (article === null) return null;
  return (
    <button
      type="button"
      aria-label={label}
      title={article}
      onClick={open}
      className="inline-grid size-6 shrink-0 place-items-center rounded-[5px] text-brand outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <ArticleGlyph />
    </button>
  );
}

export function OpenArticleButton({ ranked, size }: { ranked: RankedTask; size: "default" | "sm" }) {
  const { article, label, open } = useOpenArticle(ranked);
  if (article === null) return null;
  return (
    <Button variant="outline" size={size} aria-label={label} title={article} onClick={open}>
      <ArticleGlyph />
      Abrir artigo
    </Button>
  );
}

export function ArticleAddressButton({ ranked }: { ranked: RankedTask }) {
  const { article, open } = useOpenArticle(ranked);
  if (article === null) return null;
  return (
    <button
      type="button"
      title={article}
      onClick={open}
      className="inline-flex min-w-0 items-center gap-1.5 rounded-sm text-left text-[13px] text-brand outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <ArticleGlyph />
      <span className="min-w-0 truncate underline underline-offset-2">{article}</span>
    </button>
  );
}
