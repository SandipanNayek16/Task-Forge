import React, {
  Suspense,
  useEffect,
  useState,
  createContext,
  useContext,
  FormEvent,
  ReactNode,
} from 'react';
import { Command } from 'cmdk';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource-variable/space-grotesk';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useParams,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import {
  Layers,
  LayoutDashboard,
  Folder,
  CheckSquare,
  LogOut,
  Plus,
  ArrowLeft,
  Search,
  Sun,
  Moon,
  Download,
  ArrowUpRight,
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FolderKanban,
  Layers3,
  Sparkles,
  Command as CommandIcon,
  GripVertical,
  Eye,
  EyeOff,
  LayoutGrid,
  List as ListIcon,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react';
import { ApiError, api, refresh, setToken } from './api';
import './style.css';
const LandingPage = React.lazy(() => import('./LandingPage'));
type User = { id: string; name: string; email: string };
type Project = { id: string; name: string; description: string; owner_id: string };
type ProjectStats = {
  project_id: string;
  total_tasks: number;
  completed_tasks: number;
  status_counts: Record<string, number>;
  latest_task_update: string | null;
};
type Task = {
  id: string;
  project_id: string;
  parent_task_id: string | null;
  title: string;
  description: string;
  status: string;
  priority: string;
  assignee_id: string | null;
  created_by: string;
  due_date: string | null;
  created_at: string;
  updated_at: string;
};
const Auth = createContext<{ user: User | null; setUser: (u: User | null) => void }>({
  user: null,
  setUser: () => {},
});
const statuses = ['todo', 'in_progress', 'completed'];
const label = (s: string) => s.replaceAll('_', ' ').replace(/^./, (x) => x.toUpperCase());
function formatDate(value: string | null) {
  if (!value) return 'No due date';
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(date);
}
function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
function savedTheme() {
  try {
    const preference = localStorage.getItem('taskforge-theme');
    return preference === 'light';
  } catch {
    return false;
  }
}
function persistTheme(light: boolean) {
  try {
    localStorage.setItem('taskforge-theme', light ? 'light' : 'dark');
  } catch {}
}
function savedMotionReduction() {
  try {
    return localStorage.getItem('taskforge-motion') === 'reduced';
  } catch {
    return false;
  }
}
function persistMotionReduction(reduced: boolean) {
  try {
    localStorage.setItem('taskforge-motion', reduced ? 'reduced' : 'full');
  } catch {}
}
function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [errorStatus, setErrorStatus] = useState(0),
    [version, bump] = useState(0);
  useEffect(() => {
    let live = true;
    setData(null);
    setError('');
    setErrorStatus(0);
    api(path)
      .then((r) => {
        if (live) setData(r.data);
      })
      .catch((e) => {
        if (live) {
          setError(e.message);
          setErrorStatus(e instanceof ApiError ? e.status || 0 : 0);
        }
      });
    return () => {
      live = false;
    };
  }, [path, version]);
  return { data, error, errorStatus, reload: () => bump((v) => v + 1) };
}
function Notice({ error }: { error: string }) {
  return error ? (
    <div role="alert" className="error">
      {error}
    </div>
  ) : null;
}
function Loading() {
  return (
    <div className="empty" role="status">
      Loading workspace…
    </div>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
function NotFoundPage({ authenticated = false }: { authenticated?: boolean }) {
  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <span className="not-found-code">
        404 <i />
      </span>
      <h1 id="not-found-title">This page isn’t here.</h1>
      <p>It may have moved, or you may not have access to this workspace item.</p>
      <div>
        <Link className="not-found-primary" to={authenticated ? '/dashboard' : '/'}>
          {authenticated ? 'Back to overview' : 'Back to TaskForge'}{' '}
          <ArrowUpRight size={15} />
        </Link>
        {authenticated && (
          <Link className="not-found-secondary" to="/projects">
            Browse projects
          </Link>
        )}
      </div>
    </section>
  );
}
function trackPointerLight(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || event.currentTarget.closest('.motion-reduced'))
    return;
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  event.currentTarget.style.setProperty(
    '--pointer-x',
    `${event.clientX - bounds.left}px`,
  );
  event.currentTarget.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
  event.currentTarget.style.setProperty('--tilt-x', `${(0.5 - y) * 4}deg`);
  event.currentTarget.style.setProperty('--tilt-y', `${(x - 0.5) * 5}deg`);
}
function resetPointerMotion(event: React.PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty('--tilt-x', '0deg');
  event.currentTarget.style.setProperty('--tilt-y', '0deg');
  event.currentTarget.style.setProperty('--art-tilt-x', '0deg');
  event.currentTarget.style.setProperty('--art-tilt-y', '0deg');
  event.currentTarget.style.setProperty('--pointer-x', '50%');
  event.currentTarget.style.setProperty('--pointer-y', '0%');
}
function trackWelcomeMotion(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || event.currentTarget.closest('.motion-reduced'))
    return;
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  event.currentTarget.style.setProperty('--art-tilt-x', `${(0.5 - y) * 8}deg`);
  event.currentTarget.style.setProperty('--art-tilt-y', `${(x - 0.5) * 10}deg`);
}
function AuthPage({ register = false }: { register?: boolean }) {
  const { setUser } = useContext(Auth),
    nav = useNavigate();
  const [error, E] = useState(''),
    [busy, B] = useState(false),
    [light, L] = useState(savedTheme),
    [showPassword, SP] = useState(false);
  function toggleTheme() {
    L((value) => {
      persistTheme(!value);
      return !value;
    });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    B(true);
    E('');
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (register) {
        if (f.password !== f.confirm) throw Error('Passwords do not match');
        await api('/auth/register', 'POST', {
          name: f.name,
          email: f.email,
          password: f.password,
        });
        nav('/login');
      } else {
        const r = await api('/auth/login', 'POST', f);
        setToken(r.data.access_token);
        setUser((await api('/auth/me')).data);
        nav('/dashboard', { replace: true });
      }
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <div className={'auth ' + (light ? 'auth-light' : 'auth-dark')}>
      <section className="auth-brand">
        <div className="auth-mark">
          <span className="brand-mark">
            <Layers size={19} aria-hidden="true" />
          </span>
          <span>TaskForge</span>
          <button
            className="auth-theme"
            type="button"
            aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={toggleTheme}
          >
            {light ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
        <div className="auth-copy">
          <p className="eyebrow">A calmer way to move work forward</p>
          <h1>
            Make room for
            <br />
            your best work.
          </h1>
          <p>One thoughtful workspace for projects, people, and every next step.</p>
        </div>
        <div className="auth-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-core">
            <Layers3 size={34} strokeWidth={1.35} />
          </div>
          <span className="art-spark spark-one">✳</span>
          <span className="art-spark spark-two">✦</span>
          <span className="art-caption">MAKE THE NEXT MOVE COUNT</span>
        </div>
        <div className="auth-proof">
          <span /> Clear priorities <span /> Work that flows
        </div>
      </section>
      <section className="auth-form">
        <form onSubmit={submit}>
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted">
            {register ? 'Start organizing your work.' : 'Sign in to your workspace.'}
          </p>
          <Notice error={error} />
          {register && (
            <label>
              Name
              <input name="name" required maxLength={100} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" required maxLength={254} />
          </label>
          <label className="auth-password-label">
            Password
            <span className="auth-password">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                maxLength={128}
                minLength={register ? 8 : 1}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => SP((value) => !value)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
          {register && (
            <label className="auth-password-label">
              Confirm password
              <span className="auth-password">
                <input
                  name="confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  maxLength={128}
                />
              </span>
            </label>
          )}
          <button disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
          <p>
            {register ? 'Already registered? ' : 'New to TaskForge? '}
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Create account'}
            </Link>
          </p>
        </form>
      </section>
    </div>
  );
}
function Shell({ children }: { children: ReactNode }) {
  const { user, setUser } = useContext(Auth),
    [light, L] = useState(savedTheme),
    [error, E] = useState(''),
    location = useLocation();
  const pageLabel = location.pathname.startsWith('/projects')
    ? 'Projects'
    : location.pathname.startsWith('/my-tasks')
      ? 'My tasks'
      : location.pathname.startsWith('/tasks')
        ? 'Task details'
        : 'Overview';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(savedMotionReduction);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [searchProjects, setSearchProjects] = useState<Project[]>([]);
  const [searchTasks, setSearchTasks] = useState<Task[]>([]);
  const [searchError, setSearchError] = useState('');
  const navigate = useNavigate();
  const goSequenceAt = React.useRef(0);
  useEffect(() => {
    const hotkey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        goSequenceAt.current = 0;
        return;
      }
      const target = event.target;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.isComposing ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            Boolean(target.closest('input, textarea, select, [role="textbox"]'))))
      ) {
        goSequenceAt.current = 0;
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'g' && !event.repeat) {
        goSequenceAt.current = Date.now();
        return;
      }
      const route =
        Date.now() - goSequenceAt.current <= 900
          ? { o: '/dashboard', p: '/projects', m: '/my-tasks' }[key]
          : undefined;
      goSequenceAt.current = 0;
      if (route) {
        event.preventDefault();
        navigate(route);
      }
    };
    window.addEventListener('keydown', hotkey);
    return () => window.removeEventListener('keydown', hotkey);
  }, [navigate]);
  useEffect(() => {
    if (!paletteOpen || paletteQuery.trim().length < 2) {
      setSearchProjects([]);
      setSearchTasks([]);
      setSearchError('');
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchError('');
      try {
        const q = new URLSearchParams({
          search: paletteQuery.trim(),
          page: '1',
          limit: '5',
          mine: 'false',
        });
        const [projectResult, taskResult] = await Promise.all([
          api<{ data: Project[] }>('/projects', 'GET', undefined, true, {
            signal: controller.signal,
          }),
          api<{ data: Task[] }>('/tasks?' + q, 'GET', undefined, true, {
            signal: controller.signal,
          }),
        ]);
        if (!controller.signal.aborted) {
          setSearchProjects(
            projectResult.data
              .filter((p) =>
                p.name.toLowerCase().includes(paletteQuery.trim().toLowerCase()),
              )
              .slice(0, 5),
          );
          setSearchTasks(taskResult.data);
        }
      } catch (error) {
        if (!controller.signal.aborted)
          setSearchError(
            error instanceof Error ? error.message : 'Search could not be completed.',
          );
      }
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [paletteOpen, paletteQuery]);
  function go(path: string) {
    setPaletteOpen(false);
    setPaletteQuery('');
    navigate(path);
  }
  function setLight(value: boolean) {
    L(value);
    persistTheme(value);
  }
  function setMotionReduction(value: boolean) {
    setReducedMotion(value);
    persistMotionReduction(value);
  }
  async function logout() {
    try {
      await api('/auth/logout', 'POST');
      setToken('');
      setUser(null);
    } catch (e) {
      E((e as Error).message);
    }
  }
  return (
    <div
      className={
        'shell ' + (light ? 'light' : 'dark') + (reducedMotion ? ' motion-reduced' : '')
      }
    >
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      {mobileNavOpen && (
        <button
          className="nav-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={mobileNavOpen ? 'mobile-open' : ''}>
        <div className="brand">
          <span className="brand-mark">
            <Layers size={18} aria-hidden="true" />
          </span>
          <span>TaskForge</span>
        </div>
        <div className="workspace-switcher">
          <span className="workspace-avatar">
            {user?.name?.slice(0, 1).toUpperCase() || 'T'}
          </span>
          <span className="workspace-name">
            {user?.name?.split(' ')[0] || 'Workspace'}
            <small>Your workspace</small>
          </span>
          <span className="workspace-chevron">⌄</span>
        </div>
        <div className="eyebrow nav-label">WORKSPACE</div>
        <NavLink to="/dashboard" onClick={() => setMobileNavOpen(false)}>
          <LayoutDashboard /> Overview
        </NavLink>
        <NavLink to="/projects" onClick={() => setMobileNavOpen(false)}>
          <Folder /> Projects
        </NavLink>
        <NavLink to="/my-tasks" onClick={() => setMobileNavOpen(false)}>
          <CheckSquare /> My tasks
        </NavLink>
        <div className="bottom">
          <button
            className="ghost"
            aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={() => setLight(!light)}
          >
            {light ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            {light ? 'Dark mode' : 'Light mode'}
          </button>
          <button
            className="ghost motion-toggle"
            aria-label={
              reducedMotion ? 'Enable interface motion' : 'Reduce interface motion'
            }
            aria-pressed={reducedMotion}
            onClick={() => setMotionReduction(!reducedMotion)}
          >
            <Sparkles aria-hidden="true" />
            {reducedMotion ? 'Motion reduced' : 'Reduce motion'}
          </button>
          <div className="profile">
            <span className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
            <div>
              {user?.name}
              <small>{user?.email}</small>
            </div>
          </div>
          <button className="ghost" onClick={logout}>
            <LogOut /> Sign out
          </button>
        </div>
      </aside>
      <main id="main-content" tabIndex={-1}>
        <header
          className={
            'topbar' + (location.pathname === '/dashboard' ? ' topbar-dashboard' : '')
          }
        >
          <button
            className="mobile-nav-toggle"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Layers size={18} />
          </button>
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <strong>{pageLabel}</strong>
          </div>
          <div className="topbar-right">
            <button
              className="palette-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search workspace"
            >
              <Search size={15} />
              <span>Search</span>
              <kbd>⌘ K</kbd>
            </button>
            <span className="topbar-date">
              <CalendarDays size={14} aria-hidden="true" />{' '}
              {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
                new Date(),
              )}
            </span>
            <span className="avatar" aria-label={user?.name}>
              {user?.name?.slice(0, 1).toUpperCase()}
            </span>
          </div>
        </header>
        <div className="content">
          <Notice error={error} />
          <div className="route-view" key={location.key}>
            {children}
          </div>
        </div>
      </main>
      {paletteOpen && (
        <div
          className="palette-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPaletteOpen(false);
          }}
        >
          <Command.Dialog
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            label="Search and navigate"
            shouldFilter={false}
            className={'command-palette ' + (light ? 'palette-light' : 'palette-dark')}
          >
            <div className="command-input-wrap">
              <Search size={18} />
              <Command.Input
                autoFocus
                placeholder="Search projects, tasks, or go to…"
                value={paletteQuery}
                onValueChange={setPaletteQuery}
              />
              <kbd>ESC</kbd>
            </div>
            <Command.List>
              {searchError && (
                <div className="command-empty" role="status">
                  {searchError}
                </div>
              )}
              <Command.Empty className="command-empty">
                {paletteQuery.length < 2
                  ? 'Start typing to search your workspace.'
                  : 'No matching workspace items.'}
              </Command.Empty>
              <Command.Group heading="Navigate">
                <Command.Item onSelect={() => go('/dashboard')}>
                  <LayoutDashboard size={16} /> Overview <kbd>G then O</kbd>
                </Command.Item>
                <Command.Item onSelect={() => go('/projects')}>
                  <Folder size={16} /> Projects <kbd>G then P</kbd>
                </Command.Item>
                <Command.Item onSelect={() => go('/my-tasks')}>
                  <CheckSquare size={16} /> My tasks <kbd>G then M</kbd>
                </Command.Item>
              </Command.Group>
              {searchProjects.length > 0 && (
                <Command.Group heading="Projects">
                  {searchProjects.map((project) => (
                    <Command.Item
                      key={project.id}
                      onSelect={() => go('/projects/' + encodeURIComponent(project.id))}
                    >
                      <FolderKanban size={16} /> {project.name}
                      <ArrowUpRight size={14} />
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {searchTasks.length > 0 && (
                <Command.Group heading="Tasks">
                  {searchTasks.map((task) => (
                    <Command.Item
                      key={task.id}
                      onSelect={() => go('/tasks/' + encodeURIComponent(task.id))}
                    >
                      <CheckSquare size={16} /> {task.title}
                      <span>{label(task.status)}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
            <div className="command-footer">
              <span>
                <CommandIcon size={13} /> Navigate
              </span>
              <span>Searches only items you can access</span>
            </div>
          </Command.Dialog>
        </div>
      )}
    </div>
  );
}
type TaskPage = {
  data: Task[];
  pagination: { page: number; total: number; total_pages: number };
};
type WorkspaceBackup = {
  format: 'taskforge-workspace-backup';
  version: 1;
  exportedAt: string;
  scope: 'current-account-visible-data';
  account: User;
  projects: Array<{ project: Project; members: User[]; tasks: Task[] }>;
};
async function downloadWorkspaceBackup(account: User) {
  const projectResult = await api<{ data: Project[] }>('/projects');
  const projects = projectResult.data;
  if (!Array.isArray(projects))
    throw new Error(
      'The server returned an invalid project list; no backup was downloaded.',
    );
  const exportedProjects: WorkspaceBackup['projects'] = [];
  for (const project of projects) {
    const memberResult = await api<{ data: User[] }>(
      '/projects/' + encodeURIComponent(project.id) + '/members',
    );
    if (!Array.isArray(memberResult.data))
      throw new Error(
        'The server returned an invalid member list; no backup was downloaded.',
      );
    const tasks: Task[] = [];
    let page = 1;
    let expectedTotal: number | undefined;
    let totalPages = 1;
    do {
      const result = await api<TaskPage>(
        '/projects/' +
          encodeURIComponent(project.id) +
          '/tasks?page=' +
          page +
          '&limit=100',
      );
      if (
        !Array.isArray(result.data) ||
        !Number.isInteger(result.pagination?.total) ||
        !Number.isInteger(result.pagination?.total_pages) ||
        result.pagination.page !== page
      )
        throw new Error(
          'The server returned incomplete task data; no backup was downloaded.',
        );
      if (expectedTotal !== undefined && expectedTotal !== result.pagination.total)
        throw new Error(
          'Task counts changed during export; run the backup again after workspace activity stops.',
        );
      expectedTotal = result.pagination.total;
      totalPages = result.pagination.total_pages;
      tasks.push(...result.data);
      if (tasks.length > expectedTotal || page > 1000)
        throw new Error('Task pagination was inconsistent; no backup was downloaded.');
      page += 1;
    } while (page <= totalPages);
    if (tasks.length !== (expectedTotal ?? 0))
      throw new Error('The task list was incomplete; no backup was downloaded.');
    exportedProjects.push({ project, members: memberResult.data, tasks });
  }
  const backup: WorkspaceBackup = {
    format: 'taskforge-workspace-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    scope: 'current-account-visible-data',
    account: { id: account.id, name: account.name, email: account.email },
    projects: exportedProjects,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'taskforge-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Dashboard() {
  const s = useLoad<Record<string, number>>('/dashboard/stats'),
    p = useLoad<Project[]>('/projects'),
    projectStats = useLoad<ProjectStats[]>('/projects/summary'),
    { user } = useContext(Auth),
    [newProjectOpen, setNewProjectOpen] = useState(false),
    [exporting, setExporting] = useState(false),
    [exportError, setExportError] = useState('');
  async function exportBackup() {
    if (!user || exporting) return;
    setExporting(true);
    setExportError('');
    try {
      await downloadWorkspaceBackup(user);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : 'Backup export failed. No file was downloaded.',
      );
    } finally {
      setExporting(false);
    }
  }
  const currentDate = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
  const summary = [
    {
      label: 'Active projects',
      value: s.data?.active_projects ?? 0,
      caption: 'Across your workspace',
      icon: <FolderKanban aria-hidden="true" />,
      tone: 'projects',
    },
    {
      label: 'Open tasks',
      value: s.data?.pending_tasks ?? 0,
      caption: 'Ready for a next step',
      icon: <Layers3 aria-hidden="true" />,
      tone: 'tasks',
    },
    {
      label: 'Completed',
      value: s.data?.completed_tasks ?? 0,
      caption: 'This workspace',
      icon: <CheckCircle2 aria-hidden="true" />,
      tone: 'completed',
    },
  ];
  const statsByProject = new Map(
    (projectStats.data || []).map((entry) => [entry.project_id, entry]),
  );
  return (
    <div className="dashboard-page">
      <section className="dashboard-overview-head">
        <div>
          <p className="dashboard-date">{currentDate}</p>
          <h1>A clear view of what’s moving.</h1>
        </div>
        <button onClick={() => setNewProjectOpen(true)}>
          <Plus size={16} aria-hidden="true" /> New project
        </button>
      </section>
      <Notice
        error={
          s.error ||
          p.error ||
          (projectStats.errorStatus === 404 ? '' : projectStats.error) ||
          exportError
        }
      />
      {newProjectOpen && (
        <ProjectDialog
          onClose={() => setNewProjectOpen(false)}
          onSave={() => {
            setNewProjectOpen(false);
            p.reload();
            s.reload();
            projectStats.reload();
          }}
        />
      )}
      {s.data ? (
        <div className="dashboard-stat-strip">
          {summary.map((item, index) => (
            <article
              className={'dashboard-stat dashboard-stat-' + item.tone}
              key={item.label}
              style={{ animationDelay: `${index * 75}ms` }}
            >
              <div className="dashboard-stat-label">
                <span>{item.label}</span>
                {item.icon}
              </div>
              <strong>{item.value}</strong>
              <span className="dashboard-stat-caption">{item.caption}</span>
            </article>
          ))}
        </div>
      ) : (
        !s.error && <Loading />
      )}
      <div className="dashboard-projects-heading">
        <div>
          <p className="eyebrow">YOUR WORK, AT A GLANCE</p>
          <h2>Recent projects</h2>
        </div>
        <div className="dashboard-project-actions">
          <button
            className="secondary"
            onClick={exportBackup}
            disabled={exporting || !user}
          >
            <Download size={15} aria-hidden="true" />{' '}
            {exporting ? 'Preparing…' : 'Export backup'}
          </button>
          <Link className="dashboard-view-all" to="/projects">
            View all <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
      {p.data?.length ? (
        <div className="dashboard-project-list">
          {p.data.slice(0, 6).map((project, index) => {
            const stats = statsByProject.get(project.id);
            const progress =
              stats && stats.total_tasks > 0
                ? Math.round((stats.completed_tasks / stats.total_tasks) * 100)
                : 0;
            return (
              <Link
                className="dashboard-project-row"
                key={project.id}
                to={'/projects/' + encodeURIComponent(project.id)}
                style={{ animationDelay: `${index * 55}ms` }}
              >
                <span className={'dashboard-project-mark project-tone-' + (index % 4)}>
                  {project.name.trim().slice(0, 1).toUpperCase() || <FolderKanban />}
                </span>
                <span className="dashboard-project-name">
                  <strong>{project.name}</strong>
                  <small>
                    {project.description || 'A clear space for the work ahead.'}
                  </small>
                </span>
                <span className="dashboard-project-activity">
                  {stats ? `${stats.total_tasks} tasks` : 'Loading tasks'}
                  <small>
                    {stats?.latest_task_update
                      ? `Updated ${formatDate(stats.latest_task_update)}`
                      : stats?.total_tasks === 0
                        ? 'No activity yet'
                        : 'In this project'}
                  </small>
                </span>
                <span
                  className="dashboard-project-progress"
                  role="progressbar"
                  aria-label={`${project.name} completion`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  aria-valuetext={
                    stats?.total_tasks ? `${progress}% complete` : 'No tasks to complete'
                  }
                >
                  <span style={{ width: `${progress}%` }} />
                </span>
                <span className="dashboard-project-percent">
                  {stats?.total_tasks ? `${progress}%` : '—'}
                </span>
                <ArrowUpRight
                  className="dashboard-project-arrow"
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      ) : p.data ? (
        <Empty>
          <strong>No projects yet</strong>
          <p>Create a project to give your work a clear home.</p>
        </Empty>
      ) : (
        !p.error && <Loading />
      )}
    </div>
  );
}
function ProjectCards({
  projects,
  view = 'grid',
  stats,
}: {
  projects: Project[];
  view?: 'grid' | 'list';
  stats?: ProjectStats[];
}) {
  const statsByProject = new Map((stats || []).map((entry) => [entry.project_id, entry]));
  return projects.length ? (
    <div className={'cards ' + (view === 'list' ? 'cards-list' : '')}>
      {projects.map((p, index) => (
        <Link
          className="project-card"
          key={p.id}
          to={'/projects/' + p.id}
          onPointerMove={trackPointerLight}
          onPointerLeave={resetPointerMotion}
          style={{ animationDelay: `${index * 55}ms` }}
        >
          <div className="project-card-top">
            <span className={'project-card-icon project-tone-' + (index % 4)}>
              <FolderKanban aria-hidden="true" />
            </span>
            <ArrowUpRight className="project-arrow" aria-hidden="true" size={17} />
          </div>
          <h3>{p.name}</h3>
          <p>{p.description || 'A clear space for the work ahead.'}</p>
          {stats && (
            <>
              <ProjectProgress stats={statsByProject.get(p.id)} />
              <ProjectActivityPreview stats={statsByProject.get(p.id)} />
            </>
          )}
          <span className="project-open">
            Open project <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </Link>
      ))}
    </div>
  ) : (
    <Empty>
      <strong>No projects yet</strong>
      <p>Projects you create or join will show up here.</p>
    </Empty>
  );
}
function ProjectProgress({ stats }: { stats?: ProjectStats }) {
  if (!stats) return <span className="project-progress-loading" aria-hidden="true" />;
  const progress =
    stats.total_tasks > 0 ? (stats.completed_tasks / stats.total_tasks) * 100 : 0;
  return (
    <div className="project-progress">
      <div className="project-progress-label">
        <span>Progress</span>
        <span>
          {stats.completed_tasks} / {stats.total_tasks}
        </span>
      </div>
      <div
        className="project-progress-track"
        role="progressbar"
        aria-label="Project task completion"
        aria-valuemin={0}
        aria-valuemax={stats.total_tasks || 1}
        aria-valuenow={stats.completed_tasks}
        aria-valuetext={`${stats.completed_tasks} of ${stats.total_tasks} tasks completed`}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
function ProjectActivityPreview({ stats }: { stats?: ProjectStats }) {
  if (!stats) return null;
  return (
    <span
      className="project-card-activity"
      title={
        stats.latest_task_update
          ? `Latest task update ${formatTimestamp(stats.latest_task_update)}`
          : 'No task activity yet'
      }
    >
      <Activity size={12} aria-hidden="true" />
      {stats.latest_task_update
        ? `Updated ${formatDate(stats.latest_task_update)}`
        : 'No task activity yet'}
    </span>
  );
}
function ProjectInsights({
  stats,
  unavailable = false,
}: {
  stats?: ProjectStats;
  unavailable?: boolean;
}) {
  if (unavailable) {
    return (
      <div className="project-insights-unavailable" role="status">
        Project analytics are temporarily unavailable.
      </div>
    );
  }
  if (!stats)
    return (
      <div className="project-insights-loading" role="status">
        Loading project analytics…
      </div>
    );
  const total = Math.max(stats.total_tasks, 1);
  return (
    <section className="project-insights" aria-labelledby="project-insights-title">
      <div className="task-analytics-heading">
        <div>
          <p className="eyebrow">PROJECT ANALYTICS</p>
          <h2 id="project-insights-title">Work in motion</h2>
        </div>
        <span className="analytics-scope">
          {stats.completed_tasks} of {stats.total_tasks} complete
        </span>
      </div>
      <div
        className="project-status-chart"
        role="img"
        aria-label={`${stats.status_counts.todo} to do, ${stats.status_counts.in_progress} in progress, ${stats.status_counts.completed} completed`}
      >
        {statuses.map((status) => {
          const count = stats.status_counts[status] || 0;
          return count ? (
            <span
              className={`project-status-segment status-${status}`}
              key={status}
              style={{ width: `${(count / total) * 100}%` }}
            />
          ) : null;
        })}
      </div>
      <div className="analytics-legend">
        {statuses.map((status) => (
          <span className={`analytics-${status}`} key={status}>
            <i aria-hidden="true" /> {label(status)}{' '}
            <strong>{stats.status_counts[status] || 0}</strong>
          </span>
        ))}
      </div>
    </section>
  );
}
function ProjectDialog({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const current = dialog.current;
    if (!current) return;
    current.showModal();
    return () => {
      if (current.open) current.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="project-modal"
      aria-labelledby="new-project-heading"
      onClose={onClose}
    >
      <div className="project-modal-heading">
        <div>
          <p className="eyebrow">WORKSPACE</p>
          <h2 id="new-project-heading">New project</h2>
        </div>
        <button
          className="secondary icon-button"
          aria-label="Close new project dialog"
          onClick={() => dialog.current?.close()}
        >
          <X size={17} />
        </button>
      </div>
      <ProjectForm onSave={onSave} />
    </dialog>
  );
}
function ProjectForm({ project, onSave }: { project?: Project; onSave: () => void }) {
  const [e, E] = useState(''),
    [busy, B] = useState(false);
  return (
    <form
      className="panel form"
      onSubmit={async (ev) => {
        ev.preventDefault();
        B(true);
        E('');
        try {
          await api(
            project ? '/projects/' + project.id : '/projects',
            project ? 'PATCH' : 'POST',
            Object.fromEntries(new FormData(ev.currentTarget)),
          );
          onSave();
        } catch (x) {
          E((x as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <Notice error={e} />
      <label>
        Project name
        <input name="name" defaultValue={project?.name} required maxLength={150} />
      </label>
      <label>
        Description
        <textarea
          name="description"
          defaultValue={project?.description}
          maxLength={10000}
        />
      </label>
      <button disabled={busy}>{busy ? 'Saving…' : 'Save project'}</button>
    </form>
  );
}
function Projects() {
  const p = useLoad<Project[]>('/projects'),
    projectStats = useLoad<ProjectStats[]>('/projects/summary'),
    [open, O] = useState(false),
    [search, S] = useState(''),
    [scope, SC] = useState('all'),
    [view, V] = useState<'grid' | 'list'>('grid'),
    { user } = useContext(Auth);
  const filtered = (p.data || []).filter((project) => {
    const matches = (project.name + ' ' + project.description)
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    return (
      matches &&
      (scope === 'all' ||
        (scope === 'owned'
          ? project.owner_id === user?.id
          : project.owner_id !== user?.id))
    );
  });
  return (
    <>
      <div className="heading">
        <div>
          <h1>Projects</h1>
          <p className="muted">Projects you're part of.</p>
        </div>
        <button onClick={() => O(!open)}>
          <Plus size={16} /> New project
        </button>
      </div>
      {open && (
        <ProjectDialog
          onClose={() => O(false)}
          onSave={() => {
            O(false);
            p.reload();
            projectStats.reload();
          }}
        />
      )}
      <div className="project-tools">
        <div className="search">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Search projects"
            placeholder="Search projects"
            maxLength={200}
            value={search}
            onChange={(event) => S(event.target.value)}
          />
        </div>
        <select
          aria-label="Project ownership"
          value={scope}
          onChange={(event) => SC(event.target.value)}
        >
          <option value="all">All projects</option>
          <option value="owned">Owned by me</option>
          <option value="shared">Shared with me</option>
        </select>
        <div className="view-toggle" role="group" aria-label="Project layout">
          <button
            className="secondary"
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => V('grid')}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            className="secondary"
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => V('list')}
          >
            <ListIcon size={15} />
          </button>
        </div>
      </div>
      <Notice
        error={p.error || (projectStats.errorStatus === 404 ? '' : projectStats.error)}
      />
      {p.data ? (
        filtered.length ? (
          <ProjectCards
            key={view}
            projects={filtered}
            view={view}
            stats={projectStats.errorStatus === 404 ? undefined : projectStats.data || []}
          />
        ) : (
          <Empty>
            {search || scope !== 'all'
              ? 'No projects match these filters.'
              : 'No projects yet. Create one to give your work a home.'}
          </Empty>
        )
      ) : (
        !p.error && <Loading />
      )}
    </>
  );
}
function TaskForm({
  projectId,
  members,
  task,
  onSave,
}: {
  projectId: string;
  members: User[];
  task?: Task;
  onSave: () => void;
}) {
  const [e, E] = useState(''),
    [busy, B] = useState(false);
  return (
    <form
      className="panel form"
      onSubmit={async (ev) => {
        ev.preventDefault();
        B(true);
        E('');
        const f = Object.fromEntries(new FormData(ev.currentTarget));
        try {
          await api(
            task ? '/tasks/' + task.id : '/projects/' + projectId + '/tasks',
            task ? 'PATCH' : 'POST',
            {
              ...f,
              assignee_id: f.assignee_id || null,
              due_date: f.due_date
                ? new Date(String(f.due_date) + 'T12:00:00Z').toISOString()
                : null,
            },
          );
          onSave();
        } catch (x) {
          E((x as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <Notice error={e} />
      <label>
        Title
        <input name="title" defaultValue={task?.title} required maxLength={200} />
      </label>
      <label>
        Description
        <textarea name="description" defaultValue={task?.description} maxLength={10000} />
      </label>
      <div className="form-grid">
        <label>
          Priority
          <select name="priority" defaultValue={task?.priority || 'medium'}>
            {['low', 'medium', 'high'].map((v) => (
              <option key={v} value={v}>
                {label(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assignee
          <select name="assignee_id" defaultValue={task?.assignee_id || ''}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input
            type="date"
            name="due_date"
            defaultValue={task?.due_date?.slice(0, 10)}
          />
        </label>
        {task && (
          <label>
            Status
            <select name="status" defaultValue={task.status}>
              {statuses.map((v) => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <button disabled={busy}>{busy ? 'Saving…' : 'Save task'}</button>
    </form>
  );
}
function KanbanColumn({ status, children }: { status: string; children: ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      data-status={status}
      className={`kanban-column${isOver ? ' kanban-drop-over' : ''}`}
    >
      {children}
    </section>
  );
}

function SortableTaskCard({
  task,
  onOpen,
  celebrating,
}: {
  task: Task;
  onOpen: (id: string) => void;
  celebrating: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id });
  return (
    <article
      ref={setNodeRef}
      className={`task task-sortable${isDragging ? ' is-dragging' : ''}${celebrating ? ' task-celebrating' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onPointerMove={trackPointerLight}
      onPointerLeave={resetPointerMotion}
    >
      <Link
        className="task-sortable-link"
        to={'/tasks/' + encodeURIComponent(task.id)}
        onClick={(event) => {
          if (
            event.button ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          onOpen(task.id);
        }}
      >
        <span className={'pill ' + task.priority}>{label(task.priority)}</span>
        <strong>{task.title}</strong>
        <span>
          {label(task.status)} · {formatDate(task.due_date)}
        </span>
      </Link>
      <button
        className="drag-handle"
        aria-label={`Move ${task.title}`}
        title="Drag or use arrow keys to move this task"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={15} aria-hidden="true" />
      </button>
    </article>
  );
}

function TaskAnalytics({
  tasks,
  page,
  total,
}: {
  tasks: Task[];
  page: number;
  total: number;
}) {
  const counts = Object.fromEntries(
    statuses.map((status) => [
      status,
      tasks.filter((task) => task.status === status).length,
    ]),
  );
  const completed = counts.completed || 0;
  const ratio = tasks.length ? (completed / tasks.length) * 100 : 0;
  return (
    <section className="task-analytics" aria-labelledby="task-analytics-title">
      <div className="task-analytics-heading">
        <div>
          <p className="eyebrow">PROJECT PULSE</p>
          <h2 id="task-analytics-title">Task progress</h2>
        </div>
        <span className="analytics-scope">
          {tasks.length} shown · {total} total
        </span>
      </div>
      <div
        className="analytics-progress"
        role="img"
        aria-label={`${completed} of ${tasks.length} tasks on page ${page} completed`}
      >
        <span className="analytics-progress-complete" style={{ width: `${ratio}%` }} />
      </div>
      <div className="analytics-legend">
        {statuses.map((status) => (
          <span className={`analytics-${status}`} key={status}>
            <i aria-hidden="true" />
            {label(status)} <strong>{counts[status]}</strong>
          </span>
        ))}
      </div>
    </section>
  );
}

function TaskActivity({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (id: string) => void;
}) {
  const events = tasks
    .flatMap((task) => {
      const created = Date.parse(task.created_at);
      const updated = Date.parse(task.updated_at);
      const items = Number.isFinite(created)
        ? [{ id: `${task.id}-created`, task, at: task.created_at, label: 'Task created' }]
        : [];
      if (Number.isFinite(updated) && updated - created > 60_000) {
        items.push({
          id: `${task.id}-updated`,
          task,
          at: task.updated_at,
          label: 'Task updated',
        });
      }
      return items;
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 12);
  return events.length ? (
    <section className="activity-panel" aria-labelledby="activity-title">
      <div className="task-analytics-heading">
        <div>
          <p className="eyebrow">RECENT CHANGES</p>
          <h2 id="activity-title">Activity timeline</h2>
        </div>
        <span className="analytics-scope">From the current page</span>
      </div>
      <ol className="activity-timeline">
        {events.map((event, index) => (
          <li key={event.id} style={{ animationDelay: `${index * 45}ms` }}>
            <span
              className={`activity-marker status-${event.task.status}`}
              aria-hidden="true"
            />
            <div>
              <span className="activity-event-label">{event.label}</span>
              <button
                className="activity-task-link"
                onClick={() => onOpen(event.task.id)}
              >
                {event.task.title}
              </button>
              <time dateTime={event.at}>{formatTimestamp(event.at)}</time>
            </div>
            <span className={`pill ${event.task.priority}`}>
              {label(event.task.priority)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  ) : (
    <Empty>No activity is available for the tasks on this page yet.</Empty>
  );
}

function TaskCalendar({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (id: string) => void;
}) {
  const today = new Date();
  const [month, setMonth] = useState(
    () => new Date(Date.UTC(today.getFullYear(), today.getMonth(), 1)),
  );
  const firstDay = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1));
  const mondayOffset = (firstDay.getUTCDay() + 6) % 7;
  const gridStart = new Date(firstDay.getTime() - mondayOffset * 86_400_000);
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart.getTime() + index * 86_400_000);
    return { date, key: date.toISOString().slice(0, 10) };
  });
  const tasksByDate = tasks.reduce<Record<string, Task[]>>((groups, task) => {
    const key = task.due_date?.slice(0, 10);
    if (key) (groups[key] ||= []).push(task);
    return groups;
  }, {});
  const todayKey = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()),
  )
    .toISOString()
    .slice(0, 10);
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(month);
  return (
    <section className="calendar-panel" aria-label="Task due dates calendar">
      <div className="calendar-toolbar">
        <div>
          <p className="eyebrow">DUE DATES</p>
          <h2>{monthLabel}</h2>
        </div>
        <div className="calendar-controls" aria-label="Calendar month controls">
          <button
            className="secondary icon-button"
            aria-label="Previous month"
            onClick={() =>
              setMonth(
                (value) =>
                  new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() - 1, 1)),
              )
            }
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="secondary icon-button"
            aria-label="Next month"
            onClick={() =>
              setMonth(
                (value) =>
                  new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 1)),
              )
            }
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <p className="calendar-note">
        Due dates for tasks on this page. Choose a task to open its details.
      </p>
      <div className="calendar-weekdays" aria-hidden="true">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        className="calendar-grid"
        key={`${month.getUTCFullYear()}-${month.getUTCMonth()}`}
      >
        {cells.map(({ date, key }, index) => {
          const dayTasks = tasksByDate[key] || [];
          const inMonth = date.getUTCMonth() === month.getUTCMonth();
          return (
            <div
              className={`calendar-day${inMonth ? '' : ' is-outside'}${key === todayKey ? ' is-today' : ''}`}
              key={key}
              style={{ animationDelay: `${index * 7}ms` }}
            >
              <span className="calendar-date">{date.getUTCDate()}</span>
              <div className="calendar-day-tasks">
                {dayTasks.slice(0, 3).map((task) => (
                  <button
                    className={`calendar-task status-${task.status}`}
                    key={task.id}
                    title={task.title}
                    onClick={() => onOpen(task.id)}
                  >
                    {task.title}
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <span className="calendar-more">+{dayTasks.length - 3} more</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="calendar-undated">
        {tasks.filter((task) => !task.due_date).length} tasks on this page have no due
        date.
      </p>
    </section>
  );
}

function TaskQuickView({
  id,
  onClose,
  onTaskChange,
}: {
  id: string;
  onClose: () => void;
  onTaskChange: (task: Task) => void;
}) {
  const taskState = useLoad<Task>('/tasks/' + encodeURIComponent(id)),
    { user } = useContext(Auth),
    dialog = React.useRef<HTMLDialogElement>(null),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(''),
    [subtasks, setSubtasks] = useState<Task[]>([]),
    [subtaskTitle, setSubtaskTitle] = useState(''),
    [subtaskSaving, setSubtaskSaving] = useState(false),
    [subtaskError, setSubtaskError] = useState(''),
    [subtaskMessage, setSubtaskMessage] = useState('');
  useEffect(() => {
    const current = dialog.current;
    if (!current) return;
    current.showModal();
    return () => {
      if (current.open) current.close();
    };
  }, []);
  useEffect(() => {
    const task = taskState.data;
    if (!task || task.parent_task_id) {
      setSubtasks([]);
      return;
    }
    setSubtaskError('');
    setSubtaskMessage('');
    const controller = new AbortController();
    api<{ data: Task[] }>(
      `/tasks/${encodeURIComponent(task.id)}/subtasks`,
      'GET',
      undefined,
      true,
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted) setSubtasks(result.data);
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setSubtaskError(
            failure instanceof Error ? failure.message : 'Subtasks could not be loaded.',
          );
      });
    return () => controller.abort();
  }, [taskState.data?.id, taskState.data?.parent_task_id]);
  async function changeStatus(nextStatus: string) {
    const task = taskState.data;
    if (!task || !statuses.includes(nextStatus) || saving || task.status === nextStatus)
      return;
    setSaving(true);
    setError('');
    try {
      const result = await api<{ data: Task }>(
        '/tasks/' + encodeURIComponent(task.id),
        'PATCH',
        { status: nextStatus },
      );
      onTaskChange(result.data);
      taskState.reload();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Task status could not be updated.',
      );
    } finally {
      setSaving(false);
    }
  }
  async function addSubtask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const task = taskState.data;
    const title = subtaskTitle.trim();
    if (!task || !title || subtaskSaving || task.parent_task_id) return;
    setSubtaskSaving(true);
    setSubtaskError('');
    setSubtaskMessage('');
    try {
      const result = await api<{ data: Task }>(
        `/projects/${encodeURIComponent(task.project_id)}/tasks`,
        'POST',
        { title, parent_task_id: task.id },
      );
      setSubtasks((current) => [...current, result.data]);
      setSubtaskTitle('');
      setSubtaskMessage('Subtask added.');
    } catch (failure) {
      setSubtaskError(
        failure instanceof Error ? failure.message : 'Subtask could not be added.',
      );
    } finally {
      setSubtaskSaving(false);
    }
  }
  const task = taskState.data;
  const canChangeStatus =
    task && (task.created_by === user?.id || task.assignee_id === user?.id);
  const completedSubtasks = subtasks.filter((item) => item.status === 'completed').length;
  return (
    <dialog
      ref={dialog}
      className="task-quickview"
      aria-labelledby="task-quickview-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <section className="task-quickview-content">
        <header className="task-quickview-header">
          <div>
            <p className="eyebrow">TASK DETAILS</p>
            <span className="task-quickview-id">
              {task ? `TF-${task.id.slice(0, 6)}` : 'Loading task'}
            </span>
          </div>
          <button
            className="secondary icon-button"
            aria-label="Close task details"
            onClick={() => dialog.current?.close()}
          >
            <X size={17} />
          </button>
        </header>
        {task ? (
          <h2 id="task-quickview-title">{task.title}</h2>
        ) : (
          <h2 id="task-quickview-title" className="sr-only">
            {taskState.error ? 'Task details unavailable' : 'Loading task details'}
          </h2>
        )}
        {taskState.error ? (
          <Notice error={taskState.error} />
        ) : task ? (
          <>
            <p className="task-quickview-description">
              {task.description || 'No description has been added.'}
            </p>
            <div className="task-quickview-fields">
              <div>
                <span>Status</span>
                {canChangeStatus ? (
                  <select
                    aria-label="Task status"
                    disabled={saving}
                    value={task.status}
                    onChange={(event) => void changeStatus(event.target.value)}
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {label(status)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <strong>{label(task.status)}</strong>
                )}
              </div>
              <div>
                <span>Priority</span>
                <strong className={`pill ${task.priority}`}>
                  {label(task.priority)}
                </strong>
              </div>
              <div>
                <span>Due date</span>
                <strong>{formatDate(task.due_date)}</strong>
              </div>
              <div>
                <span>Updated</span>
                <strong>{formatTimestamp(task.updated_at)}</strong>
              </div>
            </div>
            {!task.parent_task_id && (
              <section className="subtask-section" aria-labelledby="subtask-heading">
                <div className="subtask-heading-row">
                  <div>
                    <p className="eyebrow">BREAK IT DOWN</p>
                    <h3 id="subtask-heading">Subtasks</h3>
                  </div>
                  {subtasks.length > 0 && (
                    <span className="subtask-count">
                      {completedSubtasks} / {subtasks.length} complete
                    </span>
                  )}
                </div>
                {subtasks.length > 0 && (
                  <>
                    <progress
                      className="subtask-progress"
                      max={subtasks.length}
                      value={completedSubtasks}
                      aria-label="Subtask completion"
                    />
                    <ul className="subtask-list">
                      {subtasks.map((subtask) => (
                        <li key={subtask.id}>
                          <Link
                            to={`/tasks/${encodeURIComponent(subtask.id)}`}
                            onClick={() => dialog.current?.close()}
                          >
                            <span
                              className={`subtask-check ${subtask.status === 'completed' ? 'is-complete' : ''}`}
                              aria-hidden="true"
                            >
                              {subtask.status === 'completed' && <Check size={13} />}
                            </span>
                            <span className="subtask-copy">
                              <strong>{subtask.title}</strong>
                              <small>
                                {label(subtask.status)} · {formatDate(subtask.due_date)}
                              </small>
                            </span>
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Notice error={subtaskError} />
                <form className="subtask-form" onSubmit={addSubtask}>
                  <input
                    aria-label="Subtask title"
                    autoComplete="off"
                    maxLength={200}
                    placeholder="Add a subtask"
                    required
                    value={subtaskTitle}
                    onChange={(event) => setSubtaskTitle(event.target.value)}
                  />
                  <button type="submit" disabled={subtaskSaving || !subtaskTitle.trim()}>
                    <Plus size={15} aria-hidden="true" />
                    {subtaskSaving ? 'Adding…' : 'Add'}
                  </button>
                </form>
                <div className="sr-only" role="status" aria-live="polite">
                  {subtaskMessage}
                </div>
              </section>
            )}
            <Notice error={error} />
            {task.status === 'completed' && (
              <div className="task-complete-note" role="status">
                <Check size={15} /> This task is complete.
              </div>
            )}
            <footer className="task-quickview-footer">
              <Link
                className="secondary task-full-link"
                to={`/tasks/${encodeURIComponent(task.id)}`}
                onClick={() => dialog.current?.close()}
              >
                Open full task <ArrowUpRight size={14} />
              </Link>
            </footer>
          </>
        ) : (
          !taskState.error && <Loading />
        )}
      </section>
    </dialog>
  );
}

function TaskList({
  id,
  mine = false,
  version = 0,
  onChange,
}: {
  id?: string;
  mine?: boolean;
  version?: number;
  onChange?: () => void;
}) {
  const [search, S] = useState(''),
    [debouncedSearch, DS] = useState(''),
    [status, T] = useState(''),
    [priority, P] = useState(''),
    [page, G] = useState(1),
    [view, V] = useState<'list' | 'board' | 'calendar' | 'activity'>('list'),
    [quickTaskId, setQuickTaskId] = useState(''),
    [celebrationId, setCelebrationId] = useState(''),
    [statusMessage, setStatusMessage] = useState(''),
    [data, D] = useState<TaskPage | null>(null),
    [error, E] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  useEffect(() => {
    const timer = window.setTimeout(() => DS(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    D(null);
    E('');
    const q = new URLSearchParams({
      search: debouncedSearch,
      page: String(page),
      limit: '12',
      mine: String(mine),
    });
    if (status) q.set('status', status);
    if (priority) q.set('priority', priority);
    api((id ? `/projects/${id}/tasks` : '/tasks') + '?' + q, 'GET', undefined, true, {
      signal: controller.signal,
    })
      .then((r) => {
        if (live) D(r);
      })
      .catch((e) => {
        if (live && !controller.signal.aborted) E(e.message);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [id, mine, debouncedSearch, status, priority, page, version]);
  useEffect(() => {
    if (!celebrationId) return;
    const timer = window.setTimeout(() => setCelebrationId(''), 1200);
    return () => window.clearTimeout(timer);
  }, [celebrationId]);
  function applyTaskChange(updated: Task) {
    D((current) =>
      current
        ? {
            ...current,
            data: current.data.map((item) => (item.id === updated.id ? updated : item)),
          }
        : current,
    );
    setCelebrationId(updated.status === 'completed' ? updated.id : '');
    setStatusMessage(
      updated.status === 'completed'
        ? `${updated.title} completed.`
        : `${updated.title} moved to ${label(updated.status)}.`,
    );
    onChange?.();
  }
  function card(t: Task) {
    return (
      <article
        className={`task task-list-card task-status-${t.status}${celebrationId === t.id ? ' task-celebrating' : ''}`}
        key={t.id}
        onPointerMove={trackPointerLight}
        onPointerLeave={resetPointerMotion}
      >
        <Link
          className="task-list-link"
          to={'/tasks/' + encodeURIComponent(t.id)}
          onClick={(event) => {
            if (
              event.button ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            setQuickTaskId(t.id);
          }}
        >
          <span className={'pill ' + t.priority}>{label(t.priority)}</span>
          <strong>{t.title}</strong>
          <span>
            {label(t.status)} · {formatDate(t.due_date)}
          </span>
        </Link>
        <button
          className="quick-view-trigger secondary icon-button"
          aria-label={`Quick view: ${t.title}`}
          title="Quick view"
          onClick={() => setQuickTaskId(t.id)}
        >
          <Eye size={15} aria-hidden="true" />
        </button>
      </article>
    );
  }
  async function moveTask(event: DragEndEvent) {
    if (!event.over || !data) return;
    const task = data.data.find((item) => item.id === String(event.active.id));
    const nextStatus = statuses.includes(String(event.over.id))
      ? String(event.over.id)
      : data.data.find((item) => item.id === String(event.over?.id))?.status;
    if (!task || !nextStatus || task.status === nextStatus) return;
    E('');
    try {
      const result = await api<{ data: Task }>(
        '/tasks/' + encodeURIComponent(task.id),
        'PATCH',
        { status: nextStatus },
      );
      applyTaskChange(result.data);
    } catch (failure) {
      E((failure as Error).message || 'Task status could not be updated.');
    }
  }
  return (
    <>
      <div className="filters">
        <div className="search">
          <Search size={16} />
          <input
            aria-label="Search tasks"
            placeholder="Search tasks"
            maxLength={200}
            value={search}
            onChange={(e) => {
              S(e.target.value);
              G(1);
            }}
          />
        </div>
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => {
            T(e.target.value);
            G(1);
          }}
        >
          <option value="">All statuses</option>
          {statuses.map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
        <select
          aria-label="Priority"
          value={priority}
          onChange={(e) => {
            P(e.target.value);
            G(1);
          }}
        >
          <option value="">All priorities</option>
          {['low', 'medium', 'high'].map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
        <div className="task-view-toggle" role="group" aria-label="Task view">
          {(
            [
              ['list', 'List view', <ListIcon size={15} key="list-icon" />],
              ['board', 'Board view', <LayoutGrid size={15} key="board-icon" />],
              [
                'calendar',
                'Calendar view',
                <CalendarDays size={15} key="calendar-icon" />,
              ],
              [
                'activity',
                'Activity timeline',
                <Activity size={15} key="activity-icon" />,
              ],
            ] as const
          ).map(([kind, name, icon]) => (
            <button
              className="secondary icon-button"
              key={kind}
              aria-label={name}
              aria-pressed={view === kind}
              title={name}
              onClick={() => V(kind)}
            >
              {icon}
            </button>
          ))}
        </div>
      </div>
      <Notice error={error} />
      <div className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </div>
      {data ? (
        data.data.length ? (
          <>
            <TaskAnalytics tasks={data.data} page={page} total={data.pagination.total} />
            {view === 'board' ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragEnd={moveTask}
              >
                <div className="board">
                  {statuses.map((s) => {
                    const columnTasks = data.data.filter((t) => t.status === s);
                    return (
                      <KanbanColumn key={s} status={s}>
                        <div className={'column-heading status-' + s}>
                          <span className="status-indicator" aria-hidden="true" />
                          <h3>{label(s)}</h3>
                          <span className="column-count">{columnTasks.length}</span>
                        </div>
                        {columnTasks.length ? (
                          <SortableContext
                            items={columnTasks.map((t) => t.id)}
                            strategy={verticalListSortingStrategy}
                          >
                            {columnTasks.map((task) => (
                              <SortableTaskCard
                                key={task.id}
                                task={task}
                                onOpen={setQuickTaskId}
                                celebrating={celebrationId === task.id}
                              />
                            ))}
                          </SortableContext>
                        ) : (
                          <p className="column-empty">No tasks</p>
                        )}
                      </KanbanColumn>
                    );
                  })}
                </div>
              </DndContext>
            ) : view === 'calendar' ? (
              <TaskCalendar tasks={data.data} onOpen={setQuickTaskId} />
            ) : view === 'activity' ? (
              <TaskActivity tasks={data.data} onOpen={setQuickTaskId} />
            ) : (
              <div
                className="task-list task-results"
                key={`${debouncedSearch}-${status}-${priority}-${page}`}
              >
                {data.data.map(card)}
              </div>
            )}
            <div className="pagination">
              <button
                className="secondary"
                disabled={page === 1}
                onClick={() => G(page - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {data.pagination.total_pages}
              </span>
              <button
                className="secondary"
                disabled={page >= data.pagination.total_pages}
                onClick={() => G(page + 1)}
              >
                Next
              </button>
            </div>
          </>
        ) : (
          <Empty>
            {search || status || priority
              ? 'No tasks match those filters.'
              : 'No tasks here yet.'}{' '}
            {page > 1 && <button onClick={() => G(1)}>First page</button>}
          </Empty>
        )
      ) : (
        !error && <Loading />
      )}
      {quickTaskId && (
        <TaskQuickView
          id={quickTaskId}
          onClose={() => setQuickTaskId('')}
          onTaskChange={applyTaskChange}
        />
      )}
    </>
  );
}
function ProjectDetail() {
  const { id } = useParams(),
    p = useLoad<Project>('/projects/' + id),
    m = useLoad<User[]>('/projects/' + id + '/members'),
    projectStats = useLoad<ProjectStats[]>('/projects/summary'),
    { user } = useContext(Auth),
    nav = useNavigate(),
    [mode, M] = useState(''),
    [error, E] = useState(''),
    [memberAdded, setMemberAdded] = useState(false),
    [memberBusy, setMemberBusy] = useState(false),
    [taskSaved, setTaskSaved] = useState(false),
    [version, V] = useState(0);
  useEffect(() => {
    if (!taskSaved) return;
    const timer = window.setTimeout(() => setTaskSaved(false), 3200);
    return () => window.clearTimeout(timer);
  }, [taskSaved]);
  async function act(path: string, method: string, body?: unknown) {
    E('');
    try {
      await api(path, method, body);
      m.reload();
      p.reload();
    } catch (e) {
      E((e as Error).message);
    }
  }
  if (!p.data) {
    if (p.errorStatus === 404) return <NotFoundPage authenticated />;
    return p.error ? <Notice error={p.error} /> : <Loading />;
  }
  const owner = p.data.owner_id === user?.id;
  return (
    <>
      <Link to="/projects">
        <ArrowLeft size={15} /> Projects
      </Link>
      <div className="heading">
        <div>
          <h1>{p.data.name}</h1>
          <p className="muted">{p.data.description}</p>
        </div>
        <button onClick={() => M(mode === 'task' ? '' : 'task')}>
          <Plus size={16} /> New task
        </button>
      </div>
      <Notice
        error={
          error || m.error || (projectStats.errorStatus === 404 ? '' : projectStats.error)
        }
      />
      {taskSaved && (
        <div className="success-toast" role="status">
          <Check size={15} aria-hidden="true" /> Task added to this project.
        </div>
      )}
      <ProjectInsights
        stats={projectStats.data?.find((entry) => entry.project_id === id)}
        unavailable={projectStats.errorStatus === 404}
      />
      {owner && (
        <div className="actions">
          <button className="secondary" onClick={() => M(mode === 'edit' ? '' : 'edit')}>
            Edit project
          </button>
          <button
            className="danger"
            onClick={async () => {
              if (confirm('Delete this project and all of its tasks?'))
                try {
                  await api('/projects/' + id, 'DELETE');
                  nav('/projects', { replace: true });
                } catch (e) {
                  E((e as Error).message);
                }
            }}
          >
            Delete project
          </button>
        </div>
      )}
      {mode === 'edit' && (
        <ProjectForm
          project={p.data}
          onSave={() => {
            M('');
            p.reload();
          }}
        />
      )}
      {mode === 'task' && m.data && (
        <TaskForm
          projectId={id!}
          members={m.data}
          onSave={() => {
            M('');
            setTaskSaved(true);
            V((v) => v + 1);
            projectStats.reload();
          }}
        />
      )}
      <section className="panel">
        <h2>Members</h2>
        {m.data?.map((x) => (
          <div className="member" key={x.id}>
            <span className="avatar">{x.name[0]}</span>
            <span>
              {x.name} <small>{x.email}</small>
            </span>
            {x.id === p.data?.owner_id ? (
              <span className="muted">Owner</span>
            ) : (
              owner && (
                <button
                  className="secondary"
                  onClick={() => {
                    if (confirm('Remove member?'))
                      act(`/projects/${id}/members/${x.id}`, 'DELETE');
                  }}
                >
                  Remove
                </button>
              )
            )}
          </div>
        ))}
        {owner && (
          <form
            className="inline"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              E('');
              setMemberAdded(false);
              setMemberBusy(true);
              try {
                await api(`/projects/${id}/members`, 'POST', {
                  email: String(f.get('email')).trim(),
                });
                form.reset();
                m.reload();
                setMemberAdded(true);
              } catch (e) {
                E((e as Error).message);
              } finally {
                setMemberBusy(false);
              }
            }}
          >
            <input
              aria-label="Registered member email"
              name="email"
              type="email"
              placeholder="Add someone by email"
              autoComplete="email"
              required
              maxLength={254}
            />
            <button disabled={memberBusy}>{memberBusy ? 'Adding…' : 'Add member'}</button>
          </form>
        )}
        {owner && (
          <small className="muted">They need an existing TaskForge account.</small>
        )}
        {memberAdded && (
          <div className="success-toast" role="status">
            <Check size={15} aria-hidden="true" /> Member added to this project.
          </div>
        )}
      </section>
      <h2>Tasks</h2>
      <TaskList id={id} version={version} onChange={() => projectStats.reload()} />
    </>
  );
}
function TaskDetail() {
  const { id } = useParams(),
    t = useLoad<Task>('/tasks/' + id),
    { user } = useContext(Auth),
    nav = useNavigate();
  return t.data ? (
    <TaskBody
      task={t.data}
      reload={t.reload}
      user={user}
      back={() => nav('/projects/' + t.data!.project_id, { replace: true })}
    />
  ) : t.errorStatus === 404 ? (
    <NotFoundPage authenticated />
  ) : t.error ? (
    <Notice error={t.error} />
  ) : (
    <Loading />
  );
}
function TaskBody({
  task: t,
  reload,
  user,
  back,
}: {
  task: Task;
  reload: () => void;
  user: User | null;
  back: () => void;
}) {
  const m = useLoad<User[]>('/projects/' + t.project_id + '/members'),
    p = useLoad<Project>('/projects/' + t.project_id),
    [edit, E] = useState(false),
    [error, X] = useState('');
  return (
    <>
      <Link to={'/projects/' + t.project_id}>
        <ArrowLeft size={15} /> Project
      </Link>
      <h1>{t.title}</h1>
      <div className="panel">
        <p>{t.description || 'No description'}</p>
        <dl>
          {Object.entries({
            Status: label(t.status),
            Priority: label(t.priority),
            Assignee: m.data?.find((u) => u.id === t.assignee_id)?.name || 'Unassigned',
            Creator: m.data?.find((u) => u.id === t.created_by)?.name || 'Former member',
            'Due date': formatDate(t.due_date),
            Created: formatTimestamp(t.created_at),
            'Last updated': formatTimestamp(t.updated_at),
          }).map(([k, v]) => (
            <React.Fragment key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </React.Fragment>
          ))}
        </dl>
        <Notice error={error || m.error || p.error} />
        <div className="actions">
          {(t.created_by === user?.id || t.assignee_id === user?.id) && (
            <button onClick={() => E(!edit)}>Edit / change status</button>
          )}
          {p.data?.owner_id === user?.id && t.status === 'todo' && (
            <button
              className="danger"
              onClick={async () => {
                if (confirm('Delete task?'))
                  try {
                    await api('/tasks/' + t.id, 'DELETE');
                    back();
                  } catch (e) {
                    X((e as Error).message);
                  }
              }}
            >
              Delete task
            </button>
          )}
        </div>
      </div>
      {edit && m.data && (
        <TaskForm
          task={t}
          projectId={t.project_id}
          members={m.data}
          onSave={() => {
            E(false);
            reload();
          }}
        />
      )}
    </>
  );
}
function App() {
  const [user, setUser] = useState<User | null>(null),
    [ready, R] = useState(false);
  useEffect(() => {
    const expired = () => setUser(null);
    window.addEventListener('session-expired', expired);
    (async () => {
      try {
        if (await refresh()) setUser((await api('/auth/me')).data);
      } catch {
        setToken('');
      } finally {
        R(true);
      }
    })();
    return () => window.removeEventListener('session-expired', expired);
  }, []);
  return (
    <Auth.Provider value={{ user, setUser }}>
      {!ready ? (
        <Loading />
      ) : (
        <Routes>
          <Route
            path="/"
            element={
              user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <Suspense fallback={<Loading />}>
                  <LandingPage />
                </Suspense>
              )
            }
          />
          <Route
            path="/login"
            element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />}
          />
          <Route
            path="/register"
            element={user ? <Navigate to="/dashboard" replace /> : <AuthPage register />}
          />
          <Route
            path="*"
            element={
              user ? (
                <Shell>
                  <Routes>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/projects" element={<Projects />} />
                    <Route path="/projects/:id" element={<ProjectDetail />} />
                    <Route path="/tasks/:id" element={<TaskDetail />} />
                    <Route
                      path="/my-tasks"
                      element={
                        <>
                          <h1>My tasks</h1>
                          <TaskList mine />
                        </>
                      }
                    />
                    <Route path="*" element={<NotFoundPage authenticated />} />
                  </Routes>
                </Shell>
              ) : (
                <NotFoundPage />
              )
            }
          />
        </Routes>
      )}
    </Auth.Provider>
  );
}
type BoundaryState = { failed: boolean };
class ErrorBoundary extends React.Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="error-screen">
        <section className="panel">
          <h1>Something went wrong</h1>
          <p role="alert">TaskForge could not display this page.</p>
          <button onClick={() => window.location.assign('/')}>Reload TaskForge</button>
        </section>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ErrorBoundary>,
);
