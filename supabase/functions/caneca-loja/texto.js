export const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// palavras entre aspas vão também soletradas, para o gerador não trocar letras
export const soletrar = (pedido) => [...String(pedido).matchAll(/["“]([^"“”]{2,40})["”]/g)]
  .map(([, palavra]) => `Write exactly "${palavra}", spelled ${[...palavra].map((l) => (l === " " ? "(space)" : l)).join("-")}.`);
