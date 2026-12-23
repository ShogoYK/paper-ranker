import { useEffect, useState } from "react";
import { commands } from "@/api/commands";
import { WHOLE_NUMBER } from "./draft";

type Answer = { pages: number; difficulty: number | null; minutes: number | null };

export function usePageEstimate(pagesText: string, difficultyText: string): number | null {
  const pages = WHOLE_NUMBER.test(pagesText.trim()) ? Number(pagesText.trim()) : null;
  const difficulty = difficultyText === "" ? null : Number(difficultyText);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (pages === null) return;
    let current = true;
    commands.estimateMinutes(pages, difficulty).then(
      (minutes) => current && setAnswer({ pages, difficulty, minutes }),
      () => current && setAnswer({ pages, difficulty, minutes: null }),
    );
    return () => {
      current = false;
    };
  }, [pages, difficulty]);

  const answersCurrentInput = answer !== null && pages !== null && answer.pages === pages && answer.difficulty === difficulty;
  return answersCurrentInput ? answer.minutes : null;
}
