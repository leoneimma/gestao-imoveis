"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { secao } from "@/lib/ajuda";
import { GRUPOS, COR_CLASSES, itemDaRota } from "@/lib/menu";
import { Icone } from "./Icone";
import { SeletorEdificacao } from "./SeletorEdificacao";

export function MenuLateral({ admin, patrimonio, email, papel, sair, edificacoes, edif, escolherEdificacao }: {
  admin: boolean; patrimonio: boolean; email: string; papel: string; sair: () => Promise<void>;
  edificacoes: { id: string; nome: string; apelido: string | null; alugado: boolean }[]; edif: string; escolherEdificacao: (id: string) => Promise<void>;
}) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const atual = itemDaRota(pathname);

  const conteudo = (
    <>
      <Link href="/" className="flex items-center gap-2.5 px-5 py-5" onClick={() => setAberto(false)}>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 text-white shadow">
          <Icone nome="imoveis" />
        </span>
        <span className="leading-tight">
          <span className="block font-semibold text-white">Meus Imóveis</span>
        </span>
      </Link>
      <SeletorEdificacao edificacoes={edificacoes} atual={edif} escolher={escolherEdificacao} />
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {GRUPOS.map((g) => {
          const itens = g.itens.filter((i) => (!i.admin || admin) && (!i.patrimonio || patrimonio));
          if (!itens.length) return null;
          const cor = COR_CLASSES[g.cor];
          return (
            <div key={g.titulo}>
              <div className="mb-1.5 flex items-center gap-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-200/70">
                <span className={`h-2 w-2 rounded-full ${cor.fundo}`} />
                {g.titulo}
              </div>
              <ul className="space-y-0.5">
                {itens.map((i) => {
                  const ativo = atual?.item.href === i.href;
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        onClick={() => setAberto(false)}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                          ativo ? "bg-white text-slate-900 shadow" : "text-indigo-100 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span className={ativo ? cor.texto : ""}><Icone nome={i.icone} /></span>
                        {i.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-5 py-4 text-xs text-indigo-200">
        <div className="truncate text-white">{email}</div>
        <div className="mb-2">{papel}</div>
        <form action={sair}>
          <button className="inline-flex items-center gap-1.5 text-indigo-100 hover:text-white">
            <Icone nome="sair" className="h-4 w-4" /> Sair
          </button>
        </form>
      </div>
    </>
  );

  return (
    <>
      {/* Barra superior no celular */}
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-indigo-950 px-4 py-3 text-white lg:hidden">
        <button onClick={() => setAberto(true)} aria-label="Abrir menu"><Icone nome="menu" className="h-6 w-6" /></button>
        <span className="font-semibold">{atual?.item.label ?? "Meus Imóveis"}</span>
        {edif && <span className="ml-auto truncate rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-100">{edificacoes.find((e) => e.id === edif)?.nome}</span>}
      </div>
      {aberto && <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setAberto(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gradient-to-b from-indigo-950 via-indigo-900 to-slate-900 transition-transform lg:translate-x-0 ${
          aberto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {conteudo}
      </aside>
    </>
  );
}

export function CabecalhoPagina() {
  const pathname = usePathname();
  const atual = itemDaRota(pathname);
  const [ajuda, setAjuda] = useState(false);

  useEffect(() => {
    setAjuda(false);
  }, [pathname]);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === "F1") {
        e.preventDefault();
        setAjuda((v) => !v);
      } else if (e.key === "Escape") setAjuda(false);
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  if (!atual) return null;
  const cor = COR_CLASSES[atual.grupo.cor];
  const sec = secao(atual.item.ajuda);
  const mostraBotao = atual.item.href !== "/ajuda" && sec;

  return (
    <>
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cor.forte}`}>
          <Icone nome={atual.item.icone} />
        </span>
        <div className="min-w-0 flex-1">
          <div className={`text-[11px] font-semibold uppercase tracking-wider ${cor.texto}`}>{atual.grupo.titulo}</div>
          <p className="text-sm text-slate-600">{atual.item.descricao}</p>
        </div>
        {mostraBotao && (
          <button
            onClick={() => setAjuda(true)}
            title="Ajuda desta tela (F1)"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Icone nome="ajuda" className="h-4 w-4" /> Como usar
          </button>
        )}
      </div>

      {ajuda && sec && (
        <>
          <div className="fixed inset-0 z-50 bg-slate-900/30" onClick={() => setAjuda(false)} />
          <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-2xl" role="dialog" aria-label={`Ajuda: ${sec.titulo}`}>
            <div className={`flex items-center gap-3 px-5 py-4 ${cor.forte}`}>
              <Icone nome="ajuda" className="h-6 w-6" />
              <div className="flex-1">
                <div className="text-xs uppercase tracking-wider opacity-80">Ajuda desta tela</div>
                <div className="text-lg font-semibold">{sec.titulo}</div>
              </div>
              <button onClick={() => setAjuda(false)} className="rounded-md px-2 py-1 text-2xl leading-none opacity-80 hover:opacity-100" aria-label="Fechar">×</button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-slate-700">
              <p className="text-slate-500">{sec.resumo}</p>
              {sec.corpo}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-slate-200 px-5 py-3 text-sm">
              <Link href={`/ajuda#${sec.id}`} className="btn-sec">Abrir no manual</Link>
              <Link href="/ajuda#rotina" className="btn-sec">Rotina mensal</Link>
              <span className="ml-auto self-center text-xs text-slate-400">F1 abre e fecha · Esc fecha</span>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
