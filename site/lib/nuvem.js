// Conversa com a função caneca-studio (gerador e acervo) e com os arquivos públicos do acervo.

export const SUPABASE = "https://ssbesxgaijknwsjbsbcz.supabase.co";
const FUNCAO = `${SUPABASE}/functions/v1/caneca-studio`;
const CHAVE_PUBLICA = "sb_publishable_tFXHtH0HCXZepVtwgKElIg_DxS76Gu8";

export const urlArquivo = (caminho) => `${SUPABASE}/storage/v1/object/public/caneca-facil/${caminho}`;

export async function chamar(corpo, f = globalThis.fetch.bind(globalThis)) {
  let resposta;
  try {
    resposta = await f(FUNCAO, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CHAVE_PUBLICA },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error("Sem conexão com o servidor. Verifique a internet e tente de novo.");
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || `O servidor respondeu ${resposta.status}.`);
  return dados;
}
