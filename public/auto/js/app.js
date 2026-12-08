{
  'use strict';
  const T = THREE, D = window.AUTO_DATA, F = D.f11, $ = id => document.getElementById(id);
  T.ColorManagement.legacyMode = false;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => String(n).replace('.', ',');
  const KEY = 'autoatlass-f11-v1';
  const st = { variant: '520d', gear: 'AT', color: 'A52', wheel: 'm18', xd: false, pano: false, beige: false };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* bez atmiņas */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignorē */ } };
  const V = () => F.variants.find(v => v.id === st.variant) || F.variants[0];
  function fixState() { const v = V(); if (!v.gears.includes(st.gear)) st.gear = v.gears[0]; if (!v.xd) st.xd = false; if (st.xd) st.gear = 'AT'; }
  fixState();

  /* ================= 3D studija ================= */
  const view = { mode: 'ext', sys: null, part: null, hov: null, explode: 0, exT: 0 };
  let R, scene, cam, ctl, car = null, fly = null, active = false, xrayMat, ghostMat, hiMat, hovMat;
  const HOME = { t: [0, 0.48, 0], dir: [1, 0.3, 0.92], d: 8.8 };
  const DIRS = { engine: [0.9, 0.75, 0.7], gearbox: [0.5, 0.5, 1], driveline: [0.2, 0.75, 1], front: [0.75, 0.35, 1], rear: [-0.8, 0.35, 1], wheels: [0.55, 0.2, 1], brakes: [0.6, 0.55, 1], steering: [0.4, 0.6, -1], exhaust: [-0.2, 0.55, 1], fuel: [-0.4, 0.8, 1], cooling: [1, 0.45, 0.6], electric: [-0.3, 0.8, 1], interior: [0.35, 0.95, 0.75], body: [0.95, 0.45, 1] };

  function studioEnv() {
    const s = new T.Scene();
    const room = new T.Mesh(new T.BoxGeometry(30, 14, 30), new T.MeshBasicMaterial({ color: 0x24262a, side: T.BackSide })); room.position.y = 6; s.add(room);
    const panel = (w, h, p, r, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: T.DoubleSide })); m.position.set(...p); m.rotation.set(...r); s.add(m); };
    panel(14, 5, [0, 12.5, 0], [Math.PI / 2, 0, 0], 6);
    panel(12, 2.2, [0, 3.5, -14.5], [0, 0, 0], 3);
    panel(12, 2.2, [0, 3.5, 14.5], [0, Math.PI, 0], 2.2);
    panel(1.4, 8, [-14.5, 4, 5], [0, Math.PI / 2, 0], 4.5);
    panel(1.4, 8, [14.5, 4, -5], [0, -Math.PI / 2, 0], 4.5);
    const fl = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ color: 0x0d0e10 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.99; s.add(fl);
    return s;
  }
  function contactShadow() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 64, 4, 128, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.setTransform(1, 0, 0, 0.5, 0, 32); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const m = new T.Mesh(new T.PlaneGeometry(6.6, 2.9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.003; return m;
  }
  function initThree() {
    const stage = $('stage');
    R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    stage.prepend(R.domElement);
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(30, 1, 0.05, 80);
    ctl = new T.OrbitControls(cam, R.domElement);
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.minDistance = 1.0; ctl.maxDistance = 15; ctl.maxPolarAngle = Math.PI * 0.49; ctl.autoRotate = true; ctl.autoRotateSpeed = 0.55;
    ctl.addEventListener('start', () => { fly = null; ctl.autoRotate = false; $('tSpin').classList.remove('on'); $('hint').style.opacity = 0; });
    const pm = new T.PMREMGenerator(R);
    scene.environment = pm.fromScene(studioEnv(), 0.03).texture;
    const key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(2.5, 9, 3.5); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); key.shadow.radius = 5; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
    scene.add(key, new T.HemisphereLight(0xe4ecff, 0x1a1b1e, 0.35));
    const sh = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.32 })); sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; scene.add(sh);
    scene.add(contactShadow());
    const ring = new T.Mesh(new T.RingGeometry(3.6, 3.62, 160), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
    xrayMat = new T.ShaderMaterial({
      uniforms: { c: { value: new T.Color(0x86b0ff) }, o: { value: 0.55 } },
      vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform vec3 c;uniform float o;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.4);gl_FragColor=vec4(c,f*o+0.015);}',
      transparent: true, depthWrite: false, side: T.DoubleSide
    });
    ghostMat = new T.MeshBasicMaterial({ color: 0x9db8ff, transparent: true, opacity: 0.05, depthWrite: false });
    hiMat = new T.MeshStandardMaterial({ color: 0x2f6bff, emissive: 0x2f6bff, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.35 });
    hovMat = new T.MeshStandardMaterial({ color: 0x7ea2ff, emissive: 0x2f6bff, emissiveIntensity: 0.3, metalness: 0.3, roughness: 0.35 });
    new ResizeObserver(resize).observe(stage); resize();
    setHome(true);
    bindStage();
    window.__aa = { cam: () => cam, ctl: () => ctl, flyTo };
    requestAnimationFrame(loop);
  }
  function resize() {
    if (!R) return; const s = $('stage'), w = s.clientWidth, h = s.clientHeight;
    R.setSize(w, h, false); cam.aspect = w / Math.max(h, 1); cam.updateProjectionMatrix();
  }
  const fitK = () => { const a = cam.aspect; return a < 1.25 ? Math.pow(1.25 / a, 0.85) : 1; };
  function flyTo(t, dir, d, instant) {
    const tv = new T.Vector3(...t), dv = new T.Vector3(...dir).normalize(), p = tv.clone().addScaledVector(dv, d * fitK());
    if (instant) { cam.position.copy(p); ctl.target.copy(tv); ctl.update(); fly = null; return; }
    fly = { t0: performance.now(), dur: 950, p0: cam.position.clone(), p1: p, c0: ctl.target.clone(), c1: tv };
  }
  function setHome(instant) { flyTo(HOME.t, HOME.dir, HOME.d, instant); }

  function disposeTree(o) { o.traverse(m => { if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); }); }
  function buildCar() {
    const keepSys = view.sys && view.sys.id;
    if (car) { scene.remove(car.root); disposeTree(car.root); }
    const v = V(), w = F.wheels.find(x => x.id === st.wheel) || F.wheels[1];
    const cfg = { v: Object.assign({}, v, { gear: st.gear, xdrive: st.xd, axle: num(v.axle) }), wheel: w.style, inch: w.inch, wheelName: w.name, tyre: w.tyre, pano: st.pano, beige: st.beige };
    car = CarLab.build(cfg);
    scene.add(car.root);
    car.pick = [];
    car.systems.forEach(s => s.parts.forEach(p => p.objs.forEach(o => o.traverse(m => { if (m.isMesh) car.pick.push(m); }))));
    view.sys = keepSys ? car.S[keepSys] : null; view.part = null; view.hov = null; view.sysChanged = true;
    paint(); applyLook(); renderParts(); renderGroups(); makePins();
  }
  function paint() {
    const c = F.colors.find(x => x.id === st.color) || F.colors[0], m = CarLab.MAT.paint;
    m.color.set(c.hex); m.metalness = c.metal ? 0.6 : 0.04; m.roughness = c.metal ? 0.34 : 0.24; m.needsUpdate = true;
  }
  function meshVisible(m, mode, sel) {
    const s = m.userData.sys, p = m.userData.part;
    if (!s) return true;
    if (p && p.panel) return !!sel && sel.id === 'body';
    if (sel) return true;
    if (mode !== 'ext') return true;
    if (s.id === 'wheels' || s.id === 'interior') return true;
    if (s.id === 'brakes' && p && p.n <= 4) return true;
    if (s.id === 'exhaust' && p && /uzgaļi/.test(p.name)) return true;
    if (s.id === 'steering' && p && /Stūre ar/.test(p.name)) return true;
    return false;
  }
  function applyLook() {
    if (!car) return;
    const mode = view.mode, sel = view.sys, xr = mode !== 'ext' || !!sel;
    const bodySel = sel && sel.id === 'body';
    car.body.mesh.visible = !bodySel;
    car.body.mesh.material = xr ? xrayMat : car.body.mesh.userData.mats;
    xrayMat.uniforms.o.value = sel ? 0.3 : 0.6;
    car.details.visible = !bodySel;
    car.details.traverse(o => { if (o.isMesh) o.material = xr ? xrayMat : o.userData.mat; });
    car.systems.forEach(s => s.group.traverse(m => {
      if (!m.isMesh) return;
      m.visible = meshVisible(m, mode, sel);
      if (!m.userData.sys) return;
      const p = m.userData.part, mine = sel && m.userData.sys === sel;
      let mat = m.userData.mat;
      if (sel && !mine) mat = ghostMat;
      if (mine && view.part && p === view.part) mat = hiMat;
      else if (view.hov && p === view.hov && (!sel || mine)) mat = hovMat;
      m.material = mat;
      m.castShadow = !(sel && !mine);
    }));
    $('mExt').classList.toggle('on', mode === 'ext' && !sel);
    $('mXray').classList.toggle('on', (mode === 'xray' || !!sel) && view.exT === 0);
    $('mExp').classList.toggle('on', view.exT === 1);
  }
  function setMode(m) {
    if (m === 'ext') { view.sys = null; view.part = null; view.exT = 0; view.mode = 'ext'; setHome(); }
    else if (m === 'xray') { view.mode = 'xray'; if (view.exT && view.sys) { view.exT = 0; focusSys(view.sys); } view.exT = 0; }
    else { view.mode = 'xray'; view.exT = 1; if (!view.sys) { selectSys(car.S.engine); return; } focusSys(view.sys); }
    applyLook(); makePins(); renderParts();
  }
  function selectSys(s, keepCam) {
    view.sys = s; view.part = null; view.hov = null; view.sysChanged = true;
    if (s) { if (view.mode === 'ext') view.mode = 'xray'; if (!keepCam) focusSys(s); ctl.autoRotate = false; $('tSpin').classList.remove('on'); }
    else { view.exT = 0; }
    showTab('parts'); applyLook(); makePins(); renderParts();
  }
  function focusSys(s) { flyTo(s.focus.c, DIRS[s.id] || [1, 0.5, 1], s.focus.d * 1.45 * (view.exT ? 1.35 : 1)); }
  function selectPart(p) {
    view.part = view.part === p ? null : p;
    applyLook(); renderParts(); markPins();
    if (view.part && view.part.objs.length) {
      const c = partCenter(view.part); if (c) { const dir = cam.position.clone().sub(ctl.target).normalize(); fly = { t0: performance.now(), dur: 700, p0: cam.position.clone(), p1: c.clone().addScaledVector(dir, cam.position.distanceTo(ctl.target)), c0: ctl.target.clone(), c1: c }; }
    }
  }
  const box = new T.Box3(), tmpB = new T.Box3();
  function partCenter(p) {
    box.makeEmpty();
    p.objs.forEach(o => { if (!o.visible) return; o.updateWorldMatrix(true, true); tmpB.setFromObject(o); if (!tmpB.isEmpty()) box.union(tmpB); });
    return box.isEmpty() ? null : box.getCenter(new T.Vector3());
  }

  /* ----- piespraudes ----- */
  let pins = [];
  const EXT_PINS = ['engine', 'front', 'rear', 'brakes', 'interior'];
  function makePins() {
    const L = $('pins'); L.innerHTML = ''; pins = [];
    if (!car) return;
    if (view.sys) {
      view.sys.parts.forEach(p => { if (!p.objs.length) return; const b = document.createElement('button'); b.className = 'pin'; b.innerHTML = `<i>${p.n}</i><span>${esc(p.name)}</span>`; b.onclick = e => { e.stopPropagation(); selectPart(p); }; b.onmouseenter = () => hover(p); b.onmouseleave = () => hover(null); L.appendChild(b); pins.push({ el: b, p }); });
    } else {
      car.systems.forEach((s, i) => {
        if (view.mode === 'ext') return;
        const b = document.createElement('button'); b.className = 'pin' + (view.mode === 'ext' ? ' dot' : '');
        b.innerHTML = `<i>${view.mode === 'ext' ? '' : i + 1}</i><span>${esc(s.name)}</span>`; b.onclick = e => { e.stopPropagation(); selectSys(s); };
        L.appendChild(b); pins.push({ el: b, s, c: new T.Vector3(...s.focus.c) });
      });
    }
    markPins();
  }
  function markPins() { pins.forEach(q => q.el.classList.toggle('sel', !!q.p && q.p === view.part)); }
  const pv = new T.Vector3();
  function updatePins() {
    const s = $('stage'), w = s.clientWidth, h = s.clientHeight;
    pins.forEach(q => {
      const c = q.p ? partCenter(q.p) : q.c;
      if (!c) { q.el.style.display = 'none'; return; }
      pv.copy(c).project(cam);
      const off = pv.z > 1 || Math.abs(pv.x) > 1.05 || Math.abs(pv.y) > 1.05;
      q.el.style.display = off ? 'none' : '';
      q.el.style.left = ((pv.x + 1) / 2 * w) + 'px'; q.el.style.top = ((1 - pv.y) / 2 * h) + 'px';
    });
  }

  /* ----- peles izvēle ----- */
  const rc = new T.Raycaster(), ptr = new T.Vector2(); let down = null, lastMove = null;
  function pickAt(e) {
    const r = R.domElement.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    rc.setFromCamera(ptr, cam);
    const list = car.pick.filter(m => m.visible && m.material !== ghostMat && (!view.sys || m.userData.sys === view.sys));
    const hit = rc.intersectObjects(list, false)[0];
    return hit ? hit.object : null;
  }
  function hover(p) { if (view.hov === p) return; view.hov = p; applyLook(); document.querySelectorAll('.item[data-p]').forEach(el => el.classList.toggle('hov', !!p && +el.dataset.p === p.n)); }
  function bindStage() {
    const cv = R.domElement, tip = $('tip');
    cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    cv.addEventListener('pointermove', e => { lastMove = e; });
    cv.addEventListener('pointerleave', () => { lastMove = null; tip.style.display = 'none'; hover(null); });
    cv.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || !car) return;
      const m = pickAt(e);
      if (!m) return;
      const s = m.userData.sys, p = m.userData.part;
      if (!view.sys || view.sys !== s) {
        if (view.mode === 'ext' && !view.sys && (s.id === 'wheels' || s.id === 'interior')) { selectSys(s); return; }
        selectSys(s);
      } else if (p) selectPart(p);
    });
  }
  function doHover() {
    if (!lastMove || !car || fly) return;
    const e = lastMove; lastMove = null;
    if (e.buttons) return;
    const m = pickAt(e), tip = $('tip');
    if (!m) { tip.style.display = 'none'; hover(null); R.domElement.style.cursor = ''; return; }
    const s = m.userData.sys, p = m.userData.part, r = $('stage').getBoundingClientRect();
    tip.innerHTML = view.sys ? `${p.n}. ${esc(p.name)}<small>${esc(s.name)}</small>` : `${esc(s.name)}<small>${esc(p.name)}</small>`;
    tip.style.display = 'block'; tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
    R.domElement.style.cursor = 'pointer';
    hover(view.sys ? p : null);
  }

  /* ----- cikls ----- */
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    if (!active || document.hidden) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (fly) {
      const t = Math.min((now - fly.t0) / fly.dur, 1), k = ease(t);
      cam.position.lerpVectors(fly.p0, fly.p1, k); ctl.target.lerpVectors(fly.c0, fly.c1, k);
      if (t >= 1) fly = null;
    }
    ctl.update();
    if (car) {
      const prev = view.explode;
      view.explode += (view.exT - view.explode) * Math.min(1, dt * 5);
      if (Math.abs(view.explode - view.exT) < 0.001) view.explode = view.exT;
      if (prev !== view.explode || view.sysChanged) {
        car.systems.forEach(s => s.parts.forEach(p => p.objs.forEach(o => {
          if (!o.userData.base) return; const a = s === view.sys ? view.explode : 0, ex = o.userData.ex || p.ex;
          o.position.copy(o.userData.base).addScaledVector(ex, a);
        })));
        view.sysChanged = false;
      }
      if (view.mode === 'ext' && !view.sys && ctl.autoRotate) car.wheels.forEach(w => { w.userData.spin.rotation.z -= dt * 0.0; });
    }
    doHover();
    R.render(scene, cam);
    updatePins();
  }

  /* ================= panelis ================= */
  function showTab(t) {
    $('tabCfg').classList.toggle('on', t === 'cfg'); $('tabParts').classList.toggle('on', t === 'parts');
    $('pCfg').hidden = t !== 'cfg'; $('pParts').hidden = t !== 'parts';
  }
  $('tabCfg').onclick = () => showTab('cfg'); $('tabParts').onclick = () => showTab('parts');

  function renderCfg() {
    const v = V();
    $('optVar').innerHTML = F.variants.map(x => `<button class="opt${x.id === st.variant ? ' on' : ''}" data-v="${x.id}"><span><b>${x.name}</b><small>${x.code} · ${x.disp}</small></span><span class="r">${x.kw} kW<small>${x.hp} ZS</small></span></button>`).join('');
    $('optGear').innerHTML = [['AT', 'Automātiskā', '8 pak. ZF 8HP'], ['MT', 'Manuālā', '6 pakāpes']].map(([id, n, s]) => `<button class="opt${st.gear === id ? ' on' : ''}" data-g="${id}" ${v.gears.includes(id) && !(id === 'MT' && st.xd) ? '' : 'disabled'}><span><b style="font-size:15px">${n}</b><small>${s}</small></span></button>`).join('');
    $('optCol').innerHTML = F.colors.map(c => `<button data-c="${c.id}" class="${c.id === st.color ? 'on' : ''}" title="${esc(c.name)} (${c.code})" aria-label="${esc(c.name)}" style="background:${c.metal ? `radial-gradient(circle at 35% 30%,color-mix(in srgb,${c.hex} 55%,#fff),${c.hex} 55%,color-mix(in srgb,${c.hex} 70%,#000))` : c.hex}"></button>`).join('');
    const c = F.colors.find(x => x.id === st.color) || F.colors[0];
    $('colName').innerHTML = `<b>${esc(c.name)}</b> · kods ${esc(c.code)}${c.metal ? ' · metālisks' : ' · nemetālisks'}`;
    $('optWheel').innerHTML = F.wheels.map(w => `<button class="opt${w.id === st.wheel ? ' on' : ''}" data-w="${w.id}"><span><b>${w.inch}"</b> <span style="font-weight:600">${esc(w.name)}</span><small>${esc(w.tyre)}</small></span></button>`).join('');
    $('xd').checked = st.xd; $('xd').disabled = !v.xd; $('pano').checked = st.pano; $('beige').checked = st.beige;
    $('xdNote').textContent = v.xd ? 'Tikai ar automātisko kārbu' : `${v.name} versijai F11 nebija pieejama`;
    $('engNote').textContent = v.code;
    $('ttlVar').textContent = v.name + (st.xd ? ' xDrive' : '');
    $('mineTxt').textContent = `BMW F11 ${v.name}${st.xd ? ' xDrive' : ''} · 2012`;
    const figs = [[`${v.kw} kW`, `Jauda · ${v.hp} ZS`], [`${v.nm} Nm`, `Griezes moments`], [`${st.gear === 'MT' ? '≈ ' : ''}${num(st.gear === 'MT' ? +(v.acc + 0.1).toFixed(1) : v.acc)} s`, '0–100 km/h'], [`${v.vmax} km/h`, 'Maks. ātrums'], [`≈ ${num(v.cons)} l`, 'Patēriņš / 100 km']];
    $('figs').innerHTML = figs.map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('');
    renderSpec(); renderCmp();
  }
  function onCfg(change, rebuild) {
    change(); fixState(); save(); renderCfg();
    if (rebuild && R) { $('load').classList.remove('done'); $('loadBar').style.width = '60%'; setTimeout(() => { buildCar(); $('loadBar').style.width = '100%'; $('load').classList.add('done'); }, 30); }
    else if (car) paint();
  }
  $('optVar').onclick = e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v !== st.variant) onCfg(() => st.variant = b.dataset.v, true); };
  $('optGear').onclick = e => { const b = e.target.closest('[data-g]'); if (b && !b.disabled && b.dataset.g !== st.gear) onCfg(() => st.gear = b.dataset.g, true); };
  $('optCol').onclick = e => { const b = e.target.closest('[data-c]'); if (b) onCfg(() => st.color = b.dataset.c, false); };
  $('optWheel').onclick = e => { const b = e.target.closest('[data-w]'); if (b && b.dataset.w !== st.wheel) onCfg(() => st.wheel = b.dataset.w, true); };
  $('xd').onchange = e => onCfg(() => st.xd = e.target.checked, true);
  $('pano').onchange = e => onCfg(() => st.pano = e.target.checked, true);
  $('beige').onchange = e => onCfg(() => st.beige = e.target.checked, true);

  function renderParts() {
    const cr = $('crumb'), pb = $('partsBody');
    if (!car) { pb.innerHTML = '<p class="note">Ielādē…</p>'; return; }
    const s = view.sys, p = view.part;
    cr.innerHTML = `<button data-go="all">Visas grupas</button>` + (s ? ` › ${p ? `<button data-go="sys">${esc(s.name)}</button> › <span>${p.n}. ${esc(p.name)}</span>` : `<span>${esc(s.name)}</span>`}` : '');
    if (!s) {
      pb.innerHTML = `<div class="list">${car.systems.map((x, i) => `<button class="item" data-s="${x.id}"><i>${i + 1}</i><span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small></span><em>${x.parts.length} det.</em></button>`).join('')}</div><p class="note">Padoms: rentgena režīmā klikšķini uz jebkura mezgla tieši 3D skatā.</p>`;
      return;
    }
    const det = p ? `<div class="card"><h4>${p.n}. ${esc(p.name)}</h4><p>${esc(p.desc)}</p><dl><dt>Grupa</dt><dd>${esc(s.name)}</dd><dt>Daudzums</dt><dd>${p.qty} gab.</dd><dt>Pozīcija shēmā</dt><dd>${p.n}</dd><dt>Konfigurācija</dt><dd>${esc(V().name)} · ${esc(V().code)}</dd></dl><div class="btns"><button class="btn" data-step="-1">‹ Iepriekšējā</button><button class="btn" data-step="1">Nākamā ›</button></div></div>` : '';
    pb.innerHTML = `<p style="margin:0 0 12px;color:var(--mute);font-size:15px">${esc(s.desc)}</p>
      <div class="btns" style="margin:0 0 14px"><button class="btn${view.exT ? ' pri' : ''}" data-ex>${view.exT ? 'Salikt kopā' : 'Izjaukt mezglu'}</button><button class="btn" data-go="all">‹ Visas grupas</button></div>
      <div class="list">${s.parts.map(x => `<button class="item${x === p ? ' on' : ''}" data-p="${x.n}"><i>${x.n}</i><span><b>${esc(x.name)}</b>${x === p ? '' : `<small>${esc(x.desc.length > 70 ? x.desc.slice(0, 68) + '…' : x.desc)}</small>`}</span><em>× ${x.qty}</em></button>${x === p ? det : ''}`).join('')}</div>`;
  }
  $('pParts').addEventListener('click', e => {
    const g = e.target.closest('[data-go]'), si = e.target.closest('[data-s]'), pi = e.target.closest('[data-p]'), ex = e.target.closest('[data-ex]'), stp = e.target.closest('[data-step]');
    if (g) { if (g.dataset.go === 'all') { selectSys(null); view.mode = 'xray'; applyLook(); makePins(); flyTo(HOME.t, HOME.dir, HOME.d); } else { view.part = null; applyLook(); renderParts(); markPins(); } }
    else if (si) selectSys(car.S[si.dataset.s]);
    else if (ex) { view.exT = view.exT ? 0 : 1; focusSys(view.sys); applyLook(); renderParts(); }
    else if (stp) { const ps = view.sys.parts, i = ps.indexOf(view.part), n = ps[(i + +stp.dataset.step + ps.length) % ps.length]; view.part = null; selectPart(n); }
    else if (pi) selectPart(view.sys.parts[+pi.dataset.p - 1]);
  });
  $('pParts').addEventListener('mouseover', e => { const pi = e.target.closest('[data-p]'); if (view.sys) hover(pi ? view.sys.parts[+pi.dataset.p - 1] : null); });
  $('mExt').onclick = () => setMode('ext'); $('mXray').onclick = () => setMode('xray'); $('mExp').onclick = () => setMode('exp');
  $('tSpin').onclick = () => { ctl.autoRotate = !ctl.autoRotate; $('tSpin').classList.toggle('on', ctl.autoRotate); };
  $('tReset').onclick = () => { setHome(); };
  $('tFull').onclick = () => { const s = $('stage'); try { if (document.fullscreenElement) document.exitFullscreen(); else s.requestFullscreen().catch(() => {}); } catch (e) { /* nav atļauts */ } };

  /* ----- tehniskie dati ----- */
  function renderSpec() {
    const v = V(), MT = st.gear === 'MT';
    $('specTitle').textContent = `Tehniskie dati: ${v.name}${st.xd ? ' xDrive' : ''} Touring`;
    $('specLead').textContent = `${v.disp}, ${v.kw} kW (${v.hp} ZS), ${MT ? '6 pakāpju manuālā' : '8 pakāpju automātiskā'} pārnesumkārba, ${st.xd ? 'pilnpiedziņa xDrive' : 'aizmugurējo riteņu piedziņa'}.`;
    const tbl = (h, rows) => `<div><h3>${h}</h3><table>${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></div>`;
    $('spec').innerHTML = [
      tbl('Dzinējs', [['Motora kods', v.code], ['Izkārtojums', v.cyl === 8 ? 'V8, turbo' : `R${v.cyl}, turbo`], ['Darba tilpums', `${v.cc} cm³`], ['Jauda', `${v.kw} kW (${v.hp} ZS) pie ${v.rpm} apgr./min`], ['Griezes moments', `${v.nm} Nm pie ${v.nmAt} apgr./min`], ['Degviela', v.fuel === 'd' ? 'Dīzelis, common-rail' : 'Benzīns, tiešā iesmidzināšana'], ['Sadales piedziņa', v.chainRear ? 'Ķēde, motora aizmugurē' : 'Ķēde']]),
      tbl('Transmisija un veiktspēja', [['Pārnesumkārba', MT ? '6 pak. manuālā' : '8 pak. automātiskā ZF 8HP'], ['Piedziņa', st.xd ? 'xDrive pilnpiedziņa' : 'Aizmugurējā'], ['0–100 km/h', `≈ ${num(v.acc)} s`], ['Maks. ātrums', `${v.vmax} km/h${v.vmax === 250 ? ' (ierobežots)' : ''}`], ['Patēriņš, kombinētais', `≈ ${num(v.cons)} l/100 km`], ['CO₂', `≈ ${v.co2} g/km`], ['Pašmasa (ES)', `≈ ${v.mass + (st.xd ? 70 : 0)} kg`]]),
      tbl('Izmēri un ietilpība', F.dims),
      tbl('Šasija un virsbūve', F.chassis)
    ].join('');
  }
  function renderCmp() {
    $('cmp').innerHTML = `<thead><tr><th>Versija</th><th>Motors</th><th>kW / ZS</th><th>Nm</th><th>0–100</th><th>km/h</th><th>l/100 km</th></tr></thead><tbody>` +
      F.variants.map(v => `<tr data-v="${v.id}" class="${v.id === st.variant ? 'on' : ''}"><td><b>${v.name}</b></td><td>${v.code}</td><td>${v.kw} / ${v.hp}</td><td>${v.nm}</td><td>≈ ${num(v.acc)} s</td><td>${v.vmax}</td><td>≈ ${num(v.cons)}</td></tr>`).join('') + '</tbody>';
  }
  $('cmp').onclick = e => { const r = e.target.closest('[data-v]'); if (r && r.dataset.v !== st.variant) { onCfg(() => st.variant = r.dataset.v, true); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
  function renderGroups() {
    if (!car) return;
    $('groups').innerHTML = car.systems.map((s, i) => `<button class="grp" data-s="${s.id}"><i>${String(i + 1).padStart(2, '0')}</i><b>${esc(s.name)}</b><small>${esc(s.desc)} · ${s.parts.length} detaļas</small></button>`).join('');
  }
  $('groups').onclick = e => { const b = e.target.closest('[data-s]'); if (b && car) { window.scrollTo({ top: 0, behavior: 'smooth' }); selectSys(car.S[b.dataset.s]); } };

  /* ================= katalogs ================= */
  const SIL = {
    'Sedans': 'M10 58 L10 49 Q12 41 34 39 L72 36 L98 21 Q108 17 128 17 L160 18 Q174 19 190 35 L218 39 Q230 41 230 51 L230 58 Z',
    'Universālis': 'M10 58 L10 49 Q12 41 34 39 L72 36 L98 21 Q106 17 124 17 L208 18 Q218 19 223 32 L229 41 L230 58 Z',
    'Apvidus': 'M12 58 L12 44 Q14 35 36 33 L68 31 L90 13 Q97 10 112 10 L206 11 Q217 12 222 25 L228 38 L228 58 Z',
    'Hečbeks': 'M28 58 L28 49 Q30 41 50 39 L80 36 L104 19 Q111 16 126 16 L184 17 Q196 18 202 33 L210 43 L210 58 Z'
  };
  const WH = { 'Hečbeks': [62, 178], 'Apvidus': [54, 186] };
  const cf = { q: '', brand: new Set(), body: new Set(), fuel: new Set(), y1: 1995, y2: 2025, only: false };
  const uniq = k => [...new Set(D.catalog.flatMap(c => [].concat(c[k])))];
  function chips(id, set, vals) { $(id).innerHTML = vals.map(v => `<button class="chip${set.has(v) ? ' on' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v; set.has(v) ? set.delete(v) : set.add(v); b.classList.toggle('on'); renderCat(); }; }
  function initCat() {
    chips('fBrand', cf.brand, uniq('brand')); chips('fBody', cf.body, uniq('body')); chips('fFuel', cf.fuel, uniq('fuel'));
    const yrs = []; for (let y = 1995; y <= 2025; y++) yrs.push(y);
    $('y1').innerHTML = yrs.map(y => `<option${y === cf.y1 ? ' selected' : ''}>${y}</option>`).join('');
    $('y2').innerHTML = yrs.map(y => `<option${y === cf.y2 ? ' selected' : ''}>${y}</option>`).join('');
    $('y1').onchange = e => { cf.y1 = +e.target.value; renderCat(); }; $('y2').onchange = e => { cf.y2 = +e.target.value; renderCat(); };
    $('q').oninput = e => { cf.q = e.target.value.trim().toLowerCase(); renderCat(); };
    $('only3d').onchange = e => { cf.only = e.target.checked; renderCat(); };
    $('fReset').onclick = () => { cf.q = ''; cf.brand.clear(); cf.body.clear(); cf.fuel.clear(); cf.y1 = 1995; cf.y2 = 2025; cf.only = false; $('q').value = ''; $('only3d').checked = false; initCat(); };
    renderCat();
  }
  function renderCat() {
    const lo = Math.min(cf.y1, cf.y2), hi = Math.max(cf.y1, cf.y2);
    const list = D.catalog.filter(c => (!cf.brand.size || cf.brand.has(c.brand)) && (!cf.body.size || cf.body.has(c.body)) && (!cf.fuel.size || c.fuel.some(f => cf.fuel.has(f))) && c.to >= lo && c.from <= hi && (!cf.only || c.ready) && (!cf.q || `${c.brand} ${c.series} ${c.gen}`.toLowerCase().includes(cf.q)))
      .sort((a, b) => (b.ready ? 1 : 0) - (a.ready ? 1 : 0) || a.brand.localeCompare(b.brand) || a.series.localeCompare(b.series) || b.from - a.from);
    $('count').textContent = `${list.length} ${list.length % 10 === 1 && list.length % 100 !== 11 ? 'modelis' : 'modeļi'} no ${D.catalog.length}`;
    $('cards').innerHTML = list.length ? list.map(c => {
      const [w1, w2] = WH[c.body] || [58, 184], dark = c.ready;
      const svg = `<svg viewBox="0 0 240 72" aria-hidden="true"><path d="${SIL[c.body]}" fill="${dark ? '#e9edf2' : 'currentColor'}" opacity="${dark ? 1 : 0.22}"/><path d="${SIL[c.body]}" fill="none" stroke="${dark ? '#fff' : 'currentColor'}" stroke-opacity=".35"/>${[w1, w2].map(x => `<circle cx="${x}" cy="58" r="13" fill="${dark ? '#121417' : 'var(--bg2)'}"/><circle cx="${x}" cy="58" r="10" fill="${dark ? '#8b939c' : 'currentColor'}" opacity="${dark ? 1 : 0.35}"/>`).join('')}</svg>`;
      const inner = `<div class="pic">${svg}<span class="badge${c.ready ? '' : ' soon'}">${c.ready ? '3D gatavs' : 'Drīzumā'}</span></div><div class="tx"><small>${esc(c.brand)} · ${esc(c.series)}</small><b>${esc(c.gen)}</b><div class="meta"><span>${esc(c.body)}</span><span>${c.from}–${c.to}</span></div></div>`;
      return c.ready ? `<a class="mc ready" href="#${c.id}">${inner}</a>` : `<div class="mc" title="Šis modelis vēl tiek gatavots">${inner}</div>`;
    }).join('') : '<div class="empty">Neviens modelis neatbilst filtriem. Pamēģini paplašināt gadus vai notīrīt filtrus.</div>';
  }

  /* ================= maršruti ================= */
  function route() {
    const h = location.hash.slice(1), cat = h === 'katalogs';
    $('vCar').classList.toggle('on', !cat); $('vCat').classList.toggle('on', cat);
    $('nCat').classList.toggle('on', cat); $('nCar').classList.toggle('on', !cat);
    active = !cat;
    if (!cat && !R) {
      $('loadBar').style.width = '25%';
      setTimeout(() => {
        try { initThree(); $('loadBar').style.width = '55%'; buildCar(); $('loadBar').style.width = '100%'; setTimeout(() => $('load').classList.add('done'), 150); }
        catch (err) { $('load').firstElementChild.textContent = 'Neizdevās palaist 3D skatu: pārlūks neatbalsta WebGL vai tas ir izslēgts.'; console.error(err); }
      }, 40);
    }
    if (!cat) resize();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  renderCfg(); renderParts(); initCat(); route();
}
