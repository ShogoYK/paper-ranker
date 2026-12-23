import { emptyForm } from "./draft";
import { DETAILS_PLACEHOLDER, detailsSummary } from "./details";

const today = new Date(2026, 11, 22);
const filled = (values: Partial<ReturnType<typeof emptyForm>>) => ({ ...emptyForm(), ...values });

test("nada preenchido mostra quais campos a seção guarda", () => {
  expect(DETAILS_PLACEHOLDER).toBe("dificuldade, páginas, tempo, prazo");
  expect(detailsSummary(emptyForm(), today)).toBe(DETAILS_PLACEHOLDER);
  expect(detailsSummary(filled({ pages: "  " }), today)).toBe(DETAILS_PLACEHOLDER);
});

test("lista os campos preenchidos na ordem da grade", () => {
  expect(detailsSummary(filled({ deadline: "2026-12-25", pages: "8", difficulty: "3", minutes: "90" }), today)).toBe(
    "dificuldade 3, 8 páginas, ~1h30, prazo sex 25/12",
  );
});

test("uma página no singular", () => {
  expect(detailsSummary(filled({ pages: "1" }), today)).toBe("1 página");
});

test("texto que não é número inteiro aparece como foi digitado", () => {
  expect(detailsSummary(filled({ pages: "2,5", minutes: "meia hora" }), today)).toBe("2,5 páginas, meia hora min");
});

test("prazo incompleto fica fora do resumo", () => {
  expect(detailsSummary(filled({ deadline: "2026-1" }), today)).toBe(DETAILS_PLACEHOLDER);
});
