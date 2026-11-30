import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createViewerServer } from '../server.js';

test('serve viewer assets and reject private files, traversal and malformed requests', async () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-server-test-'));
  const root = path.join(fixture, 'public');
  const sibling = path.join(fixture, 'public-neighbor');
  fs.mkdirSync(path.join(root, '.git'), { recursive: true });
  fs.mkdirSync(path.join(root, 'models'));
  fs.mkdirSync(path.join(root, 'vendor'));
  fs.mkdirSync(sibling);
  fs.writeFileSync(path.join(root, 'viewer.html'), '<title>Viewer</title>');
  fs.writeFileSync(path.join(root, 'skins.json'), '{}');
  fs.writeFileSync(path.join(root, '.git', 'HEAD'), 'private git metadata');
  fs.writeFileSync(path.join(root, 'package.json'), '{"private":true}');
  fs.writeFileSync(path.join(root, 'models', 'eve.glb'), 'glTF fixture');
  fs.writeFileSync(path.join(root, 'vendor', 'three.module.js'), 'export {};');
  fs.writeFileSync(path.join(sibling, 'secret.json'), 'outside viewer root');
  const server = createViewerServer(root);
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const request = (url, method = 'GET') => new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port: server.address().port, path: url, method }, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
      });
      req.on('error', reject);
      req.setTimeout(3000, () => req.destroy(new Error('HTTP test timed out')));
      req.end();
    });
    const viewer = await request('/');
    assert.equal(viewer.status, 200);
    assert.match(viewer.body, /Viewer/);
    assert.match(viewer.headers['content-type'], /text\/html/);
    for (const url of ['/skins.json', '/models/eve.glb', '/vendor/three.module.js']) {
      assert.equal((await request(url)).status, 200, url);
    }
    const head = await request('/models/eve.glb', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    assert.equal(Number(head.headers['content-length']), 12);
    for (const url of ['/.git/HEAD', '/package.json', '/vendor/../.git/HEAD',
      '/../public-neighbor/secret.json', '/%2e%2e/public-neighbor/secret.json',
      '/..%5cpublic-neighbor%5csecret.json', '/models/../../public-neighbor/secret.json']) {
      assert.equal((await request(url)).status, 403, url);
    }
    for (const url of ['/%ZZ', '/models/%00.glb']) assert.equal((await request(url)).status, 400, url);
    assert.equal((await request('/models/missing.glb')).status, 404);
    assert.equal((await request('/', 'POST')).status, 405);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    // This directory is created above and always stays under the system temp directory.
    assert.equal(path.dirname(fixture), path.resolve(os.tmpdir()));
    assert.ok(path.basename(fixture).startsWith('jarvis-server-test-'));
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
