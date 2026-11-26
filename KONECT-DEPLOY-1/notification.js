import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient('https://jraqdcwehucurholwuyl.supabase.co', 'sb_publishable_qHq-gx_bK3px7UR94ID93A_ggGZPeby');
const currentUser = JSON.parse(sessionStorage.getItem('mrOkayCurrentUser') || 'null');
if (!currentUser?.email) location.href = 'index.html';
const email = currentUser.email.toLowerCase();
const list = document.getElementById('notifications-list');
let channel;

function render(rows) {
  list.replaceChildren();
  if (!rows.length) { const p = document.createElement('p'); p.className = 'empty-message'; p.textContent = 'No notifications yet.'; list.append(p); return; }
  rows.forEach(n => {
    const item = document.createElement('div'); item.className = n.is_read ? 'notification' : 'notification unread';
    const message = document.createElement('p'); message.textContent = n.message;
    const time = document.createElement('small'); time.textContent = new Date(n.created_at).toLocaleString();
    item.append(message, time);
    item.addEventListener('click', async () => {
      if (n.is_read) return;
      const { error } = await supabase.from('konect_notifications').update({ is_read: true }).eq('id', n.id);
      if (error) { alert('Could not mark notification as read: ' + error.message); return; }
      n.is_read = true; item.classList.remove('unread');
    });
    list.append(item);
  });
}
async function load() {
  const { data, error } = await supabase.from('konect_notifications').select('*').order('created_at', { ascending: false });
  if (error) { list.textContent = 'Could not load notifications: ' + error.message; return; }
  render((data || []).filter(n => (n.recipient_email || '').toLowerCase() === email));
}
document.getElementById('mark-all-read').addEventListener('click', async () => {
  const { error } = await supabase.from('konect_notifications').update({ is_read: true }).eq('recipient_email', email).eq('is_read', false);
  if (error) { alert(error.message); return; } await load();
});
document.getElementById('clear-notifications').addEventListener('click', async () => {
  if (!confirm('Clear all your notifications?')) return;
  const { error } = await supabase.from('konect_notifications').delete().eq('recipient_email', email);
  if (error) { alert(error.message); return; } await load();
});
load();
channel = supabase.channel('konect-notifications-' + email)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'konect_notifications' }, load)
  .subscribe();
window.addEventListener('beforeunload', () => { if (channel) supabase.removeChannel(channel); });
