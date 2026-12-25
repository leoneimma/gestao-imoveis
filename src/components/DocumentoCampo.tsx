"use client";
import { cpfCnpj } from "@/lib/format";

/** Campo de CPF ou CNPJ, com a pontuação colocada enquanto se digita. O banco guarda só os algarismos. */
export function DocumentoCampo({ name, inicial }: { name: string; inicial?: string | null }) {
  function mascarar(ev: React.ChangeEvent<HTMLInputElement>) {
    const el = ev.target;
    // Mantém o cursor depois do mesmo algarismo, para dar para corrigir no meio do número.
    const antes = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, "").length;
    el.value = cpfCnpj(el.value);
    let pos = 0;
    for (let n = 0; n < antes && pos < el.value.length; pos++) if (/\d/.test(el.value[pos])) n++;
    el.setSelectionRange(pos, pos);
  }
  return <input className="input" name={name} inputMode="numeric" placeholder="000.000.000-00" defaultValue={cpfCnpj(inicial)} onChange={mascarar} />;
}
