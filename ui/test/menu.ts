import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

export async function openTaskMenu(user: UserEvent, title: string): Promise<void> {
  await user.click(screen.getByRole("button", { name: `Mais ações para “${title}”` }));
}

export async function chooseFromTaskMenu(user: UserEvent, title: string, item: "Editar" | "Excluir"): Promise<void> {
  await openTaskMenu(user, title);
  await user.click(await screen.findByRole("menuitem", { name: item }));
}
