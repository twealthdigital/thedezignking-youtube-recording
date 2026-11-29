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

## Videos in git & Pull/Push flow
GitHub blocks any single file over 100 MB, so long recordings must be compressed into a single `< 95 MB` `.mp4` before pushing.

### Automatic pre-push compression & Git hook
This repo includes:
- `scripts/compress-video.sh`: computes the exact 2-pass H.264/AAC bitrate from the video's duration so any length recording fits in one `.mp4` under `90 MB` without splitting.
  ```bash
  npm run compress
  # or for a specific file:
  bash scripts/compress-video.sh path/to/raw.mp4 public/videos/class-1-part-2.mp4
  ```
- `.githooks/pre-push`: automatically enabled after `npm install` (or `git config core.hooksPath .githooks`). It compresses any oversized file in `public/videos/` and blocks pushes containing files >= 98 MB or leaked tokens.

### Pull & Push to `main`
```bash
# Save your GitHub token locally (stored in ~/.git-credentials, never committed to git):
bash scripts/git-sync.sh auth

# Pull latest main:
npm run pull

# Compress oversized videos, commit changes, rebase on origin/main, and push:
npm run push -- "Add compressed video"
# or with an env token:
GITHUB_TOKEN=your_pat_here bash scripts/git-sync.sh push "Add compressed video"
```
For lots of viewers or multi-gigabyte videos, move them to storage (R2, Bunny, S3, VPS) and put the URL in `src`.
