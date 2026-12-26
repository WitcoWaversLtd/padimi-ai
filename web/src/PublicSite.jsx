import React, { useEffect, useRef, useState } from "react";

const PROOF = [
  { n: "3", l: "pilot businesses" },
  { n: "5", l: "business models" },
  { n: "14", l: "workspace functions" },
  { n: "20", l: "product domains" },
];

const CONSTELLATION = [
  "Business Core", "Governance", "Intelligence Map", "Go-to-Market", "Idea-to-Business",
  "Ownership & Rights", "Financial", "Capital", "Communication", "Integrations",
  "AI Workforce", "Industry", "People", "Customers", "Projects", "Documents",
  "Analytics", "Security", "Marketplace", "Commerce",
];

const WORK_LANES = [
  ["Sales & Customers", "◆"], ["Products & Services", "▣"], ["Finance", "◈"], ["People & HR", "♙"],
  ["Inventory", "▤"], ["Marketing", "↗"], ["Projects", "✓"], ["Knowledge", "▧"],
  ["Reports", "▤"], ["AI Employees", "◇"], ["Integrations", "⇄"], ["Settings", "⚙"],
];

const TABS = [
  { id: "overview", label: "Overview", title: "One home for the whole business", lines: ["Live counts from this business only", "Business profile and objectives", "Plain-language starting guidance"] },
  { id: "customers", label: "Customers", title: "Every customer in context", lines: ["Customer records", "Engagement history", "Permission-based access"] },
  { id: "finance", label: "Finance", title: "Know where you stand", lines: ["Financial records", "Operational records", "No live accounts connected"] },
  { id: "agents", label: "AI Employees", title: "Delegate with confidence", lines: ["Tenant-scoped agents", "Human approval for sensitive work", "Every action explained"] },
];

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.12 });
    el.querySelectorAll("[data-reveal]").forEach((n) => io.observe(n));
    const onScroll = () => el.querySelectorAll("[data-parallax]").forEach((n) => {
      const r = n.getBoundingClientRect();
      const shift = (r.top + r.height / 2 - window.innerHeight / 2) * -0.04;
      n.style.setProperty("--py", `${shift.toFixed(1)}px`);
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, []);
  return ref;
}

function ParticleField() {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    let w = 0, h = 0, raf = 0, mx = 0, my = 0;
    const dots = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), s: Math.random() * 0.6 + 0.2 }));
    const resize = () => { const r = el.getBoundingClientRect(); w = el.width = r.width; h = el.height = r.height; };
    const onMove = (e) => { mx = (e.clientX / window.innerWidth - 0.5) * 2; my = (e.clientY / window.innerHeight - 0.5) * 2; };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const t = Date.now() * 0.0002;
      const pts = dots.map((d) => {
        const x = ((d.x + t * d.s + mx * 0.03) % 1) * w;
        const y = ((d.y + Math.sin(t + d.z * 6) * 0.03 + my * 0.03 + 1) % 1) * h;
        const depth = d.z;
        return { x, y, r: 0.6 + depth * 1.8, a: 0.12 + depth * 0.4 };
      });
      pts.forEach((p, i) => {
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j];
          const dx = p.x - q.x, dy = p.y - q.y;
          if (dx * dx + dy * dy < 12500) {
            ctx.strokeStyle = `rgba(57,255,20,${Math.min(p.a, q.a) * 0.16})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.fillStyle = `rgba(57,255,20,${p.a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      raf = requestAnimationFrame(draw);
    };
    resize(); draw();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); window.removeEventListener("pointermove", onMove); };
  }, []);
  return <canvas className="particle-field" ref={canvas} aria-hidden="true" />;
}

function HeroStage() {
  const stage = useRef(null);
  const onMove = (e) => {
    const el = stage.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", `${((e.clientY - r.top - r.height / 2) / r.height * -12).toFixed(1)}deg`);
    el.style.setProperty("--ry", `${((e.clientX - r.left - r.width / 2) / r.width * 14).toFixed(1)}deg`);
  };
  return (
    <div className="hero-stage" ref={stage} onPointerMove={onMove} onPointerLeave={() => { if (stage.current) { stage.current.style.setProperty("--rx", "0deg"); stage.current.style.setProperty("--ry", "0deg"); } }} aria-hidden="true">
      <ParticleField />
      <div className="stage-3d">
        <div className="stage-card sc1"><span className="sc-top">SALES</span><b>Pipeline</b><i>◆</i><div className="sc-bars"><span /><span /><span /></div></div>
        <div className="stage-card sc2"><span className="sc-top">FINANCE</span><b>Balance</b><i>◈</i><div className="sc-bars"><span /><span /></div></div>
        <div className="stage-card sc3"><span className="sc-top">AI EMPLOYEES</span><b>Delegated</b><i>◇</i><div className="sc-bars"><span /><span /><span /></div></div>
        <div className="stage-card sc4"><span className="sc-top">WORKFLOWS</span><b>Running</b><i>⟳</i><div className="sc-bars"><span /><span /></div></div>
        <div className="stage-core">PadiMi</div>
      </div>
    </div>
  );
}

const HUBS = [
  ["Sales", "Pipeline, customers, deals"], ["Service", "Support and retention"], ["Finance", "Records and reporting"],
  ["People", "Employees and roles"], ["Operations", "Inventory and projects"], ["Marketing", "Campaigns and growth"],
  ["AI Employees", "Supervised delegation"], ["Data", "Integrations and workflows"],
];

export default function PublicSite({ onStart }) {
  const root = useReveal();
  const heroVideo = useRef(null);
  useEffect(() => {
    const video = heroVideo.current;
    if (!video) return;
    const play = () => { video.play().catch(() => {}); };
    video.addEventListener("canplay", play);
    play();
    return () => video.removeEventListener("canplay", play);
  }, []);
  const [tab, setTab] = useState("overview");
  const [prompt, setPrompt] = useState("");
  const [menu, setMenu] = useState(false);
  const active = TABS.find((t) => t.id === tab);

  return (
    <div className="site" ref={root}>
      <header className="site-nav">
        <button className="site-brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <span className="site-glyph">⍴</span><span>PadiMi</span>
        </button>
        <button className="site-menu-btn" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? "✕" : "☰"}</button>
        <nav className={menu ? "site-links open" : "site-links"}>
          <a href="#platform" onClick={() => setMenu(false)}>Platform</a>
          <a href="#system" onClick={() => setMenu(false)}>System</a>
          <a href="#workspaces" onClick={() => setMenu(false)}>Workspaces</a>
          <a href="#ai" onClick={() => setMenu(false)}>AI</a>
          <a href="#pricing" onClick={() => setMenu(false)}>Pricing</a>
          <button className="site-ghost" onClick={() => onStart("login")}>Sign in</button>
          <button className="site-cta" onClick={() => onStart("register")}>Start free</button>
        </nav>
      </header>

      <main>
        <section className="site-hero">
          <div className="hero-video-wrap" data-reveal>
            <video ref={heroVideo} className="site-hero-video" autoPlay muted loop playsInline preload="metadata">
              <source src="/media/padimi-3d-system.mp4" type="video/mp4" />
            </video>
          </div>
          <div className="hero-content">
            <p className="site-eyebrow" data-reveal>UNIVERSAL BUSINESS OPERATING SYSTEM</p>
            <h1 data-reveal>Your whole business, one control.</h1>
            <p className="site-lede" data-reveal>Relationships, operations, finance, people, workflows and AI employees — in one coherent workspace that adapts to any business, not the other way around.</p>
            <div className="site-actions" data-reveal>
              <button className="site-cta big" onClick={() => onStart("register")}>Create your business <span>→</span></button>
              <button className="site-ghost big" onClick={() => onStart("login")}>Sign in</button>
            </div>
            <p className="site-caption" data-reveal>BUILD ONCE · CONFIGURE FOR MANY · INTEGRATE WITH EVERYTHING · AUTOMATE INTELLIGENTLY</p>
          </div>
        </section>

        <section className="site-proof" data-reveal>
          {PROOF.map((p) => <div key={p.l}><strong>{p.n}</strong><span>{p.l}</span></div>)}
        </section>

        <section className="site-section" id="platform">
          <div className="section-intro" data-reveal>
            <p className="site-eyebrow">THE PLATFORM</p>
            <h2>Tell us what you want to build.</h2>
            <p>Describe a goal in plain language. PadiMi turns it into a configured business workspace — no technical setup, no industry templates locked in stone.</p>
          </div>
          <div className="prompt-box" data-reveal>
            <div className="prompt-row"><span className="prompt-mark">⌘</span><input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. run a small consulting practice with 3 clients and simple invoicing" /></div>
            <div className="prompt-chips">
              {["launch an online store", "manage a service team", "track project costs", "connect my CRM"].map((c) => <button key={c} onClick={() => setPrompt(c)}>{c}</button>)}
            </div>
            <div className="prompt-foot"><span>Your answer becomes your onboarding brief.</span><button className="site-cta" onClick={() => onStart("register")}>Continue →</button></div>
          </div>
        </section>

        <section className="site-section" id="hub">
          <div className="section-intro" data-reveal><p className="site-eyebrow">THE PADIMI CUSTOMER PLATFORM</p><h2>Every function, one shared context.</h2><p>Hubs work together because they share the same business, permissions and audit — not because they were bolted together.</p></div>
          <div className="hub-grid" data-reveal data-parallax>{HUBS.map(([n, d], i) => <div className="hub" key={n} style={{ "--i": i }}><span className="hub-icon">{[ "◆", "◈", "◈", "♙", "▤", "↗", "◇", "⇄" ][i]}</span><h3>{n}</h3><p>{d}</p></div>)}</div>
          <div className="hub-note" data-reveal><span>For one founder</span><span>For a growing team</span><span>For a group of businesses</span></div>
        </section>

        <section className="site-section dark-band" id="system">
          <div className="section-intro" data-reveal>
            <p className="site-eyebrow">ONE SYSTEM · 20 DOMAINS</p>
            <h2>Every capability, one governed core.</h2>
            <p>Modules share identity, permissions, audit, workflows and integration. Nothing is a disconnected app.</p>
          </div>
          <div className="constellation" data-reveal data-parallax>
            {CONSTELLATION.map((c, i) => <span className="const-node" key={c} style={{ "--i": i }}>{c}</span>)}
          </div>
        </section>

        <section className="site-section" id="workspaces">
          <div className="section-intro" data-reveal>
            <p className="site-eyebrow">THE WORKSPACE</p>
            <h2>All your teams. One context.</h2>
            <p>Fourteen coherent business functions, each reading the same business — so a decision in sales is visible in finance and operations.</p>
          </div>
          <div className="lane-grid" data-reveal>
            {WORK_LANES.map(([l, icon]) => <div className="lane" key={l}><span>{icon}</span>{l}</div>)}
          </div>
          <div className="preview" data-reveal>
            <div className="preview-tabs">{TABS.map((t) => <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
            <div className="preview-body">
              <div className="preview-copy"><h3>{active.title}</h3>{active.lines.map((l) => <p key={l}>{l}</p>)}<button className="site-cta" onClick={() => onStart("register")}>Explore with a free account →</button></div>
              <div className="preview-mock">
                <div className="mock-bar"><span /><span /><span /><i>{active.label}</i></div>
                <div className="mock-grid">{[0, 1, 2, 3].map((n) => <div className="mock-cell" key={n}><small>{["Record", "Status", "Owner", "Updated"][n]}</small><b>{["—", "ready", "—", "—"][n]}</b></div>)}</div>
                <div className="mock-line" /><div className="mock-line short" />
              </div>
            </div>
          </div>
        </section>

        <section className="site-section dark-band" id="ai">
          <div className="ai-layout">
            <div className="section-intro" data-reveal>
              <p className="site-eyebrow">AUTONOMOUS AI WORKFORCE</p>
              <h2>AI employees that know your business.</h2>
              <p>They understand your configured structure, read only what they are allowed to read, coordinate with each other, and ask a human before sensitive actions.</p>
              <div className="ai-points">
                <span>L1 · Read & explain</span><span>L2 · Approved routines</span><span>L3 · Human approval</span><span>L4 · Restricted</span>
              </div>
              <button className="site-cta big" onClick={() => onStart("register")}>Meet your AI team →</button>
            </div>
            <div className="ai-visual" data-reveal>
              <div className="ai-ring r1" /><div className="ai-ring r2" /><div className="ai-ring r3" />
              <div className="ai-center">AI</div>
              <span className="ai-node n1">Research</span><span className="ai-node n2">Finance</span><span className="ai-node n3">Support</span><span className="ai-node n4">Ops</span>
            </div>
          </div>
        </section>

        <section className="site-section" id="industries">
          <div className="section-intro" data-reveal><p className="site-eyebrow">INDUSTRIES</p><h2>Configured, not rebuilt.</h2><p>The same core, adapted to how you work.</p></div>
          <div className="industry-row" data-reveal>{["Service", "Retail & e-commerce", "Consulting", "Manufacturing", "Technology"].map((i) => <span key={i}>{i}</span>)}</div>
        </section>

        <section className="site-section" id="pricing">
          <div className="section-intro" data-reveal><p className="site-eyebrow">PLANS</p><h2>Start small. Grow without rebuilding.</h2><p>Commercial pricing is being finalised. Local development accounts are free and no payment is taken.</p></div>
          <div className="plan-grid" data-reveal>
            {[["Starter", "One business · core workspace · AI assistant"], ["Growth", "Multiple businesses · integrations · workflows"], ["Enterprise", "Governance · audit · dedicated controls"]].map(([n, d]) => <div className="plan" key={n}><h3>{n}</h3><p>{d}</p><button className="site-ghost" onClick={() => onStart("register")}>Choose {n}</button></div>)}
          </div>
        </section>

        <section className="site-final" data-reveal>
          <p className="site-eyebrow">READY WHEN YOU ARE</p>
          <h2>Build the business you actually want to run.</h2>
          <button className="site-cta big" onClick={() => onStart("register")}>Create your business →</button>
        </section>
      </main>
      <footer className="site-footer">
        <span className="site-brand"><span className="site-glyph">⍴</span>PadiMi</span>
        <span>© Witco Wavers Ltd · Proprietary Business Operating System</span>
      </footer>
    </div>
  );
}
