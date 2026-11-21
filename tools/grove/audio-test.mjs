import assert from 'node:assert/strict';
import { buildEngine109 } from '../../dist/playcanvas-engine109.mjs';

function fakeAudio(addModule) {
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {} });
  const node = () => ({
    gain: param(), frequency: param(), Q: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    connect() {}, start() {}
  });
  return {
    state: 'running',
    audioWorklet: { addModule },
    oscillators: 0,
    createGain: node,
    createBiquadFilter: node,
    createDynamicsCompressor: node,
    createOscillator() {
      this.oscillators++;
      return node();
    }
  };
}
const nextTurn = () => new Promise(resolve => setImmediate(resolve));
let worklets = 0;
globalThis.AudioWorkletNode = class {
  constructor() { worklets++; }
  connect() {}
};

// A rapid car swap can close the context while either registration path is pending.
for (const reject of [false, true]) {
  let settle;
  const audio = fakeAudio(() => new Promise((resolve, fail) => { settle = reject ? fail : resolve; }));
  buildEngine109(audio, {}, 'civic', false);
  audio.state = 'closed';
  settle();
  await nextTurn();
  assert.equal(audio.oscillators, 0);
  assert.equal(worklets, 0);
}

const active = fakeAudio(() => Promise.resolve());
buildEngine109(active, {}, 'rennsport', true);
await nextTurn();
assert.equal(worklets, 1);
assert.equal(active.oscillators, 0);

let attempted = 0;
const blocked = fakeAudio(() => { attempted++; return Promise.reject(new Error('Worklet blocked')); });
buildEngine109(blocked, {}, 'civic', false);
await nextTurn();
assert.equal(attempted, 2);
assert.equal(blocked.oscillators, 2, 'live context should still get the oscillator fallback');
console.log('Audio active worklet, fallback, and closed-context car swaps passed');
