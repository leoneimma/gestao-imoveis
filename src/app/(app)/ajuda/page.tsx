import { SECOES } from "@/lib/ajuda";
import { MapaTabelas, TABELAS_MAPA, AREAS_MAPA } from "@/components/MapaTabelas";

export const metadata = { title: "Ajuda e manual" };

export default function AjudaPage() {
  const areas = Object.entries(AREAS_MAPA) as [keyof typeof AREAS_MAPA, (typeof AREAS_MAPA)[keyof typeof AREAS_MAPA]][];
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <nav className="lg:sticky lg:top-6 lg:self-start">
        <div className="card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Índice</p>
          <ul className="space-y-1 text-sm">
            {SECOES.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block rounded px-2 py-1 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">
                  {s.titulo}
                </a>
              </li>
            ))}
            <li>
              <a href="#mapa" className="block rounded px-2 py-1 font-medium text-indigo-700 hover:bg-indigo-50">
                Mapa das tabelas
              </a>
            </li>
          </ul>
          <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500">
            Dica: em qualquer tela, aperte <kbd className="rounded border bg-slate-50 px-1">F1</kbd> ou o botão “Como usar” para ver a ajuda daquela tela.
          </p>
        </div>
      </nav>

      <div className="space-y-5">
        {SECOES.map((s) => (
          <section key={s.id} id={s.id} className="card scroll-mt-6">
            <h2 className="text-lg font-semibold text-slate-900">{s.titulo}</h2>
            <p className="mb-3 text-sm text-slate-500">{s.resumo}</p>
            <div className="space-y-3 text-sm leading-relaxed text-slate-700">{s.corpo}</div>
          </section>
        ))}

        <section id="mapa" className="card scroll-mt-6">
          <h2 className="text-lg font-semibold text-slate-900">Mapa das tabelas</h2>
          <p className="mb-3 text-sm text-slate-500">
            Como os dados se ligam. Clique numa tabela para ver o que ela guarda e com quais outras se relaciona. As setas apontam para a tabela de referência.
          </p>
          <MapaTabelas />
          <h3 className="mt-6 mb-2 font-semibold text-slate-800">Glossário das tabelas</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {areas.map(([id, a]) => (
              <div key={id}>
                <span className={`badge ${a.chip}`}>{a.nome}</span>
                <dl className="mt-2 space-y-1.5 text-sm">
                  {TABELAS_MAPA.filter((t) => t.area === id).map((t) => (
                    <div key={t.id}>
                      <dt className="font-mono text-xs font-semibold text-slate-800">{t.nome}</dt>
                      <dd className="text-slate-600">{t.desc}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
