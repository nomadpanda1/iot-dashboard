(function () {
  const canvas = document.getElementById('iot-twin');
  const host = canvas?.closest('.twin-band');
  if (!canvas || !host || !window.THREE || !THREE.OrbitControls) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = matchMedia('(pointer: coarse)').matches;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x080e11, .022);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 180);
  camera.position.set(18, 13, 23);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !coarsePointer, powerPreference: 'high-performance' });
  renderer.setClearColor(0x080e11, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarsePointer ? 1.2 : 1.5));
  renderer.outputEncoding = THREE.sRGBEncoding;
  canvas.dataset.renderer = 'three-webgl';

  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = !reducedMotion;
  controls.dampingFactor = .07;
  controls.enablePan = false;
  controls.minDistance = 16;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI * .48;
  controls.target.set(0, 1.5, 0);

  scene.add(new THREE.HemisphereLight(0xb8fff4, 0x10191b, .78));
  const keyLight = new THREE.DirectionalLight(0x7affeb, 1.12);
  keyLight.position.set(9, 13, 7);
  scene.add(keyLight);
  const warmLight = new THREE.PointLight(0xf3b95f, .85, 45);
  warmLight.position.set(-9, 5, -5);
  scene.add(warmLight);
  const grid = new THREE.GridHelper(34, 34, 0x245b59, 0x14292d);
  grid.position.y = -.05;
  scene.add(grid);

  const selectable = [];
  const components = {};
  const makeMaterial = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .14, roughness: .48, metalness: .42 });
  function register(name, code, description, object, color) {
    object.userData = { name, code, description, baseColor: color };
    object.traverse(child => {
      if (child.isMesh) {
        child.userData.root = object;
        selectable.push(child);
      }
    });
    components[code] = object;
    scene.add(object);
    return object;
  }

  const solar = new THREE.Group();
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.1, .16, 1.25), makeMaterial(0x2a9fb0));
      panel.position.set((column - 1) * 2.25, .8 + row * 1.2, row * .34);
      panel.rotation.x = -.28;
      solar.add(panel);
    }
  }
  solar.position.set(-8, .25, -3.5);
  register('光伏阵列', 'SOLAR', '光伏侧出力随能源构成数据变化。', solar, 0x49d6ca);

  const battery = new THREE.Group();
  for (let index = 0; index < 6; index += 1) {
    const cell = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.65, 1.1), makeMaterial(0x3fbc82));
    cell.position.set((index % 3 - 1) * 1.45, .9 + Math.floor(index / 3) * 1.8, 0);
    battery.add(cell);
  }
  battery.position.set(7.8, .05, -3.4);
  register('储能电池组', 'STORAGE', '电池组亮度反映储能参与比例，颜色跟随健康度。', battery, 0x60d394);

  const inverter = new THREE.Group();
  const inverterCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 1), makeMaterial(0x49d6ca));
  inverterCore.position.y = 2.1;
  inverter.add(inverterCore);
  const inverterRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, .055, 8, 80), new THREE.MeshBasicMaterial({ color: 0x7affeb, transparent: true, opacity: .62 }));
  inverterRing.position.y = 2.1;
  inverterRing.rotation.x = Math.PI / 2;
  inverter.add(inverterRing);
  register('智能逆变器', 'INVERTER', '连接发电、储能和负载，是能量调度的核心节点。', inverter, 0x49d6ca);

  const gridNode = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.22, .45, 4.5, 8), makeMaterial(0xf3b95f));
  mast.position.y = 2.25;
  gridNode.add(mast);
  [-1, 0, 1].forEach((level, index) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.7 - index * .45, .13, .13), makeMaterial(0xf3b95f));
    arm.position.y = 1.7 + index * 1.05;
    gridNode.add(arm);
  });
  gridNode.position.set(-8.5, 0, 4.6);
  register('公共电网', 'GRID', '市电输入节点，为微电网提供基准频率和补充功率。', gridNode, 0xf3b95f);

  const load = new THREE.Group();
  const loadBody = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 2.5, 28), makeMaterial(0xee6c73));
  loadBody.rotation.z = Math.PI / 2;
  loadBody.position.y = 1.55;
  load.add(loadBody);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, 3.8, 16), makeMaterial(0xb7c5c9));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.y = 1.55;
  load.add(shaft);
  load.position.set(8.5, 0, 4.6);
  register('工业负载', 'LOAD', '模拟受控电机与工业负载，转速反映控制器负载。', load, 0xee6c73);

  const paths = [
    { from: solar.position, to: inverter.position, color: 0x49d6ca },
    { from: gridNode.position, to: inverter.position, color: 0xf3b95f },
    { from: battery.position, to: inverter.position, color: 0x60d394 },
    { from: inverter.position, to: load.position, color: 0xee6c73 },
  ];
  const flows = [];
  paths.forEach((path, pathIndex) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(path.from.x, 1.2, path.from.z),
      new THREE.Vector3((path.from.x + path.to.x) * .5, 2.3, (path.from.z + path.to.z) * .5),
      new THREE.Vector3(path.to.x, 1.6, path.to.z),
    ]);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),
      new THREE.LineBasicMaterial({ color: path.color, transparent: true, opacity: .36 })
    );
    scene.add(line);
    for (let index = 0; index < (coarsePointer ? 2 : 4); index += 1) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 10), new THREE.MeshBasicMaterial({ color: path.color }));
      scene.add(dot);
      flows.push({ dot, curve, offset: (index / 4 + pathIndex * .13) % 1, pathIndex });
    }
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let visible = true;
  let energy = .45;
  let selected = inverter;
  let pointerDown = null;
  let lastTime = performance.now();

  function showComponent(object) {
    selected = object;
    document.getElementById('twin-code').textContent = `${object.userData.code} / LIVE`;
    document.getElementById('twin-name').textContent = object.userData.name;
    document.getElementById('twin-description').textContent = object.userData.description;
  }

  function updateTelemetry(data) {
    const last = data?.telemetry?.at(-1);
    if (!last) return;
    energy = Math.max(.18, Math.min(1, Number(last.load_percent || 45) / 100));
    const health = last.health || {};
    const energyMix = last.energy || {};
    solar.scale.y = .86 + Number(energyMix.solar || 0) / 180;
    battery.scale.y = .86 + Number(energyMix.storage || 0) / 150;
    loadBody.rotation.x = energy * .25;
    [inverterCore, ...battery.children].forEach(mesh => {
      if (!mesh.material) return;
      const score = mesh === inverterCore ? Number(health.inverter || 90) : Number(health.battery || 90);
      mesh.material.emissiveIntensity = .12 + Math.max(0, Math.min(1, score / 100)) * .34;
    });
    if (selected === inverter) {
      document.getElementById('twin-description').textContent = `输出 ${last.power.toFixed(2)} kW · ${last.frequency.toFixed(2)} Hz · 负载 ${last.load_percent.toFixed(0)}%`;
    }
  }

  canvas.addEventListener('pointerdown', event => { pointerDown = { x: event.clientX, y: event.clientY }; });
  canvas.addEventListener('pointerup', event => {
    if (!pointerDown || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 7) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(selectable, false)[0];
    if (hit?.object?.userData?.root) showComponent(hit.object.userData.root);
  });

  function resize() {
    const bounds = host.getBoundingClientRect();
    camera.aspect = bounds.width / Math.max(1, bounds.height);
    camera.updateProjectionMatrix();
    renderer.setSize(bounds.width, bounds.height, false);
  }

  function animate(time) {
    requestAnimationFrame(animate);
    const delta = Math.min(.05, (time - lastTime) / 1000);
    lastTime = time;
    if (!visible || document.hidden) return;
    controls.update();
    if (!reducedMotion) {
      inverterRing.rotation.z += delta * (.22 + energy * .42);
      load.rotation.x += delta * (.08 + energy * .2);
      flows.forEach(flow => {
        flow.offset = (flow.offset + delta * (.08 + energy * .14)) % 1;
        flow.dot.position.copy(flow.curve.getPoint(flow.offset));
      });
    }
    renderer.render(scene, camera);
  }

  addEventListener('iot:telemetry', event => updateTelemetry(event.detail));
  new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: .05 }).observe(host);
  new ResizeObserver(resize).observe(host);
  resize();
  showComponent(inverter);
  updateTelemetry(window.iotLatestOverview);
  animate(performance.now());
})();
