// Uma caneca pode estar em mais de uma categoria: a principal (`categoria`) e as `outras_categorias`.
import { semAcento } from "./texto.js";

export const MAX_OUTRAS = 3;

export const categoriasDe = (m) => [...new Set([m.categoria, ...(m.outras_categorias ?? [])].filter(Boolean))];

/** Palavras do título e das tags que mostram que a caneca também cabe na categoria. */
const SINAIS = {
  "Religiosas": /\b(religios\w*|catolic\w*|jesus|deus|fe|biblic\w*|versiculo|oracao|crista\w*|nossa senhora|santo|santa|salmo)\b/,
  "Católicas": /\b(catolic\w*|nossa senhora|santo|santa|terco|rosario|sagrado coracao)\b/,
  "Pet": /\b(pets?|cachorr\w*|cao|caes|gatos?|gatas?|gatinh\w*|doguinho|vira-lata)\b/,
  "Frases": /\b(frases?|motivacion\w*|lettering)\b/,
  "Engraçadas": /\b(engracad\w*|humor|piada|meme|zoeira)\b/,
  "Mal Humoradas": /\b(mal humor\w*|mau humor|rabugent\w*|sarcas\w*|ironi\w*)\b/,
  "Infantil": /\b(infantil|criancas?|kawaii)\b/,
  "Amor": /\b(amor|namorad\w*|romantic\w*|casal|apaixonad\w*)\b/,
  "Família": /\b(familia|mae|pai|maes|pais|avo|vovo|vovos|filh[oa]s?|madrinha|padrinho|irma|irmao|tia|tio)\b/,
  "Amizade": /\b(amizade|amig[oa]s?)\b/,
  "Profissões": /\b(profiss\w*|professor\w*|enfermeir\w*|medic[oa]|dentista|advogad\w*|engenheir\w*)\b/,
  "Colegas de Trabalho": /\b(colegas?|escritorio|chefe)\b/,
  "Paisagens": /\b(paisagem|paisagens)\b/,
  "Pop Art": /\bpop art\b/,
  "Hobbies": /\b(hobby|hobbies|pescaria|pescador|jardinagem|croche|gamer|games)\b/,
  "Automotores": /\b(carros?|motos?|motocicleta|caminhao|fusca|trator|caminhoneiro)\b/,
  "Datas comemorativas": /\b(natal|pascoa|dia das maes|dia dos pais|dia dos namorados|aniversario)\b/,
};

/** As outras categorias em que a caneca cabe: o que a IA indicou e o que o título e as tags mostram. Só as que existem. */
export function outrasCategorias({ categoria = "", titulo = "", tags = [], outras_categorias = [] }, disponiveis) {
  const alvo = semAcento([titulo, ...tags].join(" | ")).toLowerCase();
  const pelasPalavras = Object.entries(SINAIS).filter(([, sinal]) => sinal.test(alvo)).map(([nome]) => nome);
  const catolica = [categoria, ...outras_categorias].includes("Católicas") ? ["Religiosas"] : [];
  return [...new Set([...catolica, ...outras_categorias, ...pelasPalavras])].filter((c) => c !== categoria && disponiveis.includes(c)).slice(0, MAX_OUTRAS);
}
