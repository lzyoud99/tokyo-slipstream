/* v110.84: the F1 car's first-person view (a one-seat cockpit). The camera sits in the driver's helmet, just ahead of the
 * visor, so the helmet is behind it and the car itself is what you see: the steering wheel, the halo's centre pillar, the
 * nose and the front wheels and wing, all from the car's own 3D model. Nothing is drawn over the view.
 * Same interface as the road cars' cabin: { layer, eye, setView, update, lookDrop, viewRollShare, bottomCut, destroy }. */
import * as pc from './vendor/playcanvas-2.24.1.min.mjs';

export function f1Cockpit(app, car) {
  const layer = new pc.Layer({ name: 'F1 cockpit' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  // vehicle-models.js puts the visor's front at z 0.20, eye height 0.74 (rig space: x mirrored, so the middle stays 0)
  // v110.92: other open single seats (the go-kart, the cage ball) give their own eye in the model's frame (x mirrored here)
  const eye = car.eye ? new pc.Vec3(-car.eye[0], car.eye[1], car.eye[2]) : new pc.Vec3(0, .745, .23);
  return {
    layer, eye, triangles: 0,
    lookDrop: 1.6,          // nearly level: an F1 driver sits low and looks along the road over the nose
    viewRollShare: .15,     // the head stays almost level in a corner
    bottomCut: 0,
    setView() {},           // the whole car stays drawn: the camera is ahead of the helmet
    update() {},
    destroy() { if (app.scene.layers.layerList.includes(layer)) app.scene.layers.remove(layer); }
  };
}
