import React, { Suspense, useMemo, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars, Float, Html } from "@react-three/drei";
import * as THREE from "three";

const modules = [
  { name: "Business intelligence", tag: "01", detail: "See the whole business, clearly.", icon: "◉", tone: "green" },
  { name: "People & workforce", tag: "02", detail: "Human teams and AI employees, working together.", icon: "⌘", tone: "grey" },
  { name: "Customers & growth", tag: "03", detail: "Relationships, pipelines and opportunities.", icon: "↗", tone: "grey" },
  { name: "Finance & resources", tag: "04", detail: "Understand performance and control resources.", icon: "＄", tone: "grey" },
  { name: "Workflows & automation", tag: "05", detail: "Turn repeatable work into reliable systems.", icon: "⟲", tone: "grey" },
  { name: "Global business map", tag: "06", detail: "Connect places, branches, markets and ideas.", icon: "◎", tone: "green" },
];

function Globe() {
  const group = React.useRef();
  const wire = useMemo(() => new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.65, 3)), []);
  useFrame((_, delta) => { if (group.current) group.current.rotation.y += delta * 0.075; });
  return <group ref={group}>
    <Float speed={1.1} rotationIntensity={0.12} floatIntensity={0.18}>
      <mesh>
        <icosahedronGeometry args={[1.62, 5]} />
        <meshPhysicalMaterial color="#0b1710" roughness={0.48} metalness={0.22} transparent opacity={0.94} />
      </mesh>
      <lineSegments geometry={wire}>
        <lineBasicMaterial color="#5bff52" transparent opacity={0.32} />
      </lineSegments>
      <mesh>
        <icosahedronGeometry args={[1.68, 2]} />
        <meshBasicMaterial color="#39ff72" wireframe transparent opacity={0.09} />
      </mesh>
      {[0,1,2,3,4,5,6,7,8,9,10,11].map((n) => {
        const a = n * Math.PI * 2 / 12;
        const p = [Math.cos(a) * 1.72, Math.sin(a * 1.7) * 0.7, Math.sin(a) * 1.72];
        return <mesh key={n} position={p}><sphereGeometry args={[0.035, 12, 12]} /><meshBasicMaterial color={n % 3 === 0 ? "#b6ff00" : "#72ffab"} /></mesh>;
      })}
    </Float>
  </group>;
}

function SpatialScene() {
  return <Canvas camera={{ position: [0, 0, 5.5], fov: 42 }} dpr={[1, 1.6]}>
    <ambientLight intensity={0.55} />
    <pointLight position={[3, 2, 4]} intensity={2.2} color="#71ff8a" />
    <pointLight position={[-3, -2, -3]} intensity={1.2} color="#b6ff00" />
    <Suspense fallback={null}>
      <Stars radius={80} depth={35} count={1100} factor={2.1} saturation={0} fade speed={0.3} />
      <Globe />
      <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.22} />
    </Suspense>
  </Canvas>;
}

function Brand() {
  return <a className="brand" href="#home" aria-label="PadiMi home"><span className="brand-symbol">P</span><span>PadiMi</span></a>;
}

export default function SuperApp() {
  const [active, setActive] = useState("Overview");
  const [prompt, setPrompt] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = ["Overview", "Business", "Intelligence", "Workforce", "Global map"];
  const submit = (event) => { event.preventDefault(); if (prompt.trim()) { setActive("Business"); document.getElementById("platform")?.scrollIntoView({ behavior: "smooth" }); } };
  return <div className="super-app" id="home">
    <header className="topbar">
      <Brand />
      <nav className={menuOpen ? "topnav open" : "topnav"} aria-label="Main navigation">
        {nav.map(item => <button key={item} className={active === item ? "nav-link active" : "nav-link"} onClick={() => { setActive(item); setMenuOpen(false); if (item === "Global map") document.getElementById("global-map")?.scrollIntoView({ behavior: "smooth" }); else if (item === "Business" || item === "Intelligence" || item === "Workforce") document.getElementById("platform")?.scrollIntoView({ behavior: "smooth" }); else window.scrollTo({ top: 0, behavior: "smooth" }); }}>{item}</button>)}
      </nav>
      <div className="top-actions"><button className="sign-in" onClick={() => setActive("Sign in")}>Sign in</button><button className="get-started" onClick={() => document.getElementById("build")?.scrollIntoView({ behavior: "smooth" })}>Get started <span>↗</span></button></div>
      <button className="menu-toggle" aria-label="Toggle menu" onClick={() => setMenuOpen(v => !v)}>{menuOpen ? "×" : "☰"}</button>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse" /> THE BUSINESS OPERATING SYSTEM</div>
          <h1>Every part of your business.<br /><span>One connected intelligence.</span></h1>
          <p className="hero-lede">PadiMi brings your people, operations, customers, finances and AI workforce into one living system — built to understand your business and help it move forward.</p>
          <form className="build-prompt" id="build" onSubmit={submit}>
            <label htmlFor="business-prompt">START WITH YOUR AMBITION</label>
            <div className="prompt-field"><input id="business-prompt" value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Tell us what you want to build…" /><button type="submit" aria-label="Continue">↗</button></div>
            <div className="prompt-examples"><span>Try:</span><button type="button" onClick={() => setPrompt("Build my consulting practice")}>Consulting practice</button><i>·</i><button type="button" onClick={() => setPrompt("Set up my online store")}>Online store</button><i>·</i><button type="button" onClick={() => setPrompt("Organise my service team")}>Service team</button></div>
          </form>
          <div className="hero-proof"><span className="proof-mark">✳</span><span>One workspace. Connected by design.</span><span className="proof-line" /><span className="proof-muted">Human-led. AI-powered.</span></div>
        </div>
        <div className="hero-visual" aria-label="Interactive digital globe representing connected businesses">
          <div className="visual-orbit orbit-a" /><div className="visual-orbit orbit-b" />
          <div className="globe-wrap"><SpatialScene /></div>
          <div className="visual-label label-top"><span className="live-dot" /> LIVE BUSINESS INTELLIGENCE</div>
          <div className="visual-label label-bottom"><span className="label-icon">⌁</span><span><b>Connected by context</b><small>One view across your ecosystem</small></span></div>
          <div className="visual-coordinate">06° 27' N&nbsp; / &nbsp;03° 24' E</div>
        </div>
        <div className="hero-index"><span>01 / 04</span><span className="index-track"><i /></span><span>THE BIG PICTURE</span></div>
      </section>

      <section className="principle-strip">
        <span>BUILT AROUND YOUR BUSINESS</span><div><b>01</b> One connected system</div><div><b>02</b> Intelligence in context</div><div><b>03</b> Control stays with you</div>
      </section>

      <section className="platform-section" id="platform">
        <div className="section-heading"><div><div className="eyebrow">THE PADIMI PLATFORM</div><h2>Not another tool.<br /><span>Your operating foundation.</span></h2></div><p>Move beyond disconnected apps. Bring the moving parts of your organisation into a shared operating environment — with the right context, permissions and intelligence.</p></div>
        <div className="module-grid">{modules.map((m) => <article className="module-card" key={m.tag}><div className="module-top"><span>{m.tag} / 06</span><span className={m.tone === "green" ? "module-icon green" : "module-icon"}>{m.icon}</span></div><h3>{m.name}</h3><p>{m.detail}</p><a href="#global-map" onClick={() => setActive(m.name)}>Explore capability <span>↗</span></a></article>)}</div>
      </section>

      <section className="map-section" id="global-map">
        <div className="map-copy"><div className="eyebrow"><span className="pulse" /> SPATIAL INTELLIGENCE</div><h2>Your business has a place<br />in the <span>bigger picture.</span></h2><p>Explore a connected view of markets, branches, teams and opportunities. The Global Business Map brings geography and business intelligence together — from local operations to a worldwide ecosystem.</p><div className="map-tags"><span>GEOGRAPHY</span><span>BRANCH NETWORKS</span><span>MARKET SIGNALS</span><span>IDEA CONNECTIONS</span></div><button className="outline-action" onClick={() => setActive("Global map")}>Explore the global map <span>↗</span></button></div>
        <div className="map-visual"><div className="map-grid" /><div className="map-globe"><SpatialScene /></div><div className="map-callout callout-one"><span className="callout-dot" /> LAGOS <small>Regional hub</small></div><div className="map-callout callout-two"><span className="callout-dot" /> CONNECTED MARKETS <small>Explore relationships</small></div><div className="map-caption">GLOBAL BUSINESS INTELLIGENCE / XR-READY VIEW</div></div>
      </section>

      <section className="closing-section"><div className="eyebrow">A BETTER WAY TO OPERATE</div><h2>Build with clarity.<br /><span>Operate with intelligence.</span></h2><p>Start with the business you have. Shape the system you need. Let every part work together.</p><button className="get-started large" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => document.getElementById("business-prompt")?.focus(), 450); }}>Start building with PadiMi <span>↗</span></button></section>
    </main>
    <footer><Brand /><span>© 2026 PadiMi · A Witco Wavers company</span><span>ONE BUSINESS. ONE CONNECTED SYSTEM.</span></footer>
  </div>;
}