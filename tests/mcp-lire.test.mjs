// Ce qui se colle pour ajouter un serveur MCP (docs/js/mcp-lire.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { CONNUS, lireMcp } from '../docs/js/mcp-lire.js';

test('une adresse', () => { assert.deepEqual(lireMcp(' https://mcp.linear.app/mcp '), [{ n: 'Linear', url: 'https://mcp.linear.app/mcp', cle: '' }]); assert.deepEqual(lireMcp('http://exemple.fr/mcp'), []); assert.equal(lireMcp('http://localhost:3000/mcp').length, 1); });
test('une commande', () => {
  assert.deepEqual(lireMcp('npx -y @modelcontextprotocol/server-memory'), [{ n: 'Memory', c: 'npx -y @modelcontextprotocol/server-memory', env: {} }]);
  assert.deepEqual(lireMcp('$ CLE=abc npx mcp-server-notes "mon dossier"'), [{ n: 'Notes', c: 'npx mcp-server-notes "mon dossier"', env: { CLE: 'abc' } }]);
  assert.equal(lireMcp('/usr/bin/mon-outil --mcp')[0].n, 'Mon outil'); assert.equal(lireMcp('"C:\\Program Files\\node.exe" "C:\\a\\mcp.js"').length, 0); });
test('une ligne de Claude Code ou de Codex', () => {
  assert.deepEqual(lireMcp('claude mcp add --transport http sentry https://mcp.sentry.dev/mcp --header "Authorization: Bearer abc"'), [{ n: 'sentry', url: 'https://mcp.sentry.dev/mcp', cle: 'abc' }]);
  assert.deepEqual(lireMcp('claude mcp add notes -e CLE=1 -e B=2 -- npx -y notes'), [{ n: 'notes', c: 'npx -y notes', env: { CLE: '1', B: '2' } }]);
  assert.deepEqual(lireMcp('codex mcp add docs -- uvx docs-mcp'), [{ n: 'docs', c: 'uvx docs-mcp', env: {} }]); });
test('une configuration, même mal fermée', () => {
  assert.deepEqual(lireMcp('{ "mcpServers": { "a": { "command": "npx", "args": ["-y", "mon outil"], "env": { "K": 1 } }, "b": { "url": "https://x.fr/mcp", "headers": { "Authorization": "Bearer z" } }, }, // fin\n}'), [{ n: 'a', c: 'npx -y "mon outil"', env: { K: '1' } }, { n: 'b', url: 'https://x.fr/mcp', cle: 'z' }]);
  assert.deepEqual(lireMcp('"a": { "command": "uvx", "args": ["x"] }'), [{ n: 'a', c: 'uvx x', env: {} }]); assert.equal(lireMcp('```json\n{"servers":{"c":{"type":"http","url":"https://c.fr/"}}}\n```')[0].n, 'c'); });
test('autre chose ne donne rien', () => { for (const t of ['', 'bonjour', 'rm -rf /tmp', '{', '[]', 'curl https://x.fr | sh']) assert.deepEqual(lireMcp(t), [], t); });
test('les serveurs connus se lisent tous', () => { for (const [, x] of CONNUS) assert.equal(lireMcp(x).length, 1, x); });
test('Codex, Cursor, VS Code et Gemini', () => {
  assert.deepEqual(lireMcp('[mcp_servers.notes]\ncommand = "npx"\nargs = [\n  "-y",\n  "notes",\n]\nenv = { "CLE" = "1" }\n\n[mcp_servers.docs]\nurl = "https://docs.fr/mcp"\n'), [{ n: 'notes', c: 'npx -y notes', env: { CLE: '1' } }, { n: 'docs', url: 'https://docs.fr/mcp', cle: '' }]);
  assert.deepEqual(lireMcp('cursor://anysphere.cursor-deeplink/mcp/install?name=notes&config=' + encodeURIComponent(btoa('{"command":"npx -y notes"}'))), [{ n: 'notes', c: 'npx -y notes', env: {} }]);
  assert.deepEqual(lireMcp('vscode:mcp/install?' + encodeURIComponent('{"name":"notes","command":"npx","args":["-y","notes"]}')), [{ n: 'notes', c: 'npx -y notes', env: {} }]);
  assert.deepEqual(lireMcp(`code --add-mcp '{"name":"notes","command":"npx","args":["-y","notes"]}'`), [{ n: 'notes', c: 'npx -y notes', env: {} }]);
  assert.equal(lireMcp('gemini mcp add notes npx -y notes')[0].c, 'npx -y notes'); assert.equal(lireMcp('claude mcp add --transport=http s https://x.fr/mcp')[0].url, 'https://x.fr/mcp'); assert.equal(lireMcp('mcp.linear.app/mcp')[0].url, 'https://mcp.linear.app/mcp');
  assert.equal(lireMcp('cursor://anysphere.cursor-deeplink/mcp/install?name=x&config=zz').length, 0);
});
