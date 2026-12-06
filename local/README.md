# local — scripts that run on your computer

Command-line scripts for [Anime Music Quiz](https://animemusicquiz.com). They
run in Node, not in the browser. A script logs in to the game in a headless
browser and reads data from it.

## Setup

Run these from the repository root.

```
npm install
npx playwright install chromium
cp .env.example .env
```

Then put your AMQ user names and passwords in `.env`:

```
AMQ_ACCOUNT_USERNAME=…
AMQ_ACCOUNT_PASSWORD=…
AMQ_TEST_ACCOUNT_USERNAME=…
AMQ_TEST_ACCOUNT_PASSWORD=…
```

`AMQ_ACCOUNT_*` is your own account. `AMQ_TEST_ACCOUNT_*` is a second account
for the scripts that stay online or change account settings, so they do not
take over your game.

**AMQ allows one session for each account.** When a script logs in, it
disconnects any other session of that account, including a game you are in.

Options go after `--`, for example `npm run rooms -- --all`. Add `-- --help`
to any command to see its options.

## What is inside

| Command                      | What it does                                                           | Logs in as      |
| ---------------------------- | ---------------------------------------------------------------------- | --------------- |
| `npm run anime-titles`       | Prints the Japanese title of every anime your account uses in games.   | your account    |
| `npm run watch-rooms`        | Stays online and tells you when a "no dd" room opens.                  | test account    |
| `npm run rooms`              | Prints the open public rooms and their main settings.                  | test account    |
| `npm run video-cache`        | Serves your cached song videos to the game and downloads missing ones. | does not log in |
| `npm run clean-video-cache`  | Lists cached videos that AMQ deleted. Deletes them with `--delete`.    | does not log in |
| `npm run queue-list-videos`  | Queues the videos of every song on an anime list for download.         | either, by flag |
| `npm run scan-library`       | Adds every library song and its files to the song database.            | test account    |
| `npm run fetch-approvals`    | Downloads new Discord approval messages, then runs `approval-dates`.   | does not log in |
| `npm run approval-dates`     | Sets when each song was approved and last replaced, from Discord.      | does not log in |
| `npm run update-ensemble-db` | Sends the file IDs and names of every song to the ensemble server.     | does not log in |
| `npm run daily`              | Runs the daily update: approvals, library, ensemble server.            | test account    |
| `npm run set-favorites`      | Adds combinations of skins and backgrounds to your favorite avatars.   | your account    |

## anime-titles

Prints the Japanese title of every anime your account uses in games. "Uses in
games" follows Settings → Anime List: your anime list with the ticked
Included Entries, and the AMQ Custom List selected there in its mode.

| Option               | What it does                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------- |
| `--keep-case`        | Keep AMQ's capitalisation. By default, titles are all lowercase.                              |
| `--overrides <file>` | Use this file of title overrides. Default: `local/anime-titles.overrides.json`.               |
| `-o, --out <file>`   | Write to a file instead of the terminal.                                                      |
| `--pipe`             | Separate the titles with `\|` instead of a new line, for MonkeyType's custom text.            |
| `--candidates`       | Print the annId, the chosen title and every registered name of each anime, separated by tabs. |
| `--headed`           | Show the browser window.                                                                      |

To change the title of an anime or leave it out, copy
`anime-titles.overrides.example.json` to `anime-titles.overrides.json` and
edit it. Use `--candidates` to see the names you can choose from.

## set-favorites

Adds every combination of the skins and the backgrounds you choose to your
favorite avatars. It keeps your current favorites, and skips the
combinations that are already favorites. With `--replace`, it removes all
your current favorites first.

```
npm run set-favorites -- --list shiina
npm run set-favorites -- --skins "Water Princess Shiina" --dry-run
npm run set-favorites -- --skins "Water Princess Shiina"
npm run set-favorites -- --skins "Water Princess Shiina" --replace
npm run set-favorites -- --skins "Water Princess Shiina: <skin>, <skin>" \
  --backgrounds "Water Princess Shiina" --backgrounds "<location background>"
```

A selector is the outfit's full name as the store shows it, "<outfit>
<character>". Case does not matter. Alone, it means every skin of the outfit.
After a colon, a comma-separated list picks some skins. A background selector
can also be the name of a location background. Use `--list` to find the
names.

The script follows the store's rules, and skips a combination whose star the
store would not show. It prints why:

- The skin must be unlocked.
- A skin's own background always works with it.
- The background of another skin needs that skin unlocked, and 10 unlocked
  skins of its outfit.
- A location background must be unlocked.

The favorites have no decorations.

| Option                     | What it does                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| `--skins <selector>`       | The skins to favorite. Repeat it for more.                                                              |
| `--backgrounds <selector>` | The backgrounds to combine them with. Repeat it for more. Default: `--skins`.                           |
| `--option <on\|off\|both>` | The outfit's toggle, such as a tiara: `on`, `off` or `both` versions in the favorites. Default: `both`. |
| `--list <text>`            | Print the outfits whose name contains the text, with their skins. Change nothing.                       |
| `--replace`                | Remove all your current favorites first. By default, they stay.                                         |
| `--dry-run`                | Print the favorites it would set, and change nothing.                                                   |
| `--test-account`           | Use the test account instead of yours.                                                                  |
| `--headed`                 | Show the browser window.                                                                                |

## watch-rooms and rooms

Both use the test account. They only read: they do not join, watch or host a
room, and they do not chat.

`watch-rooms` keeps the room browser open and checks each new or renamed
room. When a name contains "no dd" or "nodd", it prints the room and shows a
macOS notification. Leave it running in a terminal. If it loses the
connection, it logs in again. If another session logs in with the same
account, it waits 30 minutes before it logs in again.

| Option         | What it does                                                                                       |
| -------------- | -------------------------------------------------------------------------------------------------- |
| `--match <re>` | Report rooms whose name matches this regular expression (case does not matter) instead of "no dd". |
| `--no-notify`  | Print matches only. Send no notifications.                                                         |
| `--headed`     | Show the browser window.                                                                           |

To get the alerts on Discord too, create a webhook (Server Settings →
Integrations → Webhooks) and put its URL in `.env`:

```
ROOM_ALERT_DISCORD_WEBHOOK=https://discord.com/api/webhooks/…
```

Anyone with the URL can post to your channel. Do not share it.

`rooms` prints the open public rooms. While `watch-rooms` runs, `rooms` reads
its list and does not log in. Otherwise `rooms` logs in, reads the list once
and logs out.

| Option     | What it does                                 |
| ---------- | -------------------------------------------- |
| `--all`    | Show private rooms too.                      |
| `--json`   | Print every setting of each room as JSON.    |
| `--headed` | Show the browser window, if `rooms` logs in. |

## Video cache

These scripts keep song videos on your disk, so the game can play them with
no wait. They work with `scripts/videoCache.ts` in the AMQ Master Script.
Every cached video is also registered in the song database (see below).

### video-cache

Start it before you play and leave it running:

```
npm run video-cache
```

When the cache has a song's video (720p, else 480p), the game plays it from
your disk. When it does not, the game plays the mp3, and the server downloads
the video for the next time. A download never replaces the mp3 during a
round. When the server is not running, every song plays the mp3. During the
reveal, the video box shows why a song played the mp3.

To go back to AMQ's usual playback, type `/videocache off` in the game chat
(`/videocache on` to turn it back on). The cache also does nothing while the
quality setting is mp3.

The first time, Brave asks if animemusicquiz.com can access localhost. Allow
it.

The server also saves each song you play in the `played-songs` collection,
which `scripts/playedSongs.ts` sends at each reveal. One document has the
room settings (without the password), the full song information, and for
each player: name, level, team, answer, answer time in seconds, hints and
result. Songs of games you only watch are saved too, with
`self.spectator: true`. When the server is not running, the game keeps up to
100 songs and sends them when the server runs again.

Videos are kept in `~/amq-cache`. To use another folder, set
`AMQ_VIDEO_CACHE_DIR` in `.env`. Downloads run one at a time. If the server
stops, it continues the queued downloads the next time it starts.

The server does not start when it cannot connect to the song database. When
a download completes, it adds the song to the database. During the reveal of
each song, the game sends the song's difficulty and alt answers, which the
library does not have.

| Option             | What it does                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `--limit-kbps <n>` | Download speed limit in KB/s. Default: 500. `0` means no limit.                                                        |
| `--host <name>`    | Download every file from this AMQ host: `EU`, `NA1` or `NA2`. Default: the host the game or `queue-list-videos` names. |

### clean-video-cache

Finds cached videos to delete:

- videos that no song in the song database uses, for example because
  `scan-library` deleted the song. This check runs only when `scan-library`
  has finished.
- videos that AMQ deleted, usually because the song got a new one. AMQ often
  replaces videos. The script asks an AMQ video host about each file, two at
  a time. A file that it cannot check is kept.

| Option          | What it does                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `--delete`      | Delete those files, and clear their `webmPath` in the song database. Without it, only list them. |
| `--host <name>` | The AMQ video host to ask: `EU`, `NA1` or `NA2`. Default: `NA2`.                                 |

### queue-list-videos

Queues the video of every song on an anime list, so the cache has them before
you play. `video-cache` must be running. Downloads start while the list is
still being read.

```
npm run queue-list-videos -- --main-account     # your own list
npm run queue-list-videos -- --mal <user>       # any MyAnimeList user's list
npm run queue-list-videos -- --anilist <user>   # any AniList user's list
```

AMQ gives the file names one song at a time, so the script sends one request
every 2 seconds. A list of 3,000 songs takes about 1 hour 40 minutes. Songs
that `scan-library` already saved need no request. Each answer is saved in
`local/.cache/list-videos.json` and in the song database, so a song is asked
about only once, and a stopped run continues where it stopped.

| Option             | What it does                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `--main-account`   | Log in as your account and use its list and all its custom lists. Changes no setting.                              |
| `--mal <user>`     | Log in as the test account and set its anime list to this MyAnimeList user. The setting stays on the test account. |
| `--anilist <user>` | The same as `--mal`, for an AniList user.                                                                          |
| `--from-cache`     | Do not log in. Queue the files saved by earlier runs again.                                                        |
| `--limit <n>`      | Ask about the first `n` new songs only. Use it for a test.                                                         |
| `--delay-ms <n>`   | Wait between requests, in milliseconds. Default: 2000.                                                             |
| `--host <name>`    | The AMQ video host to download from: `EU`, `NA1` or `NA2`. Default: `NA2`.                                         |
| `--headed`         | Show the browser window.                                                                                           |

Use exactly one of `--main-account`, `--mal`, `--anilist` and `--from-cache`. The script
takes every anime on the list, whatever its status: Watching, Completed,
On-Hold, Dropped and Plan to Watch. It ignores the Included Entries ticked in
Settings → Anime List.
With `--mal` or `--anilist`, the run disconnects `watch-rooms`, which uses the same account.

## Song database

A MongoDB database (`amq`, collection `songs`) has one document for each
library song: the anime, artist, song name, type and number, AMQ's
difficulty, the alt answers, the song's files on AMQ and `webmPath`, the path
of its cached video. `webmPath` is null when the video is not cached. The
default server is `mongodb://localhost:27017`. To use another one, set
`AMQ_SONG_DB_URL` in `.env`.

### scan-library

Updates the song database from AMQ's song library. Run it when you want the
latest songs. It disconnects `watch-rooms`, which uses the same account.

When the library changed since the last run, it compares every song with the
database. It adds new songs, updates songs whose names, type or number
changed, and deletes songs that are no longer in the library. It prints each
change and each deletion. Then it asks AMQ for the files of every new song,
two requests at a time. A song whose file is already in the video cache gets
it as its `webmPath`. The first run asks about every song and takes about 3
hours. A stopped run continues where it stopped.

The library does not show when AMQ replaces a video. When `approval-dates`
found a replacement approved after the song's files were asked, the script
asks for that song's files again. Use `--refresh` to ask for the files of
every song again.

| Option              | What it does                                                   |
| ------------------- | -------------------------------------------------------------- |
| `--refresh`         | Compare every song, and ask for the files of every song again. |
| `--limit <n>`       | Ask for the files of `n` songs at most. Use it for a test.     |
| `--concurrency <n>` | Requests at the same time: 1 or 2. Default: 2.                 |
| `--headed`          | Show the browser window.                                       |

### approval-dates

Sets two dates on each song from exports of the approvals channel of AMQ's
Discord server:

- `added`: when the song was approved ("A new song has been approved!").
- `lastUpdated`: when its last replacement was approved ("A replacement has
  been approved!").

Each is null when no message matches the song. Names are compared without
accents, and long vowels count as one vowel, so "Kakyūsei" matches
"Kakyuusei". A message finds its song in
three steps. Each step is used only when the step before it found no song:

1. File: the file name in the message's link is one of the song's files.
2. Linked message: the file is no longer in any song, usually because the
   video was replaced. Another message for the same anime, song, artist and
   type has a file that is.
3. Name: exactly one song has the same song name, artist and type. If
   several songs do, the anime name must pick one.
4. Anime: songs with the same anime name, song name and type, whatever the
   artist. Old messages often name the voice actors where AMQ now has the
   group's name.

In steps 1 and 2, the song name, artist and type must mostly agree. Several
anime entries can share a file. When there is a message for each entry, each
entry gets the message whose anime name fits it best. Otherwise, all the songs
that match equally well get the date. Steps 2 to 4
only fill an `added` date that step 1 did not find.

`npm run fetch-approvals` downloads the messages and runs this script. Run
`approval-dates` alone to compute the dates again without asking Discord.

The exports are in `local/.cache/discord/`, named
`approvals-<UTC time of export>.json`, for example
`approvals-2026-11-04T15-36-11Z.json`. The script reads only the exports that
are newer than the last one it read. It keeps the messages in the database
(collection `approvals`), and computes the dates of every song again on each
run. So it is safe to run it again after `scan-library`.

| Option          | What it does                                    |
| --------------- | ----------------------------------------------- |
| `--full`        | Read every export again, not only the new ones. |
| `--dry-run`     | Print what would change, and write nothing.     |
| `-v, --verbose` | Print each match that was not found by file.    |

### fetch-approvals

Downloads the messages posted in the approvals channel of AMQ's Discord
server since the last download, then runs `approval-dates`. The new messages
go to a new export in `local/.cache/discord/`. The first run downloads the
whole channel.

It needs two values in `.env`:

```
BOT_DISCORD_TOKEN=…
APPROVALS_CHANNEL_ID=…
```

To get the channel ID, turn on Developer Mode in Discord (Settings →
Advanced), then right-click the channel and choose Copy Channel ID. The token
gives full access to its account. Keep it only in `.env`. Reading a channel
with a user token, not a bot token, is against Discord's terms.

| Option          | What it does                                 |
| --------------- | -------------------------------------------- |
| `-v, --verbose` | Print each match that was not found by file. |

## daily

Runs the daily update of the song database and the ensemble server. It
downloads no video. Each step runs even when the step before it failed:

1. `fetch-approvals`: download the new messages of the approvals channel.
2. `scan-library`: add the new library songs and get their files. This logs
   in with the test account and disconnects `watch-rooms`.
3. `approval-dates`: set the dates of the songs that step 2 added. AMQ often
   adds a song to the library some days after its approval.
4. `update-ensemble-db`: send every song to the ensemble server at
   `ws://localhost:8765`. The server must be running.

When it ends, it shows a macOS notification with the steps that failed.

To run it every day at 06:00, install `daily.plist.example` as a launchd
agent. The file tells you how. The output goes to `local/.cache/daily.log`.
