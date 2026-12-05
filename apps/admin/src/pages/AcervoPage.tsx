import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  acervoApi, acervoFileName, downloadFile, emptyFilters, errorText, generateBatch, parseTags,
  type AcervoCandidate, type AcervoFilters, type AcervoItem, type AcervoListing, type AcervoStatus,
  type BatchProgress, type BatchResult,
} from '../lib/acervo';
import { getStudioSessionId } from './StudioPage';
import './StudioPage.css'; // folha de impressão (.studio-print-sheet) compartilhada com o estúdio
import './AcervoPage.css';

type Tab = 'galeria' | 'estudio' | 'lote';
const statusLabel: Record<AcervoStatus, string> = { rascunho: 'Rascunho', aprovada: 'Aprovada', arquivada: 'Arquivada' };
const MAX_BATCH = 20;

function dateLabel(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

export function AcervoPage({ client }: { client: SupabaseClient }) {
  const [tab, setTab] = useState<Tab>('galeria');
  const [filters, setFilters] = useState<AcervoFilters>(emptyFilters);
  const [search, setSearch] = useState('');
  const [listing, setListing] = useState<AcervoListing>({ items: [], total: 0, pageSize: 48, themes: [], tags: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [printUrl, setPrintUrl] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const printImageRef = useRef<HTMLImageElement>(null);

  const load = useCallback(async (next: AcervoFilters) => {
    setLoading(true);
    setError(null);
    try {
      setListing(await acervoApi.list(client, next));
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => { void load(filters); }, [filters, load]);

  // Busca com pequeno atraso para não consultar a cada tecla.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) => current.q === search.trim() ? current : { ...current, q: search.trim(), page: 0 });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  function patchFilters(patch: Partial<AcervoFilters>) {
    setFilters((current) => ({ ...current, ...patch, page: patch.page ?? 0 }));
  }

  function replaceItem(item: AcervoItem) {
    setListing((current) => ({ ...current, items: current.items.map((entry) => entry.id === item.id ? item : entry) }));
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  /** Imprime uma ou várias artes em sequência, registrando cada cópia confirmada. */
  async function printItems(items: AcervoItem[], reprint = false) {
    const printable = items.filter((item) => item.artUrl);
    if (!printable.length || printing) return;
    let reason = '';
    if (reprint) {
      const entered = window.prompt('Informe por que precisa reimprimir:');
      if (entered === null) return;
      reason = entered.trim();
      if (reason.length < 3) { setError('Informe um motivo com pelo menos 3 caracteres.'); return; }
    }
    setPrinting(true);
    setError(null);
    setNotice(null);
    let printed = 0;
    try {
      for (const item of printable) {
        if (printable.length > 1 && !window.confirm(`Imprimir "${item.title}" (${printed + 1} de ${printable.length})?`)) break;
        setPrintUrl(item.artUrl);
        await new Promise<void>((resolve, reject) => {
          window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
            const image = printImageRef.current;
            if (!image) return reject(new Error('print_failed'));
            if (image.complete) return image.naturalWidth > 0 ? resolve() : reject(new Error('print_failed'));
            image.onload = () => resolve();
            image.onerror = () => reject(new Error('print_failed'));
            window.setTimeout(() => reject(new Error('print_failed')), 10000);
          }));
        });
        window.print();
        if (window.confirm(`A cópia de "${item.title}" chegou a sair impressa?`)) {
          const { item: updated } = await acervoApi.recordPrint(client, item.id, reprint, reason);
          replaceItem(updated);
          printed += 1;
        }
      }
      setNotice(printed ? `${printed} impressão(ões) registrada(s).` : 'Nenhuma impressão registrada.');
      if (printable.length > 1) setSelected(new Set());
    } catch {
      setError('Não foi possível preparar a folha de impressão.');
    } finally {
      setPrintUrl(null);
      setPrinting(false);
    }
  }

  const opened = listing.items.find((item) => item.id === openId) ?? null;
  const pages = Math.max(1, Math.ceil(listing.total / listing.pageSize));
  const selectedItems = listing.items.filter((item) => selected.has(item.id));

  return (
    <div className="acervo">
      <header className="acervo-head">
        <div>
          <p className="acervo-eyebrow">ACERVO PERMANENTE</p>
          <h1>Acervo de canecas</h1>
          <p>{listing.total} caneca(s). Cada uma guarda o mockup e a arte aberta para impressão.</p>
        </div>
        <nav aria-label="Seções do acervo">
          {(['galeria', 'estudio', 'lote'] as const).map((id) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {id === 'galeria' ? 'Galeria' : id === 'estudio' ? 'Adicionar do estúdio' : 'Gerar lote'}
            </button>
          ))}
        </nav>
      </header>

      {error ? <p className="acervo-alert" role="alert">{error}</p> : null}
      {notice ? <p className="acervo-notice" role="status">{notice}</p> : null}

      {tab === 'galeria' ? <>
        <section className="acervo-filters" aria-label="Filtros">
          <input type="search" placeholder="Buscar por nome, tema ou anotação…" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
          <select aria-label="Tema" value={filters.theme} onChange={(event) => patchFilters({ theme: event.currentTarget.value })}>
            <option value="">Todos os temas</option>
            {listing.themes.map((theme) => <option key={theme} value={theme}>{theme}</option>)}
          </select>
          <select aria-label="Etiqueta" value={filters.tag} onChange={(event) => patchFilters({ tag: event.currentTarget.value })}>
            <option value="">Todas as etiquetas</option>
            {listing.tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </select>
          <select aria-label="Situação" value={filters.status} onChange={(event) => patchFilters({ status: event.currentTarget.value as AcervoFilters['status'] })}>
            <option value="">Todas as situações</option>
            <option value="rascunho">Rascunho</option>
            <option value="aprovada">Aprovada</option>
            <option value="arquivada">Arquivada</option>
          </select>
          <select aria-label="Ordenar" value={filters.sort} onChange={(event) => patchFilters({ sort: event.currentTarget.value as AcervoFilters['sort'] })}>
            <option value="recent">Mais recentes</option>
            <option value="printed">Mais impressas</option>
            <option value="title">Nome (A–Z)</option>
          </select>
          <label className="acervo-check"><input type="checkbox" checked={filters.favorite} onChange={(event) => patchFilters({ favorite: event.currentTarget.checked })} /> Só favoritas</label>
        </section>

        {selected.size ? <section className="acervo-selection" aria-live="polite">
          <strong>{selected.size} selecionada(s)</strong>
          <button type="button" disabled={printing} onClick={() => void printItems(selectedItems)}>{printing ? 'Imprimindo…' : 'Imprimir selecionadas em sequência'}</button>
          <button type="button" className="acervo-quiet" onClick={() => setSelected(new Set())}>Limpar seleção</button>
        </section> : null}

        {loading && !listing.items.length ? <p className="acervo-empty">Carregando…</p> : null}
        {!loading && !listing.items.length ? <p className="acervo-empty">Nenhuma caneca encontrada. Use “Adicionar do estúdio” ou “Gerar lote” para começar o acervo.</p> : null}

        <ul className="acervo-grid">
          {listing.items.map((item) => (
            <li key={item.id} className={'acervo-card' + (selected.has(item.id) ? ' is-selected' : '')}>
              <label className="acervo-pick"><input type="checkbox" aria-label={`Selecionar ${item.title}`} checked={selected.has(item.id)} onChange={() => toggle(item.id)} /></label>
              <button type="button" className="acervo-thumb" onClick={() => setOpenId(item.id)} aria-label={`Abrir ${item.title}`}>
                {item.mockupUrl || item.artUrl ? <img loading="lazy" src={item.mockupUrl ?? item.artUrl ?? ''} alt={`Mockup de ${item.title}`} /> : <span>Sem imagem</span>}
                {item.favorite ? <span className="acervo-star" aria-label="Favorita">★</span> : null}
                {!item.mockupUrl ? <span className="acervo-flag">sem mockup</span> : null}
              </button>
              <div className="acervo-card-body">
                <strong title={item.title}>{item.title}</strong>
                <span>{item.theme || 'Sem tema'} · {statusLabel[item.status]}</span>
                <span>{item.printCount} impressão(ões)</span>
                {item.tags.length ? <span className="acervo-tags">{item.tags.map((tag) => <em key={tag}>{tag}</em>)}</span> : null}
              </div>
              <button type="button" className="acervo-print" disabled={printing || !item.artUrl} onClick={() => void printItems([item])}>Imprimir</button>
            </li>
          ))}
        </ul>

        {pages > 1 ? <nav className="acervo-pager" aria-label="Páginas">
          <button type="button" disabled={filters.page <= 0} onClick={() => patchFilters({ page: filters.page - 1 })}>← Anterior</button>
          <span>Página {filters.page + 1} de {pages}</span>
          <button type="button" disabled={filters.page + 1 >= pages} onClick={() => patchFilters({ page: filters.page + 1 })}>Próxima →</button>
        </nav> : null}
      </> : null}

      {tab === 'estudio' ? <FromStudio client={client} onSaved={() => { setNotice('Salvo no acervo.'); void load(filters); }} onError={setError} /> : null}
      {tab === 'lote' ? <BatchPanel client={client} onDone={() => { setTab('galeria'); void load(filters); }} /> : null}

      {opened ? <Detail
        key={opened.id}
        client={client}
        item={opened}
        busy={printing}
        themes={listing.themes}
        onClose={() => setOpenId(null)}
        onChange={replaceItem}
        onPrint={(reprint) => void printItems([opened], reprint)}
        onRemoved={() => { setOpenId(null); setNotice('Caneca removida do acervo.'); void load(filters); }}
        onError={setError}
      /> : null}

      <div className="studio-print-sheet" aria-hidden="true">
        {printUrl ? <div className="studio-print-art"><img ref={printImageRef} src={printUrl} alt="Arte para sublimação" /></div> : null}
      </div>
    </div>
  );
}

function Detail({ client, item, busy, themes, onClose, onChange, onPrint, onRemoved, onError }: {
  client: SupabaseClient; item: AcervoItem; busy: boolean; themes: string[];
  onClose(): void; onChange(item: AcervoItem): void; onPrint(reprint: boolean): void; onRemoved(): void; onError(message: string | null): void;
}) {
  const [title, setTitle] = useState(item.title);
  const [theme, setTheme] = useState(item.theme);
  const [tags, setTags] = useState(item.tags.join(', '));
  const [notes, setNotes] = useState(item.notes);
  const [saving, setSaving] = useState(false);

  async function patch(values: Parameters<typeof acervoApi.update>[2]) {
    setSaving(true);
    onError(null);
    try {
      onChange((await acervoApi.update(client, item.id, values)).item);
    } catch (cause) {
      onError(errorText(cause));
    } finally {
      setSaving(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    await patch({ title: title.trim() || item.title, theme: theme.trim(), tags: parseTags(tags), notes: notes.trim() });
  }

  async function remove() {
    if (!window.confirm(`Remover "${item.title}" do acervo? Os arquivos serão apagados.`)) return;
    try {
      await acervoApi.remove(client, item.id);
      onRemoved();
    } catch (cause) {
      onError(errorText(cause));
    }
  }

  async function save2(url: string | null, kind: 'arte' | 'mockup') {
    if (!url) return;
    try { await downloadFile(url, acervoFileName(item, kind)); } catch { onError('Não foi possível baixar o arquivo.'); }
  }

  return (
    <div className="acervo-modal" role="dialog" aria-modal="true" aria-label={`Detalhes de ${item.title}`}>
      <div className="acervo-modal-card">
        <button type="button" className="acervo-close" onClick={onClose} aria-label="Fechar">×</button>
        <div className="acervo-pair">
          <figure>
            {item.mockupUrl ? <img src={item.mockupUrl} alt={`Mockup de ${item.title}`} /> : <div className="acervo-noimg">Sem mockup ainda</div>}
            <figcaption>Mockup <button type="button" disabled={!item.mockupUrl} onClick={() => void save2(item.mockupUrl, 'mockup')}>Baixar</button></figcaption>
          </figure>
          <figure>
            {item.artUrl ? <img src={item.artUrl} alt={`Arte aberta de ${item.title}`} /> : <div className="acervo-noimg">Sem arte</div>}
            <figcaption>Arte aberta para impressão <button type="button" disabled={!item.artUrl} onClick={() => void save2(item.artUrl, 'arte')}>Baixar</button></figcaption>
          </figure>
        </div>
        <form className="acervo-form" onSubmit={(event) => void save(event)}>
          <label>Nome<input value={title} maxLength={120} onChange={(event) => setTitle(event.currentTarget.value)} required /></label>
          <label>Tema<input list="acervo-themes" value={theme} maxLength={60} onChange={(event) => setTheme(event.currentTarget.value)} placeholder="Ex.: Religioso, Pet, Natal" />
            <datalist id="acervo-themes">{themes.map((entry) => <option key={entry} value={entry} />)}</datalist></label>
          <label>Etiquetas (separadas por vírgula)<input value={tags} onChange={(event) => setTags(event.currentTarget.value)} placeholder="católico, são miguel, presente" /></label>
          <label>Anotações<textarea rows={2} maxLength={1000} value={notes} onChange={(event) => setNotes(event.currentTarget.value)} /></label>
          <div className="acervo-row">
            <label>Situação
              <select value={item.status} disabled={saving} onChange={(event) => void patch({ status: event.currentTarget.value as AcervoStatus })}>
                <option value="rascunho">Rascunho</option><option value="aprovada">Aprovada</option><option value="arquivada">Arquivada</option>
              </select></label>
            <button type="button" className="acervo-quiet" disabled={saving} onClick={() => void patch({ favorite: !item.favorite })}>{item.favorite ? '★ Favorita' : '☆ Marcar favorita'}</button>
            <button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar dados'}</button>
          </div>
        </form>
        <p className="acervo-meta">Criada em {dateLabel(item.createdAt)} · {item.printCount} impressão(ões) · última em {dateLabel(item.lastPrintedAt)}</p>
        <div className="acervo-actions">
          <button type="button" className="acervo-print" disabled={busy || !item.artUrl} onClick={() => onPrint(false)}>{busy ? 'Imprimindo…' : 'Imprimir'}</button>
          <button type="button" className="acervo-quiet" disabled={busy || !item.artUrl || item.printCount === 0} onClick={() => onPrint(true)}>Reimprimir (com motivo)</button>
          <button type="button" className="acervo-danger" onClick={() => void remove()}>Remover do acervo</button>
        </div>
      </div>
    </div>
  );
}

function FromStudio({ client, onSaved, onError }: { client: SupabaseClient; onSaved(): void; onError(message: string | null): void }) {
  const [candidates, setCandidates] = useState<AcervoCandidate[] | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [theme, setTheme] = useState('');
  const [tags, setTags] = useState('');

  const refresh = useCallback(async () => {
    try { setCandidates((await acervoApi.candidates(client)).candidates); onError(null); } catch (cause) { onError(errorText(cause)); }
  }, [client, onError]);
  useEffect(() => { void refresh(); }, [refresh]);

  async function add(jobId: string, version: number, title: string) {
    setSaving(jobId + version);
    try {
      await acervoApi.save(client, { jobId, version, title, theme: theme.trim(), tags: parseTags(tags) });
      onSaved();
      await refresh();
    } catch (cause) {
      onError(errorText(cause));
    } finally {
      setSaving(null);
    }
  }

  return (
    <section className="acervo-panel">
      <p>Criações recentes do estúdio (os arquivos do estúdio expiram em 15 dias; no acervo ficam para sempre). Escolha a versão que quer guardar.</p>
      <div className="acervo-row">
        <label>Tema para as próximas<input value={theme} onChange={(event) => setTheme(event.currentTarget.value)} placeholder="Ex.: Religioso" /></label>
        <label>Etiquetas<input value={tags} onChange={(event) => setTags(event.currentTarget.value)} placeholder="católico, presente" /></label>
      </div>
      {candidates === null ? <p className="acervo-empty">Carregando…</p> : null}
      {candidates?.length === 0 ? <p className="acervo-empty">Nenhuma criação pronta no estúdio.</p> : null}
      <ul className="acervo-candidates">
        {candidates?.map((candidate) => (
          <li key={candidate.jobId}>
            <strong>{candidate.title}</strong> <small>{dateLabel(candidate.createdAt)}</small>
            <div className="acervo-versions">
              {candidate.versions.map((version) => (
                <div key={version.version} className="acervo-version">
                  {version.mockupUrl || version.artUrl ? <img loading="lazy" src={version.mockupUrl ?? version.artUrl ?? ''} alt={`Versão ${version.version}`} /> : null}
                  <span>v{version.version}{version.mockupUrl ? ' · com mockup' : ''}</span>
                  <button type="button" disabled={saving === candidate.jobId + version.version} onClick={() => void add(candidate.jobId, version.version, candidate.title)}>
                    {version.saved ? 'Atualizar no acervo' : 'Salvar no acervo'}
                  </button>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BatchPanel({ client, onDone }: { client: SupabaseClient; onDone(): void }) {
  const [theme, setTheme] = useState('');
  const [tags, setTags] = useState('');
  const [style, setStyle] = useState('');
  const [ideas, setIdeas] = useState('');
  const [withMockup, setWithMockup] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [results, setResults] = useState<BatchResult[] | null>(null);
  const cancelRef = useRef(false);

  const list = ideas.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, MAX_BATCH);
  const imageCount = list.length * (withMockup ? 2 : 1);

  async function run() {
    if (!list.length || running) return;
    if (!window.confirm(`Gerar ${list.length} caneca(s)? Serão ${imageCount} imagem(ns) na OpenAI (qualidade low).`)) return;
    cancelRef.current = false;
    setRunning(true);
    setResults(null);
    const outcome = await generateBatch(
      client, getStudioSessionId(),
      { ideas: list, theme: theme.trim(), tags: parseTags(tags), style: style.trim(), withMockup },
      setProgress, () => cancelRef.current,
    );
    setResults(outcome);
    setProgress(null);
    setRunning(false);
  }

  return (
    <section className="acervo-panel">
      <p>Escreva uma ideia por linha (até {MAX_BATCH}). Cada uma vira uma caneca no acervo: arte aberta + foto realista.</p>
      <div className="acervo-row">
        <label>Tema<input value={theme} disabled={running} onChange={(event) => setTheme(event.currentTarget.value)} placeholder="Ex.: Religioso" /></label>
        <label>Etiquetas<input value={tags} disabled={running} onChange={(event) => setTags(event.currentTarget.value)} placeholder="católico, presente" /></label>
      </div>
      <label className="acervo-block">Estilo comum a todas (opcional)
        <textarea rows={2} maxLength={400} value={style} disabled={running} onChange={(event) => setStyle(event.currentTarget.value)}
          placeholder="Ex.: aquarela delicada, fundo branco, cores douradas e azuis, sem texto" /></label>
      <label className="acervo-block">Ideias (uma por linha)
        <textarea rows={7} value={ideas} disabled={running} onChange={(event) => setIdeas(event.currentTarget.value)}
          placeholder={'São Miguel Arcanjo com escudo e espada\nNossa Senhora Aparecida com flores\nSagrado Coração de Jesus'} /></label>
      <label className="acervo-check"><input type="checkbox" checked={withMockup} disabled={running} onChange={(event) => setWithMockup(event.currentTarget.checked)} /> Criar também a foto realista (dobra o número de imagens)</label>
      <div className="acervo-actions">
        <button type="button" className="acervo-print" disabled={running || !list.length} onClick={() => void run()}>
          {running ? 'Gerando…' : `Gerar ${list.length || ''} caneca(s)`}
        </button>
        {running ? <button type="button" className="acervo-quiet" onClick={() => { cancelRef.current = true; }}>Cancelar após a atual</button> : null}
      </div>
      {progress ? <p className="acervo-notice" role="status">Caneca {progress.index + 1} de {progress.total}: “{progress.idea}” — {progress.step}</p> : null}
      {results ? <div role="status">
        <p><strong>{results.filter((entry) => entry.ok).length} de {results.length} salva(s) no acervo.</strong></p>
        <ul>{results.filter((entry) => !entry.ok).map((entry) => <li key={entry.idea}>✗ {entry.idea}: {entry.message}</li>)}</ul>
        <button type="button" onClick={onDone}>Ver na galeria</button>
      </div> : null}
    </section>
  );
}
