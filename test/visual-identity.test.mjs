import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (p) => readFileSync(resolve(root, p), "utf8");

test("each application loads its own scoped visual identity after shared foundations", () => {
  const businessEntry = read("apps/business-workspace/src/main.jsx");
  const adminEntry = read("apps/admin-centre/src/main.jsx");
  assert.match(businessEntry, /web\/src\/styles\.css/);
  assert.match(businessEntry, /import "\.\/workspace\.css"/);
  assert.doesNotMatch(businessEntry, /admin\.css/);
  assert.match(adminEntry, /web\/src\/styles\.css/);
  assert.match(adminEntry, /import "\.\/admin\.css"/);
  assert.doesNotMatch(adminEntry, /workspace\.css/);
});

test("business workspace uses vertical sidebar and centered business login", () => {
  const css = read("apps/business-workspace/src/workspace.css");
  assert.match(css, /\.business-workspace \.sidebar[\s\S]*flex-direction:\s*column/);
  assert.match(css, /\.business-hero/);
  assert.match(css, /\.business-kpi-strip/);
  assert.match(css, /\.login-business[\s\S]*place-items:\s*center/);
  assert.match(css, /\.business-login-card/);
  assert.doesNotMatch(css, /\.business-login-showcase/);
});

test("admin centre uses command-console composition and restricted login", () => {
  const css = read("apps/admin-centre/src/admin.css");
  assert.match(css, /\.admin-centre \.sidebar[\s\S]*width:\s*280px/);
  assert.match(css, /\.admin-control-strip/);
  assert.match(css, /\.admin-status-ribbon/);
  assert.match(css, /\.admin-posture/);
  assert.match(css, /\.login-admin[\s\S]*grid-template-columns/);
  assert.match(css, /\.admin-login-rail/);
});

test("distinct home dashboards and login variants are wired in shared App", () => {
  const app = read("web/src/App.jsx");
  assert.match(app, /function BusinessCommandHome/);
  assert.match(app, /function AdminCommandOverview/);
  assert.match(app, /<BusinessCommandHome/);
  assert.match(app, /<AdminCommandOverview/);
  assert.match(app, /variant=\{adminMode \? "admin" : "business"\}/);
  assert.match(app, /className="login-page login-admin"/);
  assert.match(app, /className="login-page login-business"/);
  assert.match(app, /className="business-login-brand"/);
  assert.match(app, /Administrator access/);
  assert.doesNotMatch(app, /business-login-showcase/);
});

test("both applications preserve responsive layouts", () => {
  assert.match(read("apps/business-workspace/src/workspace.css"), /@media \(max-width: 960px\)/);
  assert.match(read("apps/admin-centre/src/admin.css"), /@media \(max-width: 960px\)/);
  assert.match(read("apps/business-workspace/src/workspace.css"), /@media \(max-width: 760px\)/);
  assert.match(read("apps/admin-centre/src/admin.css"), /@media \(max-width: 760px\)/);
  assert.match(read("web/src/styles.css"), /\.site-hero-video[\s\S]{0,220}height: 210px/);
});

test("admin centre uses grey surfaces with neon green across landing, login and console", () => {
  const css = read("apps/admin-centre/src/admin.css");
  assert.match(css, /\.admin-landing/);
  assert.match(css, /#2a2e2b/);
  assert.match(css, /#353a36/);
  assert.match(css, /#3b403c/);
  assert.match(css, /var\(--neon\)/);
  const app = read("web/src/App.jsx");
  assert.match(app, /function AdminLanding/);
  assert.match(app, /<AdminLanding onEnter/);
});

test("admin landing uses editorial asymmetric bento with restrained neon", () => {
  const css = read("apps/admin-centre/src/admin.css");
  assert.match(css, /\.admin-bento \{[\s\S]*grid-template-columns: 1\.45fr 1fr 1fr/);
  assert.match(css, /\.admin-bento-hero \{[\s\S]*grid-row: span 2/);
  assert.match(css, /\.admin-bento-ledger/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.admin-bento \{[\s\S]*grid-template-columns: 1fr/);
  assert.doesNotMatch(css, /\.admin-bento-(hero|panel)[\s\S]{0,200}border-top: 3px solid var\(--neon\)/);
  const app = read("web/src/App.jsx");
  assert.match(app, /className="admin-bento"/);
  assert.match(app, /admin-bento-hero/);
  assert.match(app, /admin-bento-ledger/);
});

test("admin signed-out copy has no hyphens and phone skips bento landing", () => {
  const app = read("web/src/App.jsx");
  const landing = app.slice(app.indexOf("function AdminLanding"), app.indexOf("function AuthScreen"));
  const adminAuth = app.slice(app.indexOf('if (adminMode) {'), app.indexOf('return (\n    <div className="login-page login-business">'));
  const visibleCopy = (snippet) => snippet.replace(/<[^>]*>/g, " ");
  assert.doesNotMatch(visibleCopy(landing), /[A-Za-z]-[A-Za-z]/);
  assert.doesNotMatch(visibleCopy(adminAuth), /[A-Za-z]-[A-Za-z]/);
  assert.match(app, /adminMode && adminLanding && !phoneViewport/);
  assert.match(app, /matchMedia\("\(max-width: 760px\)"\)/);
  const css = read("apps/admin-centre/src/admin.css");
  assert.match(css, /\.admin-login-mobile-brand/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.admin-login-rail \{\s*display: none/);
});

test("landing copy has no hyphens and phone Admin has native app shell", () => {
  const publicSite = read("web/src/PublicSite.jsx");
  for (const hyphenated of ["Go-to-Market", "Go-To-Market", "Idea-to-Business", "Natural-language", "Goal-driven", "Tenant-scoped", "Permission-based", "Plain-language", "AI-assisted", "Self-service"]) {
    assert.equal(publicSite.includes(hyphenated), false, hyphenated);
  }
  assert.match(publicSite, /Go To Market/);
  const app = read("web/src/App.jsx");
  assert.match(app, /admin-phone-header/);
  assert.match(app, /admin-phone-tabs/);
  assert.match(app, /ADMIN_NAV\.map\(\(n\) =>/);
  const css = read("apps/admin-centre/src/admin.css");
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.admin-centre \.sidebar \{\s*display: none/);
  assert.match(css, /\.admin-phone-tabs \{\s*display: grid;[\s\S]*position: fixed;[\s\S]*bottom: 0/);
});

test("shared 3D video asset is served by both application configs", () => {
  assert.match(read("apps/business-workspace/vite.config.js"), /publicDir:[^\n]*web\/public/);
  assert.match(read("apps/admin-centre/vite.config.js"), /publicDir:[^\n]*web\/public/);
  assert.match(read("web/src/PublicSite.jsx"), /\/media\/padimi-3d-system\.mp4/);
});

test("business dashboard lands on rich overview with vertical sidebar", () => {
  const app = read("web/src/App.jsx");
  assert.match(app, /useState\(adminMode \? "admin" : businesses\.length \? "workspace" : "my-businesses"\)/);
  assert.match(app, /function WorkspaceOverview/);
  for (const heading of ["AI recommendations for your products", "Team", "AI insights", "Reports"]) {
    assert.ok(app.includes(`title="${heading}"`), heading);
  }
  assert.match(app, /<AreaView area=\{area\} summary=\{summary\} onNavigate=\{setArea\} \/>/);
});

test("3D video is faststart and autoplays on load", () => {
  const site = read("web/src/PublicSite.jsx");
  assert.match(site, /autoPlay[\s\S]*muted[\s\S]*loop[\s\S]*playsInline/);
  assert.match(site, /video\.play\(\)/);
  assert.match(site, /canplay/);
  const buf = readFileSync(resolve(root, "web/public/media/padimi-3d-system.mp4"));
  assert.equal(buf.toString("ascii", 4, 8), "ftyp");
  const moov = buf.indexOf(Buffer.from("moov"));
  const mdat = buf.indexOf(Buffer.from("mdat"));
  assert.ok(moov > 0 && mdat > moov, "moov atom must precede mdat for faststart");
});
