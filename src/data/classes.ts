/**
 * ADD YOUR VIDEOS HERE.
 *
 * 1. Put the video file in /public/videos (e.g. public/videos/class-1-part-1.mp4)
 *    or use a full URL from your storage (R2, Bunny, S3, your own server...).
 * 2. Add a part to the class below, or copy a whole class block for a new class.
 * 3. Class 1 is first. Add each new class at the bottom of the list.
 *
 * Tip: export videos as .mp4 (H.264 + AAC) with "fast start" so they play before
 * they finish loading. For 5GB files, host them on storage that supports range
 * requests (almost all do) rather than inside the site bundle.
 */
export type Rotation = 0 | 90 | 180 | 270;

/** One quality version of the same video (used for manual + auto quality switching). */
export interface VideoSource {
  label: string; // e.g. "720p"
  height: number; // e.g. 720, used to pick the best one for the viewer's network
  src: string;
}

export interface Part {
  id: string;
  title: string;
  /**
   * A single .mp4, or an HLS playlist (.m3u8) that already contains several qualities.
   * HLS gives true automatic quality switching (see README).
   */
  src: string;
  /** Optional: several .mp4 files of the same video at different qualities. Used instead of `src`. */
  sources?: VideoSource[];
  /** Turn the picture clockwise by this many degrees (for videos recorded sideways). */
  rotate?: Rotation;
  duration?: string; // optional label like "1h 24m"
}

export interface ClassItem {
  id: string;
  title: string;
  description: string;
  thumbnail?: string; // optional image, e.g. "/thumbs/class-1.jpg"
  parts: Part[];
}

export const classes: ClassItem[] = [
  {
    id: 'class-1',
    title: 'Class 1',
    description: 'Build websites and apps with AI, even if you can’t code.',
    thumbnail: '/thumbs/class-1.jpg',
    parts: [
      // Part 1 was recorded sideways; the turn is baked into the file now, so no `rotate` needed.
      { id: 'part-1', title: 'Part 1', src: '/videos/class-1-part-1.mp4' },
      { id: 'part-2', title: 'Part 2', src: '/videos/class-1-part-2.mp4' },
      { id: 'part-3', title: 'Part 3', src: '/videos/class-1-part-3.mp4' },
      { id: 'part-4', title: 'Part 4', src: '/videos/class-1-part-4.mp4' },
    ],
  },
  {
    id: 'class-2',
    title: 'Class 2',
    description: 'Replace this text with what you cover in this class.',
    parts: [
      { id: 'part-1', title: 'Part 1', src: '/videos/class-2-part-1.mp4' },
      { id: 'part-2', title: 'Part 2', src: '/videos/class-2-part-2.mp4' },
    ],
  },
];

export const CHANNEL_URL = 'https://www.youtube.com/@thedezignkinglive';
export const SITE_NAME = 'Thedezignking';

export const findClass = (id?: string) => classes.find((c) => c.id === id);
