// KONECT Home Feed — Supabase-backed posts, likes, and comments.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://jraqdcwehucurholwuyl.supabase.co',
  'sb_publishable_qHq-gx_bK3px7UR94ID93A_ggGZPeby'
);
const currentUser = JSON.parse(sessionStorage.getItem('mrOkayCurrentUser') || 'null');
if (!currentUser?.email) window.location.href = 'index.html';

const $ = id => document.getElementById(id);
const myEmail = currentUser.email.toLowerCase();
const postsContainer = $('posts-container');
const postModal = $('post-modal');
const createMenu = $('create-menu');
let posts = [];
let feedChannel;

$('welcome-user').textContent = 'Welcome, ' + (currentUser.fullname || '');
$('create-menu-button').addEventListener('click', () => { createMenu.hidden = !createMenu.hidden; });
$('open-post-composer').addEventListener('click', () => { createMenu.hidden = true; postModal.hidden = false; $('post-input').focus(); });
$('close-post-modal').addEventListener('click', () => { postModal.hidden = true; });
postModal.addEventListener('click', event => { if (event.target === postModal) postModal.hidden = true; });
$('upload-story-button').addEventListener('click', () => { createMenu.hidden = true; alert('Story upload will be added in a later update.'); });
$('upload-video-button').addEventListener('click', () => { createMenu.hidden = true; alert('Video upload will be added in a later update.'); });
$('logout-button').addEventListener('click', () => { sessionStorage.removeItem('mrOkayCurrentUser'); window.location.href = 'index.html'; });

function notice(text) {
  let el = $('feed-notice');
  if (!el) { el = document.createElement('p'); el.id = 'feed-notice'; el.setAttribute('role', 'status'); postsContainer.before(el); }
  el.textContent = text;
}
async function addNotification(recipientEmail, type, message, postId) {
  if (!recipientEmail || recipientEmail.toLowerCase() === myEmail) return;
  const { error } = await supabase.from('konect_notifications').insert({
    recipient_email: recipientEmail.toLowerCase(),
    actor_email: myEmail,
    actor_name: currentUser.fullname || '',
    type,
    message,
    post_id: postId || null
  });
  if (error) console.error('Could not save notification:', error.message);
}
function safeText(tag, value) { const el = document.createElement(tag); el.textContent = value ?? ''; return el; }

async function loadFeed() {
  const { data: postRows, error } = await supabase.from('posts').select('*').order('created_at', { ascending: false });
  if (error) { notice('Could not load the feed: ' + error.message); return; }
  const ids = (postRows || []).map(p => p.id);
  let likes = [], comments = [];
  if (ids.length) {
    const [likeResult, commentResult] = await Promise.all([
      supabase.from('post_likes').select('*').in('post_id', ids),
      supabase.from('post_comments').select('*').in('post_id', ids).order('created_at', { ascending: true })
    ]);
    if (likeResult.error) { notice('Could not load likes: ' + likeResult.error.message); return; }
    if (commentResult.error) { notice('Could not load comments: ' + commentResult.error.message); return; }
    likes = likeResult.data || []; comments = commentResult.data || [];
  }
  posts = (postRows || []).map(row => ({
    ...row,
    likes: likes.filter(l => l.post_id === row.id),
    comments: comments.filter(c => c.post_id === row.id)
  }));
  renderFeed();
}

function renderFeed() {
  postsContainer.replaceChildren();
  if (!posts.length) { postsContainer.append(safeText('p', 'No posts yet. Be the first to share something!')); return; }
  posts.forEach(post => {
    const card = document.createElement('article'); card.className = 'post-card';
    card.append(safeText('h4', post.author_name));
    card.append(safeText('p', post.message));
    card.append(safeText('small', new Date(post.created_at).toLocaleString()));
    const actions = document.createElement('div'); actions.className = 'post-actions';
    const liked = post.likes.some(like => (like.user_email || '').toLowerCase() === myEmail);
    const likeButton = safeText('button', `${liked ? '👍 Liked' : '👍 Like'} (${post.likes.length})`);
    likeButton.type = 'button'; likeButton.addEventListener('click', async () => {
      likeButton.disabled = true;
      const result = liked
        ? await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_email', myEmail)
        : await supabase.from('post_likes').insert({ post_id: post.id, user_email: myEmail });
      likeButton.disabled = false;
      if (result.error) { notice('Could not update like: ' + result.error.message); return; }
      if (!liked) addNotification(post.author_email, 'like', `${currentUser.fullname || 'Someone'} liked your post.`, post.id);
      await loadFeed();
    });
    const commentButton = safeText('button', `💬 Comment (${post.comments.length})`); commentButton.type = 'button';
    commentButton.addEventListener('click', async () => {
      const message = prompt('Write your comment:');
      if (!message?.trim()) return;
      const { error } = await supabase.from('post_comments').insert({ post_id: post.id, author_email: myEmail, author_name: currentUser.fullname || '', message: message.trim() });
      if (error) { notice('Could not add comment: ' + error.message); return; }
      addNotification(post.author_email, 'comment', `${currentUser.fullname || 'Someone'} commented on your post.`, post.id);
      await loadFeed();
    });
    const shareButton = safeText('button', '↗ Share'); shareButton.type = 'button';
    shareButton.addEventListener('click', async () => {
      const shareText = `${post.author_name}: ${post.message}`;
      try { if (navigator.share) await navigator.share({ title: 'KONECT', text: shareText }); else if (navigator.clipboard) { await navigator.clipboard.writeText(shareText); alert('Post copied. You can now share it!'); } else prompt('Copy this post to share:', shareText); }
      catch (error) { if (error.name !== 'AbortError') alert('Sharing was not completed.'); }
    });
    actions.append(likeButton, commentButton, shareButton); card.append(actions);
    const commentsArea = document.createElement('div'); commentsArea.className = 'comments-area';
    post.comments.forEach(comment => { const line = document.createElement('p'); line.append(safeText('strong', `${comment.author_name}: `), safeText('span', comment.message)); commentsArea.append(line); });
    card.append(commentsArea); postsContainer.append(card);
  });
}

$('publish-button').addEventListener('click', async () => {
  const input = $('post-input'); const message = input.value.trim();
  if (!message) { alert('Write something before publishing!'); return; }
  const button = $('publish-button'); button.disabled = true;
  const { error } = await supabase.from('posts').insert({ author_email: myEmail, author_name: currentUser.fullname || '', message });
  button.disabled = false;
  if (error) { notice('Could not publish: ' + error.message); return; }
  input.value = ''; postModal.hidden = true; await loadFeed();
});

loadFeed();
feedChannel = supabase.channel('konnect-feed-updates')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, loadFeed)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, loadFeed)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'post_comments' }, loadFeed)
  .subscribe();
window.addEventListener('beforeunload', () => { if (feedChannel) supabase.removeChannel(feedChannel); });
