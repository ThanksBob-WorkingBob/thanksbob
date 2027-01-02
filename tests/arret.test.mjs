import test from 'node:test';
import assert from 'node:assert/strict';
import { tuer } from '../bureau/machine.js';

test('sous Windows, un programme déjà parti ne s’arrête pas par son numéro : il est peut-être à un autre', () => {
  const vus = [], avec = (prog, a) => vus.push([prog, ...a].join(' ')), p = { pid: 4242, exitCode: null, signalCode: null };
  tuer({ ...p, exitCode: 0 }, avec); tuer({ ...p, signalCode: 'SIGTERM' }, avec); tuer({ ...p, pid: undefined }, avec);
  assert.deepEqual(vus, []);
  tuer(p, avec); assert.deepEqual(vus, ['taskkill /pid 4242 /T /F']);
});
