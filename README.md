# Thedezignking

Simple recorded-class streaming site. React + TypeScript + Vite.

## Run it
```
npm install
npm run dev      # local
npm run build    # production build in /dist
```

## Add videos
Everything lives in `src/data/classes.ts`. Drop the file in `public/videos/`
(or use a full URL), then add a part:
```ts
{ id: 'part-3', title: 'Part 3', src: '/videos/class-1-part-3.mp4' }
```
Class 1 goes first; add new classes at the bottom. Optional: `thumbnail: '/thumbs/class-1.jpg'`, `duration: '1h 24m'`.

## About 5GB videos
- Use .mp4 (H.264 + AAC) with fast-start so playback begins immediately.
- Don't host 5GB files on Vercel/Netlify static hosting (hard size limits). Use storage
  like Cloudflare R2, Bunny, S3, or a VPS, and paste the full URL in `src`.
- The host must allow range requests (so people can skip around) and CORS is not needed for plain playback.
