// Envio automático de cobranças. Fica desligado até existirem as credenciais:
//  - E-mail: RESEND_API_KEY (https://resend.com) e o remetente em Administração.
//  - WhatsApp: WHATSAPP_TOKEN e WHATSAPP_PHONE_ID (WhatsApp Business Cloud API).
// Sem credenciais, o sistema gera o link (wa.me / mailto) para envio manual.

export const emailAutomatico = () => Boolean(process.env.RESEND_API_KEY);
export const whatsappAutomatico = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

export async function enviarEmail(params: { de: string; para: string; assunto: string; texto: string }) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: params.de, to: [params.para], subject: params.assunto, text: params.texto }),
  });
  if (!r.ok) throw new Error(`E-mail não enviado: ${r.status} ${await r.text()}`);
}

export async function enviarWhatsApp(params: { para: string; texto: string }) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: params.para.replace(/\D/g, ""), type: "text", text: { body: params.texto } }),
  });
  if (!r.ok) throw new Error(`WhatsApp não enviado: ${r.status} ${await r.text()}`);
}
