/* giasuchillchill — Trang Học sinh và form hồ sơ học sinh */
'use strict';

VIEWS.students = async () => {
  const today=todayStr();
  const isActive = s => !s.endDate || s.endDate>=today;
  const list = App.students.filter(s => App.stuFilter==='all' ? true : App.stuFilter==='active' ? isActive(s) : !isActive(s));
  const nA=App.students.filter(isActive).length, nI=App.students.length-nA;
  return `
  <div class="pagehead"><div><div class="eyebrow">Học sinh</div><h1>${App.students.length} học sinh</h1></div><button class="btn primary" data-act="addStudent">+ Thêm học sinh</button></div>
  <div class="row" style="margin-bottom:14px">
    <button class="chip ${App.stuFilter==='active'?'on':''}" data-sf="active">Đang dạy (${nA})</button>
    <button class="chip ${App.stuFilter==='inactive'?'on':''}" data-sf="inactive">Đã ngừng (${nI})</button>
    <button class="chip ${App.stuFilter==='all'?'on':''}" data-sf="all">Tất cả</button>
  </div>
  ${list.length ? `<div class="stu-grid">${list.map(s=>`
    <article class="stu ${isActive(s)?'':'inactive'}">
      <div class="hd"><div class="avatar" style="background:${s.color||COLORS[0]}">${esc((s.name||'?').trim().split(' ').pop().charAt(0).toUpperCase())}</div>
        <div style="flex:1;min-width:0"><h3>${esc(s.name)}</h3><div class="small muted">Lớp ${esc(s.grade)}${s.endDate?` · ngừng từ ${fmtFull(s.endDate)}`:''}</div></div>
        <button class="btn sm" data-edit="${s.id}">Sửa</button></div>
      <div class="tags">${(s.subjects||[]).map(x=>`<span class="tag">${esc(x)}</span>`).join('')}</div>
      <dl class="kv">
        <dt>Học phí</dt><dd class="num">${feeRange(s)}</dd>
        <dt>Lịch học</dt><dd>${(()=>{ const cur=slotsOn(s,today); const f=schedFromOn(s,today); const next=schedList(s).find(c=>c.from>today); return (cur.length? cur.slice().sort((a,b)=>((a.dow+6)%7)-((b.dow+6)%7)).map(sl=>`${DOW[sl.dow]} ${esc(sl.t1)}–${esc(sl.t2)}${(s.subjects||[]).length>1?` <span class="muted">(${esc(sl.sub)})</span>`:''} <span class="muted num">· ${money(slotFee(s,sl))}</span>`).join('<br>') : '<span class="muted">Chưa có lịch</span>') + (f?`<div class="small muted">áp dụng từ ${fmtFull(f)}</div>`:'') + (next?`<div class="small" style="color:var(--accent)">Đổi lịch từ ${fmtFull(next.from)}</div>`:''); })()}</dd>
        ${s.parent||s.phone?`<dt>Phụ huynh</dt><dd>${esc(s.parent||'')}${s.phone?` · ${esc(s.phone)}`:''}</dd>`:''}
        ${s.note?`<dt>Ghi chú</dt><dd style="font-weight:500;white-space:pre-wrap">${esc(s.note)}</dd>`:''}
      </dl>
      <div class="row"><button class="btn sm" data-resched="${s.id}">Đổi lịch học</button><button class="btn sm" data-goprog="${s.id}">Tiến độ</button><button class="btn sm" data-gofee="${s.id}">Tính học phí</button></div>
    </article>`).join('')}</div>` : `<div class="empty">${App.students.length?'Không có học sinh trong nhóm này.':'Chưa có học sinh nào. Bấm “Thêm học sinh” để bắt đầu.'}</div>`}`;
};
AFTER.students = () => { $$('[data-sf]').forEach(b=>b.onclick=()=>{ App.stuFilter=b.dataset.sf; renderMain(); }); };

function studentForm(s){
  const isNew=!s;
  s = s ? JSON.parse(JSON.stringify(s)) : {id:uid(), name:'', grade:'', subjects:[], fee:200000, slots:[], startDate:todayStr(), endDate:'', parent:'', phone:'', note:'', color:COLORS[App.students.length%COLORS.length]};
  if(!s.slots) s.slots=[];
  s.grade=normGrade(s.grade);
  // Nếu đã đổi lịch, ô lịch tuần sửa lịch đang áp dụng hôm nay (hoặc lần đổi gần nhất nếu tất cả đều ở tương lai thì vẫn là lịch ban đầu).
  const curVer = isNew ? null : (s.sched||[]).find(c=>c.from===schedFromOn(s, todayStr())) || null;
  const baseSlots = s.slots;
  if(curVer) s.slots = JSON.parse(JSON.stringify(curVer.slots||[]));
  let confirmDel=false;
  const draw = () => {
    const subjOpts = (s.subjects.length?s.subjects:['']).map(x=>`<option ${x?'':'value=""'}>${esc(x)}</option>`);
    openModal(`
      <div class="mh"><div><div class="eyebrow">${isNew?'Học sinh mới':'Sửa hồ sơ'}</div><h2>${esc(s.name||'Thêm học sinh')}</h2></div><button class="xbtn" data-close aria-label="Đóng">×</button></div>
      <form id="stuForm">
      <div class="mb">
        <div class="grid2">
          <label class="f">Tên học sinh<input type="text" id="s_name" value="${esc(s.name)}" required maxlength="60" placeholder="VD: Trần Minh Khang"></label>
          <label class="f">Lớp<input type="text" id="s_grade" value="${esc(s.grade)}" required maxlength="20" list="gradeList" placeholder="VD: 8"></label>
        </div>
        <datalist id="gradeList">${Array.from({length:12},(_,i)=>`<option value="${i+1}">`).join('')}<option value="Mầm non"><option value="Đại học"><option value="Người đi làm"></datalist>
        <div class="stack" style="gap:6px">
          <span class="f" style="font-size:.85rem;font-weight:600;color:var(--muted)">Môn dạy (chọn một hoặc nhiều)</span>
          <div class="row" style="gap:6px">${[...new Set([...SUBJECTS, ...s.subjects])].map(x=>`<button type="button" class="chip ${s.subjects.includes(x)?'on':''}" data-subj="${esc(x)}">${esc(x)}</button>`).join('')}</div>
          <div class="row"><input type="text" id="s_newsub" placeholder="Môn khác…" style="flex:1;min-width:140px"><button type="button" class="btn sm" id="s_addsub">Thêm môn</button></div>
        </div>
        <div class="grid2">
          <label class="f">Học phí mặc định mỗi buổi (đ)<input type="number" id="s_fee" value="${esc(s.fee)}" min="0" step="1" required></label>
          <label class="f">Bắt đầu dạy từ<input type="date" id="s_start" value="${esc(s.startDate)}"></label>
        </div>
        <div class="stack" style="gap:8px">
          <span style="font-size:.85rem;font-weight:600;color:var(--muted)">${curVer?`Lịch học hiện tại (áp dụng từ ${fmtFull(curVer.from)})`:(schedList(s).length?'Lịch học hiện tại (lịch ban đầu)':'Lịch học hằng tuần')}</span>
          ${!isNew?`<span class="small muted">Muốn đổi lịch từ một ngày cụ thể mà không ảnh hưởng các buổi trước đó, dùng nút <b>Đổi lịch học</b> ở thẻ học sinh.${schedList(s).length?` Đã đổi lịch ${schedList(s).length} lần, lần gần nhất từ ${fmtFull(schedList(s).slice(-1)[0].from)}.`:''}</span>`:''}
          <span class="small muted">Mỗi buổi có thể đặt giá riêng (VD: thứ 3 học 2 tiếng giá cao hơn). Để trống ô giá thì dùng học phí mặc định.</span>
          ${s.slots.length?'<div class="slot-h"><span>Thứ</span><span>Từ</span><span>Đến</span><span>Môn</span><span>Giá buổi này</span><span></span></div>':''}
          ${s.slots.map((sl,i)=>`<div class="slot">
            <select data-sl="${i}" data-k="dow" aria-label="Thứ">${[1,2,3,4,5,6,0].map(d=>`<option value="${d}" ${Number(sl.dow)===d?'selected':''}>${DOW_FULL[d]}</option>`).join('')}</select>
            <input type="time" data-sl="${i}" data-k="t1" value="${esc(sl.t1)}" aria-label="Giờ bắt đầu" required>
            <input type="time" data-sl="${i}" data-k="t2" value="${esc(sl.t2)}" aria-label="Giờ kết thúc" required>
            <select data-sl="${i}" data-k="sub" aria-label="Môn">${(s.subjects.length?s.subjects:['']).map(x=>`<option value="${esc(x)}" ${sl.sub===x?'selected':''}>${esc(x||'Chọn môn trước')}</option>`).join('')}</select>
            <input type="number" data-sl="${i}" data-k="fee" value="${sl.fee!=null&&sl.fee!==''?esc(sl.fee):''}" min="0" step="1" placeholder="${esc(Number(s.fee||0).toLocaleString('vi-VN'))}" aria-label="Giá buổi này (đ)">
            <button type="button" class="btn sm ghost del" data-delslot="${i}" aria-label="Xóa buổi">Xóa</button>
          </div>`).join('') || '<div class="small muted">Chưa có buổi nào trong tuần.</div>'}
          <div><button type="button" class="btn sm" id="s_addslot">+ Thêm buổi trong tuần</button></div>
        </div>
        <div class="grid2">
          <label class="f">Tên phụ huynh<input type="text" id="s_parent" value="${esc(s.parent)}" maxlength="60" placeholder="VD: Chị Lan"></label>
          <label class="f">SĐT phụ huynh<input type="tel" id="s_phone" value="${esc(s.phone)}" maxlength="20"></label>
        </div>
        <label class="f">Ghi chú<textarea id="s_note" maxlength="600" placeholder="Mục tiêu, tính cách, lưu ý…">${esc(s.note)}</textarea></label>
        <div class="stack" style="gap:6px"><span style="font-size:.85rem;font-weight:600;color:var(--muted)">Màu trên lịch</span>
          <div class="row" style="gap:6px">${COLORS.map(c=>`<button type="button" data-color="${c}" aria-label="Màu ${c}" style="width:28px;height:28px;border-radius:8px;border:2px solid ${s.color===c?'var(--ink)':'transparent'};background:${c};cursor:pointer"></button>`).join('')}</div></div>
        ${!isNew ? `<div class="row">
            ${s.endDate ? `<button type="button" class="btn sm" id="s_resume">Dạy lại học sinh này</button>` : `<button type="button" class="btn sm" id="s_stop">Ngừng dạy từ hôm nay</button>`}
            <button type="button" class="btn sm danger" id="s_del">Xóa học sinh</button></div>
          ${confirmDel?`<div class="confirm-box"><b>Xóa ${esc(s.name)}?</b><span class="small">Lịch, tiến độ và học phí của học sinh này sẽ không còn hiện nữa. Nếu chỉ tạm ngừng, hãy chọn “Ngừng dạy”.</span><div class="row"><button type="button" class="btn sm danger" id="s_delyes">Xóa hẳn</button><button type="button" class="btn sm" id="s_delno">Giữ lại</button></div></div>`:''}`:''}
        <div class="err" id="s_err" role="alert"></div>
      </div>
      <div class="mf"><button type="button" class="btn" data-close>Hủy</button><button type="submit" class="btn primary">${isNew?'Thêm học sinh':'Lưu thay đổi'}</button></div>
      </form>`);
    const read = () => {
      s.name=$('#s_name').value; s.grade=$('#s_grade').value; s.fee=Number($('#s_fee').value||0); s.startDate=$('#s_start').value;
      s.parent=$('#s_parent').value; s.phone=$('#s_phone').value; s.note=$('#s_note').value;
      $$('[data-sl]').forEach(el=>{ const sl=s.slots[Number(el.dataset.sl)]; if(!sl) return; const k=el.dataset.k; if(k==='dow') sl.dow=Number(el.value); else if(k==='fee') sl.fee = el.value===''?'':Number(el.value); else sl[k]=el.value; });
    };
    $$('[data-subj]').forEach(b=>b.onclick=()=>{ read(); const x=b.dataset.subj; s.subjects = s.subjects.includes(x)? s.subjects.filter(y=>y!==x) : [...s.subjects,x]; s.slots.forEach(sl=>{ if(!s.subjects.includes(sl.sub)) sl.sub=s.subjects[0]||''; }); draw(); });
    $('#s_addsub').onclick=()=>{ read(); const v=$('#s_newsub').value.trim(); if(v && !s.subjects.includes(v)){ s.subjects.push(v); s.slots.forEach(sl=>{ if(!sl.sub) sl.sub=v; }); } draw(); };
    $('#s_addslot').onclick=()=>{ read(); const last=s.slots[s.slots.length-1]; s.slots.push({id:uid(), dow: last? (Number(last.dow)+2)%7 : 1, t1: last?.t1||'18:00', t2: last?.t2||'19:30', sub: s.subjects[0]||'', fee:''}); draw(); };
    $$('[data-delslot]').forEach(b=>b.onclick=()=>{ read(); s.slots.splice(Number(b.dataset.delslot),1); draw(); });
    $$('[data-color]').forEach(b=>b.onclick=()=>{ read(); s.color=b.dataset.color; draw(); });
    if(!isNew){
      const stop=$('#s_stop'); if(stop) stop.onclick=()=>{ read(); s.endDate=todayStr(); draw(); };
      const res=$('#s_resume'); if(res) res.onclick=()=>{ read(); s.endDate=''; draw(); };
      $('#s_del').onclick=()=>{ read(); confirmDel=true; draw(); };
      const y=$('#s_delyes'); if(y) y.onclick=()=>{ App.students=App.students.filter(x=>x.id!==s.id); Store.cache[K.students(App.u)].list=App.students; saveStudents(); closeModal(); toast(`Đã xóa ${s.name}`); renderMain(); };
      const n=$('#s_delno'); if(n) n.onclick=()=>{ read(); confirmDel=false; draw(); };
    }
    $('#stuForm').onsubmit = e => {
      e.preventDefault(); read();
      const err=$('#s_err');
      if(!s.name.trim()) return err.textContent='Nhập tên học sinh.';
      if(!s.subjects.length) return err.textContent='Chọn ít nhất một môn dạy.';
      for(const sl of s.slots){ if(!sl.t1||!sl.t2) return err.textContent='Điền đủ giờ bắt đầu và kết thúc cho từng buổi.'; if(sl.t2<=sl.t1) return err.textContent='Giờ kết thúc phải sau giờ bắt đầu.'; if(!sl.sub) sl.sub=s.subjects[0]; if(sl.fee!=='' && sl.fee!=null && (isNaN(sl.fee)||sl.fee<0)) return err.textContent='Giá buổi phải là số không âm.'; }
      s.name=s.name.trim(); s.grade=normGrade(s.grade);
      if(curVer){ const v=(s.sched||[]).find(c=>c.from===curVer.from); if(v) v.slots=s.slots; s.slots=baseSlots; }
      const i=App.students.findIndex(x=>x.id===s.id);
      if(i>=0) App.students[i]=s; else App.students.push(s);
      Store.cache[K.students(App.u)].list=App.students;
      saveStudents(); closeModal(); toast(isNew?`Đã thêm ${s.name}`:'Đã lưu thay đổi'); renderMain();
    };
  };
  draw();
}


/* ---------- Đổi lịch học từ một ngày ---------- */
const slotRowsHtml = (slots, subjects, defFee) => `
  ${slots.length?'<div class="slot-h"><span>Thứ</span><span>Từ</span><span>Đến</span><span>Môn</span><span>Giá buổi này</span><span></span></div>':''}
  ${slots.map((sl,i)=>`<div class="slot">
    <select data-rs="${i}" data-k="dow" aria-label="Thứ">${[1,2,3,4,5,6,0].map(d=>`<option value="${d}" ${Number(sl.dow)===d?'selected':''}>${DOW_FULL[d]}</option>`).join('')}</select>
    <input type="time" data-rs="${i}" data-k="t1" value="${esc(sl.t1)}" aria-label="Giờ bắt đầu" required>
    <input type="time" data-rs="${i}" data-k="t2" value="${esc(sl.t2)}" aria-label="Giờ kết thúc" required>
    <select data-rs="${i}" data-k="sub" aria-label="Môn">${(subjects.length?subjects:['']).map(x=>`<option value="${esc(x)}" ${sl.sub===x?'selected':''}>${esc(x||'Chưa có môn')}</option>`).join('')}</select>
    <input type="number" data-rs="${i}" data-k="fee" value="${sl.fee!=null&&sl.fee!==''?esc(sl.fee):''}" min="0" step="1" placeholder="${esc(Number(defFee||0).toLocaleString('vi-VN'))}" aria-label="Giá buổi này (đ)">
    <button type="button" class="btn sm ghost del" data-rsdel="${i}" aria-label="Xóa buổi">Xóa</button>
  </div>`).join('') || '<div class="small muted">Chưa có buổi nào trong tuần. Nếu lưu như vậy, học sinh sẽ không có lịch từ ngày này.</div>'}`;
const schedText = (st, slots) => slots.length ? slots.slice().sort((a,b)=>((a.dow+6)%7)-((b.dow+6)%7)).map(sl=>`${DOW[sl.dow]} ${sl.t1}–${sl.t2}`).join(', ') : 'không có lịch';

async function syncProgressAfterSchedule(st, from){
  // Cập nhật bảng tiến độ các tháng đã có: bỏ dòng trống của lịch cũ, thêm dòng cho lịch mới (từ ngày đổi trở đi).
  const start=from.slice(0,7);
  for(let i=0;i<12;i++){
    const ym=addMonths(start,i);
    const md=await getMonth(ym); const rows=md.pt && md.pt[st.id];
    if(!Array.isArray(rows) || !rows.length) continue;
    const ss=(await sessionsForMonth(ym)).filter(s=>s.sid===st.id && s.s!=='off_s' && s.s!=='off_t');
    const keys=new Set(ss.map(s=>s.key)); let changed=false;
    for(let j=rows.length-1;j>=0;j--){
      const r=rows[j];
      const empty=!(r.lesson||'').trim() && !(r.hw||'').trim() && !r.hwPrev && !(r.note||'').trim();
      if(r.d && r.d>=from && r.key && !keys.has(r.key) && empty){ rows.splice(j,1); changed=true; }
    }
    for(const s of ss){ if(s.d<from || rows.some(r=>r.key===s.key || r.d===s.d)) continue; rows.push(rowFromSession(s)); changed=true; }
    if(changed){ sortRows(rows); saveMonth(ym); }
  }
}

function scheduleForm(stu){
  if(!stu) return;
  const today=todayStr();
  let from = (stu.startDate && stu.startDate>today) ? stu.startDate : today;
  const cloneSlots = list => (list||[]).map(sl=>({id:uid(), dow:Number(sl.dow), t1:sl.t1, t2:sl.t2, sub:sl.sub, fee: sl.fee==null?'':sl.fee}));
  let slots = cloneSlots(slotsOn(stu, from));
  let confirmDel = null;
  const subjects = stu.subjects||[];
  const draw = () => {
    const hist = schedList(stu);
    const later = hist.filter(c=>c.from>from);
    const same = hist.find(c=>c.from===from);
    openModal(`
      <div class="mh"><div><div class="eyebrow">Đổi lịch học</div><h2>${esc(stu.name)}</h2><div class="small muted">Lớp ${esc(stu.grade)} · lịch hiện tại: ${esc(schedText(stu, slotsOn(stu, today)))}</div></div><button class="xbtn" data-close aria-label="Đóng">×</button></div>
      <form id="rsForm"><div class="mb">
        <label class="f">Áp dụng lịch mới từ ngày<input type="date" id="rs_from" value="${esc(from)}" required ${stu.startDate?`min="${esc(stu.startDate)}"`:''}></label>
        <div class="small muted">Các buổi <b>trước ${fmtFull(from)}</b> giữ nguyên lịch cũ. Từ ngày này trở đi, Lịch dạy, Thu nhập, Học phí và bảng Tiến độ dùng lịch mới. Các buổi đã đánh dấu (đã dạy, nghỉ, dạy bù) vẫn được giữ.</div>
        ${same?`<div class="small" style="color:var(--warn);font-weight:600">Ngày ${fmtFull(from)} đã có một lần đổi lịch. Lưu sẽ thay thế lần đó.</div>`:''}
        ${later.length?`<div class="small" style="color:var(--warn);font-weight:600">Lưu ý: lần đổi lịch từ ${later.map(c=>fmtFull(c.from)).join(', ')} vẫn được áp dụng sau đó.</div>`:''}
        <div class="stack" style="gap:8px">
          <span style="font-size:.85rem;font-weight:600;color:var(--muted)">Lịch học mới hằng tuần</span>
          ${slotRowsHtml(slots, subjects, stu.fee)}
          <div><button type="button" class="btn sm" id="rs_add">+ Thêm buổi trong tuần</button></div>
        </div>
        ${hist.length?`<div class="stack" style="gap:6px">
          <span class="eyebrow">Lịch sử đổi lịch</span>
          <div class="small"><span class="muted">Ban đầu${stu.startDate?` (từ ${fmtFull(stu.startDate)})`:''}:</span> ${esc(schedText(stu, stu.slots||[]))}</div>
          ${hist.map(c=>`<div class="row small" style="justify-content:space-between;gap:8px"><span><span class="muted">Từ ${fmtFull(c.from)}:</span> ${esc(schedText(stu, c.slots||[]))}</span>
            ${confirmDel===c.from?`<span class="row" style="gap:4px"><button type="button" class="btn sm danger" data-rsrmyes="${c.from}">Xóa lần đổi này</button><button type="button" class="btn sm" data-rsrmno>Giữ</button></span>`:`<button type="button" class="btn sm ghost" data-rsrm="${c.from}">Xóa</button>`}</div>`).join('')}
        </div>`:''}
        <div class="err" id="rs_err" role="alert"></div>
      </div>
      <div class="mf"><button type="button" class="btn" data-close>Hủy</button><button type="submit" class="btn primary">Áp dụng lịch mới</button></div></form>`);
    const read = () => {
      const f=$('#rs_from').value; if(f) from=f;
      $$('[data-rs]').forEach(el=>{ const sl=slots[Number(el.dataset.rs)]; if(!sl) return; const k=el.dataset.k; if(k==='dow') sl.dow=Number(el.value); else if(k==='fee') sl.fee = el.value===''?'':Number(el.value); else sl[k]=el.value; });
    };
    $('#rs_from').onchange=()=>{ const prev=from; read(); if(from!==prev && !slots.length) slots=cloneSlots(slotsOn(stu, from)); draw(); };
    $('#rs_add').onclick=()=>{ read(); const last=slots[slots.length-1]; slots.push({id:uid(), dow: last? (Number(last.dow)+2)%7 : 1, t1: last?.t1||'18:00', t2: last?.t2||'19:30', sub: subjects[0]||'', fee:''}); draw(); };
    $$('[data-rsdel]').forEach(b=>b.onclick=()=>{ read(); slots.splice(Number(b.dataset.rsdel),1); draw(); });
    $$('[data-rsrm]').forEach(b=>b.onclick=()=>{ read(); confirmDel=b.dataset.rsrm; draw(); });
    $$('[data-rsrmno]').forEach(b=>b.onclick=()=>{ read(); confirmDel=null; draw(); });
    $$('[data-rsrmyes]').forEach(b=>b.onclick=async()=>{
      const f=b.dataset.rsrmyes;
      stu.sched = schedList(stu).filter(c=>c.from!==f);
      Store.cache[K.students(App.u)].list=App.students; saveStudents();
      await repairScheduleOrphans(stu.id); await syncProgressAfterSchedule(stu, f);
      closeModal(); toast(`Đã xóa lần đổi lịch từ ${fmtFull(f)}`); renderMain();
    });
    $('#rsForm').onsubmit = async e => {
      e.preventDefault(); read();
      const err=$('#rs_err');
      if(!from) return err.textContent='Chọn ngày bắt đầu áp dụng lịch mới.';
      for(const sl of slots){
        if(!sl.t1||!sl.t2) return err.textContent='Điền đủ giờ bắt đầu và kết thúc cho từng buổi.';
        if(sl.t2<=sl.t1) return err.textContent='Giờ kết thúc phải sau giờ bắt đầu.';
        if(!sl.sub) sl.sub=subjects[0]||'';
        if(sl.fee!=='' && sl.fee!=null && (isNaN(sl.fee)||sl.fee<0)) return err.textContent='Giá buổi phải là số không âm.';
      }
      const btn=e.submitter||$('#rsForm button[type=submit]'); if(btn) btn.disabled=true;
      stu.sched = schedList(stu).filter(c=>c.from!==from).concat([{from, slots:slots.map(sl=>({id:sl.id, dow:Number(sl.dow), t1:sl.t1, t2:sl.t2, sub:sl.sub, fee:sl.fee}))}]).sort((a,b)=>a.from.localeCompare(b.from));
      Store.cache[K.students(App.u)].list=App.students; saveStudents();
      await repairScheduleOrphans(stu.id); await syncProgressAfterSchedule(stu, from);
      closeModal(); toast(`Đã đổi lịch ${stu.name} từ ${fmtFull(from)}`); renderMain();
    };
  };
  draw();
}
