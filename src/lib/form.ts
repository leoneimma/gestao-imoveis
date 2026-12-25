/** Utilitários para ler FormData em server actions. */
export const txt = (f: FormData, k: string) => {
  const v = f.get(k);
  if (v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

export const num = (f: FormData, k: string) => {
  const s = txt(f, k);
  if (s === null) return null;
  // aceita "1.234,56" e "1234.56"
  const t = s.replace(/[^\d,.\-]/g, ""); // tira "R$", espaços etc.
  if (!t) return null;
  // Padrão brasileiro: vírgula é decimal e ponto é milhar ("1.500" = mil e quinhentos).
  // Sem vírgula, um ponto só é decimal quando não parece separador de milhar ("12.5" = 12,5).
  const n = t.includes(",") ? Number(t.replace(/\./g, "").replace(",", "."))
    : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? Number(t.replace(/\./g, "")) : Number(t);
  return Number.isFinite(n) ? n : null;
};

export const int = (f: FormData, k: string) => {
  const n = num(f, k);
  return n === null ? null : Math.trunc(n);
};

export const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";

export const digitos = (s: string | null) => (s ? s.replace(/\D/g, "") || null : null);

export function erroMsg(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: string }).message);
  return String(e);
}
