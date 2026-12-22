#!/usr/bin/env bash
# Compresses one video for the website (Sprint 4, OQ-105). Needs ffmpeg.
#
# Output: H.264 (High) + AAC in an MP4 that starts playing before it has fully
# downloaded (faststart); at most 1920 px on the long side, never upscaled;
# 8-bit SDR (HDR phone footage is tone-mapped); all metadata stripped (phone
# videos carry GPS location). Quality is CRF 20, with the bitrate capped from
# the duration so the file stays under the per-file limit (default 95 MB,
# under Cloudinary's 100 MB on the free plan).
#
# Usage: scripts/compress-video.sh <input> <output.mp4> [max-MB]
set -euo pipefail

in="$1"
out="$2"
max_mb="${3:-95}"

dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")
# kbit/s for the video: size budget over the duration, minus 160k audio and a 5 % margin, capped at 6000k.
vbr=$(awk -v d="$dur" -v m="$max_mb" 'BEGIN { b = (m * 8 * 1048.576) / d * 0.95 - 160; if (b > 6000) b = 6000; printf "%d", b }')

transfer=$(ffprobe -v error -select_streams v:0 -show_entries stream=color_transfer -of csv=p=0 "$in")
case "$transfer" in
  arib-std-b67|smpte2084)
    # HLG / PQ (HDR) -> SDR BT.709, tagged as such
    tone="zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,"
    tags=(-color_primaries bt709 -color_trc bt709 -colorspace bt709)
    ;;
  *)
    # SDR: colours pass through untouched, with the source's own tags
    tone=""
    tags=()
    ;;
esac

# Frame rate: kept, except above 60 fps (no 60 Hz screen shows more), which is halved
# (120 -> 60, 100 -> 50) so every other frame is kept and motion stays even.
fps=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 "$in")
rate=$(awk -v r="$fps" 'BEGIN { split(r, a, "/"); f = a[1] / (a[2] ? a[2] : 1); if (f <= 60.5) print ""; else if (f / 2 <= 60.5) printf "fps=%s/%d,", a[1], (a[2] ? a[2] : 1) * 2; else print "fps=60," }')

ffmpeg -hide_banner -loglevel error -y -i "$in" \
  -map 0:v:0 -map '0:a:0?' -map_metadata -1 -map_chapters -1 \
  -vf "${rate}${tone}scale=w='if(gt(iw,ih),min(1920,iw),-2)':h='if(gt(iw,ih),-2,min(1920,ih))':flags=lanczos,format=yuv420p" \
  -c:v libx264 -preset slow -crf 20 -maxrate "${vbr}k" -bufsize "$((vbr * 2))k" -profile:v high \
  ${tags[@]+"${tags[@]}"} \
  -c:a aac -b:a 160k -ac 2 -ar 48000 \
  -movflags +faststart \
  "$out"

size=$(stat -f %z "$out" 2>/dev/null || stat -c %s "$out")
limit=$((max_mb * 1048576))
if [ "$size" -gt "$limit" ]; then
  echo "error: $out is $size bytes, over ${max_mb} MB" >&2
  exit 1
fi
printf '%s\t%s\t%.1f s\t%d kbit/s cap\t%s fps -> %s\t%s\n' "$(basename "$out")" "$size" "$dur" "$vbr" "$fps" "${rate:-same}" "${transfer:-unknown}"
