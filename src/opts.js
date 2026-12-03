
/* =====================================================================
   v38: ตัวเลือกของสกิน (ปุ่ม "ตัวเลือก" ในการ์ดสกิน → แผงใต้ตัวอย่าง 3 มิติ)
   1) ฟิสิกส์ชิ้นพิเศษ  s.phys = { คีย์ชิ้น: { t: ประเภท, k: ความแรง } }
      ขยับเฉพาะตอนผู้เล่นขยับ (ยืนนิ่ง = ชิ้นนิ่ง): วิ่ง → ปลิวไปข้างหลัง • ตก → ลอยขึ้น • หันตัว → สะบัดข้าง
      ในเกม = แอนิเมชัน Molang ของ attachable (ไม่มีตัวแปรสะสม ใช้ค่าจากตัวผู้เล่นตรงๆ)
      ตัวอย่าง 3 มิติคำนวณ "สูตรเดียวกัน" (สร้างข้อความ Molang กับฟังก์ชัน JS จากโครงเดียว ไม่มีทางไม่ตรงกัน)
   2) เรืองแสง  s.glow = รูปหน้ากาก (PNG) ระบายในตัวแก้ลาย • s.glowLv 1–3
      ในเกม = วัสดุ entity_emissive_alpha: พิกเซลยิ่งโปร่ง ยิ่งสว่าง (ห้ามโปร่ง 100% ไม่งั้นหาย)
   3) ปรับส่วนต่างๆของโมเดล  s.adj[ส่วน] = { p:[เลื่อน], r:[หมุน], s:[ขนาด กว้าง สูง หนา] }
      เลื่อน = ฝังลง geometry (applyAdj เดิม) • ขนาด = แอนิเมชันค้างค่า scale (ไม่ยืด uv)
   ใช้ var/function ทั้งหมด: ไฟล์นี้อยู่ท้าย app_stage.js ต้องเรียกได้ตั้งแต่ตอนโหลดงานที่จำไว้
   ===================================================================== */
var PART_KEYS = ['head','body','rightArm','leftArm','rightLeg','leftLeg'];
var PART_TH = { head:'หัว', body:'ตัว', rightArm:'แขนขวา', leftArm:'แขนซ้าย', rightLeg:'ขาขวา', leftLeg:'ขาซ้าย' };
var ADJ_S0 = 0.5, ADJ_S1 = 2.5;                       // ขนาดได้ 0.5–2.5 เท่า
var PHYS_T = { hair:'ผม — ปลิวตามแรง', cape:'ผ้าคลุม — สะบัดแรง', tail:'หาง — ส่ายตามจังหวะเดิน', wing:'ปีก — กางตอนวิ่ง กระพือตอนตก' };
var GLOW_A = { 1: 150, 2: 70, 3: 6 };                  // ค่าความทึบของพิกเซลเรืองแสง (ยิ่งน้อยยิ่งสว่าง ต้อง > 0)
var GLOW_TH = { 1:'อ่อน', 2:'กลาง', 3:'สว่างสุด' };

/* ---------- ค่าที่เก็บ: ตรวจ/กรองทุกครั้งที่โหลด (ไฟล์โปรเจกต์อาจถูกแก้มา) ---------- */
function cleanPhys(s){
  const out = {}, a = s.phys;
  if(!a || typeof a !== 'object' || Array.isArray(a)) return out;
  const keys = new Set(piecesOf(s).map(p => p.key));
  for(const k of Object.keys(a)){
    const f = a[k];
    if(!keys.has(k) || !f || typeof f !== 'object' || !Object.prototype.hasOwnProperty.call(PHYS_T, f.t)) continue;
    const kk = Number.isFinite(+f.k) ? Math.round(+f.k * 4) / 4 : 1;
    out[k] = { t: f.t, k: Math.max(0.25, Math.min(2, kk)) };
  }
  return out;
}
function cleanGlow(s){
  if(!(typeof s.glow === 'string' && s.glow.length < 16e6 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(s.glow))) delete s.glow;
  s.glowLv = [1,2,3].includes(s.glowLv) ? s.glowLv : 2;
}

/* ---------- geometry: ชิ้นฟิสิกส์ + ขนาด ----------
   ชิ้นฟิสิกส์: แทรก bone เปล่า "phys_ชื่อ" เป็นพ่อของชิ้นนั้น จุดหมุนอยู่ที่โคนชิ้น (ผม/ผ้าคลุม = ขอบบนด้านติดตัว)
   ไม่ย้ายจุดหมุนของชิ้นเดิม → ชิ้นที่หมุนอยู่แล้วไม่เคลื่อน */
function boneOfKey(key, bones){
  if(key === '@jacket') return bones.some(b => b.name === 'jacket_head') ? 'jacket_head' : bones.some(b => b.name === 'jacket_piece') ? 'jacket_piece' : null;
  return bones.some(b => b.name === key) ? key : null;
}
function kidsOf(bones, name){
  const kids = new Set([name]);
  for(let grew = true; grew;){ grew = false; for(const b of bones) if(b.parent && kids.has(b.parent) && !kids.has(b.name)){ kids.add(b.name); grew = true; } }
  return kids;
}
function finishGeo(s, geo){
  let bones = geo.bones;
  const scale = {}, phys = [];
  for(const [k, a] of Object.entries(s.adj || {})){
    if(!a || !a.s || a.s.every(v => v === 1)) continue;
    const b = boneOfKey(k, bones); if(b) scale[b] = a.s.slice();
  }
  for(const [k, f] of Object.entries(s.phys || {})){
    const B = boneOfKey(k, bones); if(!B || !PHYS_T[f.t]) continue;
    const kids = kidsOf(bones, B);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const pt = (x, y, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
    for(const b of bones) if(kids.has(b.name)){
      for(const c of (b.cubes || [])){ pt(...c.origin); pt(c.origin[0] + c.size[0], c.origin[1] + c.size[1], c.origin[2] + c.size[2]); }
      for(const q of ((b.poly_mesh && b.poly_mesh.positions) || [])) pt(...q);
    }
    if(!Number.isFinite(x0)) continue;                 // ชิ้นไม่มีอะไรให้ขยับ
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const zIn = cz >= 0 ? z0 : z1;                       // ด้านที่ติดตัว (ชิ้นหลังตัว z บวก → ขอบหน้า)
    const side = f.t === 'wing' ? (cx > 1 ? 1 : cx < -1 ? -1 : 0) : 0;
    const hinge = f.t === 'tail' ? [cx, cy, zIn]
                : f.t === 'wing' ? [side > 0 ? x0 : side < 0 ? x1 : cx, y1 - (y1 - y0) * 0.25, zIn]
                : [cx, y1, zIn];
    const bo = bones.find(b => b.name === B);
    // ติดหัว/ตัวไหม: ไล่ขึ้นไปตาม parent (ผมที่ติดหัว ต้องหักลบตอนก้มเงย ให้ห้อยตามแรงโน้มถ่วง)
    let p = bo.parent, onHead = false, onBody = false; const seen = new Set();
    while(p && !seen.has(p)){ seen.add(p); if(p === 'head'){ onHead = true; break; } if(p === 'body'){ onBody = true; break; } p = (bones.find(b => b.name === p) || {}).parent; }
    let name = 'phys_' + B; while(bones.some(b => b.name === name)) name += '_';
    const nb = { name, pivot: hinge.map(r4) }; if(bo.parent) nb.parent = bo.parent;
    bones = bones.flatMap(b => b.name === B ? [nb, { ...b, parent: name }] : [b]);
    phys.push({ bone: name, t: f.t, k: f.k, side, head: onHead, body: onBody });
  }
  return { ...geo, bones, phys, scale };
}

/* ---------- สูตรฟิสิกส์: สร้างครั้งเดียวได้ทั้งข้อความ Molang (ใส่ไฟล์) และฟังก์ชัน JS (ตัวอย่าง 3 มิติ) ---------- */
var PX = {
  n: v => { const t = String(+(+v).toFixed(3)); return { s: v < 0 ? `(${t})` : t, f: () => v }; },
  q: (s, key) => ({ s, f: I => I[key] || 0 }),
  add: (...a) => { a = a.filter(Boolean); return { s: '(' + a.map(x => x.s).join(' + ') + ')', f: I => a.reduce((t, x) => t + x.f(I), 0) }; },
  mul: (...a) => ({ s: a.map(x => x.s).join(' * '), f: I => a.reduce((t, x) => t * x.f(I), 1) }),
  sin: a => ({ s: `math.sin(${a.s})`, f: I => Math.sin(a.f(I) * Math.PI / 180) }),        // Molang ใช้องศา
  clamp: (a, lo, hi) => ({ s: `math.clamp(${a.s}, ${lo}, ${hi})`, f: I => Math.max(lo, Math.min(hi, a.f(I))) })
};
function physExpr(f){
  const { n, q, add, mul, sin, clamp } = PX, k = f.k;
  const MS = clamp(q('q.modified_move_speed', 'ms'), 0, 1);                       // ความเร็วเดิน (0 ยืน – 1 วิ่ง)
  const FALL = clamp(mul(q('q.vertical_speed', 'vs'), n(-1)), -6, 20);            // ความเร็วตก (บวก = กำลังตก)
  const TURN = clamp(mul(q('q.yaw_speed', 'yaw'), n(0.15)), -25, 25);             // ความเร็วหันตัว
  const DIST = q('q.modified_distance_moved', 'dist'), LIFE = q('q.life_time', 'life');
  const PITCH = q('q.target_x_rotation', 'pitch'), SNEAK = q('q.is_sneaking', 'sneak');
  const keepDown = add(f.head ? mul(PITCH, n(-0.85)) : null, f.body ? mul(SNEAK, n(25)) : null);   // ห้อยลงตามแรงโน้มถ่วง
  const z0 = n(0);
  switch(f.t){
    case 'cape': return [clamp(add(mul(MS, n(55 * k)), mul(FALL, n(3 * k)), mul(sin(mul(DIST, n(76))), MS, n(6 * k)), keepDown.s !== '()' ? keepDown : null), -10, 110),
                         z0, mul(TURN, n(0.6 * k))];
    case 'tail': return [clamp(add(mul(MS, n(12 * k)), mul(FALL, n(1.6 * k))), -30, 60),
                         add(mul(sin(mul(DIST, n(38.17))), MS, n(22 * k)), mul(TURN, n(1.2 * k))), z0];
    case 'wing': return [clamp(add(mul(FALL, n(1.2 * k)), mul(MS, n(8 * k))), -10, 40),
                         f.side ? mul(n(f.side), add(mul(MS, n(18 * k)), mul(clamp(FALL, 0, 20), n(2 * k)))) : z0,
                         f.side ? mul(n(f.side), sin(mul(LIFE, n(540))), clamp(add(FALL, n(-2)), 0, 10), n(3 * k)) : z0];
    default:     return [clamp(add(mul(MS, n(35 * k)), mul(FALL, n(2.2 * k)), mul(sin(mul(DIST, n(76))), MS, n(4 * k)), keepDown.s !== '()' ? keepDown : null), -25, 95),
                         z0, mul(TURN, n(0.8 * k))];
  }
}
// แอนิเมชันเสริมของสกิน (ฟิสิกส์ + ขนาด) — ไม่มีอะไร = null (ไม่ใส่ไฟล์)
function extraAnim(N, geo){
  const bones = {};
  for(const [b, sc] of Object.entries(geo.scale || {})) bones[b] = { scale: sc.map(v => +v.toFixed(3)) };
  for(const f of (geo.phys || [])) bones[f.bone] = { rotation: physExpr(f).map(e => e.s === '0' ? 0 : e.s) };
  if(!Object.keys(bones).length) return null;
  return { id: `animation.isk.${N}.extra`, file: { format_version: '1.8.0', animations: { [`animation.isk.${N}.extra`]: { loop: true, bones } } } };
}

/* ---------- เรืองแสง: อบลงรูปจริงตอนสร้างไฟล์ ---------- */
async function skinBytes(s){
  if(!s.glow) return dataUrlBytes(s.dataUrl);
  const [im, gm] = await Promise.all([loadImg(s.dataUrl), loadImg(s.glow)]);
  const W = im.width, H = im.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0);
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const mg = m.getContext('2d', { willReadFrequently: true }); mg.imageSmoothingEnabled = false; mg.drawImage(gm, 0, 0, W, H);
  const id = g.getImageData(0, 0, W, H), d = id.data, md = mg.getImageData(0, 0, W, H).data, A = GLOW_A[s.glowLv] || 70;
  // วัสดุเรืองแสงใช้ความโปร่งเป็นความสว่าง → พิกเซลธรรมดาต้องทึบเต็ม (ครึ่งโปร่ง = ตัดทิ้งแบบเดิม ไม่ให้เรืองแสงเอง)
  for(let j = 3; j < d.length; j += 4) d[j] = d[j] < 128 ? 0 : md[j] > 0 ? A : 255;
  g.putImageData(id, 0, 0);
  return dataUrlBytes(c.toDataURL('image/png'));
}
// จำนวนพิกเซลที่ระบายเรืองแสง (แสดงในแผง)
async function glowCount(s){
  if(!s.glow) return 0;
  try{ const im = await loadImg(s.glow), c = canvasOf(im, true), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    let n = 0; for(let j = 3; j < d.length; j += 4) if(d[j]) n++; return n; }catch(e){ return 0; }
}
// ตัวอย่าง 3 มิติตอนกลางคืน: ลายมืดลง ยกเว้นส่วนเรืองแสง (สว่างตามระดับ)
async function glowNightTex(s, mat, outer){
  try{
    const [im, gm] = await Promise.all([loadImg(s.dataUrl), loadImg(s.glow)]);
    if(V.outer !== outer) return;                         // เปลี่ยนสกิน/สร้างใหม่ไปแล้ว
    const W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0);
    const m = document.createElement('canvas'); m.width = W; m.height = H;
    const mg = m.getContext('2d', { willReadFrequently: true }); mg.imageSmoothingEnabled = false; mg.drawImage(gm, 0, 0, W, H);
    const id = g.getImageData(0, 0, W, H), d = id.data, md = mg.getImageData(0, 0, W, H).data;
    const lit = { 1: 0.6, 2: 0.85, 3: 1 }[s.glowLv] || 0.85;
    for(let j = 0; j < d.length; j += 4){ const f = md[j + 3] ? lit : 0.3; d[j] *= f; d[j+1] *= f; d[j+2] *= f; }
    g.putImageData(id, 0, 0);
    mat.userData.nightMap = texOf(c); mat.userData.dayMap = mat.map;
    setNight(V.night);
  }catch(e){}
}

/* ---------- แผงตัวเลือก ---------- */
var OPT = { open: false, saveT: 0 };
function openOpts(){ OPT.open = true; renderOpts(); if(typeof setTab === 'function' && isTabbed()) setTab('view'); $('optBox').scrollIntoView({ block: 'nearest' }); }
function optSave(){ clearTimeout(OPT.saveT); OPT.saveT = setTimeout(saveLocal, 400); }
function optSummary(s){
  const t = [], ph = Object.keys(s.phys || {}).length, aj = Object.values(s.adj || {}).filter(a => a && a.s && a.s.some(v => v !== 1)).length;
  if(ph) t.push(`ฟิสิกส์ ${ph} ชิ้น`);
  if(s.glow) t.push('เรืองแสง');
  if(aj) t.push(`ปรับขนาด ${aj} ส่วน`);
  return t.join(' • ');
}
function optRange(label, min, max, step, val, fmt, on){
  const wrap = document.createElement('div'); wrap.className = 'pcRow';
  const t = document.createElement('span'); t.className = 'pcLbl'; t.textContent = label;
  const v = document.createElement('output'); v.className = 'pcVal'; v.textContent = fmt(val);
  const r = document.createElement('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val; r.setAttribute('aria-label', label);
  r.oninput = () => { const x = Math.max(min, Math.min(max, Math.round((+r.value || 0) / step) * step)); v.textContent = fmt(x); on(+x.toFixed(3)); };
  const top = document.createElement('div'); top.className = 'pcTop'; top.append(t, v);
  wrap.append(top, r); wrap.r = r; wrap.v = v; return wrap;
}
async function renderOpts(){
  const box = $('optBox'); if(!box) return;
  const s = state.skins[state.selected];
  box.hidden = !OPT.open || !s;
  if(box.hidden) return;
  $('optName').textContent = s.name || '(ยังไม่ตั้งชื่อ)';
  const body = $('optBody'); body.textContent = '';
  OPT.secs = OPT.secs || {};    // จำว่าเปิดหมวดไหนไว้ (วาดแผงใหม่แล้วไม่หุบเอง)
  const sec = (title, open, id) => { const d = document.createElement('details'); d.className = 'optSec'; d.open = OPT.secs[id] ?? open; d.ontoggle = () => { OPT.secs[id] = d.open; }; const sm = document.createElement('summary'); sm.textContent = title; d.append(sm); body.append(d); return d; };
  const note = (el, txt) => { const p = document.createElement('p'); p.className = 'note'; p.textContent = txt; el.append(p); return p; };
  const refresh = () => { updateViewer(); optSave(); const tip = document.querySelector(`#list .skin:nth-child(${state.selected + 1}) .optTip`); if(tip) tip.textContent = optSummary(s); };

  // 1) ฟิสิกส์
  const pcs = piecesOf(s);
  const d1 = sec('ชิ้นพิเศษขยับเอง (ฟิสิกส์)' + (Object.keys(s.phys || {}).length ? ' ✎' : ''), true, 'phys');
  if(!pcs.length) note(d1, s.bb ? 'โมเดลนี้ไม่มีชิ้นพิเศษ (ผม/หาง/ปีก) ให้ขยับ' : 'สกินนี้ไม่มีชิ้นพิเศษ • ถ้ามีผม/หาง/ปีกแบบ 3 มิติ ใส่ไฟล์ .bbmodel ของสกินเพิ่ม');
  else {
    note(d1, 'ยืนนิ่ง = ชิ้นนิ่ง • เดิน/วิ่ง = ปลิวไปข้างหลัง • ตกจากที่สูง = ลอยขึ้น • หันตัว = สะบัดไปข้าง • ลองท่า "วิ่ง" "กระโดด" หรือลากหมุนตัวในกรอบดูได้');
    for(const pc of pcs){
      const f = (s.phys || {})[pc.key];
      const row = document.createElement('div'); row.className = 'optPiece';
      const nm = document.createElement('div'); nm.className = 'pcName'; nm.textContent = pc.label; row.append(nm);
      if(pc.key === '@jacket' && !s.jacketHead){
        note(row, 'ลายนี้ติดหลังเสื้ออยู่ → ตั้ง "ประเภทชิ้น" ในหมวดชิ้นพิเศษเป็น "ผมห้อยหลังหัว" ก่อน ถึงจะขยับเองได้');
        d1.append(row); continue;
      }
      const sel = document.createElement('select'); sel.setAttribute('aria-label', 'แบบการขยับ ' + pc.label);
      const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'ไม่ขยับ (แข็ง)'; sel.append(o0);
      for(const [v, t] of Object.entries(PHYS_T)){ const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); }
      sel.value = f ? f.t : '';
      const pw = optRange('ความแรง', 0.25, 2, 0.25, f ? f.k : 1, x => '×' + x, x => { s.phys[pc.key].k = x; refresh(); });
      pw.hidden = !f;
      sel.onchange = () => {
        s.phys = { ...(s.phys || {}) };
        if(sel.value) s.phys[pc.key] = { t: sel.value, k: (s.phys[pc.key] || {}).k || 1 }; else delete s.phys[pc.key];
        pw.hidden = !sel.value; pw.r.value = (s.phys[pc.key] || {}).k || 1; pw.v.textContent = '×' + pw.r.value;
        if(sel.value && (V.pose || 'walk') === 'stand'){ V.pose = 'run'; $('poseSel').value = 'run'; }   // ยืนนิ่งจะไม่เห็นผล → ให้วิ่งดู
        refresh(); d1.querySelector('summary').textContent = 'ชิ้นพิเศษขยับเอง (ฟิสิกส์)' + (Object.keys(s.phys).length ? ' ✎' : '');
      };
      row.append(sel, pw); d1.append(row);
    }
  }

  // 2) เรืองแสง
  const d2 = sec('เรืองแสงในที่มืด' + (s.glow ? ' ✎' : ''), !!s.glow, 'glow');
  const st = note(d2, s.glow ? 'กำลังนับจุดที่ระบาย…' : 'ยังไม่ได้ระบายส่วนที่เรืองแสง');
  if(s.glow) glowCount(s).then(n => { st.textContent = n ? `ระบายเรืองแสงไว้ ${n} จุด` : 'ยังไม่ได้ระบายส่วนที่เรืองแสง'; });
  const acts = document.createElement('div'); acts.className = 'optActs';
  const bPaint = document.createElement('button'); bPaint.type = 'button'; bPaint.className = 'btn small'; bPaint.textContent = 'ระบายส่วนเรืองแสง';
  bPaint.onclick = () => openEditor(s, { glow: true });
  const bNight = document.createElement('button'); bNight.type = 'button'; bNight.className = 'btn ghost small'; bNight.textContent = V.night ? 'ดูตอนกลางวัน' : 'ดูตอนกลางคืน';
  bNight.onclick = () => { $('btnNight').click(); bNight.textContent = V.night ? 'ดูตอนกลางวัน' : 'ดูตอนกลางคืน'; };
  acts.append(bPaint, bNight);
  if(s.glow){
    const bClr = document.createElement('button'); bClr.type = 'button'; bClr.className = 'btn ghost small'; bClr.textContent = 'ล้างเรืองแสง';
    bClr.onclick = () => { if(ED.s === s) return show($('addMsg'), 'warn', 'ปิดตัวแก้ลายก่อน แล้วค่อยล้างเรืองแสง'); delete s.glow; s.rev = (s.rev || 0) + 1; saveLocal(); updateViewer(); renderOpts(); render(); };
    acts.append(bClr);
  }
  d2.append(acts);
  const lv = document.createElement('select'); lv.setAttribute('aria-label', 'ความสว่าง');
  for(const [v, t] of Object.entries(GLOW_TH)){ const o = document.createElement('option'); o.value = v; o.textContent = 'ความสว่าง: ' + t; lv.append(o); }
  lv.value = String(s.glowLv || 2); lv.onchange = () => { s.glowLv = +lv.value; refresh(); };
  d2.append(lv);
  note(d2, 'ในเกม: ส่วนที่ระบายจะสว่างเท่าเดิมแม้อยู่ในที่มืด (ไม่ได้ส่องแสงให้พื้นรอบตัว) • กด "ระบายส่วนเรืองแสง" แล้วระบายทับตา/ลวดลาย ใช้เทสีแตะทีเดียวได้ทั้งช่องสีเดียวกัน');

  // 3) ปรับส่วนต่างๆ
  const geo0 = geometryOf(s);
  const parts = PART_KEYS.filter(k => geo0.bones.some(b => b.name === k)).map(k => ({ key: k, label: PART_TH[k] }))
    .concat(pcs.map(p => ({ key: p.key, label: 'ชิ้น: ' + p.label })));
  const scaled = k => { const a = (s.adj || {})[k]; return !!a && (a.s && a.s.some(v => v !== 1) || a.p.some(v => v)); };
  const d3 = sec('ปรับส่วนต่างๆของโมเดล' + (parts.some(p => scaled(p.key)) ? ' ✎' : ''), false, 'size');
  if(!parts.length) note(d3, 'ไม่มีส่วนให้ปรับ');
  else {
    if(!parts.some(p => p.key === OPT.part)) OPT.part = parts[0].key;
    const pick = document.createElement('select'); pick.setAttribute('aria-label', 'เลือกส่วน');
    for(const p of parts){ const o = document.createElement('option'); o.value = p.key; o.textContent = p.label + (scaled(p.key) ? '  ✎' : ''); pick.append(o); }
    pick.value = OPT.part; pick.onchange = () => { OPT.part = pick.value; renderOpts(); };
    d3.append(pick);
    const key = OPT.part;
    const cur = () => { const a = (s.adj || {})[key]; return a ? { p: a.p.slice(), r: a.r.slice(), s: (a.s || [1,1,1]).slice() } : { p:[0,0,0], r:[0,0,0], s:[1,1,1] }; };
    const put = a => { s.adj = { ...(s.adj || {}) }; if(adjOn(a)) s.adj[key] = a; else delete s.adj[key]; refresh(); renderPieces(); };
    const fx = x => '×' + x.toFixed(2);
    const rows = [];
    const all = optRange('ขนาดทั้งส่วน', ADJ_S0, ADJ_S1, 0.05, cur().s.every(v => v === cur().s[0]) ? cur().s[0] : 1, fx, x => {
      const a = cur(); a.s = [x, x, x]; rows.forEach((w, i) => { w.r.value = x; w.v.textContent = fx(x); }); put(a); });
    d3.append(all);
    ['กว้าง (ซ้าย-ขวา)', 'สูง (บน-ล่าง)', 'หนา (หน้า-หลัง)'].forEach((label, i) => {
      const w = optRange(label, ADJ_S0, ADJ_S1, 0.05, cur().s[i], fx, x => { const a = cur(); a.s[i] = x; put(a); });
      rows.push(w); d3.append(w);
    });
    ['เลื่อนข้าง (ซ้าย-ขวา)', 'เลื่อนขึ้น-ลง', 'เลื่อนหน้า-หลัง'].forEach((label, i) => {
      d3.append(optRange(label, -ADJ_P, ADJ_P, 0.5, cur().p[i], x => (x > 0 ? '+' : '') + x + ' px', x => { const a = cur(); a.p[i] = x; put(a); }));
    });
    const rs = document.createElement('button'); rs.type = 'button'; rs.className = 'btn ghost small'; rs.textContent = 'รีเซ็ตส่วนนี้';
    rs.onclick = () => { const a = cur(); a.s = [1,1,1]; a.p = [0,0,0]; put(a); renderOpts(); };
    d3.append(rs);
    note(d3, 'ขนาดขยายจากจุดต่อของส่วนนั้น (หัว = คอ, แขน = ไหล่, ขา = สะโพก) • ขาที่ยาวขึ้นจะจมดิน เพราะตัวผู้เล่นจริงยังสูงเท่าเดิม → เลื่อนขึ้นช่วยได้บางส่วน • ส่วนที่ปรับ เปลี่ยนเฉพาะไอเทมนี้ (ชุดที่ใส่ทับปรับแยกเอง)');
  }
}
(function setupOpts(){
  const x = $('optClose'); if(x) x.onclick = () => { OPT.open = false; renderOpts(); };
})();
