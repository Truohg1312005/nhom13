/* Quản lý nhân sự và nghỉ phép: HTML + CSS + JavaScript thuần.
   Dữ liệu lưu trong localStorage của trình duyệt (không cần máy chủ). */
const KEY = 'hrlms_demo_v1', SES = 'hrlms_session';
const ROLE = { admin: 'Quản trị', manager: 'Quản lý', employee: 'Nhân viên' };
const ST = { pending: ['Chờ duyệt', 'warn'], approved: ['Đã duyệt', 'ok'], rejected: ['Từ chối', 'bad'], cancelled: ['Đã hủy', 'mut2'] };
const TYPES = ['Phép năm', 'Nghỉ ốm', 'Không lương'];
const seed = () => ({ seq: 1, reqs: [], users: [
  { id: 1, name: 'Trần Thị Bình', role: 'admin', dept: 'Hành chính nhân sự', user: 'admin', bal: 12, mgr: null },
  { id: 2, name: 'Lê Văn Cường', role: 'manager', dept: 'Kỹ thuật', user: 'quanly', bal: 12, mgr: 1 },
  { id: 3, name: 'Nguyễn Văn An', role: 'employee', dept: 'Kỹ thuật', user: 'nhanvien', bal: 12, mgr: 2 },
  { id: 4, name: 'Phạm Thu Hà', role: 'employee', dept: 'Kinh doanh', user: 'nhanvien2', bal: 12, mgr: 2 }] });

let db = load(), me = null;
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { return seed(); } }
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vd = d => d.split('-').reverse().join('/');
const uid = i => db.users.find(u => u.id === i);
const pend = () => db.reqs.filter(r => r.status === 'pending' && r.approver === me.id);
const badge = s => `<span class="badge ${ST[s][1]}">${ST[s][0]}</span>`;
function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'show'; setTimeout(() => t.className = '', 2600); }
/* Đếm số ngày nghỉ, bỏ thứ Bảy và Chủ nhật */
function countDays(a, b) {
  let n = 0;
  for (let d = new Date(a + 'T00:00:00'), e = new Date(b + 'T00:00:00'); d <= e; d.setDate(d.getDate() + 1)) {
    const w = d.getDay(); if (w && w < 6) n++;
  }
  return n;
}
const table = (heads, rows) => rows.length
  ? `<div class="tw"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : '<p class="empty">Chưa có dữ liệu.</p>';

const VIEWS = {
  home: { title: 'Tổng quan', html() {
    const mine = db.reqs.filter(r => r.uid === me.id);
    const wait = mine.filter(r => r.status === 'pending').length;
    const pips = Array.from({ length: 12 }, (_, i) => `<i class="${i < me.bal ? '' : 'used'}"></i>`).join('');
    return `<h1>Xin chào, ${esc(me.name)}</h1><p class="mut">${ROLE[me.role]}, ${esc(me.dept)}</p>
      <h2>Phép năm còn lại: ${me.bal} trên 12 ngày</h2><div class="pips" aria-hidden="true">${pips}</div>
      <div class="stat"><div><b>${wait}</b><span>đơn của tôi đang chờ duyệt</span></div>
      ${me.role !== 'employee' ? `<div><b>${pend().length}</b><span>đơn đang chờ tôi duyệt</span></div>` : ''}</div>
      <p class="note">Hệ thống bỏ qua thứ Bảy và Chủ nhật khi tính số ngày nghỉ. Phép năm chỉ bị trừ sau khi đơn được duyệt.</p>`;
  } },
  new: { title: 'Tạo đơn nghỉ', html() {
    const t = new Date().toISOString().slice(0, 10);
    return `<h1>Tạo đơn nghỉ</h1><p class="mut">Người duyệt: ${me.mgr ? esc(uid(me.mgr).name) : 'không cần (đơn tự động được duyệt)'}</p>
      <form id="f" novalidate><label for="type">Loại nghỉ</label><select id="type" name="type">${TYPES.map(x => `<option>${x}</option>`).join('')}</select>
      <div class="row"><div><label for="from">Từ ngày</label><input id="from" name="from" type="date" value="${t}"></div>
      <div><label for="to">Đến ngày</label><input id="to" name="to" type="date" value="${t}"></div></div>
      <p id="pv" class="note"></p><label for="reason">Lý do</label><textarea id="reason" name="reason" rows="3" maxlength="500"></textarea>
      <p><button class="pri" type="submit">Gửi đơn</button></p></form>`;
  }, init() {
    const pv = () => { const f = $('#f'), d = countDays(f.from.value, f.to.value);
      $('#pv').textContent = f.to.value < f.from.value ? 'Ngày kết thúc phải sau ngày bắt đầu.' : `Số ngày nghỉ: ${d}. Phép năm còn lại: ${me.bal} ngày.`; };
    $('#f').addEventListener('input', pv); pv();
    $('#f').addEventListener('submit', e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)), days = countDays(v.from, v.to);
      if (!v.from || !v.to || v.to < v.from) return toast('Khoảng ngày không hợp lệ.');
      if (!days) return toast('Khoảng ngày không có ngày làm việc.');
      if (!v.reason.trim()) return toast('Hãy nhập lý do nghỉ.');
      if (v.type === 'Phép năm' && days > me.bal) return toast('Số ngày nghỉ vượt quá số phép còn lại.');
      if (db.reqs.some(r => r.uid === me.id && ['pending', 'approved'].includes(r.status) && v.from <= r.to && v.to >= r.from)) return toast('Khoảng ngày này trùng với một đơn khác.');
      const auto = !me.mgr;
      db.reqs.unshift({ id: db.seq++, uid: me.id, type: v.type, from: v.from, to: v.to, days, reason: v.reason.trim(), approver: me.mgr, status: auto ? 'approved' : 'pending' });
      if (auto && v.type === 'Phép năm') me.bal -= days;
      save(); toast('Đã gửi đơn nghỉ.'); location.hash = '#/mine';
    });
  } },
  mine: { title: 'Đơn của tôi', html() {
    const rows = db.reqs.filter(r => r.uid === me.id).map(r => `<tr><td>${r.type}</td><td>${vd(r.from)} đến ${vd(r.to)}</td><td>${r.days}</td><td>${badge(r.status)}${r.note ? `<br><small class="mut">${esc(r.note)}</small>` : ''}</td>
      <td>${r.status === 'pending' ? `<button class="link bad" data-act="cancel" data-id="${r.id}">Hủy đơn</button>` : ''}</td></tr>`);
    return `<h1>Đơn của tôi</h1>${table(['Loại nghỉ', 'Thời gian', 'Số ngày', 'Trạng thái', ''], rows)}`;
  } },
  approve: { title: 'Đơn chờ duyệt', mgr: 1, html() {
    const rows = pend().map(r => { const u = uid(r.uid); return `<tr><td>${esc(u.name)}<br><small class="mut">${esc(u.dept)}</small></td><td>${r.type}</td><td>${vd(r.from)} đến ${vd(r.to)} (${r.days} ngày)</td><td>${esc(r.reason)}</td>
      <td><button class="link" data-act="ok" data-id="${r.id}">Duyệt</button><button class="link bad" data-act="no" data-id="${r.id}">Từ chối</button></td></tr>`; });
    return `<h1>Đơn chờ duyệt</h1>${table(['Nhân viên', 'Loại nghỉ', 'Thời gian', 'Lý do', ''], rows)}`;
  } },
  staff: { title: 'Nhân viên', mgr: 1, html() {
    const rows = db.users.filter(u => me.role === 'admin' || u.mgr === me.id).map(u => `<tr><td>${esc(u.name)}</td><td>${ROLE[u.role]}</td><td>${esc(u.dept)}</td><td>${u.bal} ngày</td></tr>`);
    return `<h1>Nhân viên</h1><p class="mut">${me.role === 'admin' ? 'Toàn bộ nhân viên.' : 'Nhân viên thuộc nhóm của bạn.'}</p>${table(['Họ tên', 'Vai trò', 'Phòng ban', 'Phép còn lại'], rows)}`;
  } }
};

function loginView() {
  $('#app').innerHTML = `<section class="login"><h1>Quản lý nhân sự và nghỉ phép</h1><p class="mut">Đăng nhập để tạo đơn nghỉ và theo dõi phê duyệt.</p>
    <form id="lf"><label for="u">Tên đăng nhập</label><input id="u" autocomplete="username"><label for="p">Mật khẩu</label><input id="p" type="password" autocomplete="current-password">
    <p><button class="pri" type="submit">Đăng nhập</button></p></form>
    <div class="hint"><p class="mut">Tài khoản thử (mật khẩu 123456):</p>${db.users.map(u => `<button type="button" data-fill="${u.user}">${u.user} (${ROLE[u.role]})</button>`).join('')}</div></section>`;
  $('#lf').addEventListener('submit', e => { e.preventDefault();
    const u = db.users.find(x => x.user === $('#u').value.trim());
    if (!u || $('#p').value !== '123456') return toast('Sai tên đăng nhập hoặc mật khẩu.');
    localStorage.setItem(SES, u.id); me = u; location.hash = '#/home'; render(); });
}
function render() {
  me = uid(+localStorage.getItem(SES));
  if (!me) return loginView();
  const r = location.hash.slice(2) in VIEWS ? location.hash.slice(2) : 'home', v = VIEWS[r];
  if (v.mgr && me.role === 'employee') { location.hash = '#/home'; return; }
  const items = Object.entries(VIEWS).filter(([, x]) => !x.mgr || me.role !== 'employee');
  $('#app').innerHTML = `<aside><div class="logo">Nhân sự và nghỉ phép</div>
    ${items.map(([k, x]) => `<a href="#/${k}" class="${k === r ? 'on' : ''}">${x.title}${k === 'approve' && pend().length ? `<span class="n">${pend().length}</span>` : ''}</a>`).join('')}
    <div class="who">${esc(me.name)}<br>${ROLE[me.role]}<p><button data-act="logout">Đăng xuất</button> <button class="link" data-act="reset">Đặt lại dữ liệu mẫu</button></p></div></aside><main>${v.html()}</main>`;
  document.title = v.title + ' | Quản lý nhân sự';
  if (v.init) v.init();
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fill]'); if (f) { $('#u').value = f.dataset.fill; $('#p').value = '123456'; return; }
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'logout') { localStorage.removeItem(SES); return render(); }
  if (a === 'reset') { if (!confirm('Xóa mọi đơn và đưa dữ liệu về ban đầu?')) return; db = seed(); save(); localStorage.removeItem(SES); location.hash = ''; return render(); }
  const r = db.reqs.find(x => x.id == b.dataset.id); if (!r || r.status !== 'pending') return;
  if (a === 'cancel' && r.uid === me.id) r.status = 'cancelled';
  else if ((a === 'ok' || a === 'no') && r.approver === me.id) {
    if (a === 'ok') { r.status = 'approved'; if (r.type === 'Phép năm') uid(r.uid).bal -= r.days; toast('Đã duyệt đơn.'); }
    else { const why = prompt('Nhập lý do từ chối:'); if (!why || !why.trim()) return; r.status = 'rejected'; r.note = why.trim(); toast('Đã từ chối đơn.'); }
  } else return;
  save(); render();
});
window.addEventListener('hashchange', render);
render();
