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
export interface Part {
  id: string;
  title: string;
  src: string;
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
    description: 'Replace this text with what you cover in this class.',
    parts: [
      { id: 'part-1', title: 'Part 1', src: '/videos/class-1-part-1.mp4' },
      { id: 'part-2', title: 'Part 2', src: '/videos/class-1-part-2.mp4' },
      { id: 'part-3', title: 'Part 3', src: '/videos/class-1-part-3.mp4' },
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
