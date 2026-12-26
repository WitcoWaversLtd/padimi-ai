import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useRef, useEffect, useState } from "react";
import { Vector3 } from "three";

const NEON = "#39ff14";
const METAL = "#A7A9AC";

const REDUCED = typeof window !== "undefined" && window.matchMedia
  ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
  : false;

const ENV_POSITIONS = [
  new Vector3(2.3, 2.3, 0),
  new Vector3(-2.3, 2.3, 0),
  new Vector3(-2.3, -2.3, 0),
  new Vector3(2.3, -2.3, 0)
];

function degToRad(deg) { return deg * Math.PI / 180; }

function coordsToPosition(lat, lng, radius = 4) {
  const phi = Math.PI / 2 - degToRad(lat);
  const theta = degToRad(lng + 180);
  return new Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function BranchMarker({ branch, onSelect }) {
  if (typeof branch?.lat !== "number" || typeof branch?.lng !== "number") return null;
  const position = coordsToPosition(branch.lat, branch.lng, 4);
  return (
    <mesh
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(branch);
      }}
    >
      <sphereGeometry args={[0.12, 12, 12]} />
      <meshStandardMaterial
        color={NEON}
        emissive={NEON}
        emissiveIntensity={1.5}
        roughness={0.2}
        metalness={0.3}
      />
    </mesh>
  );
}

function RegionMarker({ region, onSelect }) {
  if (typeof region?.center_lat !== "number" || typeof region?.center_lng !== "number") return null;
  const position = coordsToPosition(region.center_lat, region.center_lng, 4);
  return (
    <mesh
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(region);
      }}
    >
      <icosahedronGeometry args={[0.2, 4]} />
      <meshStandardMaterial
        color={NEON}
        emissive={NEON}
        emissiveIntensity={1}
        roughness={0.3}
        metalness={0.4}
      />
    </mesh>
  );
}

function Core() {
  const mesh = useRef(null);
  useFrame(() => {
    if (!REDUCED) mesh.current.rotation.y += 0.002;
  });
  return (
    <mesh ref={mesh}>
      <icosahedronGeometry args={[0.6, 5]} />
      <meshStandardMaterial color={NEON} emissive={NEON} emissiveIntensity={1.2} roughness={0.25} metalness={0.2} />
    </mesh>
  );
}

function Pathway({ from, to }) {
  if (!from || !to) return null;
  const ref = useRef(null);
  const lineMat = useRef(null);
  useFrame(({ clock }) => {
    if (!REDUCED && ref.current && lineMat.current) {
      const t = 0.4 + 0.6 * Math.abs(Math.sin(clock.getElapsedTime() * 2));
      lineMat.current.opacity = t;
    }
  });
  return (
    <line ref={ref} from={from} to={to}>
      <lineBasicMaterial ref={lineMat} color={NEON} transparent opacity={0.4} />
    </line>
  );
}

function Environment({ position }) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={METAL} roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial color={NEON} emissive={NEON} emissiveIntensity={2} />
      </mesh>
    </group>
  );
}

function Scene({ branches, regions, onBranchSelect, onRegionSelect }) {
  const { camera } = useThree();
  const started = useRef(false);
  useFrame(({ clock }) => {
    if (!REDUCED && !started.current) {
      started.current = true;
      camera.position.set(0, 0, 9);
    }
    if (!REDUCED && started.current) {
      const t = Math.min(1, (clock.getElapsedTime() - 1) / 1.5);
      camera.position.lerp(new Vector3(0, 0, 5), 1 - Math.pow(1 - t, 3));
    }
  });
  return (
    <>
      <Core />
      {ENV_POSITIONS.map((p, i) => (
        <group key={i}>
          <Environment position={p} />
        </group>
      ))}
      {regions.map((r) => (
        <RegionMarker key={r.region_id} region={r} onSelect={onRegionSelect} />
      ))}
      {branches.map((b) => (
        <BranchMarker key={b.branch_id} branch={b} onSelect={onBranchSelect} />
      ))}
      {branches.map((b, i) =>
        branches.slice(i + 1).map((b2) => (
          <Pathway
            key={`${b.branch_id}-${b2.branch_id}`}
            from={coordsToPosition(b.lat, b.lng, 4)}
            to={coordsToPosition(b2.lat, b2.lng, 4)}
          />
        ))
      )}
      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minPolar={0.5}
        maxPolar={Math.PI - 0.5}
        minAzimuth={-Math.PI}
        maxAzimuth={Math.PI}
        damping={0.08}
      />
    </>
  );
}

function InfoPanel({ selected, mode, onClose, onModeChange, branches, regions }) {
  if (!selected) return null;
  const item = selected.type === "branch" ? selected.branch : selected.region;
  const getBranchesInCountry = (branches) =>
    branches.filter((b) => b.country === item.country);
  const getBranchesInRegion = (branches) =>
    branches.filter(
      (b) =>
        b.country === item.country && (b.lat !== undefined && Math.abs(b.lat - item.center_lat) < 30)
    );

  const overview = () => (
    <div className="panel-section">
      <h3>Overview</h3>
      <div className="panel-grid">
        <div className="panel-card">
          <div className="panel-label">Branch Name</div>
          <div className="panel-value">{item.branch_name || "—"}</div>
        </div>
        <div className="panel-card">
          <div className="panel-label">Country</div>
          <div className="panel-value">{item.country || "—"}</div>
        </div>
        <div className="panel-card">
          <div className="panel-label">City</div>
          <div className="panel-value">{item.city || "—"}</div>
        </div>
        <div className="panel-card">
          <div className="panel-label">Coordinates</div>
          <div className="panel-value">
            {item.lat !== undefined ? `${item.lat.toFixed(2)}, ${item.lng !== undefined ? item.lng.toFixed(2) : "—"}` : "—"}
          </div>
        </div>
      </div>
      <div className="panel-connectors">
        <div className="panel-label">Connections</div>
        <div className="panel-value">
          {item.connections && item.connections.length > 0
            ? item.connections.map((c) => `<span className="pill">${c}</span>`).join(" ")
            : "No recorded connections"}
        </div>
      </div>
    </div>
  );

  const analysis = () => {
    const countryBranches = getBranchesInCountry(branches);
    const sameLat = getBranchesInRegion(branches);
    return (
      <div className="panel-section">
        <h3>Analysis</h3>
        <div className="panel-grid">
          <div className="panel-card">
            <div className="panel-label">Same Country</div>
            <div className="panel-value">{countryBranches.length}</div>
          </div>
          <div className="panel-card">
            <div className="panel-label">Same Latitude Band</div>
            <div className="panel-value">{sameLat.length}</div>
          </div>
          <div className="panel-card">
            <div className="panel-label">Population Impact</div>
            <div className="panel-value">Est. {item.population || "—"} people</div>
          </div>
          <div className="panel-card">
            <div className="panel-label">Business Tier</div>
            <div className="panel-value">{item.tier || "—"}</div>
          </div>
        </div>
        <div className="panel-connections">
          <div className="panel-label">Regional Connections</div>
          <div className="panel-value">
            {sameLat.length > 0
              ? `${sameLat.length} branches share your latitude band`
              : "No nearby branches in same latitude band"}
          </div>
        </div>
      </div>
    );
  };

  const intelligence = () => {
    return (
      <div className="panel-section">
        <h3>Intelligence</h3>
        <div className="panel-grid">
          <div className="panel-card">
            <div className="panel-label">Growth Potential</div>
            <div className="panel-value">High — emerging market</div>
          </div>
          <div className="panel-card">
            <div className="panel-label">Strategic Route</div>
            <div className="panel-value">Connect to {item.strategic_route || "—"} corridor</div>
          </div>
          <div className="panel-card">
            <div className="panel-label">Risk Level</div>
            <div className="panel-value">{item.risk_level || "Medium"}</div>
          </div>
          <div className="panel-card">
            <div className="panel-label">AI Recommendation</div>
            <div className="panel-value">{"Consider expansion if >3 branches in region"}</div>
          </div>
        </div>
        <div className="panel-source">
          <div className="panel-label">Data Source</div>
          <div className="panel-value">Branch registry · Tenant isolation · Audit trail</div>
        </div>
      </div>
    );
  };

  const provenance = () => (
    <div className="panel-section">
      <h3>Data Provenance &amp; Access</h3>
      <div className="panel-grid">
        <div className="panel-card">
          <div className="panel-label">Source</div>
          <div className="panel-value">{selected.type === "branch" ? "API endpoint /api/geo/branches (tenant-scoped query)" : "API endpoint /api/geo/regions (tenant-scoped query)"}</div>
        </div>
        <div className="panel-card">
          <div className="panel-label">Access</div>
          <div className="panel-value">Scoped by the API session</div>
        </div>
        <div className="panel-card">
          <div className="panel-label">Verification</div>
          <div className="panel-value">Response received from API</div>
        </div>
        <div className="panel-card">
          <div className="panel-label">Visibility</div>
          <div className="panel-value">Filtered to accessible tenants</div>
        </div>
      </div>
    </div>
  );

  const body = mode === "overview" ? overview() : mode === "analysis" ? analysis() : intelligence();
  return (
    <div className="info-panel">
      <div className="info-panel-head">
        <strong>{selected.type === "branch" ? selected.branch.branch_name : selected.region.region_name}</strong>
        <button className="info-panel-close" onClick={onClose}>✕</button>
      </div>
      <div className="info-panel-modes">
        {["overview", "analysis", "intelligence"].map((m) => (
          <button key={m} className={mode === m ? "active" : ""} onClick={() => onModeChange && onModeChange(m)}>{m}</button>
        ))}
      </div>
      {body}
      {provenance()}
    </div>
  );
}

export default function BusinessUniverse({ token = "", tenantId = "" }) {
  const [branches, setBranches] = useState([]);
  const [regions, setRegions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [panelMode, setPanelMode] = useState("overview");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setSelected(null);
      setLoadError(false);
      try {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        if (tenantId) headers["X-PadiMi-Tenant"] = tenantId;
        const [b, r] = await Promise.all([
          fetch("/api/geo/branches", { headers }).then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); }).catch(() => { throw new Error("geo branches request failed"); }),
          fetch("/api/geo/regions", { headers }).then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); }).catch(() => { throw new Error("geo regions request failed"); })
        ]);
        if (!active) return;
        setBranches(Array.isArray(b) ? b : []);
        setRegions(Array.isArray(r) ? r : []);
      } catch (e) {
        console.error("Failed to load geographic data:", e);
        if (active) setLoadError(true);
      }
    }
    load();
    return () => { active = false; };
  }, [tenantId]);

  const handleBranchSelect = (branch) => {
    setSelected({ type: "branch", branch });
    setPanelMode("overview");
  };

  const handleRegionSelect = (region) => {
    setSelected({ type: "region", region });
    setPanelMode("overview");
  };

  const handleModeChange = (mode) => {
    setPanelMode(mode);
  };

  const handleClose = () => {
    setSelected(null);
    setPanelMode("overview");
  };

  return (
    <div style={{ width: "100%", height: 620, position: "relative" }}>
      <Canvas
        camera={{ position: [0, 0, 9], fov: 45 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
      >
        <Scene
          branches={branches}
          regions={regions}
          onBranchSelect={handleBranchSelect}
          onRegionSelect={handleRegionSelect}
        />
      </Canvas>
      <InfoPanel
        selected={selected}
        mode={panelMode}
        onClose={handleClose}
        onModeChange={handleModeChange}
        branches={branches}
        regions={regions}
      />
      {loadError && <div className="note" style={{ position: "absolute", bottom: 8, left: 12, right: 12 }}>Unable to load geographic data.</div>}
    </div>
  );
}
