// KONECT Messages — Supabase-backed conversations with realtime updates.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://jraqdcwehucurholwuyl.supabase.co',
  'sb_publishable_qHq-gx_bK3px7UR94ID93A_ggGZPeby'
);

const currentUser = JSON.parse(sessionStorage.getItem('mrOkayCurrentUser') || 'null');
if (!currentUser?.email) window.location.href = 'index.html';

const $ = id => document.getElementById(id);
const messageForm = $('message-form'), messageInput = $('message-input');
const imageInput = $('image-input'), imageButton = $('image-button');
const documentInput = $('document-input'), documentButton = $('document-button');
const messageArea = $('message-area'), chatTitle = $('chat-title');
const chatContacts = $('chat-contacts'), chatSearch = $('chat-search');
const deleteChatButton = $('delete-chat-button');
const myEmail = currentUser.email.toLowerCase();
let contacts = [], activeContact = null, messages = [], channel = null;
const fmtTime = value => new Date(value).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
const errText = error => error?.message || 'Something went wrong. Please try again.';

function showNotice(text, kind='info') {
  let notice = $('message-notice');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'message-notice';
    notice.setAttribute('role','status');
    messageForm.before(notice);
  }
  notice.textContent = text;
  notice.dataset.kind = kind;
}
function conversationFilter() {
  if (!activeContact) return '';
  return `and(sender_email.eq.${myEmail},recipient_email.eq.${activeContact.email.toLowerCase()}),and(sender_email.eq.${activeContact.email.toLowerCase()},recipient_email.eq.${myEmail})`;
}
function isMine(row) { return (row.sender_email || '').toLowerCase() === myEmail; }

async function loadContacts() {
  chatContacts.textContent = 'Loading people…';
  const {data,error} = await supabase.from('profiles').select('email, fullname, username').neq('email', myEmail).order('fullname');
  if (error) { chatContacts.textContent = 'Could not load people. ' + errText(error); return; }
  contacts = (data || []).filter(u => u.email && u.email.toLowerCase() !== myEmail);
  renderContacts();
}
function renderContacts() {
  const term = (chatSearch?.value || '').trim().toLowerCase();
  chatContacts.innerHTML = '';
  const filtered = contacts.filter(u => [u.fullname,u.username,u.email].some(v => (v||'').toLowerCase().includes(term)));
  if (!filtered.length) { chatContacts.textContent = term ? 'No matching people.' : 'No other users yet.'; return; }
  filtered.forEach(user => {
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'chat-contact';
    card.dataset.email = user.email;
    if (activeContact?.email === user.email) card.classList.add('active');
    const avatar = document.createElement('span'); avatar.className = 'contact-avatar';
    avatar.textContent = (user.fullname || user.username || 'U').charAt(0).toUpperCase();
    const info = document.createElement('span'); info.className = 'contact-info';
    const name = document.createElement('strong'); name.textContent = user.fullname || user.username || user.email;
    const preview = document.createElement('small'); preview.textContent = 'Open conversation';
    info.append(name,preview); card.append(avatar,info);
    card.addEventListener('click', () => openConversation(user));
    chatContacts.append(card);
  });
}
if (chatSearch) chatSearch.addEventListener('input', renderContacts);

function renderMessages() {
  messageArea.innerHTML = '';
  if (!activeContact) { messageArea.textContent = 'Choose someone to start a conversation.'; return; }
  if (!messages.length) { messageArea.textContent = 'No messages yet. Start chatting!'; return; }
  messages.forEach(row => {
    const wrap = document.createElement('div');
    wrap.className = 'message ' + (isMine(row) ? 'sent' : 'received');
    if (row.body) { const p = document.createElement('p'); p.textContent = row.body; wrap.append(p); }
    if (row.image_url) { const img = document.createElement('img'); img.src = row.image_url; img.alt='Shared image'; img.className='message-image'; wrap.append(img); }
    if (row.document_url) { const a=document.createElement('a'); a.href=row.document_url; a.download=row.document_name || 'shared-document'; a.textContent='📎 '+(row.document_name||'Download document'); a.className='message-document'; wrap.append(a); }
    const time=document.createElement('small'); time.className='message-time'; time.textContent=fmtTime(row.created_at); wrap.append(time);
    if (isMine(row)) { const status=document.createElement('small'); status.className='message-status'; status.textContent=row.read_at?'Seen ✓✓':'Sent ✓'; wrap.append(status); }
    messageArea.append(wrap);
  });
  messageArea.scrollTop=messageArea.scrollHeight;
}
async function loadConversation() {
  if (!activeContact) return;
  const other = activeContact.email.toLowerCase();
  const {data,error} = await supabase.from('messages').select('*')
    .or(`and(sender_email.eq.${myEmail},recipient_email.eq.${other}),and(sender_email.eq.${other},recipient_email.eq.${myEmail})`)
    .order('created_at',{ascending:true});
  if (error) { showNotice('Could not load messages: '+errText(error),'error'); return; }
  messages = data || [];
  const unread = messages.filter(m => !isMine(m) && !m.read_at).map(m=>m.id);
  if (unread.length) {
    const {error:readError}=await supabase.from('messages').update({read_at:new Date().toISOString()}).in('id',unread);
    if (readError) console.warn('Could not mark messages as read:',readError.message);
    messages=messages.map(m=>unread.includes(m.id)?{...m,read_at:new Date().toISOString()}:m);
  }
  renderMessages();
}
async function openConversation(user) {
  if (channel) { await supabase.removeChannel(channel); channel=null; }
  activeContact=user; chatTitle.textContent=user.fullname || user.username || user.email;
  deleteChatButton.disabled=false; renderContacts(); await loadConversation();
  channel=supabase.channel('messages-'+[myEmail,user.email.toLowerCase()].sort().join('-'))
    .on('postgres_changes',{event:'*',schema:'public',table:'messages'},payload=>{
      const row=payload.new || payload.old;
      if (!row || ![myEmail,user.email.toLowerCase()].includes((row.sender_email||'').toLowerCase()) ||
          ![myEmail,user.email.toLowerCase()].includes((row.recipient_email||'').toLowerCase())) return;
      loadConversation();
    }).subscribe();
}
messageForm.addEventListener('submit', async event=>{
  event.preventDefault();
  if (!activeContact) { showNotice('Select a person first.','error'); return; }
  const body=messageInput.value.trim();
  const image_url=messageInput.dataset.image || null;
  const document_url=messageInput.dataset.document || null;
  const document_name=messageInput.dataset.documentName || null;
  if (!body && !image_url && !document_url) return;
  const sendButton=messageForm.querySelector('button[type="submit"]');
  sendButton.disabled=true;
  const {error}=await supabase.from('messages').insert({
    sender_email:myEmail, recipient_email:activeContact.email.toLowerCase(),
    body:body||null,image_url,document_url,document_name
  });
  sendButton.disabled=false;
  if (error) { showNotice('Message was not sent: '+errText(error),'error'); return; }
  messageInput.value=''; delete messageInput.dataset.image; delete messageInput.dataset.document; delete messageInput.dataset.documentName;
  if(imageInput) imageInput.value=''; if(documentInput) documentInput.value='';
  showNotice('Message sent.','success'); await loadConversation();
});
function attachFile(input,kind) {
  input?.addEventListener('change',()=>{
    const file=input.files?.[0]; if(!file) return;
    if(kind==='image' && !file.type.startsWith('image/')) { showNotice('Choose an image file.','error'); input.value=''; return; }
    if(file.size>2*1024*1024) { showNotice('File must be smaller than 2 MB.','error'); input.value=''; return; }
    const reader=new FileReader();
    reader.onload=()=>{ messageInput.dataset[kind==='image'?'image':'document']=reader.result; if(kind==='document') messageInput.dataset.documentName=file.name; showNotice(file.name+' attached. Send your message to share it.','success'); };
    reader.readAsDataURL(file);
  });
}
imageButton?.addEventListener('click',()=>imageInput.click());
documentButton?.addEventListener('click',()=>documentInput.click());
attachFile(imageInput,'image'); attachFile(documentInput,'document');

deleteChatButton.addEventListener('click',async()=>{
  if(!activeContact || !confirm('Delete this conversation for both participants?')) return;
  const other=activeContact.email.toLowerCase();
  const {error}=await supabase.from('messages').delete()
    .or(`and(sender_email.eq.${myEmail},recipient_email.eq.${other}),and(sender_email.eq.${other},recipient_email.eq.${myEmail})`);
  if(error) { showNotice('Could not delete conversation: '+errText(error),'error'); return; }
  messages=[]; renderMessages(); showNotice('Conversation deleted.','success');
});
window.addEventListener('beforeunload',()=>{ if(channel) supabase.removeChannel(channel); });
loadContacts().then(()=>showNotice('Messages connected to Supabase.','success'));
