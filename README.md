# All In One — Social PWA

A mobile-first social community app built with React, Vite, Appwrite and Lucide icons. This is an installable web app (PWA), not yet a native Android/iOS store app.

## Features in this version
- Email/password sign-up and login with Appwrite Auth
- Public social feed with text, photo and video posts
- Persistent likes and comments
- Profile records and people discovery
- Follow/unfollow connections
- Responsive desktop and Android-first mobile layouts
- PWA manifest, app icon and offline app-shell cache
- GitHub Actions build check and Vercel configuration

Notifications currently show an empty-state screen. A secure backend event handler is needed before generating real notifications. Profile editing, moderation, reporting, messaging and native store builds are not included yet.

## Deploy on Vercel
1. Import `saeedrib/All-in-one` from GitHub into Vercel.
2. Keep the framework as Vite, build command `npm run build`, output directory `dist`.
3. Deploy the `main` branch.
4. Copy the exact Vercel production hostname from Project → Domains.
5. In Appwrite Console → Project → Platforms, update the existing `Local development` web platform from `localhost` to that exact production hostname. The project currently has a limited number of platform slots, so update the existing web platform rather than creating another one.
6. Redeploy and test sign-up, login, post creation, uploads, likes, comments and follows.

## Appwrite configuration
The existing Appwrite project is preconfigured in `src/lib/appwrite.js` with the public endpoint and project ID. The optional environment variables are documented in `.env.example`:
- `VITE_APPWRITE_ENDPOINT`
- `VITE_APPWRITE_PROJECT_ID`
- `VITE_APPWRITE_DATABASE_ID`
- `VITE_APPWRITE_BUCKET_ID`

Never put an Appwrite API key or secret in browser code.

## Appwrite resources expected
Database: `allinone_db`; storage bucket: `allinone_media`.

Tables: `profiles`, `posts`, `comments`, `likes`, `follows`, `notifications`. Table row security is enabled and signed-in users can create rows. User-created rows have public-read and owner update/delete permissions. The media bucket allows public reads and authenticated uploads.

## Run locally
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` if you want to override the defaults.
3. Run `npm install`.
4. Run `npm run dev`.
