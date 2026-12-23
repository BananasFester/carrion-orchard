// The figure in the satchel: you, in what is worn or being tried on. It is drawn by the game's own renderer in a corner of the
// screen, just before the scene goes over it, and copied from there. A second renderer would cost a phone too much.
import {THREE, Actor, renderer, glow, calm} from './core.js';
import {clothe, arm} from './wardrobe.js';

export const glass = document.createElement('canvas');
glass.id = 'mirror';
glass.setAttribute('role', 'img');
glass.setAttribute('aria-label', 'You, as you would look. Drag to turn.');
const pen = glass.getContext('2d');
const stage = new THREE.Scene(), eye = new THREE.PerspectiveCamera(22, 0.6, 0.1, 40);
stage.background = new THREE.Color('#1a1413');
{
  const fire = new THREE.DirectionalLight('#ffd2a0', 2.6), night = new THREE.DirectionalLight('#8fa4e0', 2.2), behind = glow(0, 1.1, -1.6, 4.6, '#8a4f22', 0.3);
  fire.position.set(2.5, 3.5, 5); night.position.set(-5, 4, -4);
  stage.add(new THREE.HemisphereLight('#c9bfb4', '#2e211a', 1.5), fire, night, behind);
}
let figure = null, worn = {}, blade, yaw = 0.45, still = 0, grip = null;

export function wearing(w) { worn = w; }
export function putAway() {
  if (!figure) return;
  figure.dispose();
  figure = null; blade = undefined; grip = null;
}
// call this every frame, before the scene is drawn
export function drawMirror(dt) {
  const frame = glass.parentElement, room = frame && frame.closest('.scroll');
  if (!glass.isConnected || !room || !room.clientHeight) { putAway(); return; }
  const tall = Math.max(90, Math.min(290, room.clientHeight - 6)) + 'px';   // as high as the list beside it, so it never scrolls away
  if (frame.style.height !== tall) frame.style.height = tall;
  const w = glass.clientWidth, h = glass.clientHeight;
  if (!figure) {
    figure = new Actor('hero', {height: 2});
    figure.play('Idle', {fade: 0});
    stage.add(figure.group);
    yaw = 0.45; still = 1.5;
  }
  clothe(figure, worn);
  if (blade !== worn.weapon) { blade = worn.weapon; arm(figure, blade); }
  still -= dt;
  if (!grip && still < 0 && !calm) yaw += dt * 0.55;
  figure.group.rotation.y = yaw;
  figure.mixer.update(dt);
  const k = renderer.getPixelRatio(), pw = Math.floor(w * k), ph = Math.floor(h * k), all = renderer.domElement, exposure = renderer.toneMappingExposure;
  if (glass.width !== pw || glass.height !== ph) { glass.width = pw; glass.height = ph; }
  // the figure keeps its size when the details below push the frame shorter. Only when it would not fit does it shrink
  const units = h / Math.min(92, h / 2.55), far = units / 2 / Math.tan(THREE.MathUtils.degToRad(eye.fov / 2));
  eye.aspect = w / h;
  eye.position.set(0, units / 2 - 0.26 + far * 0.2, far);
  eye.lookAt(0, units / 2 - 0.26, 0);
  eye.updateProjectionMatrix();
  renderer.toneMappingExposure = 1.35;
  renderer.setViewport(0, 0, w, h);
  renderer.setScissor(0, 0, w, h);
  renderer.setScissorTest(true);
  renderer.render(stage, eye);
  pen.drawImage(all, 0, all.height - ph, pw, ph, 0, 0, pw, ph);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, all.width / k, all.height / k);
  renderer.toneMappingExposure = exposure;
}
glass.addEventListener('pointerdown', e => { grip = {id: e.pointerId, x: e.clientX}; try { glass.setPointerCapture(e.pointerId); } catch (err) {} });
glass.addEventListener('pointermove', e => { if (grip && e.pointerId === grip.id) { yaw += (e.clientX - grip.x) * 0.014; grip.x = e.clientX; } });
for (const done of ['pointerup', 'pointercancel', 'lostpointercapture']) glass.addEventListener(done, () => { if (grip) still = 2.5; grip = null; });
