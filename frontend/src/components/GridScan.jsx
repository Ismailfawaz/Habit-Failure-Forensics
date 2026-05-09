import * as faceapi from 'face-api.js';
import { BloomEffect, ChromaticAberrationEffect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { vert, frag } from './gridscan-shaders.js';
import './GridScan.css';

function srgbColor(hex) {
  const c = new THREE.Color(hex);
  return c.convertSRGBToLinear();
}
function smoothDampVec2(current, target, vel, st, ms, dt) {
  st = Math.max(0.0001, st);
  const o = 2 / st, x = o * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  let ch = current.clone().sub(target);
  const oTo = target.clone(), mc = ms * st;
  if (ch.length() > mc) ch.setLength(mc);
  target = current.clone().sub(ch);
  const tmp = vel.clone().addScaledVector(ch, o).multiplyScalar(dt);
  vel.sub(tmp.clone().multiplyScalar(o)).multiplyScalar(ex);
  const out = target.clone().add(ch.add(tmp).multiplyScalar(ex));
  if (oTo.clone().sub(current).dot(out.clone().sub(oTo)) > 0) { out.copy(oTo); vel.set(0, 0); }
  return out;
}
function smoothDampFloat(cur, tgt, vr, st, ms, dt) {
  st = Math.max(0.0001, st);
  const o = 2 / st, x = o * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  let ch = cur - tgt; const oTo = tgt, mc = ms * st;
  ch = Math.sign(ch) * Math.min(Math.abs(ch), mc);
  tgt = cur - ch;
  const tmp = (vr.v + o * ch) * dt;
  vr.v = (vr.v - o * tmp) * ex;
  let out = tgt + (ch + tmp) * ex;
  if ((oTo - cur) * (out - oTo) > 0) { out = oTo; vr.v = 0; }
  return { value: out, v: vr.v };
}
function medianPush(b, v, n) { b.push(v); if (b.length > n) b.shift(); }
function median(b) {
  if (!b.length) return 0;
  const a = [...b].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) * 0.5;
}
function centroid(pts) { let x = 0, y = 0; const n = pts.length || 1; for (const p of pts) { x += p.x; y += p.y; } return { x: x / n, y: y / n }; }
function dist2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export const GridScan = ({
  enableWebcam = false, showPreview = false,
  modelsPath = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights',
  sensitivity = 0.55, lineThickness = 1, linesColor = '#2F293A', scanColor = '#FF9FFC',
  scanOpacity = 0.4, gridScale = 0.1, lineStyle = 'solid', lineJitter = 0.1,
  scanDirection = 'pingpong', enablePost = true, bloomIntensity = 0, bloomThreshold = 0,
  bloomSmoothing = 0, chromaticAberration = 0.002, noiseIntensity = 0.01, scanGlow = 0.5,
  scanSoftness = 2, scanPhaseTaper = 0.9, scanDuration = 2.0, scanDelay = 2.0,
  enableGyro = false, scanOnClick = false, snapBackDelay = 250, className, style
}) => {
  const containerRef = useRef(null), videoRef = useRef(null);
  const rendererRef = useRef(null), materialRef = useRef(null), composerRef = useRef(null);
  const bloomRef = useRef(null), chromaRef = useRef(null), rafRef = useRef(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [uiFaceActive, setUiFaceActive] = useState(false);
  const lookTarget = useRef(new THREE.Vector2(0, 0)), tiltTarget = useRef(0), yawTarget = useRef(0);
  const lookCurrent = useRef(new THREE.Vector2(0, 0)), lookVel = useRef(new THREE.Vector2(0, 0));
  const tiltCurrent = useRef(0), tiltVel = useRef(0), yawCurrent = useRef(0), yawVel = useRef(0);
  const MAX_SCANS = 8, scanStartsRef = useRef([]);
  const bufX = useRef([]), bufY = useRef([]), bufT = useRef([]), bufYaw = useRef([]);

  const pushScan = t => {
    const arr = scanStartsRef.current.slice();
    if (arr.length >= MAX_SCANS) arr.shift();
    arr.push(t);
    scanStartsRef.current = arr;
    if (materialRef.current) {
      const u = materialRef.current.uniforms, buf = new Array(MAX_SCANS).fill(0);
      for (let i = 0; i < arr.length && i < MAX_SCANS; i++) buf[i] = arr[i];
      u.uScanStarts.value = buf; u.uScanCount.value = arr.length;
    }
  };

  const s = THREE.MathUtils.clamp(sensitivity, 0, 1);
  const skewScale = THREE.MathUtils.lerp(0.06, 0.2, s);
  const tiltScale = THREE.MathUtils.lerp(0.12, 0.3, s);
  const yawScale = THREE.MathUtils.lerp(0.1, 0.28, s);
  const depthResponse = THREE.MathUtils.lerp(0.25, 0.45, s);
  const smoothTime = THREE.MathUtils.lerp(0.45, 0.12, s);
  const maxSpeed = Infinity;
  const yBoost = THREE.MathUtils.lerp(1.2, 1.6, s);

  useEffect(() => {
    const el = containerRef.current; if (!el) return;
    let leaveTimer = null;
    const onMove = e => {
      if (uiFaceActive) return;
      if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
      const r = el.getBoundingClientRect();
      lookTarget.current.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    const onClick = async () => {
      if (scanOnClick) pushScan(performance.now() / 1000);
      if (enableGyro && window.DeviceOrientationEvent?.requestPermission) { try { await DeviceOrientationEvent.requestPermission(); } catch {} }
    };
    const onEnter = () => { if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; } };
    const onLeave = () => {
      if (uiFaceActive) return;
      if (leaveTimer) clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => { lookTarget.current.set(0, 0); tiltTarget.current = 0; yawTarget.current = 0; }, Math.max(0, snapBackDelay || 0));
    };
    el.addEventListener('mousemove', onMove); el.addEventListener('mouseenter', onEnter);
    if (scanOnClick) el.addEventListener('click', onClick);
    el.addEventListener('mouseleave', onLeave);
    return () => { el.removeEventListener('mousemove', onMove); el.removeEventListener('mouseenter', onEnter); el.removeEventListener('mouseleave', onLeave); if (scanOnClick) el.removeEventListener('click', onClick); if (leaveTimer) clearTimeout(leaveTimer); };
  }, [uiFaceActive, snapBackDelay, scanOnClick, enableGyro]);

  useEffect(() => {
    const c = containerRef.current; if (!c) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    rendererRef.current = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(c.clientWidth, c.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    c.appendChild(renderer.domElement);

    const uniforms = {
      iResolution: { value: new THREE.Vector3(c.clientWidth, c.clientHeight, renderer.getPixelRatio()) },
      iTime: { value: 0 }, uSkew: { value: new THREE.Vector2(0, 0) }, uTilt: { value: 0 }, uYaw: { value: 0 },
      uLineThickness: { value: lineThickness }, uLinesColor: { value: srgbColor(linesColor) },
      uScanColor: { value: srgbColor(scanColor) }, uGridScale: { value: gridScale },
      uLineStyle: { value: lineStyle === 'dashed' ? 1 : lineStyle === 'dotted' ? 2 : 0 },
      uLineJitter: { value: Math.max(0, Math.min(1, lineJitter || 0)) },
      uScanOpacity: { value: scanOpacity }, uNoise: { value: noiseIntensity },
      uBloomOpacity: { value: bloomIntensity }, uScanGlow: { value: scanGlow },
      uScanSoftness: { value: scanSoftness }, uPhaseTaper: { value: scanPhaseTaper },
      uScanDuration: { value: scanDuration }, uScanDelay: { value: scanDelay },
      uScanDirection: { value: scanDirection === 'backward' ? 1 : scanDirection === 'pingpong' ? 2 : 0 },
      uScanStarts: { value: new Array(MAX_SCANS).fill(0) }, uScanCount: { value: 0 }
    };
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, depthTest: false });
    materialRef.current = material;
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(quad);

    let composer = null;
    if (enablePost) {
      composer = new EffectComposer(renderer); composerRef.current = composer;
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new BloomEffect({ intensity: 1.0, luminanceThreshold: bloomThreshold, luminanceSmoothing: bloomSmoothing });
      bloom.blendMode.opacity.value = Math.max(0, bloomIntensity); bloomRef.current = bloom;
      const chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(chromaticAberration, chromaticAberration), radialModulation: true, modulationOffset: 0.0 });
      chromaRef.current = chroma;
      const ep = new EffectPass(camera, bloom, chroma); ep.renderToScreen = true; composer.addPass(ep);
    }
    const onResize = () => { renderer.setSize(c.clientWidth, c.clientHeight); material.uniforms.iResolution.value.set(c.clientWidth, c.clientHeight, renderer.getPixelRatio()); if (composerRef.current) composerRef.current.setSize(c.clientWidth, c.clientHeight); };
    window.addEventListener('resize', onResize);

    let last = performance.now();
    const tick = () => {
      const now = performance.now(), dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
      lookCurrent.current.copy(smoothDampVec2(lookCurrent.current, lookTarget.current, lookVel.current, smoothTime, maxSpeed, dt));
      const ts = smoothDampFloat(tiltCurrent.current, tiltTarget.current, { v: tiltVel.current }, smoothTime, maxSpeed, dt);
      tiltCurrent.current = ts.value; tiltVel.current = ts.v;
      const ys = smoothDampFloat(yawCurrent.current, yawTarget.current, { v: yawVel.current }, smoothTime, maxSpeed, dt);
      yawCurrent.current = ys.value; yawVel.current = ys.v;
      const sk = new THREE.Vector2(lookCurrent.current.x * skewScale, -lookCurrent.current.y * yBoost * skewScale);
      material.uniforms.uSkew.value.set(sk.x, sk.y);
      material.uniforms.uTilt.value = tiltCurrent.current * tiltScale;
      material.uniforms.uYaw.value = THREE.MathUtils.clamp(yawCurrent.current * yawScale, -0.6, 0.6);
      material.uniforms.iTime.value = now / 1000;
      renderer.clear(true, true, true);
      composerRef.current ? composerRef.current.render(dt) : renderer.render(scene, camera);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); window.removeEventListener('resize', onResize); material.dispose(); quad.geometry.dispose(); if (composerRef.current) { composerRef.current.dispose(); composerRef.current = null; } renderer.dispose(); renderer.forceContextLoss(); c.removeChild(renderer.domElement); };
  }, [sensitivity, lineThickness, linesColor, scanColor, scanOpacity, gridScale, lineStyle, lineJitter, scanDirection, enablePost, noiseIntensity, bloomIntensity, scanGlow, scanSoftness, scanPhaseTaper, scanDuration, scanDelay, bloomThreshold, bloomSmoothing, chromaticAberration, smoothTime, maxSpeed, skewScale, yBoost, tiltScale, yawScale]);

  useEffect(() => {
    const m = materialRef.current; if (!m) return;
    const u = m.uniforms;
    u.uLineThickness.value = lineThickness; u.uLinesColor.value.copy(srgbColor(linesColor));
    u.uScanColor.value.copy(srgbColor(scanColor)); u.uGridScale.value = gridScale;
    u.uLineStyle.value = lineStyle === 'dashed' ? 1 : lineStyle === 'dotted' ? 2 : 0;
    u.uLineJitter.value = Math.max(0, Math.min(1, lineJitter || 0));
    u.uBloomOpacity.value = Math.max(0, bloomIntensity); u.uNoise.value = Math.max(0, noiseIntensity);
    u.uScanGlow.value = scanGlow; u.uScanOpacity.value = Math.max(0, Math.min(1, scanOpacity));
    u.uScanDirection.value = scanDirection === 'backward' ? 1 : scanDirection === 'pingpong' ? 2 : 0;
    u.uScanSoftness.value = scanSoftness; u.uPhaseTaper.value = scanPhaseTaper;
    u.uScanDuration.value = Math.max(0.05, scanDuration); u.uScanDelay.value = Math.max(0.0, scanDelay);
    if (bloomRef.current) { bloomRef.current.blendMode.opacity.value = Math.max(0, bloomIntensity); bloomRef.current.luminanceMaterial.threshold = bloomThreshold; bloomRef.current.luminanceMaterial.smoothing = bloomSmoothing; }
    if (chromaRef.current) chromaRef.current.offset.set(chromaticAberration, chromaticAberration);
  }, [lineThickness, linesColor, scanColor, gridScale, lineStyle, lineJitter, bloomIntensity, bloomThreshold, bloomSmoothing, chromaticAberration, noiseIntensity, scanGlow, scanOpacity, scanDirection, scanSoftness, scanPhaseTaper, scanDuration, scanDelay]);

  useEffect(() => {
    if (!enableGyro) return;
    const h = e => { if (uiFaceActive) return; const g = e.gamma ?? 0, b = e.beta ?? 0; lookTarget.current.set(THREE.MathUtils.clamp(g / 45, -1, 1), THREE.MathUtils.clamp(-b / 30, -1, 1)); tiltTarget.current = THREE.MathUtils.degToRad(g) * 0.4; };
    window.addEventListener('deviceorientation', h);
    return () => window.removeEventListener('deviceorientation', h);
  }, [enableGyro, uiFaceActive]);

  useEffect(() => {
    let canceled = false;
    (async () => { try { await Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(modelsPath), faceapi.nets.faceLandmark68TinyNet.loadFromUri(modelsPath)]); if (!canceled) setModelsReady(true); } catch { if (!canceled) setModelsReady(false); } })();
    return () => { canceled = true; };
  }, [modelsPath]);

  useEffect(() => {
    let stop = false, lastDetect = 0; const video = videoRef.current;
    const start = async () => {
      if (!enableWebcam || !modelsReady || !video) return;
      try { const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); video.srcObject = stream; await video.play(); } catch { return; }
      const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
      const detect = async ts => {
        if (stop) return;
        if (ts - lastDetect >= 33) {
          lastDetect = ts;
          try {
            const res = await faceapi.detectSingleFace(video, opts).withFaceLandmarks(true);
            if (res?.detection) {
              const box = res.detection.box, vw = video.videoWidth || 1, vh = video.videoHeight || 1;
              const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.5;
              medianPush(bufX.current, (cx / vw) * 2 - 1, 5); medianPush(bufY.current, (cy / vh) * 2 - 1, 5);
              const look = new THREE.Vector2(Math.tanh(median(bufX.current)), Math.tanh(median(bufY.current)));
              const fs = Math.min(1, Math.hypot(box.width / vw, box.height / vh));
              lookTarget.current.copy(look.multiplyScalar(1 + depthResponse * (fs - 0.25)));
              const le = centroid(res.landmarks.getLeftEye()), re = centroid(res.landmarks.getRightEye());
              medianPush(bufT.current, Math.atan2(re.y - le.y, re.x - le.x), 5);
              tiltTarget.current = median(bufT.current);
              const nose = res.landmarks.getNose(), tip = nose[nose.length - 1] || nose[Math.floor(nose.length / 2)];
              const jaw = res.landmarks.getJawOutline(), lc = jaw[3] || jaw[2], rc = jaw[13] || jaw[14];
              const ed = Math.hypot(re.x - le.x, re.y - le.y) + 1e-6;
              let ys2 = THREE.MathUtils.clamp((dist2(tip, rc) - dist2(tip, lc)) / (ed * 1.6), -1, 1);
              medianPush(bufYaw.current, Math.tanh(ys2), 5); yawTarget.current = median(bufYaw.current);
              setUiFaceActive(true);
            } else setUiFaceActive(false);
          } catch { setUiFaceActive(false); }
        }
        'requestVideoFrameCallback' in HTMLVideoElement.prototype ? video.requestVideoFrameCallback(() => detect(performance.now())) : requestAnimationFrame(detect);
      };
      requestAnimationFrame(detect);
    };
    start();
    return () => { stop = true; if (video) { const s = video.srcObject; if (s) s.getTracks().forEach(t => t.stop()); video.pause(); video.srcObject = null; } };
  }, [enableWebcam, modelsReady, depthResponse]);

  return (
    <div ref={containerRef} className={`gridscan${className ? ` ${className}` : ''}`} style={style}>
      {showPreview && (
        <div className="gridscan__preview">
          <video ref={videoRef} muted playsInline autoPlay className="gridscan__video" />
          <div className="gridscan__badge">{enableWebcam ? modelsReady ? uiFaceActive ? 'Face: tracking' : 'Face: searching' : 'Loading models' : 'Webcam disabled'}</div>
        </div>
      )}
    </div>
  );
};

export default GridScan;
