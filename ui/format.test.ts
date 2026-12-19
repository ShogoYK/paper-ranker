import { formatDeadline, formatMinutes, normalizeForSearch } from "./format";

test("minutes read as a rough duration", () => {
  expect(formatMinutes(40)).toBe("~40min");
  expect(formatMinutes(60)).toBe("~1h");
  expect(formatMinutes(240)).toBe("~4h");
  expect(formatMinutes(90)).toBe("~1h30");
  expect(formatMinutes(96)).toBe("~1h36");
  expect(formatMinutes(65)).toBe("~1h05");
});

test("a deadline keeps its calendar day in Brazil", () => {
  expect(process.env.TZ).toBe("America/Sao_Paulo");
  const today = new Date(2026, 11, 21);
  expect(formatDeadline("2026-12-25", today)).toBe("sex 25/12");
  expect(formatDeadline("2026-12-30", today)).toBe("qua 30/12");
  expect(formatDeadline("2027-01-04", today)).toBe("seg 04/01/2027");
});

test("search ignores accents and case", () => {
  expect(normalizeForSearch("Relatório MENSAL")).toBe("relatorio mensal");
});
