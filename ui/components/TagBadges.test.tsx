import { render, screen } from "@testing-library/react";
import { TagBadges } from "./TagBadges";

const tags = ["Teoria", "Método", "Ética"].map((name) => ({ id: name, name, color: "#8CC5A3" }));

test("the hidden tags are counted in the singular when only one is left", () => {
  render(<TagBadges tags={tags} limit={2} />);
  expect(screen.getByRole("img", { name: "Mais 1 tag: Ética" })).toHaveTextContent("+1");
});

test("the hidden tags are counted in the plural", () => {
  render(<TagBadges tags={tags} limit={1} />);
  expect(screen.getByRole("img", { name: "Mais 2 tags: Método, Ética" })).toHaveTextContent("+2");
});
