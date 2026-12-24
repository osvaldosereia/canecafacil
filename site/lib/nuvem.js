// Conversa com as funções caneca-studio (gerador e acervo) e caneca-loja (loja pública) e com os arquivos públicos do acervo.

export const SUPABASE = "https://ssbesxgaijknwsjbsbcz.supabase.co";
const CHAVE_PUBLICA = "sb_publishable_tFXHtH0HCXZepVtwgKElIg_DxS76Gu8";

export const urlArquivo = (caminho) => `${SUPABASE}/storage/v1/object/public/caneca-facil/${caminho}`;

export async function chamar(corpo, f = globalThis.fetch.bind(globalThis), funcao = "caneca-studio") {
  let resposta;
  try {
    resposta = await f(`${SUPABASE}/functions/v1/${funcao}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CHAVE_PUBLICA },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error("Sem conexão com o servidor. Verifique a internet e tente de novo.");
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw Object.assign(new Error(dados.erro || `O servidor respondeu ${resposta.status}.`), { status: resposta.status });
  return dados;
}
