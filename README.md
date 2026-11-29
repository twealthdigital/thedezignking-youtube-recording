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

## Player: rotate + quality
- **Rotate button** (and the `R` key) turns the picture 90° clockwise each press; four presses is a full 360° back to normal.
  For a video recorded sideways, set `rotate: 90` on its part in `classes.ts` (Class 1 Part 1 already has it).
  The viewer's own rotation is remembered per video.
- **Quality menu** has *Auto* plus fixed qualities. Three ways to feed it:
  1. **HLS (best, true auto)**: `scripts/make-hls.sh part1.mp4 class-1-part-1 cw` makes 1080/720/480/360p,
     then use `src: '/videos/class-1-part-1/master.m3u8'`. The player follows each viewer's speed automatically
     (hls.js, loaded only when an HLS video is opened; iPhone Safari uses its built-in HLS).
  2. **Several mp4 files**: add `sources: [{ label: '720p', height: 720, src: '...' }, ...]` to a part.
     *Auto* picks by the viewer's connection and drops a level if playback keeps stalling.
  3. **One mp4**: plays as is; the menu says there is only one version.

## Videos in git
GitHub blocks any single file over 100MB, so compress long videos first. Screen recordings shrink a lot:
```
ffmpeg -i in.mp4 -c:v libx264 -preset medium -crf 28 -pix_fmt yuv420p -c:a aac -b:a 64k -ac 1 -movflags +faststart out.mp4
```
Add `-vf transpose=1` to also turn a sideways video 90° clockwise.
For lots of viewers or longer videos, move them to storage (R2, Bunny, S3, VPS) and put the URL in `src`.
