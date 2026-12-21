import readline from "node:readline";
const lines = readline.createInterface({ input: process.stdin });
lines.on("line", (line) => {
  let message;
  try { message = JSON.parse(line); } catch { process.exitCode = 2; return; }
  if (message.id !== undefined) {
    const response = { id: message.id, result: { method: message.method, accepted: true } };
    if (message.jsonrpc) response.jsonrpc = "2.0";
    process.stdout.write(`${JSON.stringify(response)}\n`);
  }
});
