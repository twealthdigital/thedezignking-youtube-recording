# Thedezignking

Recorded-class streaming site. React + TypeScript + Vite.

## Run it
```
npm install
npm run dev      # local
npm run build    # production build in /dist
```

## Add videos
Everything lives in `src/data/classes.ts`. Class 1 first, new classes at the bottom.

```ts
{ id: 'part-3', title: 'Part 3', src: video('class-1-part-3.mp4') }
```
Optional per class: `thumbnail: '/thumbs/class-1.jpg'`. Optional per part: `duration: '1h 24m'`.

### Video recorded sideways (vertical)?
Add `rotate: 90` to that part (turns it clockwise; `270` = the other way). Viewers also get a
rotate button in the player (each tap turns it 90°, four taps = a full 360°).

## Where the video files go
- **On your computer:** `public/videos/`. They are git-ignored on purpose.
- **Live site:** GitHub refuses any file over 100MB, so big videos can't live in the repo.
  Upload them to video storage (Cloudflare R2, Bunny, S3...) and set the address once:

  Create a `.env.production` file:
  ```
  VITE_VIDEO_BASE=https://your-storage-address/videos
  ```
  (or add it as an environment variable in Vercel/Netlify). Every `video('...')` path then points there.
  The storage must allow range requests (all the big ones do) and CORS for your site's address.

## Quality: Auto + manual
The quality button shows up once a part has several copies of the file. Make them with ffmpeg:
```
bash scripts/make-qualities.sh public/videos/class-1-part-1.mp4            # normal
bash scripts/make-qualities.sh public/videos/class-1-part-1.mp4 rotate     # recorded sideways
```
It prints the line to paste into the part, for example:
```ts
qualities: qualitySet('class-1-part-1', [1080,720,480,360]),
```
If you used `rotate`, delete `rotate: 90` from that part (the copies are already turned).

How Auto works: before playing it reads about 1MB of the file to measure the viewer's speed (falls back
to the browser's network info) and starts at a quality that connection can carry. While playing, if the
video stalls twice in 30 seconds it drops a level; if it runs smoothly with plenty buffered it climbs back
up. Switching keeps the viewer's place. A viewer can also pick a fixed quality; it's remembered.
