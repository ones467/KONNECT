import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient('https://jraqdcwehucurholwuyl.supabase.co', 'sb_publishable_qHq-gx_bK3px7UR94ID93A_ggGZPeby');
const currentUser = JSON.parse(sessionStorage.getItem('mrOkayCurrentUser') || 'null');
if (!currentUser?.email) location.href = 'index.html';

const email = currentUser.email.toLowerCase();
const $ = id => document.getElementById(id);
const searchInput = $('user-search');
const searchResults = $('search-results');
const incoming = $('incoming-requests');
const sent = $('sent-requests');
const friendsEl = $('friends-list');
const MAX_FRIENDS = 150;
let users = [], requests = [], friends = [];

const norm = value => (value || '').toLowerCase();
const person = value => users.find(u => norm(u.email) === norm(value));
const areFriends = value => friends.some(f => [norm(f.user1_email), norm(f.user2_email)].includes(norm(value)));
const pending = (from, to) => requests.some(r => norm(r.sender_email) === norm(from) && norm(r.recipient_email) === norm(to));
const myFriendCount = () => friends.filter(f => norm(f.user1_email) === email || norm(f.user2_email) === email).length;
const atLimit = () => myFriendCount() >= MAX_FRIENDS;
function card(user, actionText, handler, disabled = false) {
  const el = document.createElement('div'); el.className = 'friend-card';
  const info = document.createElement('div'); info.className = 'friend-info';
  const name = document.createElement('strong'); name.textContent = user.fullname || 'KONECT member';
  const username = document.createElement('small'); username.textContent = '@' + (user.username || '');
  info.append(name, username);
  const button = document.createElement('button'); button.type = 'button'; button.textContent = actionText; button.disabled = disabled;
  button.addEventListener('click', handler); el.append(info, button); return el;
}
function setMessage(el, message) { el.replaceChildren(); const p = document.createElement('p'); p.textContent = message; el.append(p); }
async function load() {
  const [u, r, f] = await Promise.all([
    supabase.from('profiles').select('email,fullname,username'),
    supabase.from('konect_friend_requests').select('*'),
    supabase.from('konect_friends').select('*')
  ]);
  const error = u.error || r.error || f.error;
  if (error) { setMessage(searchResults, 'Could not load friends data: ' + error.message); return; }
  users = u.data || []; requests = r.data || []; friends = f.data || [];
  await renderAll();
}
async function notify(recipient, type, message) {
  if (!recipient || norm(recipient) === email) return;
  const { error } = await supabase.from('konect_notifications').insert({
    recipient_email: norm(recipient), actor_email: email,
    actor_name: currentUser.fullname || '', type, message
  });
  if (error) console.error('Notification could not be saved:', error.message);
}
async function search() {
  const term = searchInput.value.trim().toLowerCase();
  searchResults.replaceChildren();
  if (!term) { setMessage(searchResults, 'Search for people using their name or username.'); return; }
  const matches = users.filter(u => norm(u.email) !== email && (norm(u.fullname).includes(term) || norm(u.username).includes(term)));
  if (!matches.length) { setMessage(searchResults, 'No users found.'); return; }
  matches.forEach(u => {
    const e = norm(u.email);
    const isFriend = areFriends(e), sentReq = pending(email, e), incomingReq = pending(e, email);
    let label = isFriend ? 'Friends' : sentReq ? 'Request Sent' : incomingReq ? 'Respond to Request' : atLimit() ? 'Friend limit reached' : 'Add Friend';
    const item = card(u, label, async () => {
      if (isFriend || sentReq || incomingReq || atLimit()) return;
      const { error } = await supabase.from('konect_friend_requests').insert({ sender_email: email, recipient_email: e });
      if (error) { alert(error.code === '23505' ? 'A request is already pending.' : 'Could not send request: ' + error.message); return; }
      await notify(e, 'friend_request', `${currentUser.fullname || 'Someone'} sent you a friend request.`);
      await load(); await search();
    }, label !== 'Add Friend');
    searchResults.append(item);
  });
}
async function renderAll() {
  incoming.replaceChildren(); sent.replaceChildren(); friendsEl.replaceChildren();
  const received = requests.filter(r => norm(r.recipient_email) === email);
  const outgoing = requests.filter(r => norm(r.sender_email) === email);
  if (!received.length) setMessage(incoming, 'You have no new friend requests.');
  for (const r of received) {
    const u = person(r.sender_email); if (!u) continue;
    const row = card(u, 'Accept', async () => {
      if (atLimit()) { alert('You have reached the maximum of 150 friends. Remove a friend before accepting another request.'); return; }
      const pair = [email, norm(r.sender_email)].sort();
      const { error } = await supabase.from('konect_friends').insert({ user1_email: pair[0], user2_email: pair[1] });
      if (error) { alert(error.message.includes('Friend limit') ? 'Friend limit reached. Remove a friend before accepting.' : 'Could not accept request: ' + error.message); return; }
      await supabase.from('konect_friend_requests').delete().eq('id', r.id);
      await notify(r.sender_email, 'friend_accept', `${currentUser.fullname || 'Someone'} accepted your friend request.`);
      await load(); await search();
    });
    const reject = document.createElement('button'); reject.type = 'button'; reject.textContent = 'Reject'; reject.className = 'danger';
    reject.addEventListener('click', async () => { const { error } = await supabase.from('konect_friend_requests').delete().eq('id', r.id); if (error) alert(error.message); else await load(); });
    row.append(reject); incoming.append(row);
  }
  if (!outgoing.length) setMessage(sent, 'You have no sent requests.');
  outgoing.forEach(r => { const u = person(r.recipient_email); if (!u) return;
    sent.append(card(u, 'Cancel Request', async () => { const { error } = await supabase.from('konect_friend_requests').delete().eq('id', r.id); if (error) alert(error.message); else { await load(); await search(); } }));
  });
  const mine = friends.filter(f => norm(f.user1_email) === email || norm(f.user2_email) === email);
  if (!mine.length) setMessage(friendsEl, 'You have no friends yet.');
  mine.forEach(f => { const other = norm(f.user1_email) === email ? f.user2_email : f.user1_email; const u = person(other); if (!u) return;
    friendsEl.append(card(u, 'Remove Friend', async () => { if (!confirm('Are you sure you want to remove this friend?')) return; const { error } = await supabase.from('konect_friends').delete().eq('id', f.id); if (error) alert(error.message); else { await load(); await search(); } }));
  });
}
searchInput.addEventListener('input', search);
load();
