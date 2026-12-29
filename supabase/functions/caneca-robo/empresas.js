// Modelos de caneca para empresas: o que o robô pergunta e pede para inventar uma marca e a logo dela. Como a caneca é montada está em loja/modelos-empresas.js.

import { AREAS } from "../../../loja/temas-empresas.js";

export const TAMANHO_DA_LOGO = "1024x1024";
const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n).trim() : "");
const campo = (description) => ({ type: "string", description });

/** A IA inventa a marca. `ja`: nomes de modelos anteriores, para não repetir. */
export function pedidoDaMarca({ area, formato, cor, quem }, ja = []) {
  const a = AREAS.find((x) => x.id === area);
  return {
    texto: [
      `Você é designer de marcas. Invente uma marca FICTÍCIA e genérica para mostrar, numa loja de canecas personalizadas do Brasil, como fica a caneca de um cliente da área “${a.nome}”.`,
      `A marca é de mentira e serve só de exemplo: nome simples e comum, que qualquer pessoa da área entenda na hora. ${a.registro ? "Pode ser um profissional liberal (nome e sobrenome comuns, com Dr., Dra. ou o título da profissão se couber) ou uma clínica, escritório ou empresa pequena: varie." : "Pode ser uma empresa pequena de bairro ou um profissional autônomo: varie."}`,
      "Nunca use nem lembre marca, empresa, franquia ou pessoa conhecida. Nada de símbolo, brasão ou sigla de conselho profissional ou de governo.",
      formato === "quadrinhos" ? `O outro lado da caneca leva um colaborador fictício desenhado em quadrinhos, com o nome dele: ${quem}. O nome em “pessoa” precisa combinar com essa pessoa.` : "",
      ja.length ? `Já usamos estes nomes; faça um bem diferente, com outras palavras e outro sobrenome: ${ja.join("; ")}.` : "",
      "O símbolo da logo precisa ser simples, forte e bonito, com uma ideia esperta por trás.",
      `A cor principal já está decidida: ${cor}. Escolha a segunda cor, viva, que combine com ela e apareça bem no branco.`,
    ].filter(Boolean).join("\n"),
    esquema: {
      type: "object", additionalProperties: false, required: ["nome", "faz", "simbolo", "tipografia", "apoio", "pessoa", ...(formato === "quadrinhos" ? ["personagem"] : [])],
      properties: {
        nome: campo("O nome na logo, até 22 letras, em português, com 2 ou 3 palavras"),
        faz: campo("O que faz, até 34 letras. Ex.: Direito de Família"),
        simbolo: campo("Em inglês: o símbolo da logo, uma frase concreta e simples"),
        tipografia: campo("Em inglês: o tipo de letra da logo, em poucas palavras"),
        apoio: campo("A segunda cor da logo, em hexadecimal"),
        pessoa: campo("O primeiro nome, ou nome e sobrenome curto, de alguém da equipe, até 16 letras, comum no Brasil"),
        ...(formato === "quadrinhos" && { personagem: campo("Em português, como um cliente descreveria o desenho, em até 220 letras: a aparência da pessoa, a roupa de trabalho e o que ela faz com os objetos da profissão, sorrindo. Sem dizer o nome.") }),
      },
    },
  };
}
const cor = (v, padrao) => (/^#[0-9a-f]{6}$/i.test(v ?? "") ? v.toLowerCase() : padrao);
export function lerMarca(r, { cor: principal }) {
  const marca = { nome: texto(r?.nome, 26), faz: texto(r?.faz, 40), simbolo: texto(r?.simbolo, 300), tipografia: texto(r?.tipografia, 120), cor: principal, apoio: cor(r?.apoio, "#c2410c"), pessoa: texto(r?.pessoa, 18) || "Ana Paula", personagem: texto(r?.personagem, 300) };
  if (marca.nome.length < 3 || !marca.simbolo) throw new Error("A IA não trouxe a marca.");
  return marca;
}

export const promptDaLogo = (m, comNome) => [
  "Design ONE finished professional logo for a small FICTIONAL Brazilian business, as a clean flat vector on a pure white (#FFFFFF) background.",
  `SYMBOL: ${m.simbolo}. Simple bold shapes, clever, memorable, balanced; it must read well at small size on a mug.`,
  `COLORS: only ${m.cor} as the main color and ${m.apoio} as a small accent, plus white. No gradients, shadows, textures, 3D or outlines around the logo.`,
  comNome
    ? `TEXT: under the symbol, exactly “${m.nome}”, spelled letter by letter as written, with the Portuguese accents, in ${m.tipografia || "a modern sans serif"}, large, thick enough to read from a distance, in one or two centered lines. No other word, slogan, number, initials or symbol such as ® or ™ anywhere.`
    : "NO TEXT: only the symbol, with no letters, initials, words or numbers anywhere.",
  "LAYOUT: the logo is centered and fills about 80% of the canvas, all of it inside, with clean white margins on the four sides. No mockup, business card, frame, badge around everything, guide lines, watermark or second version.",
  "It must not resemble any existing brand, and must not include an official emblem, flag, coat of arms or the seal of a professional council.",
].join("\n");

/** Confere se a logo saiu escrita certo. */
export const pedidoDaLeitura = {
  texto: "Copie exatamente o que está escrito nesta logo, letra por letra, com os acentos e com os erros, se houver. Só o texto, sem comentar. Se não houver texto, responda vazio.",
  esquema: { type: "object", additionalProperties: false, required: ["escrito"], properties: { escrito: { type: "string" } } },
};
const cru = (v) => String(v ?? "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export const nomeCerto = (nome, escrito) => cru(nome) === cru(escrito);
