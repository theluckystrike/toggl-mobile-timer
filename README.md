# Mobile Timer for Toggl Track

Start, stop and switch your Toggl Track timer from a note on phone, tablet or desktop. See the running timer and today's total.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/mobile-timer.gif" alt="The timer panel with no timer, the Start timer window, a running timer of 27 minutes, and the timer stopped" width="720">

## Features

### Start, stop and switch a timer

Run "Start timer", enter a description, then select Start or press Enter. "Stop timer" stops it. "Switch timer" stops it and starts another. The ribbon button starts or stops. "Start timer for this note" sends the note name to Toggl at once. The Start window also offers it.

Set one default project for free timers.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/start-modal.png" alt="The Start timer window with the note name as the description and the default project below it" width="720">

### The timer panel and the ribbon button

Run "Open timer panel" for the clock, today's total, timer buttons and finished entries. The ribbon turns red while a timer runs. The clock uses the start time on Toggl and needs no request after sleep.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/timer-panel.png" alt="The timer panel with a running timer of 27 minutes, today's total and three finished entries" width="720">

### Log finished entries in a note

Open a daily note in edit mode. Run "Log today to this note" to add finished entries under "Time tracking". Each line has local times, description, project and duration. Set the heading text in settings. Use a `#` heading. The command adds a missing heading at the end.

This free command uses cached entries without a request. Refresh if entries are missing. It skips running and unsent entries. For an entry across midnight, only today's part is logged. A marker, hidden in reading view, stops a second copy. New entries are added on the next run. Undo removes the insertion.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/note-log.png" alt="Finished Toggl entries under Time tracking in a daily note, with the next section below" width="720">

### Copy today's summary

Run "Copy today summary" to place a Markdown summary of today's tracked time on your clipboard. It groups cached entries by project with hours and decimal totals, and lists your running timer if one is active. The command reads the local cache and uses zero Toggl API requests.

### The status bar on desktop

On desktop the status bar shows the timer and today's total. Select it to open the panel.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/status-bar.png" alt="The status bar with a running timer, its description and today's total" width="720">

### Made for 30 requests an hour

One request gets yesterday's and today's entries. "Refresh timer" also asks for the running timer, a second request. A fresh cache costs nothing (10 minutes by default). Start costs one request, plus one for your workspace the first time. Stop costs one and Switch costs two. Background refreshes stop with 8 requests left.

After HTTP 402 the plugin waits until the window that Toggl reports is over. After 429 it waits 2 minutes, then 4, up to 20. After a server error it waits 10 seconds, then doubles up to 5 minutes. The panel says how long.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/rate-limit.png" alt="The timer panel after Toggl answered HTTP 402, with the wait time in the pill" width="720">

### Project and tag pickers (Pro)

The Start window has a project list and a tags field. A note can set its own project: add a property named `toggl-project` with the name of a project, and "Start timer for this note" uses it.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/project-picker.png" alt="The Start timer window with a project list set to Code and a tags field" width="720">

### Reports by project or day (Pro)

Add a `toggl-report` code block to a note. `range` is today, yesterday, last7, week, month, or two dates like `2026-10-01..2026-10-31`. `by` is project, day or description. One request fills the table, and the answer is kept for 15 minutes.

~~~
```toggl-report
range: week
by: project
```
~~~

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/report.png" alt="Two report tables in a weekly report note: hours by project and hours by day" width="720">

### Edit and delete past entries (Pro)

Each finished entry in the panel has an edit button. The window changes the description, project, start and stop time, or deletes the entry after a second selection.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/edit-entry.png" alt="The Edit time entry window with description, project, start and stop" width="720">

### Offline queue (Pro)

Pro keeps up to 40 offline changes, including after HTTP 402. Replay needs Pro and a token. Re-enable pauses remote work until issued requests settle; the panel explains why. Lost responses or crashes can duplicate entries.

<img src="https://raw.githubusercontent.com/theluckystrike/toggl-mobile-timer/HEAD/docs/offline-queue.png" alt="The timer panel with a timer started offline and a line that says one change waits to be sent" width="720">

## Install

Search for "Mobile Timer for Toggl Track" in Community plugins. Select Install, then Enable.

Copy `main.js`, `manifest.json` and `styles.css` from the latest release into `<vault>/.obsidian/plugins/toggl-mobile-timer/`. Enable the plugin.

## Usage

Copy your API token from your Toggl Track profile settings. In the plugin settings, select the token field, create a secret and paste the token. Select Check connection. Open a note and run "Start timer".

The token stays in the secret storage of Obsidian, not in a note or in `data.json`. A timer that you start in the Toggl app shows after the next refresh.

## Settings

After a minor or major update, this plugin opens one What's new tab in the background. The tab and settings card suggest other NoteMods plugins and Zovo Chat and link to notemods.com for feedback ([privacy](https://notemods.com/privacy/)). The tab sends no data. Turn the tab off in Settings.

Check connection uses 1 request. Load projects, then set a Default project. Ask Toggl again after sets cache age from 5 to 60 minutes. Week starts on sets the report week. Note log heading sets the log section.

## FAQ

### Does it work on a phone?

Yes. It uses no Node module. On a phone the panel opens in a tab and no status bar item is added.

### Does the timer run when the app is closed?

The timer runs on Toggl, so yes. The plugin sends no reminders, because Obsidian cannot show one while it is closed.

## NoteMods Pro

One sponsorship activates Pro in this plugin and across every NoteMods plugin. Pick [$29 once for lifetime Pro](https://github.com/sponsors/theluckystrike/sponsorships?sponsor=theluckystrike&tier_id=690565&frequency=one-time) (next tier $49, then $79) or [$9/mo monthly](https://github.com/sponsors/theluckystrike/sponsorships?sponsor=theluckystrike&tier_id=690564&frequency=recurring) with cancel anytime flexibility on GitHub Sponsors.

| Plan | Price | Included |
| --- | --- | --- |
| Free | $0 | Core features with no account required |
| NoteMods Pro | $29 once (lifetime) or $9/mo monthly (cancel anytime) | All Pro features in this plugin and every NoteMods plugin |

Explore the [NoteMods starter vault](https://notemods.com/starter-vault/), browse [NoteMods tools](https://notemods.com/tools/), or use the [quick install guide](https://notemods.com/install-now/) to get set up in minutes.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=toggl-mobile-timer&s=readme. You need a Toggl Track account for every feature, free or Pro. Pro also needs the GitHub account that sponsors.

Mobile Timer for Toggl Track talks to Toggl Track through its public API at `https://api.track.toggl.com/api/v9`, only after you save a Toggl API token in the settings. Each request carries the token as HTTP Basic authentication in the Authorization header. When you start, stop, edit or delete a timer, it sends the time entry: the description, the project number, the tags, the start and stop time, the workspace number and the plugin name. When you start a timer from a note, the title of the note becomes the description and is sent to Toggl. That happens when you run "Start timer for this note", and when you select Start in the Start window, which opens with the title in its box. The title is the file name without the folder and the extension, cut at 120 characters. Turn off "Use the note title as the description" in the settings to send no title. It sends no note content, no folder path and no other vault data, and it has no telemetry. It reads your name, workspace, projects, tags, running timer and time entries from Toggl when Obsidian opens, when you return to the app or go online, when you open the panel or, with Pro, the Start window, when you select Refresh, Check connection or Load projects, and when a report block draws. Mobile Timer for Toggl Track is not affiliated with, made by or approved by Toggl. Toggl and Toggl Track are marks of their owner.

Until you select "Sign in with GitHub" in the settings, Mobile Timer for Toggl Track sends nothing to GitHub. Sign in uses the GitHub device flow. Mobile Timer for Toggl Track sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Mobile Timer for Toggl Track sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data to GitHub, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Support the work on [GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565&frequency=one-time&metadata_source=toggl-mobile-timer).

```
npm ci
npm run build
npm test
```

## License

MIT

## Community

Questions, bugs or plugin ideas? Talk to me and other Obsidian users in [Zovo Chat](https://t.me/+k2MM-BIc7SQ5OWM0) on Telegram. It has a topic for these plugins. You can also open an issue here.

## 30-second workflow quickstart

1. Open Settings, go to Mobile Timer for Toggl Track, save your Toggl Track API token in Obsidian secret storage, and select Check connection.
2. Open any note and run "Start timer for this note" from the command palette or tap the ribbon button to start tracking with the note title.
3. Run "Stop timer" when you finish, then run "Log today to this note" in your daily note to append completed entries under your Time tracking heading.

## Free and Pro comparison

| Feature | Free | NoteMods Pro ($29 once lifetime or $9/mo monthly, cancel anytime) |
| --- | --- | --- |
| Core plugin workflow | Included | Included |
| Saved presets and Pro options | Limited | Included across all 278+ NoteMods plugins |
| Activation method | None needed | Instant GitHub sign-in with no license keys |
| Obsidian Starter Vaults | [35 free Starter Vaults](https://notemods.com/starter-vault/) | [35 free Starter Vaults](https://notemods.com/starter-vault/) |

- [Get lifetime Pro ($29 once)](https://github.com/sponsors/theluckystrike/sponsorships?sponsor=theluckystrike&tier_id=690565&frequency=one-time)
- [Try monthly Pro ($9/mo, cancel anytime)](https://github.com/sponsors/theluckystrike/sponsorships?sponsor=theluckystrike&tier_id=690564&frequency=recurring)
- [Try 60 free Obsidian browser tools](https://notemods.com/tools/)
- [Download 35 Obsidian Starter Vaults](https://notemods.com/starter-vault/)

## Need a custom Obsidian plugin for work

If your team wants a workflow built for your vault, check [custom Obsidian plugin development](https://notemods.com/custom/) with a $199 tweak, a $999 sprint, or a $9,999 same-day dedicated build. For ready-made plugins, [NoteMods Pro](https://notemods.com/pro/) unlocks every Pro feature for $9/mo monthly or $29 lifetime.
