import React, { createContext, useContext, useEffect, useState } from "react";
import PublicSite from "./PublicSite.jsx";
import BusinessUniverse from "./BusinessUniverse.jsx";

const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);

const ROUTE_PATHS = {
  landing: "/",
  adminLanding: "/admin",
  workspace: "/workspace",
  assistant: "/assistant",
  admin: "/admin",
};

function useRoute() {
  const { pathname } = window.location;
  const setPathname = (path) => {
    if (pathname !== path) window.history.pushState({}, "", path);
  };
  return { pathname, setPathname };
}

const WORKSPACE_AREAS = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "universe", label: "My Business Universe", icon: "🌐" },
  { id: "explore", label: "Global Explore", icon: "🔍" },
  { id: "entity", label: "Entity Model", icon: "🧬" },
  { id: "relations", label: "Relationship Graph", icon: "🕸" },
  { id: "sales", label: "Sales and CRM", icon: "◆" },
  { id: "products", label: "Products & Services", icon: "▣" },
  { id: "finance", label: "Finance", icon: "◈" },
  { id: "employees", label: "People and HR", icon: "♙" },
  { id: "inventory", label: "Operations", icon: "▤" },
  { id: "marketing", label: "Universal GTM", icon: "↗" },
  { id: "projects", label: "Projects", icon: "✓" },
  { id: "documents", label: "Documents and Knowledge", icon: "▧" },
  { id: "reports", label: "Reports and Analytics", icon: "▤" },
  { id: "ai-employees", label: "AI Workforce", icon: "◇" },
  { id: "bi", label: "Business Intelligence", icon: "◐" },
  { id: "integrations", label: "Communications", icon: "⇄" },
  { id: "settings", label: "Business Settings", icon: "⚙" },
];

const ADMIN_NAV = [
  { id: "admin-dashboard", label: "Platform Overview", icon: "▦" },
  { id: "admin-organisations", label: "Organisations", icon: "▤" },
  { id: "admin-subscriptions", label: "Subscriptions & Billing", icon: "◈" },
  { id: "admin-users", label: "Platform Users", icon: "♙" },
  { id: "admin-logs", label: "Admin Operations", icon: "☷" },
];

function useApi(path, deps = [], explicitSession = null) {
  const contextSession = useSession();
  const s = contextSession || explicitSession;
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

function Brand({ small, variant = "business" }) {
  return (
    <div className={small ? "brand small" : "brand"}>
      <div className="brand-mark"><span className="brand-glyph">⍴</span></div>
      <div><div className="brand-name">PadiMi</div><div className="brand-sub">{variant === "admin" ? "Platform Governance Console" : "Business Operating System"}</div></div>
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
      <div className="card-value">{value ?? "n/a"}</div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
  );
}

function OperationalKPIs({ kpis }) {
  return (
    <div className="operational-kpi-strip">
      {kpis.map((k) => (
        <div key={k.id} className="operational-kpi" onClick={() => window.open(k.link || "#", "_blank")}>
          <span className="operational-kpi-icon">{k.icon}</span>
          <div>
            <div className="operational-kpi-label">{k.label}</div>
            <div className="operational-kpi-value">{k.value}</div>
            <div className="operational-kpi-sub">{k.sub || ""}</div>
          </div>
        </div>
      ))}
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
              {columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : (c.tone ? <span className={tone(r[c.key])}>{String(r[c.key] ?? "n/a")}</span> : (r[c.key] ?? "n/a"))}</td>)}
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

function AdminLanding({ onEnter }) {
  return (
    <div className="admin-landing">
      <header className="admin-landing-nav">
        <Brand small variant="admin" />
        <span className="admin-landing-tag">RESTRICTED PLATFORM ACCESS</span>
        <button className="admin-landing-enter" onClick={onEnter}>Enter Admin Centre →</button>
      </header>
      <main className="admin-landing-main">
        <div className="admin-landing-intro">
          <div className="admin-landing-index">PLATFORM CONSOLE / 01</div>
          <h1>Govern the PadiMi ecosystem.</h1>
          <p>A separate control surface for authorised platform administrators. Business operations stay inside tenant workspaces; platform authority stays here.</p>
          <div className="admin-landing-actions">
            <button className="admin-landing-primary" onClick={onEnter}>Administrator access →</button>
            <span className="admin-landing-note">Server enforced · Audited sessions</span>
          </div>
        </div>

        <div className="admin-bento">
          <article className="admin-bento-hero">
            <div className="admin-bento-top"><span className="mono">01 / REGISTRY</span><span className="mono">SCOPE · GLOBAL</span></div>
            <div className="admin-bento-hero-title">Global organisation registry</div>
            <p>Every business registered on PadiMi, with tenant status and platform oversight in one authoritative view.</p>
            <div className="admin-bento-ledger" aria-hidden="true">
              <div><span>TENANT</span><span>STATUS</span><span>CONTROL</span></div>
              <div><span>Organisations</span><span>Active / Suspended</span><span>Platform</span></div>
              <div><span>Subscriptions</span><span>Plan &amp; seats</span><span>Platform</span></div>
            </div>
            <div className="admin-bento-foot"><span>CONTROL / SERVER ENFORCED</span><span>NO CROSS TENANT BYPASS</span></div>
          </article>

          <article className="admin-bento-panel">
            <div className="admin-bento-top"><span className="mono">02 / IDENTITY</span></div>
            <div className="admin-bento-num" aria-hidden="true">02</div>
            <h2>Platform identity &amp; privileges</h2>
            <p>Explicit administrator authority. Business administration never escalates into platform control.</p>
            <div className="admin-bento-foot"><span>ROLE / PLATFORM_ADMIN</span></div>
          </article>

          <article className="admin-bento-panel">
            <div className="admin-bento-top"><span className="mono">03 / ASSURANCE</span></div>
            <div className="admin-bento-num" aria-hidden="true">03</div>
            <h2>Security &amp; audit oversight</h2>
            <p>A reviewable record of administrative operations, actor, scope and outcome across the ecosystem.</p>
            <div className="admin-bento-foot"><span>LOG / APPEND ONLY</span></div>
          </article>

          <article className="admin-bento-panel admin-bento-wide">
            <div className="admin-bento-top"><span className="mono">04 / OPERATIONS</span><span className="mono">SYSTEM RELIABILITY</span></div>
            <h2>Shared infrastructure monitoring</h2>
            <p>One shared API, one identity service, one database. Monitor platform health, commercial state and operational signals without duplicating business logic.</p>
            <div className="admin-bento-foot"><span>API / :4000</span><span>BRIDGE / :8765</span><span>SHARED BACKEND</span></div>
          </article>
        </div>

        <div className="admin-landing-status">
          <span><i className="status-dot ok" />PLATFORM AUTHORISATION</span>
          <span><i className="status-dot ok" />TENANT ISOLATION</span>
          <span><i className="status-dot ok" />AUDITED ADMINISTRATION</span>
        </div>
      </main>
      <footer className="admin-landing-foot">PADI MI ADMIN CENTRE · PLATFORM GOVERNANCE CONSOLE · SEPARATE FROM BUSINESS WORKSPACES</footer>
    </div>
  );
}

function AuthScreen({ mode, variant = "business", onMode, onAuth, onBack }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const adminMode = variant === "admin";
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
  if (adminMode) {
    return (
      <div className="login-page login-admin">
        <div className="admin-login-rail">
          <Brand small variant="admin" />
          <div className="admin-login-rail-body">
            <div className="eyebrow">ECOSYSTEM CONTROL // RESTRICTED ACCESS</div>
            <h1>Govern the PadiMi platform.</h1>
            <p>Global organisations, platform identity, subscriptions, security posture and audited administrative operations.</p>
            <div className="admin-login-indicators">
              <span><i className="status-dot ok" />PLATFORM AUTHORISATION</span>
              <span><i className="status-dot ok" />SESSION AUDITING</span>
              <span><i className="status-dot ok" />TENANT ISOLATION</span>
            </div>
          </div>
          <div className="admin-login-rail-foot">PADI MI ADMIN CENTRE · PLATFORM ADMINISTRATORS ONLY</div>
        </div>
        <div className="admin-login-panel">
          <div className="admin-login-panel-inner">
            <div className="admin-login-mobile-brand"><Brand small variant="admin" /></div>
            <div className="eyebrow">PLATFORM AUTHENTICATION</div>
            <h2>Administrator access</h2>
            <p className="section-help">Authorised platform administrators only. Business accounts cannot access this console. Every access and administrative action is recorded.</p>
            <form onSubmit={submit}>
              <label>Administrator username<input autoFocus value={username} onChange={(e) => setUsername(e.target.value)} /></label>
              <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
              <button type="submit" disabled={busy}>{busy ? "Verifying access…" : "Enter Admin Centre"}</button>
            </form>
            {error && <div className="error-box">{error}</div>}
            <div className="admin-login-notice">SERVER ENFORCED · NO BUSINESS PRIVILEGE ESCALATION</div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="login-page login-business">
      <div className="login-card business-login-card">
        <div className="business-login-brand"><Brand small /></div>
        <div className="business-login-card-head">
          <h1>{mode === "register" ? "Create your account" : "Welcome back"}</h1>
          <p className="section-help">{mode === "register" ? "Start with your name and email. You will set up your business next." : "Sign in to open your business workspace."}</p>
        </div>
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

function BusinessCommandHome({ businesses, onOpen, onCreate, onAssistant, operationalKPIs }) {
  return (
    <div className="business-command-home">
      <div className="business-hero">
        <div>
          <div className="eyebrow">BUSINESS COMMAND CENTRE</div>
          <h2>Everything you need to run your business.</h2>
          <p>Operate sales, finance, people, projects and AI assisted workflows inside your own isolated business space.</p>
        </div>
        <button className="business-hero-ai" onClick={onAssistant}>◇ Ask your AI business assistant</button>
      </div>
      <div className="business-kpi-strip">
        <div className="business-kpi"><span>BUSINESSES</span><strong>{businesses?.length || 0}</strong><em>Active workspaces</em></div>
        <div className="business-kpi"><span>SCOPE</span><strong>Tenant</strong><em>Isolated by backend</em></div>
        <div className="business-kpi"><span>ASSISTANT</span><strong>Ready</strong><em>Business context</em></div>
      </div>
      {operationalKPIs && <OperationalKPIs kpis={operationalKPIs} />}
      <MyBusinesses businesses={businesses} onOpen={onOpen} onCreate={onCreate} />
    </div>
  );
}

function MyBusinesses({ businesses, onOpen, onCreate }) {
  return (
    <>
      <Notice label="Your businesses" text="Each business has its own data, people, settings and AI employees. Switching business changes only your context, never another business's data." />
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

function WorkspaceOverview({ summary, onNavigate }) {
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
      <Section title="Spatial Business Overview" help="The Business Universe: an interactive 3D globe of this business's locations. Enter the full spatial environment from the My Business Universe area.">
        <BusinessUniverse token={summary?.token} tenantId={summary?.tenant?.tenant_id} />
      </Section>
      <Section title="AI recommendations for your products" help={summary?.profile?.recommendation || "Configure your business profile so the assistant can tailor product recommendations."}>
        <div className="note">{summary?.profile?.industry ? `Configured for ${summary.profile.industry}. ` : ""}{summary?.profile?.description || "No product description recorded yet."} {summary?.profile?.objectives && <>Objectives: {summary.profile.objectives}</>}</div>
        <button className="link-btn" onClick={() => onNavigate("products")}>Open Products &amp; Services →</button>
      </Section>
      <Section title="Team" help="Employees and roles belong to this business only.">
        <div className="note">{c.employees || 0} team member(s) recorded in this business.</div>
        <button className="link-btn" onClick={() => onNavigate("employees")}>Open Employees &amp; HR →</button>
      </Section>
      <Section title="AI insights" help="Insights come from this business's configuration, agents and audit trail.">
        <div className="note">{c.agents || 0} AI employee(s), {c.workflows || 0} workflow execution(s) and {c.audit || 0} audit event(s) in this business.</div>
        <button className="link-btn" onClick={() => onNavigate("bi")}>Open Business Intelligence →</button>
      </Section>
      <Section title="Reports" help="Reports read financial and operational records from this business only.">
        <div className="note">{c.financial || 0} financial record(s) and {c.operational || 0} operational record(s) available.</div>
        <button className="link-btn" onClick={() => onNavigate("reports")}>Open Reports &amp; Analytics →</button>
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

function GlobalExploreView() {
  const tenants = useApi("/api/tenants", []);
  const branches = useApi("/api/geo/branches", []);
  const [q, setQ] = useState("");
  const list = (tenants.data || []).filter((t) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (t.name || "").toLowerCase().includes(s) || (t.industry || "").toLowerCase().includes(s);
  });
  const rows = list.map((t) => ({
    ...t,
    country: ((branches.data || []).filter((b) => b.tenant_id === t.tenant_id && b.country)).map((b) => b.country).filter((c, i, a) => a.indexOf(c) === i).join(", ") || "—",
    branches: (branches.data || []).filter((b) => b.tenant_id === t.tenant_id).length
  }));
  return (
    <Section title="Global Explore" help="Discover accessible businesses and their geographic presence.">
      <div className="form" style={{ marginBottom: 16 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or industry" />
      </div>
      <Table columns={[{ key: "name", label: "Business" }, { key: "industry", label: "Industry" }, { key: "status", label: "Status", tone: true }, { key: "country", label: "Countries" }, { key: "branches", label: "Branches" }]} rows={rows} empty="No accessible businesses found." />
    </Section>
  );
}

function EntityModelView() {
  const tenants = useApi("/api/tenants", []);
  const branches = useApi("/api/geo/branches", []);
  const regions = useApi("/api/geo/regions", []);
  const counts = [
    { id: "tenants", label: "Businesses", value: (tenants.data || []).length, source: "tenants table via /api/tenants" },
    { id: "branches", label: "Branches", value: (branches.data || []).length, source: "branches table via /api/geo/branches" },
    { id: "regions", label: "Regions", value: (regions.data || []).length, source: "regions table via /api/geo/regions" }
  ];
  return (
    <Section title="Entity Model" help="The universal business entity model across accessible data.">
      <div className="grid">
        {counts.map((c) => (
          <div key={c.id} className="card">
            <div className="card-label">{c.label}</div>
            <div className="card-value">{c.value}</div>
            <div className="card-sub">{c.source}</div>
          </div>
        ))}
      </div>
      <div className="note">Access is enforced by the backend: only entities visible to the signed-in user are returned.</div>
    </Section>
  );
}

function RelationshipGraphView() {
  const branches = useApi("/api/geo/branches", []);
  const regions = useApi("/api/geo/regions", []);
  const [sel, setSel] = useState(null);
  const nodes = [
    ...(regions.data || []).map((r) => ({ id: r.region_id, label: r.region_name, type: "region" })),
    ...(branches.data || []).map((b) => ({ id: b.branch_id, label: b.branch_name, type: "branch" }))
  ];
  const edges = [];
  (regions.data || []).forEach((r) => {
    (branches.data || []).filter((b) => b.country === r.country).forEach((b) => {
      edges.push({ from: r.region_id, to: b.branch_id, label: `${r.region_name} → ${b.branch_name}` });
    });
  });
  return (
    <Section title="Relationship Graph" help="Connections between regions and branches. Click a node for details.">
      {(!nodes || nodes.length === 0) && <div className="empty">No geographic records yet.</div>}
      {nodes.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <svg viewBox={`0 0 ${nodes.length * 160} 80`} style={{ width: "100%", minWidth: 320 }}>
            {edges.map((e, i) => {
              const fi = nodes.findIndex((n) => n.id === e.from);
              const ti = nodes.findIndex((n) => n.id === e.to);
              if (fi < 0 || ti < 0) return null;
              return <line key={i} x1={fi * 160 + 10} y1={40} x2={ti * 160 + 10} y2={40} stroke="#39ff14" strokeOpacity={0.5} />;
            })}
            {nodes.map((n, i) => (
              <g key={n.id} transform={`translate(${i * 160}, 40)`} onClick={() => setSel(n)} style={{ cursor: "pointer" }}>
                <circle r={sel && sel.id === n.id ? 14 : 12} fill="#39ff14" opacity={0.8} />
                <text y={26} textAnchor="middle" fill="#ffffff" fontSize="10">{n.label}</text>
              </g>
            ))}
          </svg>
        </div>
      )}
      {sel && <div className="note">Selected: {sel.label} ({sel.type})</div>}
    </Section>
  );
}

function AreaView({ area, summary, onNavigate }) {
  const s = useSession();
  const tenantId = s.tenantId;
  const resources = useApi("/api/records", [tenantId]);
  const integrations = useApi("/api/integrations", [tenantId]);
  const agents = useApi("/api/agents", [tenantId]);
  const audit = useApi("/api/audit", [tenantId]);
  const detail = useApi(tenantId ? `/api/tenants/${tenantId}` : "/api/health", [tenantId]);

  if (area === "overview") return <WorkspaceOverview summary={summary?.data} onNavigate={onNavigate} />;
  if (area === "universe") return (
    <>
      <Notice label={summary?.data?.tenant?.name || "Business"} text="The Business Universe is a 3D spatial environment of this business's locations." />
      <Section title="My Business Universe" help="Interactive 3D globe of branches and regions for this business.">
        <BusinessUniverse token={s.token} tenantId={s.tenantId} />
      </Section>
    </>
  );
  if (area === "explore") return <GlobalExploreView />;
  if (area === "entity") return <EntityModelView />;
  if (area === "relations") return <RelationshipGraphView />;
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

function AdminCommandOverview({ tenants, subs, users, logs, tenant, setTenant, act, msg }) {
  const overview = useApi("/api/overview", []);
  const health = useApi("/api/health", []);
  const counts = overview.data?.counts || {};
  return (
    <div className="admin-command-overview">
      <div className="admin-status-ribbon">
        <div className="admin-status-item"><span>PLATFORM STATUS</span><strong className="tone-ok">{health.data?.status === "ok" ? "OPERATIONAL" : "CHECKING"}</strong></div>
        <div className="admin-status-item"><span>ORGANISATIONS</span><strong>{tenants.data?.length ?? counts.tenants ?? "—"}</strong></div>
        <div className="admin-status-item"><span>PLATFORM USERS</span><strong>{users.data?.length ?? "—"}</strong></div>
        <div className="admin-status-item"><span>SUBSCRIPTIONS</span><strong>{subs.data?.length ?? "—"}</strong></div>
        <div className="admin-status-item"><span>AUDIT RECORDS</span><strong>{logs.data?.length ?? "—"}</strong></div>
      </div>
      <div className="admin-control-grid">
        <Notice label="Platform governance" text="Global ecosystem control. Platform privileges are explicit, server-enforced and audited; they do not grant silent access to tenant-scoped management." />
        <div className="admin-posture">
          <div className="eyebrow">SECURITY &amp; GOVERNANCE POSTURE</div>
          <ul>
            <li><span className="status-dot ok" />Tenant isolation enforced on shared API</li>
            <li><span className="status-dot ok" />Platform-admin permissions server-side only</li>
            <li><span className="status-dot ok" />Administrative operations logged</li>
            <li><span className="status-dot bad" />Demo credentials: rotate before exposure (R-004)</li>
          </ul>
        </div>
      </div>
      <Section title="Global organisation registry" help="All businesses registered on PadiMi. Inspect or change tenant status; tenant-scoped management requires explicit membership.">
        <Table columns={[{ key: "tenant_id", label: "ID" }, { key: "name", label: "Business" }, { key: "industry", label: "Industry" }, { key: "status", label: "Status", tone: true }, { key: "a", label: "Inspect", render: (r) => <button className="mini" onClick={() => setTenant(r.tenant_id)}>Open</button> }]} rows={tenants.data} />
        {tenant && <div className="action-row"><span className="mono">{tenant}</span><button className="mini" onClick={() => act("/api/admin/organisations/status", { tenant_id: tenant, status: "suspended" })}>Suspend</button><button className="mini" onClick={() => act("/api/admin/organisations/status", { tenant_id: tenant, status: "active" })}>Activate</button></div>}
        {msg && <div className="note">{msg}</div>}
      </Section>
      <Section title="Recent platform activity" help="Latest administrative operations across the PadiMi ecosystem.">
        <Table columns={[{ key: "occurred_at", label: "When", render: (r) => (r.occurred_at || "").slice(0, 19) }, { key: "actor_name", label: "Actor" }, { key: "scope", label: "Scope" }, { key: "operation", label: "Operation" }, { key: "result", label: "Result", tone: true }]} rows={(logs.data || []).slice(0, 8)} />
      </Section>
    </div>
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
  return <AdminCommandOverview tenants={tenants} subs={subs} users={users} logs={logs} tenant={tenant} setTenant={setTenant} act={act} msg={msg} />;
}

function Shell({ mode = "business", me, user, token, businesses, onLogout, onRefresh, initialTenant }) {
  const adminMode = mode === "admin";
  const [tenantId, setTenantId] = useState(initialTenant || "");
  const [surface, setSurface] = useState(adminMode ? "admin" : businesses.length ? "workspace" : "my-businesses");
  const [area, setArea] = useState("overview");
  const [view, setView] = useState("admin-dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("padimi-theme") || "dark");
  const summary = useApi(!adminMode && tenantId ? `/api/businesses/${tenantId}/summary` : "/api/health", [tenantId, adminMode], { token, tenantId, user });
  const operational = useApi("/api/overview", [], { token, tenantId, user });
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("padimi-theme", theme); }, [theme]);
  const selected = businesses.find((b) => b.tenant_id === tenantId);
  const isPlatform = me.platform_admin;
  const operationalKPIs = operational.data?.counts ? [
    { id: "workflows", label: "Workflows", value: `${operational.data.counts.workflows || 0}`, sub: "Active executions", icon: "♲", link: "/reports" },
    { id: "agents", label: "AI Employees", value: `${operational.data.counts.agents || 0}`, sub: "Tenant-scoped agents", icon: "◇", link: "/ai-employees" },
    { id: "integrations", label: "Integrations", value: `${operational.data.counts.connectors || 0}`, sub: "Connected systems", icon: "⇄", link: "/integrations" },
    { id: "audit", label: "Audit Events", value: `${operational.data.counts.audit || 0}`, sub: "Recorded events", icon: "☷", link: "/admin/logs" },
  ] : [];

  return (
    <SessionContext.Provider value={{ token, tenantId, user }}>
      <div className={`app ${adminMode ? "admin-centre" : "business-workspace"}`}>
        <aside className="sidebar">
          <Brand variant={adminMode ? "admin" : "business"} />
          <div className="identity-switch">
            <span className="role-label">SIGNED IN AS</span>
            <div className="identity-name">{user?.display_name}</div>
            <div className="identity-role">{adminMode ? "Platform Administrator" : businesses.map((b) => `${b.name}: ${b.role?.replace("_", " ")}`).join(" · ")}</div>
            <button className="switch-btn" onClick={onLogout}>Switch account / Sign out</button>
          </div>
          {!adminMode && businesses.length > 1 && (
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
            {adminMode ? (
              <div className="nav-group">
                <div className="nav-group-label">PLATFORM ADMINISTRATION</div>
                {ADMIN_NAV.map((n) => <button key={n.id} className={`nav-item ${view === n.id ? "active" : ""}`} onClick={() => setView(n.id)}><span className="nav-icon">{n.icon}</span>{n.label}</button>)}
              </div>
            ) : (
              <>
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
              </>
            )}
          </nav>
          <div className="sidebar-foot"><span className={`status-dot ${me ? "ok" : "bad"}`} />{adminMode ? "Platform scope" : `${businesses.length} business(es)`}<div className="sidebar-sub">Permissions enforced on backend</div></div>
        </aside>
        <main className="main">
          {adminMode && (
            <div className="admin-phone-header">
              <Brand small variant="admin" />
              <button className="admin-phone-logout" onClick={onLogout}>Sign out</button>
            </div>
          )}
          {adminMode ? (
            <div className="admin-control-strip">
              <span>◈ PADI MI ECOSYSTEM CONTROL</span>
              <span>SCOPE: PLATFORM-WIDE</span>
              <span className="status-dot ok" />AUTHORISED SESSION
              <span className="admin-op-metrics">
                {operational.data?.counts && [
                  { key: "tenants", label: "Tenants", value: `${operational.data.counts.tenants || 0}` },
                  { key: "users", label: "Users", value: `${operational.data.counts.users || 0}` },
                  { key: "subs", label: "Subs", value: `${operational.data.counts.subs || 0}` },
                  { key: "logs", label: "Logs", value: `${operational.data.counts.audit || 0}` },
                ].map((m) => <span key={m.key} className="admin-op-metric">{m.label}: {m.value}</span>)}
              </span>
            </div>
          ) : (
            <div className="business-context-strip"><span>{selected?.name || "Your businesses"}</span><button className="mini" onClick={() => setSurface("assistant")}>◇ AI Assistant</button></div>
          )}
          <header className="topbar">
            <div>
              <div className="crumb">{adminMode ? `PadiMi / Admin Centre / ${ADMIN_NAV.find((n) => n.id === view)?.label || "Platform Overview"}` : `PadiMi / ${selected?.name || "My Businesses"} / ${surface === "workspace" ? (WORKSPACE_AREAS.find((a) => a.id === area)?.label || "Overview") : surface}`}</div>
              <h1>{adminMode ? (ADMIN_NAV.find((n) => n.id === view)?.label || "Platform Overview") : surface === "workspace" ? (WORKSPACE_AREAS.find((a) => a.id === area)?.label || "Overview") : surface === "assistant" ? "AI Assistant" : "My Businesses"}</h1>
            </div>
            <div className="topbadge">{adminMode ? "PLATFORM ADMIN" : isPlatform ? "PLATFORM MEMBER" : "BUSINESS USER"}</div>
          </header>
          <div className="content">
            {adminMode && <AdminViews view={view} />}
            {!adminMode && surface === "my-businesses" && <BusinessCommandHome businesses={businesses} operationalKPIs={operationalKPIs} onOpen={(id) => { setTenantId(id); setSurface("workspace"); setArea("overview"); }} onCreate={async () => { const r = await apiFetch("/api/businesses", "POST", { name: "New Business", industry: "" }); if (r.ok) { onRefresh(); setTenantId(r.body.tenant_id); setSurface("workspace"); } }} onAssistant={() => setSurface("assistant")} />}
            {!adminMode && surface === "workspace" && (!tenantId ? <div className="empty">Open a business from My Businesses first.</div> : <AreaView area={area} summary={summary} onNavigate={setArea} />)}
            {!adminMode && surface === "assistant" && (!tenantId ? <div className="empty">Open a business first so the assistant knows your context.</div> : <Assistant tenantId={tenantId} token={token} user={user} />)}
          </div>
          {adminMode && (
            <nav className="admin-phone-tabs">
              {ADMIN_NAV.map((n) => (
                <button key={n.id} className={`admin-phone-tab ${view === n.id ? "active" : ""}`} onClick={() => setView(n.id)}>
                  <span className="nav-icon">{n.icon}</span>
                  <span>{n.label.split(" ")[0]}</span>
                </button>
              ))}
            </nav>
          )}
        </main>
      </div>
    </SessionContext.Provider>
  );
}

export default function App({ mode = "business" }) {
  const adminMode = mode === "admin";
  const [theme, setTheme] = useState(() => localStorage.getItem("padimi-theme") || "dark");
  const [token, setToken] = useState(() => localStorage.getItem("padimi-token") || "");
  const [user, setUser] = useState(null);
  const [me, setMe] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [authMode, setAuthMode] = useState("login");
  const [adminLanding, setAdminLanding] = useState(true);
  const { pathname, setPathname } = useRoute();
  useEffect(() => {
    setPathname(ROUTE_PATHS.adminLanding[adminLanding ? "admin" : "landing"]);
  }, [adminLanding, pathname]);
  useEffect(() => {
    const handlePop = () => {
      setAdminLanding(pathname === ROUTE_PATHS.admin);
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, [pathname]);
  const [phoneViewport, setPhoneViewport] = useState(() => typeof window !== "undefined" && Boolean(window.matchMedia?.("(max-width: 760px)").matches));
  const [showLogin, setShowLogin] = useState(false);
  const [onboard, setOnboard] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("padimi-theme", theme); }, [theme]);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setPhoneViewport(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const load = () => {
    if (!token) return;
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json().then((b) => (r.ok ? b : Promise.reject(new Error(b.error)))))
      .then((d) => { setMe(d); if (d.user) setUser(d.user); setError(null); return fetch("/api/businesses", { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()); })
      .then((b) => { if (Array.isArray(b)) setBusinesses(b); })
      .catch((e) => {
        if (e.message === "authentication_required") {
          localStorage.removeItem("padimi-token");
          localStorage.removeItem("padimi-last-activity");
          setToken("");
          setUser(null);
          setMe(null);
          setBusinesses([]);
          return;
        }
        setError(e.message);
      });
  };
  useEffect(load, [token]);

  const onAuth = (newToken, newUser) => {
    localStorage.setItem("padimi-token", newToken);
    localStorage.setItem("padimi-last-activity", String(Date.now()));
    setToken(newToken); setUser(newUser); setShowLogin(false);
  };
  const onLogout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${token}` } }); } catch {}
    localStorage.removeItem("padimi-token");
    localStorage.removeItem("padimi-last-activity");
    setToken(""); setUser(null); setMe(null); setBusinesses([]);
    if (adminMode) setAdminLanding(true);
  };

  useEffect(() => {
    if (!token) return;
    const ACTIVITY_KEY = "padimi-last-activity";
    const IDLE_MS = 15 * 60 * 1000;
    const touch = () => localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
    if (!localStorage.getItem(ACTIVITY_KEY)) touch();
    const events = ["pointerdown", "keydown", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const timer = window.setInterval(() => {
      const last = Number(localStorage.getItem(ACTIVITY_KEY) || Date.now());
      if (Date.now() - last >= IDLE_MS) onLogout();
    }, 15 * 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch));
      window.clearInterval(timer);
    };
  }, [token, adminMode]);

  if (!token) {
    if (adminMode && adminLanding && !phoneViewport) return <AdminLanding onEnter={() => setAdminLanding(false)} />;
    if (adminMode || showLogin || authMode === "register") return <AuthScreen mode={adminMode ? "login" : authMode} variant={adminMode ? "admin" : "business"} onMode={setAuthMode} onAuth={onAuth} onBack={() => { adminMode ? setAdminLanding(true) : (setShowLogin(false), setAuthMode("login")); }} />;
    return <PublicSite onStart={(nextMode) => { setAuthMode(nextMode); setShowLogin(true); }} />;
  }
  if (error) return <div className={`${adminMode ? "admin" : "business"}-session-error error-box`} style={{ margin: 40 }}>Session error: {error}</div>;
  if (!me) return <div className={`${adminMode ? "admin" : "business"}-session-loading loading`} style={{ margin: 40 }}>Loading PadiMi…</div>;
  if (adminMode) {
    if (!me.platform_admin) return <div className="error-box" style={{ margin: 40 }}>PadiMi Admin Centre requires explicit platform-administrator authorisation. Business administrators cannot access this application.</div>;
    return <Shell mode="admin" me={me} user={user} token={token} businesses={businesses} onLogout={onLogout} onRefresh={load} initialTenant="" />;
  }
  if (onboard || businesses.length === 0) return <Onboarding token={token} onDone={() => { setOnboard(false); load(); }} />;
  return <Shell mode="business" me={me} user={user} token={token} businesses={businesses} onLogout={onLogout} onRefresh={load} initialTenant={businesses[0].tenant_id} />;
}
