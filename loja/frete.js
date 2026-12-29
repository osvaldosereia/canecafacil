// Frete (entrega própria e Melhor Envio): regras usadas no site e na função do servidor.

/** Uma caneca embalada: centímetros e quilos. Estimativa, até a loja pesar e medir uma. */
export const CANECA_EMBALADA = { width: 13, height: 13, length: 16, weight: 0.5 };

/** De 24 canecas em diante, a loja despacha em caixas de 24 (4 x 3 x 2). Abaixo disso o Melhor Envio estima a embalagem. */
export const POR_CAIXA = 24;

/** As caixas de um pedido grande: as cheias e uma menor com o que sobrar. Medidas e peso estimados, até a loja montar a primeira. */
export function caixas(quantas) {
  return Array.from({ length: Math.ceil(quantas / POR_CAIXA) }, (_, i) => {
    const n = Math.min(POR_CAIXA, quantas - i * POR_CAIXA);
    // fileiras de 13 cm, até 3 de largura e 4 de comprimento; passou de 12, vai uma segunda camada de 16 cm
    const camada = Math.min(12, n), largas = Math.min(3, camada);
    return { canecas: n, width: 13 * largas, height: n > 12 ? 32 : 16, length: Math.max(16, 13 * Math.ceil(camada / largas)), weight: Math.round((n * CANECA_EMBALADA.weight + n / POR_CAIXA) * 100) / 100 };
  });
}

/** A loja só posta por estas. */
const TRANSPORTADORAS = /^(correios|jadlog)$/i;

/** O que a cotação devolve, limpo: só Correios e Jadlog com preço, do mais barato para o mais caro. Preços em centavos. */
export function lerCotacao(resposta) {
  return (Array.isArray(resposta) ? resposta : []).map((s) => ({
    id: Number(s?.id), nome: [s?.company?.name, s?.name].filter(Boolean).join(" "),
    preco: Math.round(Number(s?.custom_price ?? s?.price) * 100), prazo: Number(s?.custom_delivery_time ?? s?.delivery_time) || null,
  })).filter((s, i) => TRANSPORTADORAS.test(resposta[i]?.company?.name) && !resposta[i]?.error && s.id && s.nome && s.preco > 0).sort((a, b) => a.preco - b.preco);
}


/** Cuiabá (78000 a 78109) e Várzea Grande (78110 a 78169): a própria loja entrega, por um valor fixo para qualquer quantidade. */
export const entregaPropria = (cep) => (/^\d{8}$/.test(cep) && cep >= "78000000" && cep <= "78169999"
  ? { id: 9001, nome: "Entrega própria em Cuiabá e Várzea Grande", preco: 700, prazo: null, detalhe: "nós levamos até você, depois que ficar pronta" }
  : null);

export const prazoEscrito = (dias) => (dias ? `até ${dias} ${dias === 1 ? "dia útil" : "dias úteis"} depois da postagem` : "");
