#!/usr/bin/env bash
# Makes 1080p / 720p / 480p / 360p copies of a video, so the player can switch quality on its own.
#
# Needs ffmpeg:   winget install ffmpeg      (Windows)   |   brew install ffmpeg   (Mac)
# Run from the project folder (Git Bash is fine):
#   bash scripts/make-qualities.sh public/videos/class-1-part-1.mp4            # normal video
#   bash scripts/make-qualities.sh public/videos/class-1-part-1.mp4 rotate     # video recorded sideways: turns it 90° clockwise
#
# If you use "rotate", the copies are already turned, so DON'T set rotate: 90 for that part in classes.ts.
set -e
in="$1"
turn="$2"

[ -f "$in" ] || { echo "File not found: $in"; exit 1; }
command -v ffmpeg >/dev/null 2>&1 || { echo "ffmpeg is not installed. Windows: winget install ffmpeg"; exit 1; }

base="${in%.mp4}"
name="$(basename "$base")"

dims="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$in")"
w="${dims%x*}"
h0="${dims#*x}"
src_h="$h0"
[ "$turn" = "rotate" ] && src_h="$w" # after turning, the old width becomes the height

made=()
for h in 1080 720 480 360; do
  [ "$h" -gt "$src_h" ] && continue # never blow a small video up
  case $h in 1080) crf=23 ;; 720) crf=24 ;; 480) crf=25 ;; *) crf=26 ;; esac
  vf="scale=-2:$h"
  [ "$turn" = "rotate" ] && vf="transpose=1,$vf"
  echo ">> ${h}p"
  ffmpeg -y -loglevel error -stats -i "$in" -vf "$vf" -c:v libx264 -preset medium -crf "$crf" \
    -c:a aac -b:a 128k -movflags +faststart "${base}-${h}p.mp4"
  made+=("$h")
done

list="$(IFS=,; echo "${made[*]}")"
echo
echo "Done. In src/data/classes.ts add this to the part:"
echo "  qualities: qualitySet('${name}', [${list}]),"
