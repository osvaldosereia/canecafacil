// Grava a resolução (DPI) no PNG, para o arquivo baixado abrir no tamanho certo em outros programas.

const TABELA = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Recebe os bytes de um PNG sem pHYs (como o do canvas) e devolve outro com a resolução. */
export function pngComDpi(png, dpi) {
  const bloco = new Uint8Array(21); // tamanho(4) + "pHYs"(4) + dados(9) + crc(4)
  const v = new DataView(bloco.buffer);
  const porMetro = Math.round(dpi / 0.0254);
  v.setUint32(0, 9);
  bloco.set([0x70, 0x48, 0x59, 0x73], 4);
  v.setUint32(8, porMetro);
  v.setUint32(12, porMetro);
  bloco[16] = 1; // unidade: metro
  v.setUint32(17, crc32(bloco.subarray(4, 17)));
  const fimIhdr = 33; // assinatura(8) + IHDR(25)
  const saida = new Uint8Array(png.length + bloco.length);
  saida.set(png.subarray(0, fimIhdr), 0);
  saida.set(bloco, fimIhdr);
  saida.set(png.subarray(fimIhdr), fimIhdr + bloco.length);
  return saida;
}
