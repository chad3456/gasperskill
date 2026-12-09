# Downloading

`dissect.py` downloads with yt-dlp (installed with the other packages). If a download fails it tries again
with browser impersonation, then with the newest yt-dlp release through `uvx`, before giving up.

## What the exit codes mean

| Exit | `status` | Meaning | What to do |
|---|---|---|---|
| 0 | `ok` | Measured | Carry on |
| 3 | `login_required` | The site wants a logged-in session | Ask the user (below), then rerun with `--cookies-from-browser <browser>` |
| 2 | `download_failed` / `not_found` | Anything else | Ask the user for the file (below) |
| 1 | `error` | The script failed after the download | Read `reason`; rerun `scripts/doctor.py` |

## Cookies: ask first, every time

Reading browser cookies gives yt-dlp the user's logged-in session for that site. Only do it after a clear
yes, and only for that one download:

> This reel only downloads when you're logged in. May I let yt-dlp read your Chrome cookies for this one
> download?

Then rerun with `--cookies-from-browser chrome` (or `firefox`, `safari`, `edge`, `brave`, `chromium`).
On macOS the system may ask for Keychain access; on Windows, Chrome must be closed for its cookies to be read.

## Platform notes

- **YouTube / Shorts**: usually works without login. Age-restricted and members-only videos need cookies.
  "Sign in to confirm you're not a bot" means the network is rate-limited: cookies or another network help.
  YouTube gives the most-replayed heatmap for many videos (used for `most-replayed.jpg`).
- **TikTok**: usually works. Region-blocked videos fail with a geo message: there is no fix from here.
  Photo carousels are not videos and cannot be dissected.
- **Instagram Reels**: often needs login (exit 3). Private accounts need the user to follow them.
- **X / Twitter**: public videos usually work; some need login. Use the post link, not the video file link.
- **Vimeo**: public videos work; private or unlisted ones may need the full link with its hash.
- **Reddit**: use the post link. Video and audio are separate streams and are merged automatically.
- **Facebook, LinkedIn, Twitch clips, Bilibili, Dailymotion**: supported by yt-dlp; login rules vary.

## When nothing works

Ask the user to get the file another way and give you its path:

- the site's own download or save button,
- a screen recording at full screen (crop away any browser UI before dissecting; frame rate will be
  that of the recording, so say so in the blueprint),
- the original file from the creator, if it is the user's own video.

Then run `dissect.py /path/to/file.mp4`. Platform stats are missing for local files; say so in plate 14.

## Ground rules

Download only to learn the format. Do not help re-upload the video or pass it off as new.
The script deletes the downloaded video when it finishes (`--keep-video` keeps it in the folder).
