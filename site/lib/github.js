// Leitura e gravação do acervo no próprio repositório (osvaldosereia/canecafacil).

export const REPO = Object.freeze({ dono: "osvaldosereia", nome: "canecafacil", ramo: "main" });
const API = `https://api.github.com/repos/${REPO.dono}/${REPO.nome}`;

export function urlPublica(caminho, versao = "") {
  const v = versao ? `?v=${encodeURIComponent(versao)}` : "";
  return `https://raw.githubusercontent.com/${REPO.dono}/${REPO.nome}/${REPO.ramo}/${caminho}${v}`;
}

export class ErroGitHub extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function criarRepositorio({ token = "", fetch: f = globalThis.fetch.bind(globalThis) } = {}) {
  async function api(caminho, { metodo = "GET", corpo, aceitar = "application/vnd.github+json" } = {}) {
    const resposta = await f(API + caminho, {
      method: metodo,
      cache: "no-store",
      headers: {
        Accept: aceitar,
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(corpo ? { "Content-Type": "application/json" } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if (!resposta.ok) {
      const detalhe = await resposta.json().catch(() => ({}));
      const msg = resposta.status === 401 ? "Token do GitHub inválido ou expirado."
        : resposta.status === 403 || resposta.status === 404 ? "O token não tem permissão de escrita no repositório canecafacil."
        : detalhe.message || `GitHub respondeu ${resposta.status}.`;
      throw new ErroGitHub(resposta.status, msg);
    }
    return aceitar.includes("raw") ? resposta.text() : resposta.json();
  }

  /** Lê um JSON do repositório; devolve `padrao` se ele ainda não existir. */
  async function lerJson(caminho, padrao, ref = REPO.ramo) {
    try {
      if (!token) {
        const r = await f(urlPublica(caminho, String(Date.now())), { cache: "no-store" });
        if (r.status === 404) return padrao;
        if (!r.ok) throw new ErroGitHub(r.status, `Falha ao ler ${caminho}.`);
        return await r.json();
      }
      const texto = await api(`/contents/${caminho}?ref=${ref}`, { aceitar: "application/vnd.github.raw+json" });
      return JSON.parse(texto);
    } catch (erro) {
      if (erro instanceof ErroGitHub && erro.status === 404) return padrao;
      throw erro;
    }
  }

  /**
   * Um commit só com vários arquivos.
   * arquivos: [{ caminho, base64 } | { caminho, texto } | { caminho, apagar: true }]
   * json: { [caminho]: { padrao, alterar(atual) => novo } } — lido no último commit, refeito se houver corrida.
   */
  async function salvar(mensagem, arquivos = [], json = {}) {
    if (!token) throw new ErroGitHub(401, "Configure o token do GitHub em Ajustes.");
    const blobs = [];
    for (const arq of arquivos) {
      if (arq.apagar) { blobs.push({ path: arq.caminho, mode: "100644", type: "blob", sha: null }); continue; }
      const blob = await api("/git/blobs", {
        metodo: "POST",
        corpo: arq.base64 != null
          ? { content: arq.base64, encoding: "base64" }
          : { content: arq.texto, encoding: "utf-8" },
      });
      blobs.push({ path: arq.caminho, mode: "100644", type: "blob", sha: blob.sha });
    }
    let ultimoErro;
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      const ref = await api(`/git/ref/heads/${REPO.ramo}`);
      const base = ref.object.sha;
      const commitBase = await api(`/git/commits/${base}`);
      const resultadoJson = {};
      const entradas = [...blobs];
      for (const [caminho, { padrao, alterar }] of Object.entries(json)) {
        const novo = alterar(structuredClone(await lerJson(caminho, padrao, base)));
        resultadoJson[caminho] = novo;
        entradas.push({ path: caminho, mode: "100644", type: "blob", content: JSON.stringify(novo, null, 2) + "\n" });
      }
      const arvore = await api("/git/trees", { metodo: "POST", corpo: { base_tree: commitBase.tree.sha, tree: entradas } });
      const commit = await api("/git/commits", {
        metodo: "POST",
        corpo: { message: mensagem, tree: arvore.sha, parents: [base] },
      });
      try {
        await api(`/git/refs/heads/${REPO.ramo}`, { metodo: "PATCH", corpo: { sha: commit.sha } });
        return { commit: commit.sha, json: resultadoJson };
      } catch (erro) {
        ultimoErro = erro;
        if (!(erro instanceof ErroGitHub) || erro.status !== 422) throw erro;
      }
    }
    throw ultimoErro;
  }

  return { lerJson, salvar, temToken: Boolean(token) };
}
