#!/usr/bin/env bash
# Turns one video into an adaptive-quality HLS stream (1080p / 720p / 480p / 360p).
# The player's "Auto" then follows each viewer's network speed on its own.
#
#   scripts/make-hls.sh <input.mp4> <output-name> [rotate]
#
#   rotate (optional): cw = turn 90° clockwise, ccw = 90° counter-clockwise, 180
#   Example for the sideways Class 1 Part 1:
#       scripts/make-hls.sh ~/Downloads/part1.mp4 class-1-part-1 cw
#   Then in src/data/classes.ts use:  src: '/videos/class-1-part-1/master.m3u8'   (and remove rotate: 90)
#
# Needs ffmpeg. Output goes to public/videos/<output-name>/ (git-ignored; upload it to your storage/CDN).
set -euo pipefail

IN="${1:?usage: make-hls.sh <input> <output-name> [cw|ccw|180]}"
NAME="${2:?usage: make-hls.sh <input> <output-name> [cw|ccw|180]}"
ROT="${3:-}"
OUT="$(dirname "$0")/../public/videos/$NAME"
mkdir -p "$OUT"

case "$ROT" in
  cw)  PRE="transpose=1," ;;
  ccw) PRE="transpose=2," ;;
  180) PRE="hflip,vflip," ;;
  "")  PRE="" ;;
  *) echo "rotate must be cw, ccw or 180" >&2; exit 1 ;;
esac

# height of the picture AFTER rotation, so we never upscale
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width  -of csv=p=0 "$IN")
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$IN")
case "$ROT" in cw|ccw) SRC_H=$W ;; *) SRC_H=$H ;; esac

LADDER=("1080 5000" "720 2800" "480 1400" "360 800")   # height  video-kbps
HEIGHTS=(); RATES=()
for step in "${LADDER[@]}"; do
  set -- $step
  if [ "$1" -le "$SRC_H" ]; then HEIGHTS+=("$1"); RATES+=("$2"); fi
done
if [ "${#HEIGHTS[@]}" -eq 0 ]; then HEIGHTS=("$SRC_H"); RATES=(800); fi
N=${#HEIGHTS[@]}

SPLIT="[0:v]${PRE}split=$N"; for ((i=0;i<N;i++)); do SPLIT+="[s$i]"; done; SPLIT+=";"
for ((i=0;i<N;i++)); do SPLIT+="[s$i]scale=-2:${HEIGHTS[$i]}[v$i];"; done
SPLIT="${SPLIT%;}"

ARGS=(-y -i "$IN" -filter_complex "$SPLIT")
MAP=""
for ((i=0;i<N;i++)); do
  r=${RATES[$i]}
  ARGS+=(-map "[v$i]" -c:v:$i libx264 -preset medium -profile:v main -b:v:$i ${r}k -maxrate:v:$i $((r*107/100))k -bufsize:v:$i $((r*3/2))k)
  ARGS+=(-map "a:0?" -c:a:$i aac -b:a:$i 128k)
  MAP+="v:$i,a:$i "
done
ARGS+=(-g 144 -keyint_min 144 -sc_threshold 0 -pix_fmt yuv420p)
ARGS+=(-f hls -hls_time 6 -hls_playlist_type vod -hls_flags independent_segments)
ARGS+=(-hls_segment_filename "$OUT/v%v/seg_%04d.ts" -master_pl_name master.m3u8 -var_stream_map "${MAP% }")
ARGS+=("$OUT/v%v/index.m3u8")

ffmpeg "${ARGS[@]}"
echo "Done -> public/videos/$NAME/master.m3u8  (${HEIGHTS[*]} p)"
