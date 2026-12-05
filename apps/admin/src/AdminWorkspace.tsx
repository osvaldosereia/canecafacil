import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StudioPage } from './pages/StudioPage';
import { AcervoPage } from './pages/AcervoPage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ProjectDetail, type ProjectDetailData } from './components/ProjectDetail';
import {
  TemplateForm,
  type MugTemplateSettings,
} from './components/TemplateForm';
import { loadProjectList } from './lib/admin-data';
import { createSupabaseAdminStore } from './lib/supabase-admin-data';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { StorefrontAdminPage } from './pages/StorefrontAdminPage';
import {
  loadProjectDetail,
  loadTemplateSettings,
  saveTemplateSettings,
} from './services/projects';
import { createSupabaseProjectDataPort } from './services/supabase-projects';
import type { ProjectListItem } from './components/ProjectList';
import './AdminWorkspace.css';

export type AdminSection = 'storefront' | 'users' | 'acervo' | 'projects' | 'template' | 'studio';

export interface AdminWorkspaceViewProps {
  activeSection: AdminSection;
  projects: ProjectListItem[];
  selectedProjectId: string | null;
  projectDetail: ProjectDetailData | null;
  template: MugTemplateSettings | null;
  loading: boolean;
  error: string | null;
  templateMessage: string | null;
  storefrontContent?: ReactNode;
  usersContent?: ReactNode;
  acervoContent?: ReactNode;
  studioContent?: ReactNode;
  adminAccessMode?: boolean;
  onNavigate(section: AdminSection): void;
  onSelectProject(projectId: string): void;
  onSaveTemplate(template: MugTemplateSettings): void | Promise<void>;
  onSignOut(): void | Promise<void>;
}

export function AdminWorkspaceView({
  activeSection,
  projects,
  selectedProjectId,
  projectDetail,
  template,
  loading,
  error,
  templateMessage,
  storefrontContent,
  usersContent,
  acervoContent,
  studioContent,
  adminAccessMode = false,
  onNavigate,
  onSelectProject,
  onSaveTemplate,
  onSignOut,
}: AdminWorkspaceViewProps) {
  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div>
          <strong>Caneca Fácil</strong>
          <span> Admin</span>
        </div>
        <nav aria-label="Navegação do Admin">
          <button
            type="button"
            aria-current={activeSection === 'storefront' ? 'page' : undefined}
            onClick={() => onNavigate('storefront')}
          >
            Pedidos e clientes
          </button>
          <button
            type="button"
            aria-current={activeSection === 'users' ? 'page' : undefined}
            onClick={() => onNavigate('users')}
          >
            Usuários
          </button>
          <button
            type="button"
            aria-current={activeSection === 'acervo' ? 'page' : undefined}
            onClick={() => onNavigate('acervo')}
          >
            Acervo
          </button>
          {!adminAccessMode ? (
            <>
              <button
                type="button"
                aria-current={activeSection === 'projects' ? 'page' : undefined}
                onClick={() => onNavigate('projects')}
              >
                Projetos
              </button>
              <button
                type="button"
                aria-current={activeSection === 'template' ? 'page' : undefined}
                onClick={() => onNavigate('template')}
              >
                Gabarito
              </button>
              <button
                type="button"
                aria-current={activeSection === 'studio' ? 'page' : undefined}
                onClick={() => onNavigate('studio')}
              >
                Estúdio
              </button>
            </>
          ) : null}
          <button type="button" onClick={() => void onSignOut()}>
            {adminAccessMode ? 'Voltar ao site' : 'Sair'}
          </button>
        </nav>
      </header>

      {error ? <p className="admin-alert" role="alert">{error}</p> : null}
      {loading ? <p className="admin-loading" aria-live="polite">Carregando…</p> : null}

      {activeSection === 'storefront' ? (
        <main className="admin-page admin-page--storefront">{storefrontContent}</main>
      ) : activeSection === 'users' ? (
        <main className="admin-page admin-page--users">{usersContent}</main>
      ) : activeSection === 'acervo' ? (
        <main className="admin-page admin-page--acervo">{acervoContent}</main>
      ) : activeSection === 'projects' ? (
        <div className="workspace-grid">
          <ProjectsPage
            projects={projects}
            selectedProjectId={selectedProjectId}
            onSelect={onSelectProject}
          />
          <aside className="workspace-detail" aria-label="Detalhe do projeto">
            {projectDetail ? (
              <ProjectDetail project={projectDetail} />
            ) : (
              <p className="empty-state">Selecione um projeto para ver os detalhes.</p>
            )}
          </aside>
        </div>
      ) : activeSection === 'template' ? (
        <main className="admin-page admin-page--template">
          {template ? (
            <>
              <TemplateForm
                template={template}
                saving={loading}
                error={error}
                onSave={onSaveTemplate}
              />
              {templateMessage ? <p role="status">{templateMessage}</p> : null}
            </>
          ) : (
            <p className="empty-state">Nenhum gabarito ativo disponível.</p>
          )}
        </main>
      ) : (
        <main className="admin-page admin-page--studio">{studioContent}</main>
      )}
    </div>
  );
}

export interface AdminWorkspaceProps {
  client: SupabaseClient;
  adminAccessToken?: string | null;
}

export function AdminWorkspace({ client, adminAccessToken = null }: AdminWorkspaceProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('storefront');
  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectDetail, setProjectDetail] = useState<ProjectDetailData | null>(null);
  const [template, setTemplate] = useState<MugTemplateSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [templateMessage, setTemplateMessage] = useState<string | null>(null);

  const listStore = useMemo(() => createSupabaseAdminStore(client), [client]);
  const projectPort = useMemo(() => createSupabaseProjectDataPort(client), [client]);

  useEffect(() => {
    if (activeSection !== 'projects') {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);

    void loadProjectList(listStore)
      .then((items) => {
        if (active) setProjects(items);
      })
      .catch(() => {
        if (active) {
          setError('Não foi possível carregar os projetos. Confirme se este usuário é administrador.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeSection, listStore]);

  async function handleSelectProject(projectId: string) {
    setSelectedProjectId(projectId);
    setLoading(true);
    setError(null);
    setTemplateMessage(null);

    try {
      const detail = await loadProjectDetail(projectPort, projectId);
      setProjectDetail(detail);
    } catch {
      setProjectDetail(null);
      setError('Não foi possível carregar o detalhe do projeto.');
    } finally {
      setLoading(false);
    }
  }

  async function handleNavigate(section: AdminSection) {
    setActiveSection(section);
    setError(null);
    setTemplateMessage(null);

    if (section === 'template' && !template) {
      setLoading(true);
      try {
        setTemplate(await loadTemplateSettings(projectPort));
      } catch {
        setError('Não foi possível carregar o gabarito.');
      } finally {
        setLoading(false);
      }
    }
  }

  async function handleSaveTemplate(nextTemplate: MugTemplateSettings) {
    setLoading(true);
    setError(null);
    setTemplateMessage(null);

    try {
      await saveTemplateSettings(projectPort, nextTemplate);
      setTemplate(nextTemplate);
      setTemplateMessage('Gabarito salvo.');
    } catch {
      setError('Não foi possível salvar o gabarito.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    if (adminAccessToken) {
      if (typeof window !== 'undefined') window.location.hash = '';
      return;
    }
    setError(null);
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) {
      setError('Não foi possível sair do Admin.');
    }
  }

  return (
    <AdminWorkspaceView
      activeSection={activeSection}
      projects={projects}
      selectedProjectId={selectedProjectId}
      projectDetail={projectDetail}
      template={template}
      loading={loading}
      error={error}
      templateMessage={templateMessage}
      storefrontContent={<StorefrontAdminPage client={client} />}
      usersContent={<AdminUsersPage client={client} />}
      acervoContent={<AcervoPage client={client} />}
      studioContent={<StudioPage client={client} />}
      adminAccessMode={Boolean(adminAccessToken)}
      onNavigate={handleNavigate}
      onSelectProject={handleSelectProject}
      onSaveTemplate={handleSaveTemplate}
      onSignOut={handleSignOut}
    />
  );
}
