// Grava a resolução (DPI) no JPG, para o arquivo baixado abrir no tamanho certo em outros programas.

/** Recebe os bytes de um JPG com cabeçalho JFIF (como o do canvas) e devolve outro com a resolução. */
export function jpgComDpi(jpg, dpi) {
  const jfif = jpg[2] === 0xff && jpg[3] === 0xe0 && String.fromCharCode(...jpg.subarray(6, 10)) === "JFIF";
  if (!jfif) return jpg;
  const saida = jpg.slice();
  const v = new DataView(saida.buffer);
  saida[13] = 1; // unidade: pontos por polegada
  v.setUint16(14, Math.round(dpi));
  v.setUint16(16, Math.round(dpi));
  return saida;
}
