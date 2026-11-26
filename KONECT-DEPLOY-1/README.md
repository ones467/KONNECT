# KONECT

Static social-community frontend prepared for Netlify.

## Deploy
1. Extract this ZIP and deploy the `KONECT-DEPLOY-1` folder (the folder containing `index.html`) to Netlify.
2. In Supabase Authentication URL Configuration, set the Site URL to your live Netlify URL and add that URL to Redirect URLs.
3. Open the Supabase SQL Editor and run `supabase-setup.sql` once. It creates/updates the feed, friend-request, friends, notifications, and Messages database foundation, including RLS policies and Realtime publication entries.
4. Test with two separate registered accounts in separate browsers/devices: create a post, like/comment, send/accept/reject/cancel a friend request, check notification read/clear behavior, and send a message.

## What this update includes
- Supabase-backed feed posts, likes, and comments with Realtime refresh.
- Supabase-backed friend requests, accepted friendships, and persistent notifications.
- Friend cap of 150 enforced in the interface and by a database trigger.
- Messages frontend files are unchanged. The setup SQL includes the existing Messages table/policies migration.
- New social tables use `konect_` names to avoid altering any existing `friends`, `friend_requests`, or `notifications` tables.

## Important
- Users must sign in through Supabase Auth. The profile search reads `public.profiles` fields `email`, `fullname`, and `username`; those fields and a suitable read policy must exist.
- The publishable/anon key is intended for browser use only when Row Level Security is enabled. Never put a service-role key in frontend code.
- Friend-limit trigger prevents new friendship rows when either account already has 150 friends. Existing over-limit accounts can still remove friends.
- Feed image uploads, stories, and video uploads remain future work. The existing composer currently publishes text posts.
- This is a frontend/database migration bundle; verify behavior in the live Supabase project after running the SQL and deploying.
