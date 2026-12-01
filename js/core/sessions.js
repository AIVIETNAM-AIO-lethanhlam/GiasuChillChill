/* giasuchillchill — Sinh buổi học từ lịch tuần, ghi nhận trạng thái, dạy bù */
'use strict';

function mkSession(key, rec, base, adopt){
  const src = (rec && !adopt) ? Object.assign({}, base, {sid:rec.sid??base.sid, d:rec.d??base.d, t1:rec.t1??base.t1, t2:rec.t2??base.t2, sub:rec.sub??base.sub}) : base;
  const sfee = (rec && rec.sfee!=null && !adopt) ? rec.sfee : base.sfee;
  return { key, adopt: adopt||'', sid:src.sid, d:src.d, t1:src.t1||'', t2:src.t2||'', sub:src.sub||'', sfee: (sfee!=null && sfee!=='') ? Number(sfee) : null, s: rec?.s || 'planned', mk: !!rec?.mk, p: rec?.p || null, fee: rec?.fee, note: rec?.note || '', from: rec?.from || '' };
}
function sessionsFromMonth(ym, md){
  const out=[]; const seen=new Set(); const gen=[];
  const [y,m]=ym.split('-').map(Number); const days=new Date(y,m,0).getDate();
  for(let d=1; d<=days; d++){
    const ds=`${ym}-${pad(d)}`; const dow=new Date(y,m-1,d).getDay();
    for(const st of App.students){
      if(st.startDate && ds<st.startDate) continue;
      if(st.endDate && ds>st.endDate) continue;
      for(const sl of slotsOn(st, ds)){
        if(Number(sl.dow)!==dow) continue;
        const key=`${st.id}_${ds}_${sl.id}`; seen.add(key);
        gen.push({key, base:{sid:st.id, d:ds, t1:sl.t1, t2:sl.t2, sub:sl.sub, sfee: slotFee(st, sl)}});
      }
    }
  }
  // Ghi nhận của lịch cũ (khác mã buổi) cùng học sinh, cùng ngày: gắn vào buổi của lịch hiện tại thay vì hiện thành buổi trùng.
  const spare={};
  for(const [key,rec] of Object.entries(md.ss)){
    if(seen.has(key) || !rec || rec.mk || rec.s==='del' || !rec.sid || !rec.d) continue;
    (spare[rec.sid+'|'+rec.d] ||= []).push(key);
  }
  const adopted=new Set();
  for(const g of gen){
    const own=md.ss[g.key];
    if(own && own.s==='del') continue; // buổi đã bị xóa khỏi lịch
    if(!own){
      const cand=(spare[g.base.sid+'|'+g.base.d]||[]).find(k=>!adopted.has(k));
      if(cand){
        adopted.add(cand);
        if(md.ss[cand].s==='del') continue;
        out.push(mkSession(g.key, md.ss[cand], g.base, cand)); continue;
      }
    }
    out.push(mkSession(g.key, own, g.base));
  }
  for(const [key,rec] of Object.entries(md.ss)){
    if(seen.has(key) || adopted.has(key) || !rec || !stuById(rec.sid) || rec.s==='del') continue;
    if(!rec.mk && (rec.s||'planned')==='planned' && !rec.p) continue; // stale unedited record
    out.push(mkSession(key, rec, rec));
  }
  out.sort((a,b)=> (a.d+a.t1).localeCompare(b.d+b.t1));
  return out;
}
async function sessionsForMonth(ym){ return sessionsFromMonth(ym, await getMonth(ym)); }
async function sessionsInRange(from, to){
  const all=[]; for(const ym of monthsBetween(from,to)){ all.push(...(await sessionsForMonth(ym))); }
  return all.filter(s=>s.d>=from && s.d<=to);
}
const feeOf = s => (s.fee!=null ? Number(s.fee) : (s.sfee!=null ? Number(s.sfee) : Number(stuById(s.sid)?.fee||0)));
async function updateSession(sess, patch, feeVal){
  const ym=sess.d.slice(0,7); const md=await getMonth(ym);
  if(sess.adopt && !md.ss[sess.key] && md.ss[sess.adopt]){ // chuyển ghi nhận cũ sang mã buổi hiện tại
    md.ss[sess.key]=Object.assign(md.ss[sess.adopt], {t1:sess.t1, t2:sess.t2, sub:sess.sub}); delete md.ss[sess.key].sfee; delete md.ss[sess.adopt];
  }
  const rec = md.ss[sess.key] || {sid:sess.sid, d:sess.d, t1:sess.t1, t2:sess.t2, sub:sess.sub};
  Object.assign(rec, patch);
  if(patch.s){
    if(patch.s==='done'){ if(rec.fee==null) rec.fee = feeOf(Object.assign({}, sess, {fee:null})); }
    else delete rec.fee;
  }
  // Sửa học phí riêng cho buổi này: buổi đã dạy lưu vào fee (số tiền tính học phí), buổi chưa dạy lưu vào sfee (giá dự kiến).
  if(feeVal!=null && feeVal!=='' && !isNaN(feeVal)){
    const v=Math.max(0, Number(feeVal));
    if((rec.s||'planned')==='done') rec.fee=v; else if(rec.s!=='off_s' && rec.s!=='off_t') rec.sfee=v;
  }
  md.ss[sess.key]=rec;
  saveMonth(ym);
}
async function addMakeup(data){
  const ym=data.d.slice(0,7); const md=await getMonth(ym);
  const key='mk'+uid();
  md.ss[key]={sid:data.sid, d:data.d, t1:data.t1, t2:data.t2, sub:data.sub, sfee:Number(data.fee)||0, mk:1, s:'planned', from:data.from||'', note:data.note||''};
  saveMonth(ym);
  return key;
}
async function deleteRecord(sess){
  const ym=sess.d.slice(0,7); const md=await getMonth(ym);
  delete md.ss[sess.key]; if(sess.adopt) delete md.ss[sess.adopt]; saveMonth(ym);
}
/* Dọn dữ liệu sau khi đổi lịch: buổi của lịch cũ (đã đánh dấu trước khi đổi) nằm sau ngày đổi lịch
   được chuyển sang buổi của lịch mới cùng ngày, hoặc xóa nếu trùng. Buổi đã dạy mà ngày đó không còn lịch mới thì giữ lại dưới dạng buổi dạy bù. */
const isEmptyRow = r => !(r.lesson||'').trim() && !(r.hw||'').trim() && !r.hwPrev && !(r.note||'').trim();
async function repairScheduleOrphans(onlySid){
  let changedAny=false;
  for(const st of App.students){
    if(onlySid && st.id!==onlySid) continue;
    const hist=schedList(st); if(!hist.length) continue;
    const last=[curYM(), hist[hist.length-1].from.slice(0,7)].sort()[1];
    for(const ym of monthsBetween(hist[0].from, addMonths(last,3))){
      const md=await getMonth(ym); let changed=false;
      const rows = md.pt && Array.isArray(md.pt[st.id]) ? md.pt[st.id] : null;
      for(const [key,rec] of Object.entries(md.ss)){
        if(!rec || rec.sid!==st.id || rec.mk || rec.s==='del') continue;
        const m=key.match(/^(.+)_(\d{4}-\d{2}-\d{2})_(.+)$/); if(!m || m[1]!==st.id) continue;
        const d=m[2], slotId=m[3];
        if(!schedFromOn(st,d)) continue;                        // ngày này chưa áp dụng lịch đổi
        const cur=slotsOn(st,d); if(cur.some(sl=>sl.id===slotId)) continue; // vẫn thuộc lịch hiện tại
        const dow=parseD(d).getDay();
        const targets=cur.filter(sl=>Number(sl.dow)===dow).map(sl=>({sl, key:`${st.id}_${d}_${sl.id}`}));
        const meaningful = r => r && ((r.s && r.s!=='planned') || r.p || r.mk);
        const free = targets.find(t=>!meaningful(md.ss[t.key]));
        const moveRow = (to) => { if(!rows) return; const i=rows.findIndex(r=>r.key===key); if(i<0) return;
          if(to && !rows.some(r=>r.key===to)) rows[i].key=to; else if(isEmptyRow(rows[i])) rows.splice(i,1); };
        if(!meaningful(rec)){ delete md.ss[key]; moveRow(null); changed=true; continue; }
        if(free){
          const nr=Object.assign({}, rec, {t1:free.sl.t1, t2:free.sl.t2, sub:free.sl.sub}); delete nr.sfee;
          md.ss[free.key]=nr; delete md.ss[key]; moveRow(free.key); changed=true;
        } else if(targets.length){
          const t=md.ss[targets[0].key]; if(t && !t.p && rec.p) t.p=rec.p;
          delete md.ss[key]; moveRow(targets[0].key); changed=true;   // trùng với buổi của lịch mới
        } else if(rec.s==='done'){
          rec.mk=1; changed=true;                                      // đã dạy thật, giữ lại như buổi dạy bù
        } else { delete md.ss[key]; moveRow(null); changed=true; }
      }
      if(changed){ saveMonth(ym); changedAny=true; }
    }
  }
  return changedAny;
}
const stuLine = s => { const st=stuById(s.sid); return st ? `${st.name} · Lớp ${st.grade}` : '—'; };
