import type { Quality } from '../utils/quality';

/**
 * ADD YOUR VIDEOS HERE.
 *
 * Where the video files live:
 *  - On your computer while building: put them in /public/videos
 *  - When the site is live: upload them to video storage (Cloudflare R2, Bunny, S3...)
 *    and set VITE_VIDEO_BASE to that address (see README). DON'T push big videos to GitHub,
 *    it blocks any file over 100MB.
 *
 * Class 1 is first. Add each new class at the bottom of the list.
 */
export type Rotation = 0 | 90 | 180 | 270;

export interface Part {
  id: string;
  title: string;
  src: string; // main file
  duration?: string; // optional label like "1h 24m"
  /** The video was recorded sideways? 90 = turn it clockwise, 270 = counter-clockwise. */
  rotate?: Rotation;
  /** Optional lower-quality copies. When set, the player gets Auto + manual quality. */
  qualities?: Quality[];
}

export interface ClassItem {
  id: string;
  title: string;
  description: string;
  thumbnail?: string; // e.g. "/thumbs/class-1.jpg"
  parts: Part[];
}

export const VIDEO_BASE: string = (import.meta.env.VITE_VIDEO_BASE as string | undefined)?.replace(/\/$/, '') ?? '/videos';

const video = (file: string) => `${VIDEO_BASE}/${file}`;

/**
 * Builds the quality list for files named  <name>-1080p.mp4, <name>-720p.mp4 ...
 * Example: qualitySet('class-1-part-1', [1080, 720, 480, 360])
 * (make those files with scripts/make-qualities.sh, see README)
 */
export const qualitySet = (name: string, heights: number[] = [1080, 720, 480, 360]): Quality[] =>
  heights.map((h) => ({ label: `${h}p`, height: h, src: video(`${name}-${h}p.mp4`) }));

export const classes: ClassItem[] = [
  {
    id: 'class-1',
    title: 'Class 1',
    description: 'Build websites and apps with AI, even if you can’t code.',
    thumbnail: '/thumbs/class-1.jpg',
    parts: [
      // Part 1 was recorded sideways, so it is turned 90° clockwise here.
      // After you make quality copies, add:  qualities: qualitySet('class-1-part-1'),
      { id: 'part-1', title: 'Part 1', src: video('class-1-part-1.mp4'), rotate: 90 },
      { id: 'part-2', title: 'Part 2', src: video('class-1-part-2.mp4') },
      { id: 'part-3', title: 'Part 3', src: video('class-1-part-3.mp4') },
      { id: 'part-4', title: 'Part 4', src: video('class-1-part-4.mp4') },
    ],
  },
  {
    id: 'class-2',
    title: 'Class 2',
    description: 'Replace this text with what you cover in this class.',
    parts: [
      { id: 'part-1', title: 'Part 1', src: video('class-2-part-1.mp4') },
      { id: 'part-2', title: 'Part 2', src: video('class-2-part-2.mp4') },
    ],
  },
];

/** All the files a part can play: its quality copies, or just the main file. */
export const partSources = (part: Part): Quality[] =>
  part.qualities && part.qualities.length ? part.qualities : [{ label: 'Original', height: 0, src: part.src }];

export const CHANNEL_URL = 'https://www.youtube.com/@thedezignkinglive';
export const SITE_NAME = 'Thedezignking';

export const findClass = (id?: string) => classes.find((c) => c.id === id);
