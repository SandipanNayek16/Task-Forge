import React, {
  useEffect,
  useState,
  createContext,
  useContext,
  FormEvent,
  ReactNode,
} from 'react';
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
} from 'lucide-react';
import { api, refresh, setToken } from './api';
import './style.css';
type User = { id: string; name: string; email: string };
type Project = { id: string; name: string; description: string; owner_id: string };
type Task = {
  id: string;
  project_id: string;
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
    return preference ? preference === 'light' : true;
  } catch {
    return true;
  }
}
function persistTheme(light: boolean) {
  try {
    localStorage.setItem('taskforge-theme', light ? 'light' : 'dark');
  } catch {}
}
function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [version, bump] = useState(0);
  useEffect(() => {
    let live = true;
    setData(null);
    setError('');
    api(path)
      .then((r) => {
        if (live) setData(r.data);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [path, version]);
  return { data, error, reload: () => bump((v) => v + 1) };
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
function AuthPage({ register = false }: { register?: boolean }) {
  const { setUser } = useContext(Auth),
    nav = useNavigate();
  const [error, E] = useState(''),
    [busy, B] = useState(false);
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
    <div className="auth">
      <section className="auth-brand">
        <div className="auth-mark">
          <Layers size={22} aria-hidden="true" />
          <span>TaskForge</span>
        </div>
        <div className="auth-copy">
          <p className="eyebrow">PROJECT WORKSPACE</p>
          <h1>
            Projects and tasks,
            <br />
            with clear next steps.
          </h1>
          <p>Plan work, assign owners, and see what's due next.</p>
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
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              maxLength={128}
              minLength={register ? 8 : 1}
            />
          </label>
          {register && (
            <label>
              Confirm password
              <input name="confirm" type="password" required maxLength={128} />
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
    [error, E] = useState('');
  function setLight(value: boolean) {
    L(value);
    persistTheme(value);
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
    <div className={'shell ' + (light ? 'light' : '')}>
      <aside>
        <div className="brand">
          <Layers /> TaskForge
        </div>
        <div className="eyebrow">WORKSPACE</div>
        <NavLink to="/dashboard">
          <LayoutDashboard /> Overview
        </NavLink>
        <NavLink to="/projects">
          <Folder /> Projects
        </NavLink>
        <NavLink to="/my-tasks">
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
          <div className="profile">
            <span className="avatar">{user?.name[0]}</span>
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
      <main>
        <header>
          <span>Workspace / TaskForge</span>
          <span className="avatar">{user?.name[0]}</span>
        </header>
        <div className="content">
          <Notice error={error} />
          {children}
        </div>
      </main>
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
    { user } = useContext(Auth),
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
  return (
    <>
      <div className="heading dashboard-heading">
        <div>
          <div className="eyebrow">TASKFORGE</div>
          <h1>Overview</h1>
          <p className="muted">Project activity and task counts across your workspace.</p>
        </div>
        <button
          className="secondary"
          onClick={exportBackup}
          disabled={exporting || !user}
        >
          <Download size={16} />
          {exporting ? 'Preparing backup…' : 'Export backup'}
        </button>
      </div>
      <Notice error={s.error || p.error || exportError} />
      {s.data ? (
        <div className="stats">
          {Object.entries(s.data).map(([k, v]) => (
            <article key={k}>
              <span>{label(k)}</span>
              <strong>{v}</strong>
            </article>
          ))}
        </div>
      ) : (
        !s.error && <Loading />
      )}
      <h2>Recent projects</h2>
      {p.data ? <ProjectCards projects={p.data.slice(0, 6)} /> : !p.error && <Loading />}
    </>
  );
}
function ProjectCards({ projects }: { projects: Project[] }) {
  return projects.length ? (
    <div className="cards">
      {projects.map((p) => (
        <Link className="project-card" key={p.id} to={'/projects/' + p.id}>
          <Folder />
          <h3>{p.name}</h3>
          <p>{p.description || 'No description'}</p>
          <span>Open project →</span>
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
    [open, O] = useState(false);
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
        <ProjectForm
          onSave={() => {
            O(false);
            p.reload();
          }}
        />
      )}
      <Notice error={p.error} />
      {p.data ? <ProjectCards projects={p.data} /> : !p.error && <Loading />}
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
function TaskList({
  id,
  mine = false,
  version = 0,
}: {
  id?: string;
  mine?: boolean;
  version?: number;
}) {
  const [search, S] = useState(''),
    [debouncedSearch, DS] = useState(''),
    [status, T] = useState(''),
    [priority, P] = useState(''),
    [page, G] = useState(1),
    [board, B] = useState(false),
    [data, D] = useState<{ data: Task[]; pagination: { total_pages: number } } | null>(
      null,
    ),
    [error, E] = useState('');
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
  function card(t: Task) {
    return (
      <Link className="task" key={t.id} to={'/tasks/' + t.id}>
        <span className={'pill ' + t.priority}>{label(t.priority)}</span>
        <strong>{t.title}</strong>
        <span>
          {label(t.status)} · {formatDate(t.due_date)}
        </span>
      </Link>
    );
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
        <button className="secondary" onClick={() => B(!board)}>
          {board ? 'List view' : 'Board view'}
        </button>
      </div>
      <Notice error={error} />
      {data ? (
        data.data.length ? (
          <>
            {board ? (
              <div className="board">
                {statuses.map((s) => {
                  const columnTasks = data.data.filter((t) => t.status === s);
                  return (
                    <section key={s}>
                      <div className="column-heading">
                        <h3>{label(s)}</h3>
                        <span className="column-count">{columnTasks.length}</span>
                      </div>
                      {columnTasks.length ? (
                        columnTasks.map(card)
                      ) : (
                        <p className="column-empty">No tasks</p>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="task-list">{data.data.map(card)}</div>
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
    </>
  );
}
function ProjectDetail() {
  const { id } = useParams(),
    p = useLoad<Project>('/projects/' + id),
    m = useLoad<User[]>('/projects/' + id + '/members'),
    { user } = useContext(Auth),
    nav = useNavigate(),
    [mode, M] = useState(''),
    [error, E] = useState(''),
    [version, V] = useState(0);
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
  if (!p.data) return p.error ? <Notice error={p.error} /> : <Loading />;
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
      <Notice error={error || m.error} />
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
            V((v) => v + 1);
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
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act(`/projects/${id}/members`, 'POST', { email: f.get('email') });
            }}
          >
            <input
              aria-label="Registered member email"
              name="email"
              type="email"
              placeholder="Registered member email"
              required
              maxLength={254}
            />
            <button>Add member</button>
          </form>
        )}
      </section>
      <h2>Tasks</h2>
      <TaskList id={id} version={version} />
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
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </Shell>
              ) : (
                <Navigate to="/login" replace />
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
