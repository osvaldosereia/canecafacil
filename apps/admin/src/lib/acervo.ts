import type { SupabaseClient } from '@supabase/supabase-js';
import { readAdminAccessTokenFromLocation } from './admin-access';
import { createMockupSideReference } from './mug-artwork';

export type AcervoStatus = 'rascunho' | 'aprovada' | 'arquivada';

export type AcervoItem = {
  id: string;
  jobId: string | null;
  jobVersion: number | null;
  title: string;
  theme: string;
  tags: string[];
  status: AcervoStatus;
  favorite: boolean;
  notes: string;
  printCount: number;
  lastPrintedAt: string | null;
  createdAt: string;
  updatedAt: string;
  artUrl: string | null;
  mockupUrl: string | null;
};

export type AcervoFilters = {
  q: string;
  theme: string;
  tag: string;
  status: '' | AcervoStatus;
  favorite: boolean;
  sort: 'recent' | 'printed' | 'title';
  page: number;
};

export type AcervoListing = { items: AcervoItem[]; total: number; pageSize: number; themes: string[]; tags: string[] };

export type AcervoCandidate = {
  jobId: string;
  title: string;
  createdAt: string;
  versions: Array<{ version: number; artUrl: string | null; mockupUrl: string | null; saved: boolean }>;
};

export const emptyFilters: AcervoFilters = { q: '', theme: '', tag: '', status: '', favorite: false, sort: 'recent', page: 0 };

/** "Pet, natal ,, Família" -> ["pet", "natal", "família"] (até 12, sem repetidos). */
export function parseTags(value: string): string[] {
  const seen = new Set<string>();
  for (const part of value.split(',')) {
    const tag = part.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 30);
    if (tag) seen.add(tag);
    if (seen.size >= 12) break;
  }
  return [...seen];
}

/** Nome de arquivo organizado: tema_titulo_idcurto_arte.webp */
export function acervoFileName(item: Pick<AcervoItem, 'id' | 'title' | 'theme'>, kind: 'arte' | 'mockup'): string {
  const slug = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const parts = [slug(item.theme) || 'sem-tema', slug(item.title) || 'caneca', item.id.slice(0, 8), kind];
  return parts.join('_') + '.webp';
}

export function errorText(error: unknown): string {
  const code = error instanceof Error ? error.message : '';
  if (code === 'acervo_item_not_found') return 'Este item não existe mais no acervo.';
  if (code === 'studio_job_not_found') return 'A criação original não foi encontrada (pode ter expirado).';
  if (code === 'studio_asset_lookup_failed') return 'Os arquivos desta criação já expiraram e não podem mais ser copiados.';
  if (code === 'admin_access_required' || code === 'admin_auth_required') return 'Abra o painel pelo link de administrador.';
  if (code === 'studio_rate_limited') return 'Limite de geração atingido. Tente novamente mais tarde.';
  return 'Não foi possível concluir esta ação. Tente novamente.';
}

async function invoke<T>(client: SupabaseClient, body: Record<string, unknown> | FormData, session?: string): Promise<T> {
  const headers: Record<string, string> = {};
  const accessToken = readAdminAccessTokenFromLocation();
  if (accessToken) {
    headers['x-caneca-admin-link'] = accessToken;
  } else {
    const { data: { session: auth } } = await client.auth.getSession();
    if (!auth?.access_token) throw new Error('admin_auth_required');
    headers.Authorization = 'Bearer ' + auth.access_token;
  }
  if (session) headers['x-studio-session'] = session;
  const { data, error } = await client.functions.invoke('caneca-studio', { body, headers });
  if (error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const payload = await context.json() as { error?: string };
        if (payload.error) throw new Error(payload.error);
      } catch (reason) {
        if (reason instanceof Error && reason.message !== 'Unexpected end of JSON input') throw reason;
      }
    }
    throw new Error('studio_admin_request_failed');
  }
  if (data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string') {
    throw new Error((data as { error: string }).error);
  }
  return data as T;
}

export const acervoApi = {
  list: (client: SupabaseClient, f: AcervoFilters) => invoke<AcervoListing>(client, {
    action: 'admin_acervo_list', q: f.q, theme: f.theme, tag: f.tag, status: f.status, favorite: f.favorite, sort: f.sort, page: f.page,
  }),
  candidates: (client: SupabaseClient) => invoke<{ candidates: AcervoCandidate[] }>(client, { action: 'admin_acervo_candidates' }),
  save: (client: SupabaseClient, body: { jobId: string; version: number; title?: string; theme?: string; tags?: string[] }) =>
    invoke<{ item: AcervoItem }>(client, { action: 'admin_acervo_save', ...body }),
  update: (client: SupabaseClient, id: string, patch: Partial<Pick<AcervoItem, 'title' | 'theme' | 'tags' | 'notes' | 'favorite' | 'status'>>) =>
    invoke<{ item: AcervoItem }>(client, { action: 'admin_acervo_update', id, ...patch }),
  remove: (client: SupabaseClient, id: string) => invoke<{ ok: true }>(client, { action: 'admin_acervo_delete', id }),
  recordPrint: (client: SupabaseClient, id: string, reprint: boolean, reason: string) =>
    invoke<{ item: AcervoItem }>(client, { action: 'admin_acervo_record_print', id, reprint, reason }),
};

/** Baixa o arquivo com nome organizado (URLs assinadas ignoram o atributo download). */
export async function downloadFile(url: string, fileName: string): Promise<void> {
  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!response.ok) throw new Error('download_failed');
  const href = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

type StudioJob = {
  projectId: string;
  status: string;
  errorCode?: string | null;
  artVersions: Array<{ version: number; url: string | null }>;
  art?: { version: number; url: string | null } | null;
};

export type BatchProgress = { index: number; total: number; idea: string; step: string };
export type BatchResult = { idea: string; ok: boolean; message?: string };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function advanceUntil(client: SupabaseClient, session: string, job: StudioJob, stop: () => boolean): Promise<StudioJob> {
  let current = job;
  for (let attempt = 0; attempt < 150 && current.status !== 'needs_review' && current.status !== 'failed'; attempt++) {
    if (stop()) throw new Error('batch_cancelled');
    await wait(attempt ? 1500 : 400);
    current = await invoke<StudioJob>(client, { action: 'advance', jobId: current.projectId }, session);
  }
  if (current.status === 'failed') throw new Error(current.errorCode || 'studio_image_generation_failed');
  if (current.status !== 'needs_review') throw new Error('studio_job_timeout');
  return current;
}

/**
 * Gera uma lista de ideias, uma por vez: arte -> foto realista (opcional) -> acervo.
 * Cada ideia gasta 1 imagem (arte) + 1 imagem (foto realista, se ligada), sempre em qualidade low.
 */
export async function generateBatch(
  client: SupabaseClient,
  session: string,
  options: { ideas: string[]; theme: string; tags: string[]; style: string; withMockup: boolean },
  onProgress: (progress: BatchProgress) => void,
  stop: () => boolean,
): Promise<BatchResult[]> {
  const results: BatchResult[] = [];
  for (let index = 0; index < options.ideas.length; index++) {
    const idea = options.ideas[index];
    const report = (step: string) => onProgress({ index, total: options.ideas.length, idea, step });
    try {
      report('Criando a arte…');
      const form = new FormData();
      form.set('action', 'start');
      form.set('title', (options.theme ? options.theme + ' – ' : '') + idea.slice(0, 80));
      form.set('creationMode', 'from_scratch');
      form.set('generationSide', 'both');
      form.set('artDescription', (idea + (options.style ? '\n' + options.style : '')).slice(0, 1200));
      form.set('selectedCommands', '[]');
      let job = await invoke<StudioJob>(client, form, session);
      job = await advanceUntil(client, session, job, stop);
      const version = job.art?.version ?? job.artVersions.at(-1)?.version;
      const artUrl = job.art?.url ?? job.artVersions.at(-1)?.url;
      if (!version || !artUrl) throw new Error('studio_art_missing');
      if (options.withMockup) {
        report('Criando a foto realista da caneca…');
        const [left, right] = await Promise.all([
          createMockupSideReference(artUrl, 'left'),
          createMockupSideReference(artUrl, 'right'),
        ]);
        const mockupForm = new FormData();
        mockupForm.set('action', 'mockups');
        mockupForm.set('jobId', job.projectId);
        mockupForm.set('version', String(version));
        mockupForm.set('leftReference', left);
        mockupForm.set('rightReference', right);
        job = await advanceUntil(client, session, await invoke<StudioJob>(client, mockupForm, session), stop);
      }
      report('Salvando no acervo…');
      await acervoApi.save(client, { jobId: job.projectId, version, title: idea.slice(0, 120), theme: options.theme, tags: options.tags });
      results.push({ idea, ok: true });
    } catch (error) {
      if (error instanceof Error && error.message === 'batch_cancelled') {
        results.push({ idea, ok: false, message: 'Cancelado' });
        break;
      }
      results.push({ idea, ok: false, message: errorText(error) });
    }
  }
  return results;
}
