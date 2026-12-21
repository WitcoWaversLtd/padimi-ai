import Database from "better-sqlite3";
const db = new Database("database.sqlite");

// Simulate API rate limiting using the existing execution limits framework
// Check execution limits for an agent
const checkExecutionLimit = (agentId, operation) => {
  const limits = db.prepare(
    "SELECT count(*) as cnt, maxOperations, window FROM execution_limits WHERE agent_id = ?"
  ).get(agentId);
  
  if (!limits) return { allowed: true, limit: null };
  
  const now = Date.now();
  const windowMs = limits.window || 86400000; // 24 hours
  
  if (!limits.cnt) {
    // Initialize
    db.prepare(
      "INSERT INTO execution_limits (agent_id, maxOperations, window, cnt, first_request) VALUES (?, ?, ?, 1, ?)"
    ).run(agentId, limits.maxOperations || 1000, now);
    return { allowed: true, limit: null };
  }
  
  // Check if outside window
  if (now - (limits.first_request || 0) > windowMs) {
    db.prepare(
      "UPDATE execution_limits SET cnt = 1, first_request = ? WHERE agent_id = ?"
    ).run(now, agentId);
    return { allowed: true, limit: null };
  }
  
  // Increment and check
  db.prepare(
    "UPDATE execution_limits SET cnt = cnt + 1 WHERE agent_id = ?"
  ).run(agentId);
  
  const updated = db.prepare(
    "SELECT cnt, maxOperations FROM execution_limits WHERE agent_id = ?"
  ).get(agentId);
  
  return { allowed: updated.cnt <= (limits.maxOperations || 1000), limit: { max: limits.maxOperations || 1000, window: windowMs } };
};

// Test with tenant-001
const result = checkExecutionLimit("tenant-001", "test-op");
console.log("Rate limit check for tenant-001:", result.allowed ? "ALLOWED" : "BLOCKED");
if (!result.allowed) console.log("Limit:", result.limit);

// Check with a fresh agent (none exists, so it should create)
const result2 = checkExecutionLimit("nonexistent-tenant", "test-op");
console.log("Rate limit check for nonexistent:", result2.allowed ? "ALLOWED" : "BLOCKED");
" 2>&1