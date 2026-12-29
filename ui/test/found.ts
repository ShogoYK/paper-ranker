export function found<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("A busca não achou nada");
  return value;
}
