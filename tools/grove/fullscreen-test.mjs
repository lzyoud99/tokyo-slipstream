import assert from 'node:assert/strict';
import { installFullscreen } from '../../dist/fullscreen.mjs';

const doc = new EventTarget();
const root = {
  async requestFullscreen(options) {
    assert.deepEqual(options, { navigationUI: 'hide' });
    doc.fullscreenElement = root;
    doc.dispatchEvent(new Event('fullscreenchange'));
  }
};
Object.assign(doc, {
  documentElement: root,
  fullscreenElement: null,
  async exitFullscreen() {
    doc.fullscreenElement = null;
    doc.dispatchEvent(new Event('fullscreenchange'));
  }
});
globalThis.document = doc;
const changes = [];
let unavailable = 0;
const fs = installFullscreen((...change) => changes.push(change), () => { unavailable++; });
await fs.toggle();
assert.equal(fs.active(), true);
await fs.toggle();
assert.equal(fs.active(), false);
assert.deepEqual(changes, [[true, false], [false, false]], 'button toggle should only change the display');

await fs.toggle();
await doc.exitFullscreen();
assert.deepEqual(changes.at(-1), [false, true], 'browser exit should notify gameplay');
doc.dispatchEvent(new Event('webkitfullscreenchange'));
assert.equal(changes.length, 4, 'duplicate compatibility event should be ignored');

delete root.requestFullscreen;
await fs.toggle();
assert.equal(unavailable, 1);
assert.equal(fs.active(), false);
console.log('Fullscreen root, button exit, browser exit and unsupported browser passed');
