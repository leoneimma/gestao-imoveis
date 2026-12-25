"use client";
import { useState, useTransition } from "react";
import { registrarEnvio } from "./acoes";
import { linkWhatsApp, linkEmail } from "@/lib/mensagem";

export function BotoesEnvio(props: {
  contratoId: string; lancamentos: string[]; whatsapp: string | null; email: string | null;
  textoWhats: string; textoEmail: string; assunto: string; autoEmail: boolean; autoWhats: boolean; podeEnviar: boolean;
}) {
  const [texto, setTexto] = useState(props.textoWhats);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  if (!props.podeEnviar) return null;

  const enviar = (canal: "whatsapp" | "email", automatico: boolean) => {
    const destinatario = canal === "whatsapp" ? props.whatsapp! : props.email!;
    const corpo = canal === "whatsapp" ? texto : props.textoEmail;
    if (!automatico) {
      window.open(canal === "whatsapp" ? linkWhatsApp(destinatario, corpo) : linkEmail(destinatario, props.assunto, corpo), "_blank");
    }
    start(async () => {
      const r = await registrarEnvio({ contrato_id: props.contratoId, lancamentos: props.lancamentos, canal, destinatario, assunto: props.assunto, texto: corpo, automatico });
      setMsg(r.status === "enviado" ? "Enviado." : r.status === "falhou" ? `Falhou: ${r.erro}` : "Registrado como enviado manualmente.");
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <textarea className="input font-mono text-xs" rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {props.whatsapp ? (
          <>
            <button className="btn" disabled={pendente} onClick={() => enviar("whatsapp", false)}>Abrir no WhatsApp</button>
            {props.autoWhats && <button className="btn-sec" disabled={pendente} onClick={() => enviar("whatsapp", true)}>Enviar WhatsApp automático</button>}
          </>
        ) : <span className="text-xs text-slate-500">Sem WhatsApp cadastrado.</span>}
        {props.email ? (
          <>
            <button className="btn-sec" disabled={pendente} onClick={() => enviar("email", false)}>Abrir e-mail</button>
            {props.autoEmail && <button className="btn-sec" disabled={pendente} onClick={() => enviar("email", true)}>Enviar e-mail automático</button>}
          </>
        ) : <span className="text-xs text-slate-500">Sem e-mail cadastrado.</span>}
      </div>
      {msg && <p className="text-xs text-slate-600">{msg}</p>}
    </div>
  );
}
