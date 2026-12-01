# All In One — Social PWA

Mobile-first social community app built with React, Vite, Appwrite and Lucide icons. It is an installable web app (PWA), not yet a native Android/iOS store app.

## Run locally
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`.
3. Run `npm install`.
4. Run `npm run dev`.

## Environment
Set these Vite variables in local `.env` or your hosting provider:
- `VITE_APPWRITE_ENDPOINT`
- `VITE_APPWRITE_PROJECT_ID`
- `VITE_APPWRITE_DATABASE_ID`
- `VITE_APPWRITE_BUCKET_ID`

The Appwrite endpoint and project ID are public client configuration. Never put an Appwrite API key or secret in browser code.

## Appwrite requirements
This project expects database `allinone_db`, bucket `allinone_media`, and tables:
- `profiles`: user_id, display_name, bio, avatar_url, created_at
- `posts`: user_id, content, media_url, media_type, created_at
- `comments`: post_id, user_id, content, created_at
- `likes`: post_id, user_id, created_at
- `follows`: follower_id, following_id, created_at
- `notifications`: user_id, actor_id, kind, message, target_id, is_read, created_at

For production, configure table permissions and row security carefully. Posts are written with public-read and owner-update/delete row permissions. Storage bucket must allow authenticated uploads and public reads for shared media. Add your production website hostname under Appwrite Web platforms in the Console; localhost and native platform entries do not authorize your deployed website.

## Current scope
Email/password sign-up and login, responsive feed, text/photo/video post publishing, local like feedback, profile shell, search, notifications placeholder, and PWA install support. Comments, persistent likes, follows, and production moderation are next-stage work. Demo posts appear when the database feed is empty or unavailable.
