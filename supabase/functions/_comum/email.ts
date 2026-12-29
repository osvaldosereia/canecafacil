// E-mails do pedido para o cliente, enviados pelo Resend. Sem RESEND_API_KEY, nada sai e a loja segue normal.
// Só entram textos nossos, o primeiro nome e o título do modelo: assim ninguém usa a loja para mandar recado a terceiros.

import { SUA_MARCA, emReais } from "../../../loja/carrinho.js";
import { lojaNoRodape } from "../../../loja/pedido.js";
import { montarPropaganda, normalizarPropaganda } from "../../../loja/propaganda.js";
import { banco, env } from "./base.ts";
import { lerAjustes } from "./vitrine.ts";

const LOJA = "https://www.canecafacil.com.br";

type Item = { titulo: string; qtd: number; modelo?: string };
export type PedidoGravado = {
  id: string; numero: number; situacao: string; total: number; frete: number | null; rastreio: string; teste: boolean;
  cliente: { nome: string; email: string; whatsapp?: string }; endereco: { cidade: string; uf: string }; itens: Item[];
  extras?: { desconto?: number; motivo?: string; subtotal?: number; presente?: { valor: number } | null };
  emails?: Array<{ situacao: string; rastreio: string; em: string; ok: boolean }>;
};

const TEXTOS: Record<string, [assunto: string, frase: string]> = {
  novo: ["Recebemos o seu pedido", "Recebemos o seu pedido. Avisaremos por aqui a cada etapa."],
  pago: ["Pagamento aprovado", "O pagamento foi aprovado e logo começamos a produzir."],
  producao: ["Sua caneca está em produção", "Começamos a produzir a sua caneca. Avisaremos quando ela ficar pronta."],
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

export type Extra = {
  fotos?: Record<string, string>; prazo?: string;
  loja?: { nome: string; documento: string; telefone: string; email: string; endereco: string } | null;
  propaganda?: ReturnType<typeof normalizarPropaganda>;
};
const faixa = (p: Extra["propaganda"]) => montarPropaganda(p ?? normalizarPropaganda(null), `${env("SUPABASE_URL")}/storage/v1/object/public/caneca-facil`);

const ETAPAS_NO_EMAIL = [["novo", "Recebido"], ["pago", "Pago"], ["producao", "Produção"], ["produzido", "Pronto"], ["enviado", "Enviado"], ["entregue", "Entregue"]];
const cnpj = (d: string) => d.length === 14 ? `CNPJ ${d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")}` : "";
const whatsapp = (telefone: string, numero: number) => `https://wa.me/55${telefone.replace(/^55(?=\d{10,11}$)/, "")}?text=${encodeURIComponent(`Olá! Quero falar sobre o pedido ${numero}.`)}`;

export function montarEmail(p: PedidoGravado, { fotos = {}, prazo = "", loja = null, propaganda }: Extra = {}) {
  const [assunto, frase] = TEXTOS[p.situacao];
  const nome = primeiroNome(p.cliente.nome);
  const ola = nome ? `Olá, ${nome}!` : "Olá!";
  const link = `${LOJA}/#pedido/${p.id}`;
  const rastreio = p.situacao === "enviado" ? p.rastreio : "";
  const teste = p.teste ? "Loja em teste: este pedido não é de verdade." : "";
  const producao = prazo && (p.situacao === "novo" || p.situacao === "pago") ? `Prazo de produção: ${prazo}, contados do pagamento.` : "";
  const botao = p.situacao === "novo" ? "Ver pedido e pagar" : "Acompanhar pedido";
  const valores: Array<[string, string]> = [
    ["Canecas", emReais(p.extras?.subtotal ?? p.total)],
    ...(p.extras?.desconto ? [["Desconto", `− ${emReais(p.extras.desconto)}`] as [string, string]] : []),
    ...(p.extras?.presente ? [["Embalagem de presente", emReais(p.extras.presente.valor)] as [string, string]] : []),
    ["Frete", p.frete === null ? "a calcular" : p.frete ? emReais(p.frete) : "Grátis"],
    [p.frete === null ? "Total sem o frete" : "Total", emReais(p.total + (p.frete ?? 0))],
  ];
  const destino = `Entrega em ${p.endereco.cidade.slice(0, 40)}, ${p.endereco.uf}`;
  const quem = loja ? [loja.nome, cnpj(loja.documento), loja.endereco].filter(Boolean).join(" · ") : "";
  const atual = ETAPAS_NO_EMAIL.findIndex(([s]) => s === p.situacao);
  const oferta = p.situacao === "cancelado" ? { texto: "", html: "" } : faixa(propaganda); // quem teve o pedido cancelado não quer ver oferta
  const cinza = "font-size:14px;color:#6d5548";
  const paragrafo = (t: string, estilo = "") => `<p style="margin:0 0 14px;${estilo}">${seguro(t)}</p>`;
  // tabelas, porque é o que os programas de e-mail mostram do mesmo jeito
  const tabela = (linhas: string, estilo = "") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;${estilo}">${linhas}</table>`;
  const barra = atual < 0 ? "" : tabela(`<tr>${ETAPAS_NO_EMAIL.map(([, t], i) => `<td width="${Math.floor(100 / ETAPAS_NO_EMAIL.length)}%" style="border-top:5px solid ${i <= atual ? "#f26a2e" : "#eadfd8"};padding:8px 2px 0;font-size:11px;color:${i <= atual ? "#2b1509" : "#9a887d"};${i === atual ? "font-weight:bold" : ""}">${t}</td>`).join("")}</tr>`, "margin:6px 0 22px;table-layout:fixed");
  const itens = tabela(p.itens.map((i) => {
    const foto = fotos[i.modelo ?? ""];
    return `<tr>${foto ? `<td width="84" style="padding:0 14px 12px 0"><img src="${seguro(foto)}" width="84" height="84" alt="" style="display:block;border-radius:12px;background:#ffd25e;object-fit:cover"></td>` : ""}<td${foto ? "" : ' colspan="2"'} style="padding:0 0 12px;font-weight:bold">${seguro(`${i.qtd} × ${i.titulo}`)}</td></tr>`;
  }).join(""));
  const conta = tabela(valores.map(([n, v], i) => {
    const total = i === valores.length - 1 ? "border-top:1px solid #eadfd8;font-weight:bold;font-size:18px;padding-top:10px" : "";
    return `<tr><td style="padding:3px 0;${total}">${seguro(n)}</td><td align="right" style="padding:3px 0;white-space:nowrap;${total}">${seguro(v)}</td></tr>`;
  }).join(""));
  const ajuda = loja && (loja.telefone || loja.email) ? `<div style="background:#fff3ea;border-radius:12px;padding:14px 16px;margin:0 0 4px"><p style="margin:0 0 4px;font-weight:bold">Precisa de ajuda?</p><p style="margin:0;font-size:15px">${[loja.telefone && `<a href="${whatsapp(loja.telefone, p.numero)}" style="color:#c2410c">Fale no WhatsApp</a>`, loja.email && `<a href="mailto:${seguro(loja.email)}" style="color:#c2410c">${seguro(loja.email)}</a>`].filter(Boolean).join(" &nbsp;·&nbsp; ")}</p></div>` : "";
  return {
    assunto: `${assunto}: pedido ${p.numero}`,
    texto: [ola, frase, producao, rastreio && `Código de rastreio: ${rastreio}\nRastrear: ${linkDoRastreio(rastreio)}`, [...p.itens.map((i) => `${i.qtd} × ${i.titulo}`), ...valores.map(([n, v]) => `${n}: ${v}`), destino].join("\n"), `${botao}: ${link}`,
      loja?.telefone && `WhatsApp: ${whatsapp(loja.telefone, p.numero)}`, teste, "Caneca Fácil", quem, oferta.texto].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f6efea;padding:24px 12px;font:16px/1.5 Arial,sans-serif;color:#2b1509">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">
<div style="background:#2b1509;padding:18px 28px">${`<img src="${LOJA}/icone-192.png" width="36" height="36" alt="" style="vertical-align:middle;border-radius:9px;margin-right:10px"><span style="vertical-align:middle;color:#fff;font-weight:bold;font-size:20px">Caneca Fácil</span>`}</div>
<div style="padding:26px 28px">
<p style="margin:0 0 4px;${cinza}">Pedido ${p.numero}</p>
<h1 style="margin:0 0 14px;font-size:25px;line-height:1.25">${seguro(assunto)}</h1>
${paragrafo(ola)}${paragrafo(frase)}${producao ? paragrafo(producao) : ""}
${barra}
${rastreio ? `<p style="margin:0 0 18px;background:#fff3cd;border-radius:10px;padding:12px 14px">Código de rastreio: <strong>${seguro(rastreio)}</strong><br><a href="${linkDoRastreio(rastreio)}">Rastrear o envio</a></p>` : ""}
<p style="margin:0 0 22px"><a href="${link}" style="display:inline-block;background:#c2410c;color:#fff;text-decoration:none;font-weight:bold;border-radius:12px;padding:13px 24px">${botao}</a></p>
<div style="border-top:1px solid #eadfd8;border-bottom:1px solid #eadfd8;padding:16px 0 10px;margin:0 0 18px">${itens}${conta}<p style="margin:10px 0 0;${cinza}">${seguro(destino)}</p></div>
${ajuda}
</div>
${oferta.html}
<div style="padding:16px 28px 22px;background:#fbf7f4">${teste ? paragrafo(teste, cinza) : ""}${quem ? paragrafo(quem, cinza) : ""}<p style="margin:0;${cinza}">Você recebeu este e-mail porque um pedido foi feito com este endereço em <a href="${LOJA}" style="color:#6d5548">canecafacil.com.br</a>.</p></div>
</div></body></html>`,
  };
}

const base64 = (b: Uint8Array) => { let t = ""; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); };

/**
 * Põe as imagens dentro do e-mail. Com endereço de fora, o Outlook não mostra nada na pasta de lixo eletrônico.
 * A que não baixar continua com o endereço de fora.
 */
export async function comImagensDentro(html: string) {
  const enderecos = [...new Set([...html.matchAll(/<img src="(https:[^"]+)"/g)].map((m) => m[1]))].slice(0, 9); // logo, até 6 fotos e as 2 da propaganda
  const attachments = (await Promise.all(enderecos.map(async (url, i) => {
    try {
      const r = await fetch(url.replaceAll("&#38;", "&"), { signal: AbortSignal.timeout(4000) });
      const tipo = r.headers.get("content-type")?.split(";")[0] ?? "";
      const dados = new Uint8Array(await r.arrayBuffer());
      if (!r.ok || !/^image\/(png|jpeg)$/.test(tipo) || dados.length > 200_000) return null;
      return { url, filename: `imagem-${i + 1}.${tipo.slice(6).replace("jpeg", "jpg")}`, content: base64(dados), content_type: tipo, content_id: `imagem-${i + 1}` };
    } catch { return null; }
  }))).filter((a) => a !== null);
  for (const a of attachments) html = html.replaceAll(`src="${a.url}"`, `src="cid:${a.content_id}"`);
  return { html, attachments: attachments.map(({ url: _, ...a }) => a) };
}

/** Foto do modelo (pública, nunca a arte do cliente), prazo e contato. Se o banco falhar, o e-mail sai sem eles. */
async function juntar(p: PedidoGravado): Promise<Extra> {
  try {
    const { vendas, loja, propaganda } = await lerAjustes();
    const ids = [...new Set(p.itens.map((i) => i.modelo ?? "").filter((m) => /^[0-9a-f-]{36}$/.test(m)))].slice(0, 6);
    const linhas = ids.length ? await banco(`caneca_facil_artes?select=id,fotos_loja&id=in.(${ids.join(",")})`) : [];
    const fotos = Object.fromEntries((linhas ?? []).filter((l: { fotos_loja?: string[] }) => l.fotos_loja?.[0])
      .map((l: { id: string; fotos_loja: string[] }) => [l.id, `${env("SUPABASE_URL")}/storage/v1/render/image/public/caneca-facil/${l.fotos_loja[0]}?width=168&height=168`])); // sai em PNG: há Outlook que não abre WebP
    fotos[SUA_MARCA.modelo] = "https://www.canecafacil.com.br/img/sua-marca-email.png"; // de exemplo: a arte do cliente não sai do pedido
    return { fotos, prazo: vendas.prazo, loja: lojaNoRodape(loja), propaganda };
  } catch { return {}; }
}

export const emailLigado = () => Boolean(env("RESEND_API_KEY"));

/** Avisa o cliente da situação atual, uma vez só por situação e rastreio. Nunca lança erro: o pedido vale mais que o aviso. */
export async function avisarCliente(p: PedidoGravado): Promise<"enviado" | "falhou" | "repetido" | "desligado"> {
  if (!emailLigado()) return "desligado";
  const emails = p.emails ?? [];
  const rastreio = p.situacao === "enviado" ? p.rastreio : "";
  if (!TEXTOS[p.situacao] || emails.some((e) => e.ok && e.situacao === p.situacao && e.rastreio === rastreio)) return "repetido";
  let ok = false;
  try {
    const extra = await juntar(p);
    const { assunto, texto, html: pagina } = montarEmail(p, extra);
    const { html, attachments } = await comImagensDentro(pagina);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env("RESEND_API_KEY"),
        "Content-Type": "application/json",
        "Idempotency-Key": `${p.id}-${p.situacao}-${rastreio}`.slice(0, 256),
      },
      body: JSON.stringify({ from: env("EMAIL_REMETENTE") || "Caneca Fácil <onboarding@resend.dev>", to: [p.cliente.email], subject: assunto, text: texto, html, ...(attachments.length && { attachments }), ...(extra.loja?.email && { reply_to: extra.loja.email }) }),
      signal: AbortSignal.timeout(8000),
    });
    ok = r.ok;
    if (!ok) console.error("[caneca] email", r.status, (await r.json().catch(() => null))?.name);
  } catch (erro) { console.error("[caneca] email", (erro as Error).name); }
  p.emails = [...emails, { situacao: p.situacao, rastreio, em: new Date().toISOString(), ok }];
  await banco(`caneca_facil_pedidos?id=eq.${p.id}`, { emails: p.emails }, "PATCH").catch(() => {});
  return ok ? "enviado" : "falhou";
}

/** O aviso de venda para a própria loja: vai para o e-mail de "Dados da loja" e leva direto ao pedido no admin. */
export function montarAvisoDaLoja(p: PedidoGravado) {
  const pago = p.situacao !== "novo", total = emReais(p.total + (p.frete ?? 0));
  const meio = { pix: "Pix", cartao: "cartão" }[(p.extras as { pagamento?: { meio?: string } })?.pagamento?.meio ?? ""];
  const link = `${LOJA}/admin/#pedido=${p.id}`, zap = (p.cliente.whatsapp ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const titulo = pago ? `Venda nova: ${total}` : `Pedido novo, falta combinar o ${p.frete === null ? "frete" : "pagamento"}`;
  const linhas = [`Pedido ${p.numero}${pago ? `, pago${meio ? ` por ${meio}` : ""}` : ", ainda sem pagamento"}`, ...p.itens.map((i) => `${i.qtd} × ${i.titulo}`), `Total${p.frete === null ? " sem o frete" : ""}: ${total}`,
    `Cliente: ${p.cliente.nome}, ${p.endereco.cidade}, ${p.endereco.uf}`];
  const conversa = zap && `https://wa.me/55${zap}`;
  return {
    assunto: `${titulo} (pedido ${p.numero})`,
    texto: [linhas.join("\n"), `Abrir no admin: ${link}`, conversa && `WhatsApp do cliente: ${conversa}`].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f6efea;padding:24px 12px;font:16px/1.5 Arial,sans-serif;color:#2b1509"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:26px 28px"><p style="margin:0 0 4px;font-size:14px;color:#6d5548">Caneca Fácil</p><h1 style="margin:0 0 14px;font-size:25px;line-height:1.25">${seguro(titulo)}</h1>${linhas.map((l) => `<p style="margin:0 0 6px">${seguro(l)}</p>`).join("")}<p style="margin:20px 0 0"><a href="${link}" style="display:inline-block;background:#c2410c;color:#fff;text-decoration:none;font-weight:bold;border-radius:12px;padding:13px 24px">Abrir pedido no admin</a></p>${conversa ? `<p style="margin:16px 0 0"><a href="${conversa}" style="color:#2b1509">Falar com o cliente no WhatsApp</a></p>` : ""}</div></body></html>`,
  };
}

/** Nunca lança erro: o pedido vale mais que o aviso. A chave no Resend impede o mesmo aviso duas vezes. */
export async function avisarLoja(p: PedidoGravado) {
  if (!emailLigado()) return;
  try {
    const para = (await lerAjustes()).loja?.email;
    if (!para) return;
    const { assunto, texto, html } = montarAvisoDaLoja(p);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "Content-Type": "application/json", "Idempotency-Key": `${p.id}-loja-${p.situacao}` },
      body: JSON.stringify({ from: env("EMAIL_REMETENTE") || "Caneca Fácil <onboarding@resend.dev>", to: [para], subject: assunto, text: texto, html }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("[caneca] aviso de venda", r.status);
  } catch (erro) { console.error("[caneca] aviso de venda", (erro as Error).name); }
}

/** Manda ao cliente o PDF e o XML da nota, uma vez só, a não ser que a equipe peça de novo. */
export async function enviarNota(p: PedidoGravado & { nota?: { numero?: string } | null }, pdf: Uint8Array, xml: Uint8Array, deNovo = false): Promise<"enviado" | "falhou" | "repetido" | "desligado"> {
  if (!emailLigado()) return "desligado";
  const emails = p.emails ?? [];
  if (!deNovo && emails.some((e) => e.ok && e.situacao === "nota")) return "repetido";
  const nome = primeiroNome(p.cliente.nome);
  const link = `${LOJA}/#pedido/${p.id}`;
  const frase = `${nome ? `Olá, ${nome}! ` : ""}A nota fiscal do seu pedido ${p.numero} está em anexo: o PDF para você ler e guardar, e o XML, que é o arquivo oficial.`;
  let ok = false;
  try {
    const { loja, propaganda } = await lerAjustes().catch(() => ({ loja: null, propaganda: undefined }));
    const oferta = faixa(propaganda);
    const contato = loja && lojaNoRodape(loja);
    const { html, attachments } = await comImagensDentro(`<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f6efea;padding:24px 12px;font:16px/1.5 Arial,sans-serif;color:#2b1509"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#2b1509;padding:18px 28px"><img src="${LOJA}/icone-192.png" width="36" height="36" alt="" style="vertical-align:middle;border-radius:9px;margin-right:10px"><span style="vertical-align:middle;color:#fff;font-weight:bold;font-size:20px">Caneca Fácil</span></div><div style="padding:26px 28px"><h1 style="margin:0 0 14px;font-size:25px;line-height:1.25">Sua nota fiscal</h1><p style="margin:0 0 20px">${seguro(frase)}</p><p style="margin:0"><a href="${link}" style="display:inline-block;background:#c2410c;color:#fff;text-decoration:none;font-weight:bold;border-radius:12px;padding:13px 24px">Acompanhar pedido</a></p></div>${oferta.html}</div></body></html>`);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env("EMAIL_REMETENTE") || "Caneca Fácil <onboarding@resend.dev>", to: [p.cliente.email], subject: `Nota fiscal do pedido ${p.numero}`, ...(contato?.email && { reply_to: contato.email }),
        text: `${frase}\n\nAcompanhar pedido: ${link}\n\nCaneca Fácil${oferta.texto && `\n\n${oferta.texto}`}`,
        html,
        attachments: [...attachments, { filename: `nota-fiscal-pedido-${p.numero}.pdf`, content: base64(pdf) }, { filename: `nota-fiscal-pedido-${p.numero}.xml`, content: base64(xml) }],
      }),
      signal: AbortSignal.timeout(15000),
    });
    ok = r.ok;
    if (!ok) console.error("[caneca] email da nota", r.status);
  } catch (erro) { console.error("[caneca] email da nota", (erro as Error).name); }
  p.emails = [...emails, { situacao: "nota", rastreio: "", em: new Date().toISOString(), ok }];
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
