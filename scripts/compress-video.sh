#!/usr/bin/env bash
# Compresses video files so each single .mp4 fits under GitHub's 100 MB limit
# without splitting the video into smaller parts.
#
# Usage:
#   scripts/compress-video.sh                       # compress any video >= 90 MB in public/videos/
#   scripts/compress-video.sh <input> [output]      # compress one file (in-place if output omitted)
#   scripts/compress-video.sh --force <in> [out]    # compress even if already < 90 MB
#   scripts/compress-video.sh --rotate cw <in> [out]
#
# Environment overrides:
#   MAX_MB=90       Trigger compression when file is >= MAX_MB (decimal MB, 1 MB = 1,000,000 bytes)
#   TARGET_MB=86    Target compressed file size in decimal MB (safely under 100 MB)

set -euo pipefail

MAX_MB="${MAX_MB:-90}"
TARGET_MB="${TARGET_MB:-86}"
MAX_WIDTH_OVERRIDE="${MAX_WIDTH:-}"
FORCE=0
ROTATE=""
POSITIONAL=()

while [ "$#" -gt 0 ]; do
  case "$1" in
    --force|-f)
      FORCE=1
      shift
      ;;
    --rotate|-r)
      ROTATE="${2:?Missing rotation value (cw|ccw|180)}"
      shift 2
      ;;
    --target-mb)
      TARGET_MB="${2:?Missing target MB}"
      shift 2
      ;;
    --max-mb)
      MAX_MB="${2:?Missing max MB}"
      shift 2
      ;;
    --max-width)
      MAX_WIDTH_OVERRIDE="${2:?Missing max width in px}"
      shift 2
      ;;
    --help|-h)
      sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      POSITIONAL+=("$1")
      shift
      ;;
  esac
done

for cmd in ffmpeg ffprobe awk; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: required command '$cmd' not found." >&2
    exit 1
  fi
done

file_size_bytes() {
  wc -c < "$1" | tr -d '[:space:]'
}

compress_one() {
  local in="$1"
  local out="${2:-$1}"
  local in_place=0
  if [ "$in" = "$out" ]; then
    in_place=1
  fi

  if [ ! -f "$in" ]; then
    echo "Error: file not found: $in" >&2
    return 1
  fi

  local size_bytes max_bytes
  size_bytes=$(file_size_bytes "$in")
  max_bytes=$((MAX_MB * 1000000))

  if [ "$FORCE" -eq 0 ] && [ "$size_bytes" -lt "$max_bytes" ] && [ "$in_place" -eq 1 ]; then
    echo "OK ($(awk "BEGIN {printf \"%.1f\", $size_bytes/1000000}") MB < ${MAX_MB} MB): $in"
    return 0
  fi

  local duration
  duration=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$in")
  if [ -z "$duration" ] || awk "BEGIN {exit !($duration <= 0)}"; then
    echo "Error: could not read duration for $in" >&2
    return 1
  fi

  local rot_filter=""
  case "$ROTATE" in
    cw)  rot_filter="transpose=1," ;;
    ccw) rot_filter="transpose=2," ;;
    180) rot_filter="hflip,vflip," ;;
    "")  rot_filter="" ;;
    *)
      echo "Error: --rotate must be cw, ccw, or 180" >&2
      return 1
      ;;
  esac

  local target_mb="$TARGET_MB"
  local attempt=1
  local tmp_out passlog
  tmp_out=$(mktemp --suffix=.mp4 /tmp/compress_out.XXXXXX)
  passlog=$(mktemp /tmp/compress_pass.XXXXXX)
  rm -f "$tmp_out" "$passlog"

  trap 'rm -f "$tmp_out" "${passlog}"*' RETURN

  while [ "$attempt" -le 2 ]; do
    local total_kbps audio_kbps audio_rate fps max_width video_kbps
    total_kbps=$(awk "BEGIN {printf \"%d\", ($target_mb * 1000 * 1000 * 8) / $duration / 1000}")

    if [ "$total_kbps" -ge 350 ]; then
      audio_kbps=64
      audio_rate=44100
      fps=15
      max_width=1920
    elif [ "$total_kbps" -ge 220 ]; then
      audio_kbps=48
      audio_rate=24000
      fps=8
      max_width=1920
    elif [ "$total_kbps" -ge 135 ]; then
      audio_kbps=40
      audio_rate=24000
      fps=5
      max_width=1640
    else
      audio_kbps=32
      audio_rate=22050
      fps=4
      max_width=1280
    fi

    if [ -n "$MAX_WIDTH_OVERRIDE" ]; then
      max_width="$MAX_WIDTH_OVERRIDE"
    fi

    video_kbps=$((total_kbps - audio_kbps - 4))
    if [ "$video_kbps" -lt 45 ]; then
      video_kbps=45
    fi

    local vf="${rot_filter}fps=${fps},scale='min(${max_width},iw)':-2,scale=trunc(iw/2)*2:trunc(ih/2)*2"
    local has_audio
    has_audio=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$in" | head -n 1 || true)

    echo "Compressing $in (duration: ${duration}s, size: $(awk "BEGIN {printf \"%.1f\", $size_bytes/1000000}") MB)"
    echo "  -> target <= ${target_mb} MB | video: ${video_kbps}k @ ${fps}fps | audio: ${audio_kbps}k mono"

    ffmpeg -y -v warning -stats -i "$in" \
      -vf "$vf" \
      -c:v libx264 -preset fast \
      -b:v "${video_kbps}k" -maxrate "$((video_kbps * 2))k" -bufsize "$((video_kbps * 4))k" \
      -g "$((fps * 20))" -pix_fmt yuv420p \
      -pass 1 -passlogfile "$passlog" -an -f mp4 /dev/null

    if [ -n "$has_audio" ]; then
      ffmpeg -y -v warning -stats -i "$in" \
        -vf "$vf" \
        -c:v libx264 -preset fast \
        -b:v "${video_kbps}k" -maxrate "$((video_kbps * 2))k" -bufsize "$((video_kbps * 4))k" \
        -g "$((fps * 20))" -pix_fmt yuv420p \
        -pass 2 -passlogfile "$passlog" \
        -c:a aac -ac 1 -ar "$audio_rate" -b:a "${audio_kbps}k" \
        -movflags +faststart "$tmp_out"
    else
      ffmpeg -y -v warning -stats -i "$in" \
        -vf "$vf" \
        -c:v libx264 -preset fast \
        -b:v "${video_kbps}k" -maxrate "$((video_kbps * 2))k" -bufsize "$((video_kbps * 4))k" \
        -g "$((fps * 20))" -pix_fmt yuv420p \
        -pass 2 -passlogfile "$passlog" \
        -an -movflags +faststart "$tmp_out"
    fi

    rm -f "${passlog}"*
    local new_bytes
    new_bytes=$(file_size_bytes "$tmp_out")
    if [ "$new_bytes" -lt 98000000 ]; then
      mkdir -p "$(dirname "$out")"
      mv -f "$tmp_out" "$out"
      echo "Done: $out -> $(awk "BEGIN {printf \"%.1f\", $new_bytes/1000000}") MB"
      return 0
    fi

    echo "Output was $(awk "BEGIN {printf \"%.1f\", $new_bytes/1000000}") MB; retrying tighter..."
    target_mb=$((target_mb - 10))
    attempt=$((attempt + 1))
  done

  echo "Error: could not compress $in under 98 MB." >&2
  return 1
}

if [ "${#POSITIONAL[@]}" -eq 0 ]; then
  ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
  VIDEOS_DIR="$ROOT_DIR/public/videos"
  if [ ! -d "$VIDEOS_DIR" ]; then
    echo "No public/videos directory found."
    exit 0
  fi

  found=0
  while IFS= read -r -d '' file; do
    found=1
    compress_one "$file" "$file"
  done < <(find "$VIDEOS_DIR" -maxdepth 2 -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.mkv' -o -iname '*.webm' \) -print0 | sort -z)

  if [ "$found" -eq 0 ]; then
    echo "No video files found in public/videos/."
  fi
elif [ "${#POSITIONAL[@]}" -eq 1 ]; then
  compress_one "${POSITIONAL[0]}" "${POSITIONAL[0]}"
elif [ "${#POSITIONAL[@]}" -eq 2 ]; then
  compress_one "${POSITIONAL[0]}" "${POSITIONAL[1]}"
else
  echo "Usage: $0 [--force] [--rotate cw|ccw|180] [<input> [output]]" >&2
  exit 1
fi
