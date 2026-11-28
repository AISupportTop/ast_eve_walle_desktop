// Print the node hierarchy of a GLB (parent → children) to debug rigging.
//   node .tools/glb-tree.mjs [file] [--filter name]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGLB } from './glb-inspect.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
let filter = null;
const rest = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--filter') { filter = args[++i] ?? null; continue; }
  if (args[i].startsWith('--')) continue;
  rest.push(args[i]);
}
// First positional argument wins; without --filter the old code skipped index 0 and always
// fell back to the rigged model, which made A/B comparisons silently print the same tree.
const file = rest[0] || path.join(HERE, '..', 'models', 'wall-e-rigged.glb');

const { json } = parseGLB(path.resolve(file));
const nodes = json.nodes || [];
const parent = new Map();
nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
const roots = nodes.map((n, i) => i).filter((i) => !parent.has(i));

const preview = nodes.map((n, i) => {
  const bits = [n.name || '#' + i];
  if (n.mesh !== undefined) bits.push('mesh' + n.mesh);
  if (n.rotation) bits.push('rot[' + n.rotation.map((v) => v.toFixed(2)).join(',') + ']');
  if (n.translation) bits.push('t[' + n.translation.map((v) => v.toFixed(2)).join(',') + ']');
  if (n.scale) bits.push('s[' + n.scale.map((v) => v.toFixed(2)).join(',') + ']');
  return bits.join(' ');
});

console.log('\n' + path.basename(file) + ' — ' + nodes.length + ' nodes, ' + roots.length + ' roots\n');
function walk(i, depth) {
  const line = '  '.repeat(depth) + preview[i];
  if (!filter || (nodes[i].name || '').toLowerCase().includes(filter.toLowerCase())) console.log(line);
  for (const c of nodes[i].children || []) walk(c, depth + 1);
}
roots.forEach((r) => walk(r, 0));
