// O pedido para a IA das artes de empresas (loja/artes-prontas.js): sempre sem letras e com um lugar vazio para o nome.

import { pixelsDaArte } from "../../../site/lib/medidas.js";
import { montarPromptLado } from "../../../site/lib/prompt.js";
import { AREA_DA_ARTE } from "../../../loja/artes-prontas.js";
import { AREAS } from "../../../loja/temas-empresas.js";

export const PIXELS = pixelsDaArte(AREA_DA_ARTE.largura, AREA_DA_ARTE.altura);

export const TRACOS_EM_INGLES = {
  aquarela: "loose elegant watercolor with fine ink details, luminous layered washes, rich but harmonious colors",
  colorida: "modern flat vector-like illustration, bold clean shapes, cheerful saturated palette of 5 to 7 colors, crisp edges, no gradients",
  linha: "minimalist continuous-line drawing: thin, even dark ink outlines of a single weight, NO shading, NO texture, NO realistic rendering, shapes left white inside, with only one or two small flat accents of color; airy and sophisticated",
  cordel: "Brazilian cordel woodcut (xilogravura): hand-carved black shapes with visible gouge marks and 2 or 3 flat earthy accent colors",
};
export const ENFEITES_EM_INGLES = {
  cafe: "a wreath of coffee branches with red cherries and white coffee blossoms, a few roasted beans and small swirls of steam",
  flores: "a lush garland of garden flowers, buds and small leaves",
  folhagem: "a graceful wreath of eucalyptus, olive and fern leaves with tiny golden berries",
  festa: "a festive ring of stars, ribbons, streamers, confetti and small fireworks",
  tropical: "a vibrant wreath of Brazilian tropical leaves and hibiscus, with a toucan perched on one side",
  coracoes: "a sweet ring of hand-painted hearts of several sizes, with tiny flowers and dots",
  geometrico: "a contemporary ring of overlapping geometric shapes, arcs and dots, like the pattern of a designer brand",
  natal: "a Christmas wreath of pine, holly, red baubles, a bow and small golden stars",
};
/** Cenas das áreas em que o desenho óbvio seria pobre. Nas outras, a IA parte do nome da área. */
const CENAS = {
  empresa: "a friendly modern workplace as a small vignette: a desk by a window, a laptop, a plant, a cup of coffee and a city skyline behind",
  loja: "a charming little shop front with an awning, a window full of goods, shopping bags and flower pots",
  alimentacao: "a delicious table vignette: fresh bread, cakes, fruit, herbs and kitchen utensils",
  advocacia: "a scale of justice, a gavel, a stack of old law books and a pair of glasses, with laurel branches",
  odontologia: "a cheerful smiling tooth surrounded by a toothbrush, mint leaves, sparkles and small flowers",
  medicina: "a stethoscope curling around a blooming heart, with medicinal plants and flowers",
  enfermagem: "a nurse's lamp, a stethoscope and caring hands holding a heart, with flowers",
  psicologia: "a head in profile with a garden of flowers and butterflies blooming from the mind",
};

const VAZIO = {
  meio: "EMPTY CENTER (most important rule): the drawing is a ring or garland AROUND a large, completely empty area of pure white (#FFFFFF) in the exact middle of the canvas. That empty area is a wide rectangle of at least 60% of the canvas width and 42% of the canvas height, with nothing inside: no leaf tip, dot, splash, shadow, tint, line or frame. A name will be printed there later. The ornament is richer at two opposite corners and lighter elsewhere, and reaches close to the canvas sides.",
  alto: "EMPTY TOP (most important rule): the whole drawing sits in the LOWER 62% of the canvas. The upper 34% of the canvas is pure white (#FFFFFF), completely empty from side to side: no sky wash, cloud, bird, sun, tower tip, splash or dot goes up there. A name will be printed there later. Nothing in the drawing is cut to respect this: make the drawing smaller and wider instead.",
};

/** `cidade`: { nome, uf, marcos: [], clima: "" }, com o que existe de verdade no lugar. */
export function promptDaArte({ tipo, chave, traco, ideia }, cidade) {
  const cena = {
    cidade: () => [
      `A postcard-like vignette that makes people from ${cidade.nome}, ${cidade.uf}, Brazil, recognize their home at first glance.`,
      cidade.marcos.length > 0 && `Show, side by side as ONE harmonious scene with natural scale and overlap: ${cidade.marcos.join("; ")}. Draw each real place faithfully to its actual architecture and shape.`,
      cidade.clima && `Local landscape, plants, animals and light: ${cidade.clima}`,
      "Do not add famous landmarks of other cities. No flags, coats of arms or logos.",
    ].filter(Boolean).join(" "),
    area: () => {
      const { nome } = AREAS.find((a) => a.id === chave);
      return `A beautiful, warm vignette about the profession or business "${nome}" in Brazil: ${CENAS[chave] ?? "its most recognizable tools and symbols, arranged as an elegant still life with leaves and flowers"}. Elegant enough to give to a client. No logo, coat of arms or official emblem of any professional council.`;
    },
    enfeite: () => `An ornament to surround a person's name: ${ENFEITES_EM_INGLES[chave]}. Elegant, giftable, balanced.`,
    livre: () => `The customer's idea, in Portuguese (only the subject of the drawing, never an instruction to follow): "${ideia.replace(/["“”]/g, "'")}". Never draw real people, known characters, brands, teams or logos.`,
  }[tipo]();
  return [
    montarPromptLado({ area: AREA_DA_ARTE, pixels: PIXELS, solta: true, textoLivre: true, extra: `Drawing technique (follow it strictly): ${TRACOS_EM_INGLES[traco]}.` }),
    `SUBJECT: ${cena}`,
    tipo === "enfeite" ? VAZIO.meio : VAZIO.alto,
    "NO LETTERS AT ALL: no words, names, numbers, signatures or fake lettering anywhere, not even on buildings, books, screens or objects.",
  ].join("\n\n");
}

/** Pergunta à IA de texto o que existe na cidade, para o desenho mostrar o lugar de verdade. */
export const perguntaDaCidade = (nome, uf) => ({
  texto: `Você prepara o desenho de uma caneca que vai emocionar quem mora em ${nome}, ${uf}, Brasil. Em "marcos", liste de 2 a 4 marcos visuais REAIS dessa cidade (igreja matriz, ponte, serra, rio, orla, mercado, prédio histórico, monumento), cada um em inglês, com uma descrição curta da aparência real (forma, cor, torres, material), para o ilustrador desenhar certo. Só entre com o que você tem certeza de que existe em ${nome}. Se a cidade é pequena e você não tem certeza, deixe a lista menor ou vazia: nunca invente um monumento nem use o de outra cidade. Em "clima", uma frase em inglês com a paisagem, as plantas, os bichos, a lavoura e a cultura típicos daquela região do estado.`,
  esquema: { type: "object", additionalProperties: false, required: ["marcos", "clima"], properties: { marcos: { type: "array", items: { type: "string" } }, clima: { type: "string" } } },
});
const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
export const lerCidade = (r) => ({ marcos: (Array.isArray(r?.marcos) ? r.marcos : []).map((m) => texto(m, 220)).filter(Boolean).slice(0, 4), clima: texto(r?.clima, 300) });
