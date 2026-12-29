// E-mails do pedido para o cliente, enviados pelo Resend. Sem RESEND_API_KEY, nada sai e a loja segue normal.
// Só entram textos nossos, o primeiro nome e o título do modelo: assim ninguém usa a loja para mandar recado a terceiros.

import { emReais } from "../../../loja/carrinho.js";
import { SITUACOES } from "../../../loja/pedido.js";
import { banco, env } from "./base.ts";

const LOJA = "https://www.canecafacil.com.br";

type Item = { titulo: string; qtd: number };
export type PedidoGravado = {
  id: string; numero: number; situacao: string; total: number; frete: number | null; rastreio: string; teste: boolean;
  cliente: { nome: string; email: string }; endereco: { cidade: string; uf: string }; itens: Item[];
  extras?: { desconto?: number; motivo?: string; subtotal?: number; presente?: { valor: number } | null };
  emails?: Array<{ situacao: string; rastreio: string; em: string; ok: boolean }>;
};

const TEXTOS: Record<string, [assunto: string, frase: string]> = {
  novo: ["Recebemos o seu pedido", "Recebemos o seu pedido. Avisaremos por aqui a cada etapa."],
  pago: ["Pagamento aprovado", "O pagamento foi aprovado e a produção vai começar."],
  produzido: ["Sua caneca está pronta", "A produção terminou. O próximo passo é o envio."],
  enviado: ["Seu pedido foi enviado", "O seu pedido está a caminho."],
  entregue: ["Pedido entregue", "O seu pedido foi entregue. Bom café!"],
  cancelado: ["Pedido cancelado", "O seu pedido foi cancelado."],
};

/** Onde acompanhar um envio dos Correios ou da Jadlog. */
export const linkDoRastreio = (codigo: string) => `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(codigo)}`;

const seguro = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Só letras, e curto: um "nome" com link ou recado não passa. */
const primeiroNome = (nome: string) => /^[\p{L}'-]{2,20}/u.exec(nome.trim().split(/\s+/)[0])?.[0] ?? "";

export function montarEmail(p: PedidoGravado) {
  const [assunto, frase] = TEXTOS[p.situacao];
  const nome = primeiroNome(p.cliente.nome);
  const ola = nome ? `Olá, ${nome}!` : "Olá!";
  const link = `${LOJA}/#pedido/${p.id}`;
  const rastreio = p.situacao === "enviado" ? p.rastreio : "";
  const teste = p.teste ? "Loja em teste: este pedido não é de verdade." : "";
  const linhas = [
    ...p.itens.map((i) => `${i.qtd} × ${i.titulo}`),
    `Canecas: ${emReais(p.extras?.subtotal ?? p.total)}`,
    ...(p.extras?.desconto ? [`Desconto: ${emReais(p.extras.desconto)}`] : []),
    ...(p.extras?.presente ? [`Embalagem de presente: ${emReais(p.extras.presente.valor)}`] : []),
    `Frete: ${p.frete === null ? "a calcular" : p.frete ? emReais(p.frete) : "Grátis"}`,
    `${p.frete === null ? "Total sem o frete" : "Total"}: ${emReais(p.total + (p.frete ?? 0))}`,
    `Entrega em ${p.endereco.cidade.slice(0, 40)}, ${p.endereco.uf}`,
  ];
  const paragrafo = (t: string, estilo = "") => `<p style="margin:0 0 14px;${estilo}">${seguro(t)}</p>`;
  return {
    assunto: `${assunto}: pedido ${p.numero}`,
    texto: [ola, frase, rastreio && `Código de rastreio: ${rastreio}\nRastrear: ${linkDoRastreio(rastreio)}`, linhas.join("\n"), `Acompanhe o pedido: ${link}`, teste, "Caneca Fácil"].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#fff3ea;padding:24px 12px;font:16px/1.5 Arial,sans-serif;color:#2b160b">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<p style="margin:0 0 20px;font-weight:bold;color:#c2410c">Caneca Fácil</p>
<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25">${seguro(assunto)}</h1>
${paragrafo(ola)}${paragrafo(frase)}
${rastreio ? `<p style="margin:0 0 14px;background:#fff3cd;border-radius:10px;padding:12px 14px">Código de rastreio: <strong>${seguro(rastreio)}</strong><br><a href="${linkDoRastreio(rastreio)}">Rastrear o envio</a></p>` : ""}
<div style="border-top:1px solid #eaded5;border-bottom:1px solid #eaded5;padding:14px 0 0;margin:18px 0"><p style="margin:0 0 8px;font-weight:bold">Pedido ${p.numero}</p>${linhas.map((l) => paragrafo(l, "margin-bottom:8px")).join("")}</div>
<p style="margin:22px 0"><a href="${link}" style="display:inline-block;background:#c2410c;color:#fff;text-decoration:none;font-weight:bold;border-radius:12px;padding:13px 22px">Acompanhar pedido</a></p>
${teste ? paragrafo(teste, "font-size:14px;color:#6d5a4e") : ""}<p style="margin:0;font-size:14px;color:#6d5a4e">Você recebeu este e-mail porque um pedido foi feito com este endereço.</p>
</div></body></html>`,
  };
}

export const emailLigado = () => Boolean(env("RESEND_API_KEY"));

/** Avisa o cliente da situação atual, uma vez só por situação e rastreio. Nunca lança erro: o pedido vale mais que o aviso. */
export async function avisarCliente(p: PedidoGravado): Promise<"enviado" | "falhou" | "repetido" | "desligado"> {
  if (!emailLigado()) return "desligado";
  const emails = p.emails ?? [];
  const rastreio = p.situacao === "enviado" ? p.rastreio : "";
  if (!SITUACOES[p.situacao as keyof typeof SITUACOES] || emails.some((e) => e.ok && e.situacao === p.situacao && e.rastreio === rastreio)) return "repetido";
  let ok = false;
  try {
    const { assunto, texto, html } = montarEmail(p);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env("RESEND_API_KEY"),
        "Content-Type": "application/json",
        "Idempotency-Key": `${p.id}-${p.situacao}-${rastreio}`.slice(0, 256),
      },
      body: JSON.stringify({ from: env("EMAIL_REMETENTE") || "Caneca Fácil <onboarding@resend.dev>", to: [p.cliente.email], subject: assunto, text: texto, html }),
      signal: AbortSignal.timeout(8000),
    });
    ok = r.ok;
    if (!ok) console.error("[caneca] email", r.status, (await r.json().catch(() => null))?.name);
  } catch (erro) { console.error("[caneca] email", (erro as Error).name); }
  p.emails = [...emails, { situacao: p.situacao, rastreio, em: new Date().toISOString(), ok }];
  await banco(`caneca_facil_pedidos?id=eq.${p.id}`, { emails: p.emails }, "PATCH").catch(() => {});
  return ok ? "enviado" : "falhou";
}

/** O código de entrada na área do cliente. */
export async function enviarCodigo(para: string, codigo: string) {
  const frase = `Seu código para entrar na área do cliente: ${codigo}. Ele vale por 15 minutos. Se não foi você que pediu, ignore este e-mail.`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({ from: env("EMAIL_REMETENTE") || "Caneca Fácil <onboarding@resend.dev>", to: [para], subject: `${codigo} é o seu código da Caneca Fácil`, text: frase, html: `<p style="font:16px Arial,sans-serif">${frase}</p>` }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("[caneca] email do código", r.status);
  } catch (erro) { console.error("[caneca] email do código", (erro as Error).name); }
}
