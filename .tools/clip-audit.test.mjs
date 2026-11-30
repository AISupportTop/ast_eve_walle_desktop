import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { parseGLB } from './glb-inspect.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

test('audit rejects a blink ending with a closed eye and a wave ending at a displaced position', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-audit-test-'));
  try {
    const source = path.join(HERE, '../models/eve.glb');
    for (const [clipName, transform] of [['EveBlink', 'scale'], ['EveWave', 'translation']]) {
      const buffer = fs.readFileSync(source);
      const { json, bin } = parseGLB(source);
      const clip = json.animations.find((a) => a.name === clipName);
      const channel = clip.channels.find((ch) => ch.target.path === transform);
      const accessor = json.accessors[clip.samplers[channel.sampler].output];
      const view = json.bufferViews[accessor.bufferView];
      assert.equal(accessor.componentType, 5126);
      const binOffset = buffer.length - bin.length;
      const offset = binOffset + (view.byteOffset || 0) + (accessor.byteOffset || 0) +
        (accessor.count - 1) * (view.byteStride || 12);
      buffer.writeFloatLE(buffer.readFloatLE(offset) + 0.5, offset);
      const file = path.join(fixture, clipName + '.glb');
      fs.writeFileSync(file, buffer);
      const result = spawnSync(process.execPath, [path.join(HERE, 'clip-audit.mjs'), file], { encoding: 'utf8' });
      assert.equal(result.status, 1, result.stderr || result.stdout);
      assert.match(result.stdout, /one-shot channel\(s\) do not return to rest/);
    }
  } finally {
    assert.equal(path.dirname(fixture), path.resolve(os.tmpdir()));
    assert.ok(path.basename(fixture).startsWith('jarvis-audit-test-'));
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
