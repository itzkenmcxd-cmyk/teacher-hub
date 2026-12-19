import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Dán Project URL và Publishable/anon key của bạn vào config.js.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const state = { user: null, profile: null, docs: [], page: 0, pageSize: 12, authMode: 'login', activeDoc: null };
const allowedExt = ['pdf','doc','docx','ppt','pptx','xls','xlsx','jpg','jpeg','png'];
const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = (message) => { $('toast').textContent = message; $('toast').classList.add('show'); setTimeout(()=>$('toast').classList.remove('show'),2800); };
const showModal = id => $(id).classList.remove('hidden');
const hideModal = id => $(id).classList.add('hidden');
const fmtDate = value => value ? new Date(value).toLocaleDateString('vi-VN') : '';
const extOf = name => (name.split('.').pop() || '').toLowerCase();

function setAuthMode(mode) {
  state.authMode = mode;
  const signup = mode === 'signup';
  $('authTitle').textContent = signup ? 'Tạo tài khoản' : 'Đăng nhập';
  $('authDescription').textContent = signup ? 'Tạo tài khoản để chia sẻ học liệu cùng cộng đồng.' : 'Đăng nhập để tham gia cộng đồng Teacher Hub.';
  $('fullName').parentElement.classList.toggle('hidden', !signup);
  $('fullName').required = signup;
  $('authSubmit').textContent = signup ? 'Tạo tài khoản' : 'Đăng nhập';
  $('authSwitch').textContent = signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký';
  $('forgotBtn').classList.toggle('hidden', signup);
  $('authMessage').textContent = '';
}

async function loadProfile() {
  if (!state.user) { state.profile = null; return; }
  const { data, error } = await supabase.from('profiles').select('id,full_name,avatar_url,role').eq('id', state.user.id).maybeSingle();
  if (error) console.warn('Profile:', error.message);
  state.profile = data || null;
}

function updateAuthUI() {
  const signedIn = !!state.user;
  $('loginOpen').classList.toggle('hidden', signedIn);
  $('signupOpen').classList.toggle('hidden', signedIn);
  $('logoutBtn').classList.toggle('hidden', !signedIn);
  $('userLabel').textContent = state.profile?.full_name || state.user?.email || '';
  $('uploadOpen').textContent = signedIn ? 'Tải tài liệu lên' : 'Đăng nhập để đóng góp';
  $('adminSection').hidden = state.profile?.role !== 'admin';
}

async function loadStats() {
  const [{count: docs}, {data: subjects}, {data: downloads}, {count: members}] = await Promise.all([
    supabase.from('documents').select('*', {count:'exact', head:true}).eq('status','published'),
    supabase.from('documents').select('subject').eq('status','published'),
    supabase.from('documents').select('downloads').eq('status','published'),
    supabase.from('profiles').select('*', {count:'exact', head:true})
  ]);
  $('statDocs').textContent = docs ?? '—';
  $('statSubjects').textContent = subjects ? new Set(subjects.map(x=>x.subject).filter(Boolean)).size : '—';
  $('statDownloads').textContent = downloads ? downloads.reduce((n,x)=>n+(Number(x.downloads)||0),0).toLocaleString('vi-VN') : '—';
  $('statMembers').textContent = members ?? '—';
}

async function loadDocuments(reset=true) {
  if (reset) { state.page = 0; state.docs = []; }
  const search = $('searchInput').value.trim();
  const subject = $('subjectFilter').value;
  const grade = $('gradeFilter').value;
  const sort = $('sortFilter').value;
  let query = supabase.from('documents').select('id,title,description,subject,grade,file_url,storage_path,file_name,user_id,status,downloads,created_at').eq('status','published');
  if (search) query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
  if (subject) query = query.eq('subject',subject);
  if (grade) query = query.eq('grade',grade);
  if (sort === 'popular') query = query.order('downloads',{ascending:false});
  else if (sort === 'az') query = query.order('title',{ascending:true});
  else query = query.order('created_at',{ascending:false});
  const from = state.page * state.pageSize;
  const {data,error} = await query.range(from,from+state.pageSize-1);
  if (error) { $('documentGrid').innerHTML = `<div class="empty-state">Không tải được tài liệu: ${esc(error.message)}</div>`; return; }
  state.docs = reset ? (data||[]) : [...state.docs,...(data||[])];
  renderDocuments(state.docs);
  $('loadMoreBtn').classList.toggle('hidden', !data || data.length < state.pageSize);
  const {data: allSubjects} = await supabase.from('documents').select('subject').eq('status','published');
  const unique = [...new Set((allSubjects||[]).map(x=>x.subject).filter(Boolean))].sort();
  const current = $('subjectFilter').value;
  $('subjectFilter').innerHTML = '<option value="">Tất cả môn học</option>' + unique.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  $('subjectFilter').value = current;
}

function renderDocuments(docs) {
  if (!docs.length) { $('documentGrid').innerHTML = '<div class="empty-state">Chưa có tài liệu phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.</div>'; return; }
  $('documentGrid').innerHTML = docs.map(d=>{
    const ext = extOf(d.file_name || d.file_url || 'file').toUpperCase();
    return `<article class="doc-card"><div class="doc-icon">${esc(ext.slice(0,4))}</div><h3>${esc(d.title)}</h3><p>${esc(d.description || 'Chưa có mô tả.')}</p><div class="doc-meta"><span>${esc(d.subject||'Chưa phân môn')}</span><span>·</span><span>${esc(d.grade||'Mọi khối')}</span><span>·</span><span>${fmtDate(d.created_at)}</span></div><div class="doc-actions"><button class="btn btn-ghost" data-detail="${d.id}">Chi tiết</button><span class="spacer"></span><span class="doc-meta">↓ ${Number(d.downloads)||0}</span><button class="btn btn-primary" data-download="${d.id}">Tải xuống</button></div></article>`;
  }).join('');
}

async function downloadDoc(id) {
  const doc = state.docs.find(d=>d.id===id) || (await supabase.from('documents').select('*').eq('id',id).single()).data;
  if (!doc) return toast('Không tìm thấy tài liệu.');
  let url = doc.file_url;
  if (doc.storage_path) {
    const {data} = supabase.storage.from('teacher-documents').getPublicUrl(doc.storage_path);
    url = data.publicUrl;
  }
  if (!url) return toast('Tài liệu chưa có đường dẫn tải.');
  window.open(url,'_blank','noopener');
  await supabase.from('documents').update({downloads:(Number(doc.downloads)||0)+1}).eq('id',id);
  doc.downloads = (Number(doc.downloads)||0)+1;
  renderDocuments(state.docs);
  loadStats();
}

async function openDetail(id) {
  const {data: doc,error} = await supabase.from('documents').select('*').eq('id',id).single();
  if (error || !doc) return toast('Không mở được tài liệu.');
  state.activeDoc = doc;
  const {data: comments} = await supabase.from('comments').select('id,content,user_id,created_at').eq('document_id',id).order('created_at',{ascending:true});
  const userIds = [...new Set((comments||[]).map(c=>c.user_id))];
  let names = {};
  if (userIds.length) { const {data: people} = await supabase.from('profiles').select('id,full_name').in('id',userIds); (people||[]).forEach(p=>names[p.id]=p.full_name); }
  $('detailContent').innerHTML = `<div class="eyebrow">CHI TIẾT TÀI LIỆU</div><h2 class="detail-title">${esc(doc.title)}</h2><div class="doc-meta"><span>${esc(doc.subject||'')}</span><span>${esc(doc.grade||'')}</span><span>${fmtDate(doc.created_at)}</span></div><p class="detail-description">${esc(doc.description||'Chưa có mô tả.')}</p><div class="doc-actions"><button class="btn btn-primary" id="detailDownload">Tải xuống</button><button class="btn btn-ghost" id="favoriteBtn">♡ Yêu thích</button><button class="btn btn-ghost" id="reportBtn">Báo cáo</button></div><h3 style="font-size:14px;margin-top:25px">Bình luận (${(comments||[]).length})</h3><div>${(comments||[]).map(c=>`<div class="comment"><b>${esc(names[c.user_id]||'Thành viên')}</b><small style="color:#818ba9;margin-left:8px">${fmtDate(c.created_at)}</small><p>${esc(c.content)}</p></div>`).join('') || '<p class="detail-description">Chưa có bình luận.</p>'}</div><form class="comment-form" id="commentForm"><input id="commentText" placeholder="Viết bình luận..." maxlength="1000" required /><button class="btn btn-primary">Gửi</button></form><div id="detailMessage" class="form-message"></div>`;
  $('detailDownload').onclick = ()=>downloadDoc(id);
  $('favoriteBtn').onclick = ()=>toggleFavorite(id);
  $('reportBtn').onclick = ()=>reportDoc(id);
  $('commentForm').onsubmit = async e=>{e.preventDefault(); if(!state.user) return toast('Bạn cần đăng nhập để bình luận.'); const content=$('commentText').value.trim(); if(!content)return; const {error}=await supabase.from('comments').insert({document_id:id,user_id:state.user.id,content}); if(error)return $('detailMessage').textContent=error.message; openDetail(id);};
  showModal('detailModal');
}

async function toggleFavorite(id) {
  if (!state.user) return toast('Đăng nhập để lưu yêu thích.');
  const {data} = await supabase.from('favorites').select('id').eq('document_id',id).eq('user_id',state.user.id).maybeSingle();
  const result = data ? await supabase.from('favorites').delete().eq('id',data.id) : await supabase.from('favorites').insert({document_id:id,user_id:state.user.id});
  if (result.error) toast(result.error.message); else toast(data?'Đã bỏ yêu thích.':'Đã thêm vào yêu thích.');
}
async function reportDoc(id) {
  if (!state.user) return toast('Đăng nhập để báo cáo tài liệu.');
  const reason = prompt('Lý do báo cáo tài liệu:');
  if (!reason?.trim()) return;
  const {error} = await supabase.from('reports').insert({document_id:id,user_id:state.user.id,reason:reason.trim(),status:'open'});
  toast(error ? `Không gửi được: ${error.message}` : 'Đã gửi báo cáo. Cảm ơn bạn!');
}

async function handleAuth(e) {
  e.preventDefault(); $('authMessage').textContent='Đang xử lý...';
  const email=$('authEmail').value.trim(), password=$('authPassword').value;
  let result;
  if(state.authMode==='signup') result=await supabase.auth.signUp({email,password,options:{data:{full_name:$('fullName').value.trim()}}});
  else result=await supabase.auth.signInWithPassword({email,password});
  if(result.error){$('authMessage').textContent=result.error.message;return;}
  if(state.authMode==='signup' && !result.data.session){$('authMessage').textContent='Đăng ký thành công. Hãy kiểm tra email để xác nhận tài khoản trước khi đăng nhập.';return;}
  hideModal('authModal'); $('authForm').reset(); toast('Đăng nhập thành công.');
}

async function uploadDocument(e) {
  e.preventDefault();
  if(!state.user) return toast('Bạn cần đăng nhập.');
  const file=$('docFile').files[0];
  if(!file) return;
  const ext=extOf(file.name);
  if(!allowedExt.includes(ext)) return $('uploadMessage').textContent='Định dạng tệp chưa được hỗ trợ.';
  if(file.size>20*1024*1024) return $('uploadMessage').textContent='Tệp vượt quá giới hạn 20 MB.';
  $('uploadSubmit').disabled=true; $('uploadSubmit').textContent='Đang tải lên...'; $('uploadMessage').textContent='Đang tải tệp lên Storage...';
  const safeName=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'_');
  const path=`${state.user.id}/${Date.now()}-${safeName}`;
  const {error: storageError}=await supabase.storage.from('teacher-documents').upload(path,file,{upsert:false,contentType:file.type||undefined});
  if(storageError){$('uploadMessage').textContent=storageError.message;resetUploadButton();return;}
  const {data:urlData}=supabase.storage.from('teacher-documents').getPublicUrl(path);
  const payload={title:$('docTitle').value.trim(),description:$('docDescription').value.trim(),subject:$('docSubject').value.trim(),grade:$('docGrade').value.trim()||null,file_url:urlData.publicUrl,storage_path:path,file_name:file.name,user_id:state.user.id,status:'published',downloads:0};
  const {error}=await supabase.from('documents').insert(payload);
  if(error){await supabase.storage.from('teacher-documents').remove([path]);$('uploadMessage').textContent=error.message;resetUploadButton();return;}
  $('uploadMessage').textContent='Tải tài liệu thành công!'; $('uploadForm').reset();
  setTimeout(()=>{hideModal('uploadModal');$('uploadMessage').textContent='';resetUploadButton();loadDocuments();loadStats();},900);
}
function resetUploadButton(){ $('uploadSubmit').disabled=false; $('uploadSubmit').textContent='Tải tài liệu lên'; }

async function loadAdmin() {
  if(state.profile?.role!=='admin') return;
  const {data,error}=await supabase.from('documents').select('id,title,status,created_at').order('created_at',{ascending:false}).limit(30);
  if(error){$('adminDocuments').textContent=error.message;return;}
  $('adminDocuments').innerHTML=(data||[]).map(d=>`<div class="admin-row"><span>${esc(d.title)} · <small>${esc(d.status)}</small></span><button class="btn btn-ghost" data-hide="${d.id}">${d.status==='hidden'?'Hiện lại':'Ẩn tài liệu'}</button></div>`).join('')||'Chưa có tài liệu.';
}

async function init() {
  $('year').textContent=new Date().getFullYear();
  if(!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('YOUR_')) { $('documentGrid').innerHTML='<div class="empty-state">Bạn cần điền Project URL và Publishable/anon key trong file config.js trước khi sử dụng.</div>'; return; }
  const {data:{session}}=await supabase.auth.getSession();
  state.user=session?.user||null; await loadProfile(); updateAuthUI();
  await Promise.all([loadDocuments(),loadStats(),loadAdmin()]);
  supabase.auth.onAuthStateChange(async (_event,session)=>{state.user=session?.user||null; await loadProfile(); updateAuthUI(); loadAdmin();});
}

$('loginOpen').onclick=()=>{setAuthMode('login');showModal('authModal');};
$('signupOpen').onclick=()=>{setAuthMode('signup');showModal('authModal');};
$('authSwitch').onclick=()=>setAuthMode(state.authMode==='login'?'signup':'login');
$('authForm').onsubmit=handleAuth;
$('forgotBtn').onclick=async()=>{const email=$('authEmail').value.trim();if(!email)return $('authMessage').textContent='Nhập email trước nhé.';const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});$('authMessage').textContent=error?error.message:'Đã gửi hướng dẫn đặt lại mật khẩu đến email của bạn.';};
$('logoutBtn').onclick=async()=>{await supabase.auth.signOut();toast('Đã đăng xuất.');};
$('uploadOpen').onclick=()=>{if(!state.user){setAuthMode('login');showModal('authModal');}else showModal('uploadModal');};
$('uploadForm').onsubmit=uploadDocument;
$('searchInput').oninput=()=>{clearTimeout(window.searchDelay);window.searchDelay=setTimeout(()=>loadDocuments(),350);};
$('subjectFilter').onchange=()=>loadDocuments(); $('gradeFilter').onchange=()=>loadDocuments(); $('sortFilter').onchange=()=>loadDocuments(); $('refreshBtn').onclick=()=>{loadDocuments();loadStats();};
$('loadMoreBtn').onclick=()=>{state.page++;loadDocuments(false);};
$('documentGrid').onclick=e=>{const detail=e.target.closest('[data-detail]');const download=e.target.closest('[data-download]');if(detail)openDetail(detail.dataset.detail);if(download)downloadDoc(download.dataset.download);};
$('adminDocuments').onclick=async e=>{const btn=e.target.closest('[data-hide]');if(!btn)return;const doc=state.docs.find(d=>d.id===btn.dataset.hide);const {data}=await supabase.from('documents').select('status').eq('id',btn.dataset.hide).single();const next=data?.status==='hidden'?'published':'hidden';const {error}=await supabase.from('documents').update({status:next}).eq('id',btn.dataset.hide);toast(error?error.message:'Đã cập nhật trạng thái.');loadAdmin();loadDocuments();};
$('mobileMenu').onclick=()=>document.querySelector('.nav').classList.toggle('mobile-visible');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>hideModal(b.dataset.close));
document.querySelectorAll('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)hideModal(m.id);}));
setAuthMode('login');
init();
