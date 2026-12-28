import { nextTagColor, TAG_ROTATION } from "./tagColors";
import type { Tag } from "@/api/types";
import { EXTRA_TAG_ID } from "@/api/types";

const tag = (color: string, id = color): Tag => ({ id, name: id, color });

test("the rotation is the approved palette in order", () => {
  expect(TAG_ROTATION).toEqual(["#7FA7D9", "#8CC5A3", "#E8A87C", "#D98FB0", "#E4CF7A", "#9FD0D6", "#B39DDB", "#C9A27E"]);
});

test("the first rotation color goes to the first tag", () => {
  expect(nextTagColor([tag("#CDC3E6", EXTRA_TAG_ID)])).toBe("#7FA7D9");
});

test("the least used color wins, ties go by rotation order, and extra and lowercase hex are counted right", () => {
  expect(nextTagColor([tag("#7FA7D9", "a"), tag("#8cc5a3", "b"), tag("#E8A87C", "c"), tag("#2F5D8A", "d"), tag("#B39DDB", "e")])).toBe("#D98FB0");
  const everyOnce = TAG_ROTATION.map((color) => tag(color));
  expect(nextTagColor([...everyOnce, tag("#7FA7D9", "again")])).toBe("#8CC5A3");
  expect(nextTagColor([tag("#7FA7D9", EXTRA_TAG_ID)])).toBe("#7FA7D9");
});
