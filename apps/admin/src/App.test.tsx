import type { SupabaseClient } from '@supabase/supabase-js';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { StudioPage } from './pages/StudioPage';

describe('App', () => {
  it('identifica o painel como Caneca Fácil quando ainda não há cliente configurado', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Caneca Fácil');
  });

  it('protege o workspace quando recebe o cliente Supabase', () => {
    const client = {} as SupabaseClient;
    const html = renderToStaticMarkup(<App client={client} />);

    expect(html).toContain('Verificando acesso');
    expect(html).not.toContain('Painel operacional do atendimento');
  });

  it('abre o site público de criação no GitHub Pages', () => {
    vi.stubEnv('VITE_STUDIO_ONLY', 'true');
    try {
      const client = {} as SupabaseClient;
      const html = renderToStaticMarkup(<App client={client} />);

      expect(html).toContain('SUA IDEIA, SUA CANECA');
      expect(html).toContain('Três estilos para comparar');
      expect(html).toContain('Aquarela delicada');
      expect(html).toContain('Cartoon de traço limpo');
      expect(html).toContain('Lápis de cor texturizado');
      expect(html).not.toContain('Escolha uma imagem para inspirar o desenho');
      expect(html).toContain('Criar 3 opções de arte');
      expect(html).not.toContain('Entrar no Caneca Fácil');
      expect(html).not.toContain('type="password"');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('mantém a biblioteca de comandos rápidos no estúdio interno', () => {
    const client = {} as SupabaseClient;
    const html = renderToStaticMarkup(<StudioPage client={client} />);

    expect(html).toContain('Comandos rápidos');
    expect(html).toContain('Todas (16)');
    expect(html).toContain('Composição panorâmica');
    expect(html).toContain('Categorias (5)');
    expect(html.indexOf('Comandos rápidos')).toBeLessThan(html.indexOf('Gerar arte para impressão'));
    expect(html).not.toContain('Entrar no Caneca Fácil');
  });
});
