import Link from "next/link";
import type { ReactNode } from "react";

export function Titulo({ children, acoes }: { children: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{children}</h1>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function Campo({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Aviso({ children, tipo = "info" }: { children: ReactNode; tipo?: "info" | "erro" | "ok" }) {
  const cor =
    tipo === "erro" ? "bg-red-50 text-red-800 border-red-200" : tipo === "ok" ? "bg-green-50 text-green-800 border-green-200" : "bg-amber-50 text-amber-900 border-amber-200";
  return <div className={`mb-3 rounded-lg border px-3.5 py-2.5 text-sm ${cor}`}>{children}</div>;
}

const CORES: Record<string, string> = {
  aberto: "bg-amber-100 text-amber-800",
  parcial: "bg-orange-100 text-orange-800",
  pago: "bg-green-100 text-green-800",
  isento: "bg-slate-100 text-slate-600",
  rateio: "bg-sky-100 text-sky-800",
  cancelado: "bg-slate-100 text-slate-400 line-through",
  ativo: "bg-green-100 text-green-800",
  minuta: "bg-slate-100 text-slate-600",
  em_desocupacao: "bg-orange-100 text-orange-800",
  encerrado: "bg-slate-100 text-slate-500",
  calculado: "bg-sky-100 text-sky-800",
  comunicado: "bg-amber-100 text-amber-800",
  aplicado: "bg-green-100 text-green-800",
  dispensado: "bg-slate-100 text-slate-500",
};

export function Badge({ valor, label }: { valor: string; label?: string }) {
  return <span className={`badge ${CORES[valor] ?? "bg-slate-100 text-slate-700"}`}>{label ?? valor}</span>;
}

export function LinkBtn({ href, children, sec }: { href: string; children: ReactNode; sec?: boolean }) {
  return (
    <Link href={href} className={sec ? "btn-sec" : "btn"}>
      {children}
    </Link>
  );
}
