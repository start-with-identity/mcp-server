#!/usr/bin/env node
// stdio transport for local MCP clients and directory scanners (Glama, Docker, Cline).
// Reads newline-delimited JSON-RPC messages from stdin, answers each one with the same
// handler the hosted server uses, and reads published data from startwithidentity.com,
// so results are identical to https://startwithidentity.com/mcp. No dependencies; Node 18+.
import { createInterface } from 'node:readline';
import worker from './worker.js';

const ctx = { waitUntil() {} };
const write = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`);

async function handle(line) {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  const request = new Request('http://localhost/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify(msg),
  });
  try {
    const response = await worker.fetch(request, {}, ctx);
    const text = await response.text();
    if (text.trim()) process.stdout.write(`${text.trim()}\n`); // notifications return no body
  } catch (err) {
    if (msg && msg.id !== undefined) {
      write({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: `Internal error: ${err.message}` } });
    }
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
let queue = Promise.resolve();
rl.on('line', (line) => {
  if (!line.trim()) return;
  queue = queue.then(() => handle(line)); // keep responses in request order
});
rl.on('close', () => queue.then(() => process.exit(0)));
