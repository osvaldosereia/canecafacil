// Faixa de propaganda no rodapé dos e-mails: a mesma montagem no servidor, que envia, e no admin, que mostra como fica.

const LOJA = "https://www.canecafacil.com.br";
const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const seguro = (v) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** O que vale até o dono mudar. O cupom é criado em bendito3d.com.br/admin, em Cupons. */
export const PADRAO = {
  ligada: true, logo: true, foto: "", cupom: "CANECA10", link: "https://bendito3d.com.br/", botao: "Usar meu desconto",
  titulo: "Você ganhou 10% de desconto", regra: "Vale na primeira compra.",
  texto: "Nossa loja de peças católicas feitas em impressão 3D: lembrancinhas de batizado com nome, santos e porta-velas.",
};
export const SEM_FOTO = "sem";
const FOTO = /^propaganda\/[0-9a-f-]{36}\.jpg$/;

function endereco(v) {
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return u.protocol === "https:" && /\.[a-z]{2,}$/i.test(u.hostname) && !u.username ? u : null;
  } catch { return null; }
}

/** Deixa no formato certo o que veio do banco ou da tela. Nada gravado: vale o padrão. */
export function normalizarPropaganda(v) {
  if (!v || typeof v !== "object") return { ...PADRAO };
  return {
    ligada: v.ligada === true, logo: v.logo === true, foto: v.foto === SEM_FOTO || FOTO.test(v.foto ?? "") ? v.foto : "",
    cupom: texto(v.cupom, 30).toUpperCase().replace(/[^A-Z0-9_-]/g, ""), link: endereco(texto(v.link, 300))?.href ?? "", botao: texto(v.botao, 40),
    titulo: texto(v.titulo, 80), regra: texto(v.regra, 120), texto: texto(v.texto, 300),
  };
}
export const erroDaPropaganda = (p) => (!p.titulo ? "Escreva o título." : !p.link ? "Confira o endereço do site." : !p.botao ? "Escreva o que vai no botão." : "");

/** O endereço do botão, com o cupom já ligado e a marca de onde a visita veio. */
export function linkDaPropaganda(p) {
  const u = new URL(p.link);
  if (p.cupom) u.searchParams.set("cupom", p.cupom);
  u.searchParams.set("utm_source", "canecafacil");
  u.searchParams.set("utm_medium", "email");
  return u.href;
}

/** A faixa em texto e em HTML, vazia quando está desligada. `fotos` é o endereço da pasta pública das fotos. */
export function montarPropaganda(p, fotos) {
  if (!p.ligada || erroDaPropaganda(p)) return { texto: "", html: "" };
  const link = linkDaPropaganda(p), href = seguro(link), site = seguro(new URL(p.link).hostname.replace(/^www\./, ""));
  const foto = p.foto === SEM_FOTO ? "" : p.foto ? `${fotos}/${p.foto}` : `${LOJA}/bendito3d-pecas.jpg`;
  return {
    texto: [p.titulo.replace(/([^.!?])$/, "$1."), p.texto, p.regra, p.cupom && `Cupom: ${p.cupom}, já ligado neste link:`, link].filter(Boolean).join(" "),
    html: `<div style="background:#18264f;padding:22px 28px;color:#fff"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>
${foto ? `<td width="116" valign="top" style="padding:0 16px 0 0"><a href="${href}"><img src="${seguro(foto)}" width="116" height="116" alt="" style="display:block;border:0;border-radius:14px"></a></td>` : ""}
<td valign="top">${p.logo ? `<a href="${href}" style="color:#fff;text-decoration:none;font-weight:bold;font-size:20px"><img src="${LOJA}/bendito3d-logo.png" width="112" height="33" alt="bendito3d" style="display:block;border:0;margin:0 0 8px"></a>` : ""}
<p style="margin:0 0 6px;font-size:18px;line-height:1.3;font-weight:bold;color:#f4c153">${seguro(p.titulo)}</p>
${p.texto ? `<p style="margin:0;font-size:14px;line-height:1.45;color:#dfe4f3">${seguro(p.texto)}</p>` : ""}</td></tr></table>
<p style="margin:16px 0 0"><a href="${href}" style="display:inline-block;background:#f4c153;color:#18264f;text-decoration:none;font-weight:bold;border-radius:12px;padding:11px 20px">${seguro(p.botao)}</a></p>
<p style="margin:12px 0 0;font-size:13px;color:#dfe4f3">${p.cupom ? `Cupom <strong style="color:#fff">${p.cupom}</strong>, já ligado no botão. ` : ""}${p.regra ? `${seguro(p.regra)} ` : ""}<a href="${href}" style="color:#fff">${site}</a></p></div>`,
  };
}
