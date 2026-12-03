
// ---------- จัดผังมือถือ: ย้ายกรอบพรีวิวไปไว้ใต้ขั้นที่ 1 ----------
// จอแคบ: ช่องเลือกสกินต้องมาก่อน (เป็นสิ่งแรกที่ต้องกด) พรีวิวตามมาหลังใส่สกิน
// จอกว้าง: กลับไปอยู่คอลัมน์ซ้ายแบบเดิม (ย้ายแค่ตำแหน่งในหน้า ตัวพรีวิว 3 มิติยังเป็นอันเดิม)
(function setupLayout(){
  const stage = $('stageCol'), skinWin = $('winSkin'), layout = document.querySelector('.layout');
  if(!stage || !skinWin || !layout) return;
  const mq = matchMedia('(max-width: 899px)');
  function place(){
    if(mq.matches){ if(stage.previousElementSibling !== skinWin) skinWin.after(stage); }
    else if(layout.firstElementChild !== stage) layout.prepend(stage);
    resize();
  }
  if(mq.addEventListener) mq.addEventListener('change', place); else mq.addListener(place);
  place();
})();

// ---------- v37: เมนูล่างจอแบบแอป (มือถือ) ----------
// จอแคบ: แสดงทีละหมวด (สกิน / ดูตัว / สร้าง / รวม) ตามปุ่มล่างจอ • จอกว้าง: เห็นทุกหมวดพร้อมกันเหมือนเดิม
// แตะรายการสกิน (ไม่ใช่ช่องพิมพ์/ปุ่ม) → ไปหน้า "ดูตัว" ให้เห็นตัวละครทันที
var TABS = ['skin', 'view', 'build', 'merge'];   // var/function = ประกาศล่วงหน้า (โค้ดส่วนอื่นเรียกได้ก่อนถึงบรรทัดนี้)
var curTab = 'skin';
function setTab(t){
  if(!TABS.includes(t)) t = 'skin';
  curTab = t;
  document.querySelectorAll('[data-tab]').forEach(el => el.classList.toggle('tabOn', el.dataset.tab === t));
  document.querySelectorAll('#tabbar [data-go]').forEach(b => { const on = b.dataset.go === t; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  if(document.body.classList.contains('tabbed')) window.scrollTo(0, 0);
  resize(); if(typeof updateSticky === 'function') updateSticky();
}
(function setupTabs(){
  const mq = matchMedia('(max-width: 899px)');
  const apply = () => { document.body.classList.toggle('tabbed', mq.matches); setTab(curTab); };
  if(mq.addEventListener) mq.addEventListener('change', apply); else mq.addListener(apply);
  document.querySelectorAll('#tabbar [data-go]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.go)));
  $('list').addEventListener('click', e => {
    if(!document.body.classList.contains('tabbed')) return;
    if(e.target.closest('input,select,button,label,textarea,a,summary')) return;
    if(e.target.closest('.skin')) setTimeout(() => setTab('view'), 0);
  });
  apply();
})();
function isTabbed(){ return document.body.classList.contains('tabbed'); }
