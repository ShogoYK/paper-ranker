import { durationText, maskDuration, minutesOfDuration } from "./duration";

test.each([
  ["3", "3"],
  ["03", "03"],
  ["030", "03:0"],
  ["0300", "03:00"],
  ["03005", "03:00"],
  ["3:", "03:"],
  ["3:30", "03:30"],
  ["03:", "03:"],
  ["03:3", "03:3"],
  ["03:305", "03:30"],
  ["1h30", "13:0"],
  ["ab", ""],
  ["", ""],
])("typing %j shows %j", (typed, shown) => {
  expect(maskDuration(typed)).toBe(shown);
});

test("hh:mm turns into minutes", () => {
  expect(minutesOfDuration("03:00")).toBe(180);
  expect(minutesOfDuration("00:45")).toBe(45);
  expect(minutesOfDuration("01:30")).toBe(90);
  expect(minutesOfDuration("00:00")).toBe(0);
  expect(minutesOfDuration("100:00")).toBe(6000);
});

test("anything that is not hours and minutes up to 59 is not a duration", () => {
  for (const text of ["3", "03", "03:0", "03:60", ":30", "03:", "1h30", "45"]) expect(minutesOfDuration(text)).toBeNull();
});

test("minutes show as hh:mm and come back the same", () => {
  expect(durationText(180)).toBe("03:00");
  expect(durationText(45)).toBe("00:45");
  expect(durationText(605)).toBe("10:05");
  expect(durationText(6000)).toBe("100:00");
  for (const minutes of [1, 59, 60, 90, 5999, 6000]) expect(minutesOfDuration(durationText(minutes))).toBe(minutes);
});
