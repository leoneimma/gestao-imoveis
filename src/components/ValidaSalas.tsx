"use client";
import { useEffect, useRef, useState } from "react";

/** Antes de enviar o contrato, confere se há sala/apt marcada e se todas são do mesmo imóvel. */
export function ValidaSalas() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const conferir = (ev: SubmitEvent) => {
      const marcadas = [...form.querySelectorAll<HTMLInputElement>('input[name="unidades"]:checked')];
      const predios = new Set(marcadas.map((m) => m.dataset.imovel));
      const msg = !marcadas.length ? "Marque ao menos uma sala/apt ou um imóvel inteiro."
        : predios.size > 1 ? "As salas/apts marcadas são de imóveis diferentes. Escolha salas/apts de um só imóvel." : "";
      setErro(msg);
      if (msg) { ev.preventDefault(); ref.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }
    };
    form.addEventListener("submit", conferir);
    return () => form.removeEventListener("submit", conferir);
  }, []);
  return <p ref={ref} className={erro ? "mt-1 text-sm font-medium text-rose-700" : "hidden"}>{erro}</p>;
}
