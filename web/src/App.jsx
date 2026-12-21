import React, { createContext, useContext, useEffect, useState } from "react";
import PublicSite from "./PublicSite.jsx";

const SessionContext = createContext(null);
const useSession = () => useContext(SessionContext);

const WORKSPACE_AREAS = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "sales", label: "Sales & Customers", icon: "◆" },
  { id: "products", label: "Products & Services", icon: "▣" },
  { id: "finance", label: "Finance & Accounting", icon: "◈" },
  { id: "employees", label: "Employees & HR", icon: "♙" },
  { id: "inventory", label: "Inventory & Operations", icon: "▤" },
  { id: "marketing", label: "Marketing & Growth", icon: "↗" },
  { id: "projects", label: "Projects & Tasks", icon: "✓" },
  { id: "documents", label: "Documents & Knowledge", icon: "▧" },
  { id: "reports", label: "Reports & Analytics", icon: "▤" },
  { id: "ai-employees", label: "AI Employees", icon: "◇" },
  { id: "bi", label: "Business Intelligence", icon: "◐" },
  { id: "integrations", label: "Integrations", icon: "⇄" },
  { id: "settings", label: "Business Settings", icon: "⚙" },
];

const ADMIN_NAV = [
  { id: "admin-dashboard", label: "Platform Overview", icon: "▦" },
  { id: "admin-organisations", label: "Organisations", icon: "▤" },
  { id: "admin-subscriptions", label: "Subscriptions & Billing", icon: "◈" },
  { id: "admin-users", label: "Platform Users", icon: "♙" },
  { id: "admin-logs", label: "Admin Operations", icon: "☷" },
];

function useApi(path, deps = []) {
  const s = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    const headers = s?.token ? { Authorization: `Bearer ${s.token}` } : {};
    if (s?.tenantId) headers["X-PadiMi-Tenant"] = s.tenantId;
    fetch(path, { headers })
      .then((r) => (r.ok ? r.json() : r.json().then((b) => Promise.reject(new Error(b.error || `HTTP ${r.status}`)))))
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [path, s?.token, s?.tenantId, ...deps]);
  return { data, error, loading, refresh: () => {} };
}

function apiFetch(path, method, body) {
  const s = useSession();
  const headers = { "Content-Type": "application/json" };
  if (s?.token) headers.Authorization = `Bearer ${s.token}`;
  if (s?.tenantId) headers["X-PadiMi-Tenant"] = s.tenantId;
  return fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined })
    .then((r) => r.json().then((b) => ({ ok: r.ok, body: b })));
}

function Brand({ small }) {
  return (
    <div className={small ? "brand small" : "brand"}>
      <div className="brand-mark"><span className="brand-glyph">⍴</span></div>
      <div><div className="brand-name">PadiMi</div><div className="brand-sub">Business Operating System</div></div>
    </div>
  );
}

function Section({ title, help, children }) {
  return (
    <section className="section">
      <div className="section-head"><h2>{title}</h2>{help && <p className="section-help">{help}</p>}</div>
      {children}
    </section>
  );
}

function Card({ title, value, sub }) {
  return (
    <div className="card">
      <div className="card-label">{title}</div>
      <div className="card-value">{value ?? "—"}</div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
  );
}

const OK = ["enabled", "completed", "active", "ok", "verified", "approved", "healthy", "trialing"];
const BAD = ["failed", "error", "suspended", "disabled", "blocked", "rejected"];
function tone(v) {
  const s = String(v ?? "").toLowerCase();
  if (OK.includes(s)) return "tone-ok";
  if (BAD.includes(s)) return "tone-danger";
  return "";
}
function Table({ columns, rows, empty }) {
  if (!rows || rows.length === 0) return <div className="empty">{empty || "No records yet. This area will fill as you use the platform."}</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || r.tenant_id || r.employee_id || r.connector_id || r.agent_id || r.record_id || r.config_id || i}>
              {columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : (c.tone ? <span className={tone(r[c.key])}>{String(r[c.key] ?? "—")}</span> : (r[c.key] ?? "—"))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Notice({ label, text, danger }) {
  return (
    <div className={danger ? "manage-bar viewonly" : "manage-bar"}>
      <div><strong>{label}</strong><p className="section-help">{text}</p></div>
      <span className={danger ? "viewonly-badge" : "admin-badge"}>{danger ? "LIMITED ACCESS" : "ADMINISTRATOR"}</span>
    </div>
  );
}

function AuthScreen({ mode, onMode, onAuth, onBack }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    const path = mode === "register" ? "/api/auth/register" : "/api/auth/login";
    const payload = mode === "register" ? { username, email, password } : { username, password };
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const d = await r.json();
      if (!r.ok) return setError(d.error === "invalid_credentials" ? "Incorrect username or password." : d.error);
      localStorage.setItem("padimi-token", d.token);
      onAuth(d.token, d.user);
    } catch { setError("Cannot reach the service."); }
    finally { setBusy(false); }
  };
  return (
    <div className="login-page">
      <div className="login-card">
        <Brand small />
        <h1>{mode === "register" ? "Create your account" : "Welcome back"}</h1>
        <p className="section-help">{mode === "register" ? "Start with your name and email. You will set up your business next." : "Sign in to continue to your businesses."}</p>
        <div className="role-buttons">
          <button className={mode === "login" ? "active" : ""} onClick={() => { onMode("login"); setError(""); }}>Sign in</button>
          <button className={mode === "register" ? "active" : ""} onClick={() => { onMode("register"); setError(""); }}>Create account</button>
        </div>
        <form onSubmit={submit}>
          <label>Username<input autoFocus value={username} onChange={(e) => setUsername(e.target.value)} /></label>
          {mode === "register" && <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}</button>
        </form>
        {error && <div className="error-box">{error}</div>}
        <button className="link-btn" onClick={onBack}>Back to PadiMi</button>
      </div>
    </div>
  );
}

function Onboarding({ token, onDone }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ name: "", description: "", industry: "", objectives: "", teamSize: "", tools: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const steps = ["About your business", "Industry", "Objectives", "Team & tools", "Your plan"];
  const save = async () => {
    setBusy(true); setError("");
    try {
      const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
      const created = await fetch("/api/businesses", { method: "POST", headers, body: JSON.stringify({ name: form.name, industry: form.industry, description: form.description }) }).then((r) => r.json());
      if (!created.tenant_id) throw new Error(created.error || "Could not create business");
      const recommendation = `For a ${form.industry || "growing"} business, begin with Sales & Customers, then configure Integrations and set up your first workflow.`;
      await fetch(`/api/businesses/${created.tenant_id}/profile`, {
        method: "POST", headers,
        body: JSON.stringify({ description: form.description, industry: form.industry, objectives: form.objectives, teamSize: form.teamSize, tools: form.tools, recommendation }),
      });
      onDone(created.tenant_id, recommendation);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="onboard-page">
      <div className="onboard-card">
        <Brand small />
        <p className="eyebrow">STEP {step + 1} OF {steps.length}</p>
        <h1>{steps[step]}</h1>
        {step === 0 && <>
          <p className="section-help">Tell us what you do in plain language. No technical setup is needed.</p>
          <label>Business name<input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>What does your business do?<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        </>}
        {step === 1 && <>
          <p className="section-help">Pick the closest category. You can change it later.</p>
          <div className="pill-row">{["Service", "Retail", "Consulting", "Manufacturing", "Technology", "Other"].map((i) => (
            <button key={i} className={form.industry === i ? "pill active" : "pill"} onClick={() => setForm({ ...form, industry: i })}>{i}</button>
          ))}</div>
        </>}
        {step === 2 && <>
          <p className="section-help">What would you like to achieve first?</p>
          <label>Objectives<textarea value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} placeholder="e.g. win 10 clients, launch online sales" /></label>
        </>}
        {step === 3 && <>
          <p className="section-help">This helps us size your workspace. You can skip this.</p>
          <label>Team size<input value={form.teamSize} onChange={(e) => setForm({ ...form, teamSize: e.target.value })} placeholder="e.g. 1-5" /></label>
          <label>Tools you already use<input value={form.tools} onChange={(e) => setForm({ ...form, tools: e.target.value })} placeholder="e.g. email, accounting, CRM" /></label>
        </>}
        {step === 4 && <>
          <p className="section-help">Based on your answers, here is a suggested starting point. You can change everything later.</p>
          <div className="note">Begin with Sales & Customers, then configure Integrations and create your first workflow. AI employees are available once your business is set up.</div>
        </>}
        {error && <div className="error-box">{error}</div>}
        <div className="wizard-actions">
          {step > 0 && <button className="secondary" onClick={() => setStep(step - 1)}>Back</button>}
          {step < steps.length - 1
            ? <button className="primary" onClick={() => setStep(step + 1)}>Continue</button>
            : <button className="primary" disabled={busy || !form.name} onClick={save}>{busy ? "Setting up…" : "Open my workspace"}</button>}
        </div>
      </div>
    </div>
  );
}

function MyBusinesses({ businesses, onOpen, onCreate }) {
  return (
    <>
      <Notice label="Your businesses" text="Each business has its own data, people, settings and AI employees. Switching business changes only your context — never another business's data." />
      <Section title="My Businesses" help="Open a business to enter its workspace. Create another when you are ready; the same account can own or work in many businesses.">
        <div className="biz-grid">
          {(businesses || []).map((b) => (
            <button key={b.tenant_id} className="biz-card" onClick={() => onOpen(b.tenant_id)}>
              <span className="eyebrow">{b.role?.replace("_", " ")}</span>
              <h3>{b.name}</h3>
              <p>{b.industry || "Industry not set"}</p>
              <span className="mini">Open workspace →</span>
            </button>
          ))}
        </div>
        <button className="primary" onClick={onCreate}>Create a new business</button>
      </Section>
    </>
  );
}

function WorkspaceOverview({ summary }) {
  const c = summary?.counts || {};
  return (
    <>
      <Notice label={summary?.tenant?.name || "Business"} text="This is your business home. Every figure below comes from this business only." />
      <Section title="Overview" help="A live snapshot of your business. Use the left navigation to work in a specific area.">
        <div className="grid">
          <Card title="Team members" value={c.employees} />
          <Card title="AI employees" value={c.agents} />
          <Card title="Integrations" value={c.connectors} />
          <Card title="Workflows" value={c.workflows} />
          <Card title="Modules" value={c.modules} />
          <Card title="Audit events" value={c.audit} />
          <Card title="Financial records" value={c.financial} />
          <Card title="Operational records" value={c.operational} />
        </div>
      </Section>
      <Section title="Your business profile" help={summary?.profile?.recommendation ? summary.profile.recommendation : "Add your objectives in Business Settings so the assistant can tailor its help."}>
        <div className="note">{summary?.profile?.description || "No description yet."} {summary?.profile?.objectives && <>Objectives: {summary.profile.objectives}</>}</div>
      </Section>
    </>
  );
}

function SettingsView({ tenantId, profile }) {
  const [form, setForm] = useState({ description: profile?.description || "", industry: profile?.industry || "", objectives: profile?.objectives || "", teamSize: profile?.team_size || "", tools: profile?.tools || "" });
  const [msg, setMsg] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    const r = await apiFetch(`/api/businesses/${tenantId}/profile`, "POST", { ...form, recommendation: profile?.recommendation || "" });
    setMsg(r.ok ? "Settings saved" : r.body.error);
  };
  return (
    <>
      <Notice label="Business settings" text="Only members with management permission can change these settings." />
      <Section title="Business Settings" help="Describe your business and objectives. The AI assistant uses this information to tailor recommendations.">
        <form className="form column" onSubmit={submit}>
          <label>Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label>Industry<input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></label>
          <label>Objectives<textarea value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} /></label>
          <label>Team size<input value={form.teamSize} onChange={(e) => setForm({ ...form, teamSize: e.target.value })} /></label>
          <label>Tools you use<input value={form.tools} onChange={(e) => setForm({ ...form, tools: e.target.value })} /></label>
          <button className="primary" type="submit">Save settings</button>
        </form>
        {msg && <div className="note">{msg}</div>}
      </Section>
    </>
  );
}

function AreaView({ area, summary }) {
  const s = useSession();
  const tenantId = s.tenantId;
  const resources = useApi("/api/records", [tenantId]);
  const integrations = useApi("/api/integrations", [tenantId]);
  const agents = useApi("/api/agents", [tenantId]);
  const audit = useApi("/api/audit", [tenantId]);
  const detail = useApi(tenantId ? `/api/tenants/${tenantId}` : "/api/health", [tenantId]);

  if (area === "overview") return <WorkspaceOverview summary={summary?.data} />;

  if (area === "settings") return <SettingsView tenantId={tenantId} profile={summary?.data?.profile} />;

  const config = {
    sales: { title: "Sales & Customers", help: "Customer records appear here as they are added. This view reads only this business's data.", rows: [], columns: [{ key: "customer_id", label: "ID" }, { key: "name", label: "Customer" }, { key: "status", label: "Status", tone: true }], empty: "Customer management is being prepared. No records exist yet." },
    products: { title: "Products & Services", help: "Configured business modules and service offerings for this business.", rows: detail.data?.pilotConfigs, columns: [{ key: "config_id", label: "ID" }, { key: "business_model", label: "Model" }, { key: "created_at", label: "Added", render: (r) => (r.created_at || "").slice(0, 10) }] },
    finance: { title: "Finance & Accounting", help: "Read-only financial records for this business. No transactions or live accounts are connected.", rows: resources.data?.financial, columns: [{ key: "record_id", label: "ID" }, { key: "type", label: "Type" }, { key: "amount", label: "Amount" }, { key: "currency", label: "Currency" }, { key: "description", label: "Description" }] },
    employees: { title: "Employees & HR", help: "People who belong to this business. Roles are assigned by the Business Admin.", rows: detail.data?.employees, columns: [{ key: "employee_id", label: "ID" }, { key: "employee_name", label: "Name" }, { key: "role_id", label: "Role" }] },
    inventory: { title: "Inventory & Operations", help: "Operational records such as inventory and production. No live systems are connected.", rows: (resources.data?.operational || []).filter((r) => /inventor|production|supplier/i.test(r.category || "")), columns: [{ key: "record_id", label: "ID" }, { key: "category", label: "Category" }, { key: "title", label: "Title" }, { key: "status", label: "Status", tone: true }], empty: "No inventory records yet." },
    marketing: { title: "Marketing & Growth", help: "Campaigns and growth activities are planned. No records exist yet.", rows: [], columns: [{ key: "title", label: "Campaign" }], empty: "Marketing management is being prepared." },
    projects: { title: "Projects & Tasks", help: "Project records from this business's operational data.", rows: (resources.data?.operational || []).filter((r) => /project|task/i.test(r.category || "")), columns: [{ key: "record_id", label: "ID" }, { key: "title", label: "Title" }, { key: "status", label: "Status", tone: true }], empty: "No project records yet." },
    documents: { title: "Documents & Knowledge", help: "Document storage is not yet implemented. No files are stored by this build.", rows: [], columns: [{ key: "name", label: "Document" }], empty: "Documents & Knowledge is not yet available." },
    reports: { title: "Reports & Analytics", help: "Reports read financial and operational records from this business only.", rows: [...(resources.data?.financial || []), ...(resources.data?.operational || [])], columns: [{ key: "record_id", label: "ID" }, { key: "type", label: "Type" }, { key: "title", label: "Title" }, { key: "description", label: "Description" }, { key: "status", label: "Status", tone: true }] },
    "ai-employees": { title: "AI Employees", help: "AI employees work only inside this business and only with the permissions granted to them.", rows: agents.data?.agents, columns: [{ key: "agent_id", label: "ID" }, { key: "name", label: "Name" }, { key: "type", label: "Type" }, { key: "status", label: "Status", tone: true }] },
    bi: { title: "Business Intelligence", help: "A permissioned view of activity in this business. No other business is included.", rows: audit.data, columns: [{ key: "eventType", label: "Event" }, { key: "timestamp", label: "When", render: (r) => (r.timestamp || "").slice(0, 19) }, { key: "tenantId", label: "Business" }] },
    integrations: { title: "Integrations", help: "Connectors registered for this business. Connections are isolated per organisation.", rows: integrations.data?.connectors, columns: [{ key: "connector_id", label: "ID" }, { key: "name", label: "Name" }, { key: "type", label: "Type" }, { key: "status", label: "Status", tone: true }] },
  }[area];

  if (!config) return <Section title="Coming soon" help="This area is planned but not yet implemented."><div className="empty">Not yet available.</div></Section>;
  return (
    <>
      <Notice label={summary?.data?.tenant?.name || "Business"} text="All data on this page is restricted to this business." />
      <Section title={config.title} help={config.help}>
        <Table columns={config.columns} rows={config.rows} empty={config.empty} />
      </Section>
    </>
  );
}

function Assistant({ tenantId, token, user }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async (e) => {
    e.preventDefault(); if (!question.trim()) return;
    setBusy(true);
    try {
      const r = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-PadiMi-Tenant": tenantId }, body: JSON.stringify({ question, tenant_id: tenantId }) });
      const d = await r.json();
      setAnswer(r.ok ? d.answer : d.error);
    } catch { setAnswer("Assistant unavailable."); }
    finally { setBusy(false); }
  };
  return (
    <Section title="AI Business Assistant" help="Ask about your business in plain language. The assistant reads only this business and records each question for audit.">
      <form className="form" onSubmit={ask}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about your business, workflows, AI employees, integrations or reports" />
        <button className="primary" type="submit" disabled={busy}>{busy ? "Thinking…" : "Ask"}</button>
      </form>
      {answer && <div className="note">{answer}</div>}
      <div className="section-help" style={{ marginTop: 8 }}>Signed in as {user?.display_name} · Business context enforced by the backend.</div>
    </Section>
  );
}

function AdminViews({ view }) {
  const s = useSession();
  const tenants = useApi("/api/tenants", []);
  const subs = useApi("/api/subscriptions", []);
  const users = useApi("/api/platform-users", []);
  const logs = useApi("/api/admin/logs", []);
  const [tenant, setTenant] = useState("");
  const [msg, setMsg] = useState("");
  const act = async (path, body) => {
    const r = await apiFetch(path, "POST", body);
    setMsg(r.ok ? "Saved" : r.body.error);
  };
  if (view === "admin-subscriptions") return <><Notice label="Platform administration" text="Commercial plans are managed here. No payments are connected." /><Section title="Subscriptions" help="Plans and seats per business."><Table columns={[{ key: "tenant_id", label: "Business" }, { key: "plan", label: "Plan" }, { key: "status", label: "Status", tone: true }, { key: "seats", label: "Seats" }]} rows={subs.data} /></Section></>;
  if (view === "admin-users") return <><Notice label="Platform administration" text="Platform privileges are explicit and never derived from business administration." /><Section title="Platform Users" help="Promote or Demote changes platform-wide access and is logged."><Table columns={[{ key: "user_id", label: "ID" }, { key: "display_name", label: "Name" }, { key: "email", label: "Email" }, { key: "is_platform_admin", label: "Platform Admin", render: (r) => <span className={r.is_platform_admin ? "tone-danger" : ""}>{r.is_platform_admin ? "YES" : "no"}</span> }, { key: "a", label: "Action", render: (r) => <button className="mini" onClick={() => act("/api/admin/platform-users/admin", { user_id: r.user_id, enabled: !r.is_platform_admin })}>{r.is_platform_admin ? "Demote" : "Promote"}</button> }]} rows={users.data} />{msg && <div className="note">{msg}</div>}</Section></>;
  if (view === "admin-logs") return <><Notice label="Platform administration" text="Administrative actions are recorded with actor, scope, business and result." /><Section title="Admin Operations" help="This audit trail is append-only from the interface."><Table columns={[{ key: "occurred_at", label: "When", render: (r) => (r.occurred_at || "").slice(0, 19) }, { key: "actor_name", label: "Actor" }, { key: "scope", label: "Scope" }, { key: "tenant_id", label: "Business" }, { key: "operation", label: "Operation" }, { key: "result", label: "Result", tone: true }]} rows={logs.data} /></Section></>;
  return (
    <>
      <Notice label="Platform administration" text="This environment is separate from business workspaces. Platform administrators govern the whole system." />
      <Section title="Platform Overview" help="All registered businesses on PadiMi. Open one to inspect it.">
        <Table columns={[{ key: "tenant_id", label: "ID" }, { key: "name", label: "Business" }, { key: "industry", label: "Industry" }, { key: "status", label: "Status", tone: true }, { key: "a", label: "Inspect", render: (r) => <button className="mini" onClick={() => setTenant(r.tenant_id)}>Open</button> }]} rows={tenants.data} />
        {tenant && <div className="action-row"><span className="mono">{tenant}</span><button className="mini" onClick={() => act("/api/admin/organisations/status", { tenant_id: tenant, status: "suspended" })}>Suspend</button><button className="mini" onClick={() => act("/api/admin/organisations/status", { tenant_id: tenant, status: "active" })}>Activate</button></div>}
        {msg && <div className="note">{msg}</div>}
      </Section>
    </>
  );
}

function Shell({ me, user, token, businesses, onLogout, onRefresh, initialTenant }) {
  const [tenantId, setTenantId] = useState(initialTenant || "");
  const [surface, setSurface] = useState(businesses.length ? "my-businesses" : "my-businesses");
  const [area, setArea] = useState("overview");
  const [view, setView] = useState("admin-dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("padimi-theme") || "dark");
  const summary = useApi(tenantId ? `/api/businesses/${tenantId}/summary` : "/api/health", [tenantId]);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("padimi-theme", theme); }, [theme]);
  const selected = businesses.find((b) => b.tenant_id === tenantId);
  const isPlatform = me.platform_admin;

  return (
    <SessionContext.Provider value={{ token, tenantId, user }}>
      <div className="app">
        <aside className="sidebar">
          <Brand />
          <div className="identity-switch">
            <span className="role-label">SIGNED IN AS</span>
            <div className="identity-name">{user?.display_name}</div>
            <div className="identity-role">{isPlatform ? "Platform Administrator" : businesses.map((b) => `${b.name}: ${b.role?.replace("_", " ")}`).join(" · ")}</div>
            <button className="switch-btn" onClick={onLogout}>Switch account / Sign out</button>
          </div>
          {businesses.length > 1 && (
            <div className="identity-switch">
              <span className="role-label">BUSINESS</span>
              <select value={tenantId} onChange={(e) => { setTenantId(e.target.value); setSurface("workspace"); }}>
                {businesses.map((b) => <option key={b.tenant_id} value={b.tenant_id}>{b.name}</option>)}
              </select>
            </div>
          )}
          <div className="theme-switch">
            <span className="role-label">THEME</span>
            <div className="theme-buttons">
              <button className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}>Dark</button>
              <button className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}>White</button>
            </div>
          </div>
          <nav>
            <div className="nav-group">
              <div className="nav-group-label">MY WORK</div>
              <button className={`nav-item ${surface === "my-businesses" ? "active" : ""}`} onClick={() => setSurface("my-businesses")}><span className="nav-icon">▤</span>My Businesses</button>
              <button className={`nav-item ${surface === "workspace" ? "active" : ""}`} onClick={() => setSurface("workspace")}><span className="nav-icon">▦</span>Business Workspace</button>
              <button className={`nav-item ${surface === "assistant" ? "active" : ""}`} onClick={() => setSurface("assistant")}><span className="nav-icon">◇</span>AI Assistant</button>
            </div>
            {surface === "workspace" && <div className="nav-group">
              <div className="nav-group-label">WORKSPACE</div>
              {WORKSPACE_AREAS.map((a) => <button key={a.id} className={`nav-item ${area === a.id ? "active" : ""}`} onClick={() => setArea(a.id)}><span className="nav-icon">{a.icon}</span>{a.label}</button>)}
            </div>}
            {isPlatform && <div className="nav-group">
              <div className="nav-group-label">PADI MI ADMIN</div>
              {ADMIN_NAV.map((n) => <button key={n.id} className={`nav-item ${surface === "admin" && view === n.id ? "active" : ""}`} onClick={() => { setSurface("admin"); setView(n.id); }}><span className="nav-icon">{n.icon}</span>{n.label}</button>)}
            </div>}
          </nav>
          <div className="sidebar-foot"><span className={`status-dot ${me ? "ok" : "bad"}`} />{isPlatform ? "Platform scope" : `${businesses.length} business(es)`}<div className="sidebar-sub">Permissions enforced on backend</div></div>
        </aside>
        <main className="main">
          <header className="topbar">
            <div>
              <div className="crumb">PadiMi / {surface === "admin" ? "Platform Admin" : (selected?.name || "My Businesses")} / {surface === "workspace" ? (WORKSPACE_AREAS.find((a) => a.id === area)?.label || "Overview") : surface}</div>
              <h1>{surface === "admin" ? (ADMIN_NAV.find((n) => n.id === view)?.label || "Platform Overview") : surface === "workspace" ? (WORKSPACE_AREAS.find((a) => a.id === area)?.label || "Overview") : surface === "assistant" ? "AI Assistant" : "My Businesses"}</h1>
            </div>
            <div className={`topbadge ${isPlatform && surface === "admin" ? "" : "danger"}`}>{surface === "admin" ? "PLATFORM ADMIN" : isPlatform ? "PLATFORM MEMBER" : "BUSINESS USER"}</div>
          </header>
          <div className="content">
            {surface === "my-businesses" && <MyBusinesses businesses={businesses} onOpen={(id) => { setTenantId(id); setSurface("workspace"); setArea("overview"); }} onCreate={async () => { const r = await apiFetch("/api/businesses", "POST", { name: "New Business", industry: "" }); if (r.ok) { onRefresh(); setTenantId(r.body.tenant_id); setSurface("workspace"); } }} />}
            {surface === "workspace" && (!tenantId ? <div className="empty">Open a business from My Businesses first.</div> : <AreaView area={area} summary={summary} />)}
            {surface === "assistant" && (!tenantId ? <div className="empty">Open a business first so the assistant knows your context.</div> : <Assistant tenantId={tenantId} token={token} user={user} />)}
            {surface === "admin" && (isPlatform ? <AdminViews view={view} /> : <div className="error-box">Platform administration requires platform privileges.</div>)}
          </div>
        </main>
      </div>
    </SessionContext.Provider>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("padimi-theme") || "dark");
  const [token, setToken] = useState(() => localStorage.getItem("padimi-token") || "");
  const [user, setUser] = useState(null);
  const [me, setMe] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [authMode, setAuthMode] = useState("login");
  const [showLogin, setShowLogin] = useState(false);
  const [onboard, setOnboard] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("padimi-theme", theme); }, [theme]);

  const load = () => {
    if (!token) return;
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json().then((b) => (r.ok ? b : Promise.reject(new Error(b.error)))))
      .then((d) => { setMe(d); setError(null); return fetch("/api/businesses", { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()); })
      .then((b) => { if (Array.isArray(b)) setBusinesses(b); })
      .catch((e) => setError(e.message));
  };
  useEffect(load, [token]);

  const onAuth = (newToken, newUser) => {
    localStorage.setItem("padimi-token", newToken);
      setToken(newToken); setUser(newUser); setShowLogin(false);
  };
  const onLogout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${token}` } }); } catch {}
    localStorage.removeItem("padimi-token");
    setToken(""); setUser(null); setMe(null); setBusinesses([]);
  };

  if (!token || !user) {
    if (showLogin || authMode === "register") return <AuthScreen mode={authMode} onMode={setAuthMode} onAuth={onAuth} onBack={() => { setShowLogin(false); setAuthMode("login"); }} />;
    return <PublicSite onStart={(mode) => { setAuthMode(mode); setShowLogin(true); }} />;
  }
  if (error) return <div className="error-box" style={{ margin: 40 }}>Session error: {error}</div>;
  if (!me) return <div className="loading" style={{ margin: 40 }}>Loading PadiMi…</div>;
  if (onboard || businesses.length === 0) return <Onboarding token={token} onDone={() => { setOnboard(false); load(); }} />;
  return <Shell me={me} user={user} token={token} businesses={businesses} onLogout={onLogout} onRefresh={load} initialTenant={businesses[0].tenant_id} />;
}
