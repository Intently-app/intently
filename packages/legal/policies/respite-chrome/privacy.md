---
title: Privacy Policy for Respite for Chrome and Firefox
updated: 2026-12-23
---

> **Updated 23 December 2026.** Correction: in Chrome, sharing anonymous usage and crash data is on by default, and you can turn it off in You → Help and about → Privacy. This page said it was off until you switched it on, which is true only in Firefox. It also said your answers to the ten questions are never sent; while sharing is on, seven of the ten are, and so is your answer to "Who is Respite for?". The page now lists these, and the error reports and sign-in results.
>
> **Updated 22 December 2026.** This version says what our server keeps for each Respite Plus purchase, renewal and refund: the store, product, country, price in US dollars and time.

Respite: Screen Time Control is the browser extension of Respite, for Chrome, other
Chromium browsers and Firefox. The [iPhone app](/privacy/) and the [Android app](/privacy/android/) have
their own policies.

**Developer:** MD Sadakat Hussain Fahad, publishing as Intently ·
**Contact:** [support@liveintently.app](mailto:support@liveintently.app)

Respite is a browser extension that pauses you before the websites you choose and
shows you how much time you spend on them. Everything it records stays in your
browser, on your device, unless you sign in to sync it or share anonymous usage and
crash data (on by default in Chrome, which you can turn off; off by default in Firefox).

## The short version

- You don't need an account. Without one, your data stays on your device, except the
  usage and crash data described below.
- Signing in, with Google or Apple, is optional. It syncs your goals, daily totals per
  site, journey progress and, if you join them, leagues and friends to our server.
  What syncs is listed below.
- Optional, with Respite Plus: you can connect an AI app that you choose so it can read your
  Respite data, including the daily totals this browser has synced, and, if you allow it, make your limits
  stricter and add short messages to your pauses. Nothing is shared until you
  approve it, and the AI provider's own privacy policy then applies to what it receives. See
  [Connecting an AI app](#connecting-an-ai-app-optional-respite-plus).
- Usage and crash data: in Chrome it is on until you turn off "Share usage and crash
  data" (You → Help and about → Privacy). In Firefox it is off until you turn it on there.
- It records time only for the sites you add to it.
- You can export everything Respite has stored, or delete it all, and delete your
  account if you made one.
- Removing the extension deletes everything it stored.

## What Respite stores, and where

All of this is kept in your browser's extension storage on this device.

| What | Why |
|---|---|
| The sites you chose and the daily limit for each | To know where to pause and what your goals are |
| Sessions on those sites: start, end, and active time by hour | Today's progress, streaks and the Stats page |
| How you responded to each pause (went back, continued, snoozed, how long you took, whether the timing was good) | To learn which kinds of pause help you, and when |
| The reason you pick when you continue past a launch pause, if you pick one (one of three: "Something specific", "A short break", "Out of habit"; you can skip it, or turn the question off in You › Limits and pauses › "Ask why I'm continuing") | To help you see what pulls you back |
| Why a pause was shown or held back (a short log, kept 90 days) | So Respite's timing can be explained and checked |
| Your answers to the optional ten questions | To choose which pauses to try first |
| Streaks, streak freezes and daily totals | Goals and progress |
| How many Shorts, Reels or TikTok videos you watched today, and the ids of the ones already counted (only if you switch that limit on; today's only) | To hold you to the daily number you chose, counting each video once |
| Your first-week progress and which one-time notes you have already seen | So the quest and the celebrations on the Today page are shown once |
| Reminder settings, and which reminders were shown and when (kept 90 days) | To keep to three reminders a day and never show the same one twice |
| Your settings | Theme, pause length and so on |

The Pause history screen in Insights lists these pause responses. It is a view of data already
listed here and collects nothing new. Respite keeps sessions, daily totals and pause responses
(and the reasons) for 90 days, then deletes them. Your sites, limits, streaks and settings are kept until you remove the
extension.

## What Respite can see, and what it does with it

**The address of the tab you are viewing.** Respite needs it to tell whether you
are on one of your sites. If you are not, nothing is recorded. To make "go back"
work, Respite remembers the last few pages of each open tab in the browser's
memory; that list is never written to disk and is gone when the browser closes.

**Whether you are at the computer.** Respite asks the browser whether the device
is idle or locked so that time away is not counted.

**The pages of your chosen sites.** Respite draws its pause, its lock and its
Shorts/Reels block on top of those pages. It does not read what is on them, with
one narrow exception: if you switch on the video limit for TikTok, a small script
runs on TikTok and notes when another video starts playing (the video's id, nothing
else), because TikTok's feed shows every video under one address. It runs on no
other site and is removed when you switch that limit off.

**Pages of a site you have locked.** If you switch on locking for a site, then once its
daily limit is used up the browser itself refuses to load that site's pages until
midnight, and Respite shows its own lock page instead. The rules that do this name only
the sites you chose to lock, stay in your browser, and are removed when the lock ends.
Respite does not use them to block ads, trackers or anything else.

**Your browsing history, once, if you allow it.** During setup you can let Respite
estimate where your last seven days went. It asks the browser only about a fixed
list of popular sites (YouTube, Instagram, Reddit and similar), counts visit times
on this device, shows you the estimate, and then gives the permission back. The
estimate is not saved. You can skip this step.

## Account and sync (optional)

You don't need an account. Without one, none of the above is synced to our server.
What can still leave this browser is the usage and crash data described below and, when you open
Account and devices, a request asking our server which sign-in buttons to show.

If you sign in (You → Account and devices), Respite backs up your goals and keeps them
the same on your phone and your other browsers.

**Signing in.** You can sign in with Google or with Apple, in a window from Google or
Apple that Respite opens through the browser. We receive your email address (with Apple
it can be a private relay address if you choose "Hide My Email") and an account id from
that provider, and your name and profile photo if the provider shares them. Respite
never sees your password. We keep the sign-in sessions of your devices as one-way hashed
tokens and, for Apple, a token we keep only so we can revoke Respite's access to your Apple ID
when you delete your account.

**What syncs to our server while you are signed in:**

- Your sites and their goals: each site's address (for example `example.com`) and the name
  shown for it, or the matching phone app's id when Respite knows it, the daily limit, how
  it is held to it (pause, lock, Shorts/Reels limit), and your streaks. To find the matching
  phone app, Respite sends the site's address to our app catalogue.
- Settings that are shared between your devices.
- A daily total for each of your sites for the last 14 days: minutes, number of visits,
  pauses shown and the longest visit. Not individual visits, not pages, and nothing about
  sites you haven't added.
- Your blocking schedules, if you make any: a schedule's name, days, times and which sites
  it covers.
- Only with Respite Plus: your answers to the pause you get when you open a site (went back,
  continued or dismissed), with the site (its address, or the matching phone app's id), the time,
  how long you took and, if you picked one when you continued, the reason (one of the three
  above). An AI app you connect to your account can read these. Pauses you answered before you
  had Plus are never sent, and nothing is sent with a reason you gave while you did not have Plus.
- This browser as a device on your account: a name ("Chrome on macOS" unless you rename
  it), the platform and when it last synced.

**What comes back.** Your goals from your other devices, and, if you have Respite Plus
(bought in the phone app; there is no purchase in the extension), your other devices'
daily totals so you can see them together and, if you choose, count them toward your
limits. Without Plus, one device syncs. Our server learns whether you have Plus from
RevenueCat, which manages purchases for the phone apps, and keeps the result: when Plus ends,
the store and the product. For each purchase, renewal and refund it also keeps the store, the
product, your country, the price in US dollars and the time, to see where and at what price Plus
sells. Deleting your account deletes these records. A purchase made before you sign in is kept
without an account ID.

**Pause messages from your AI.** If you connect an AI app and allow it, it can add short messages to
your pauses. We store the text, which AI wrote it and when, and sync it to your devices. With Respite
Plus this browser shows one of them, as plain text, when you open a site it applies to. They are never
used to choose what else Respite shows you and never sent to usage and crash data. You can remove any of
them, or all, in You › Connected AI; removing one sends the list without it to your account.

**Journey.** While you are signed in, the acorns you earn for days kept, quests, shop
items, streak freezes and badges are kept on our server, so they are the same on every
device. Respite sends the days you kept and the actions that earn or spend acorns.

**Leagues and friends.** These use a display name you choose. Respite may suggest one
from your sign-in name, and nobody sees it until you save it. Other people in your weekly league,
and friends you accept, see that name, your outfit, your streak, how many days you kept
this week, your acorns this week and the time you saved. They never see your sites, your
limits, your email or your devices. You can hide yourself from leagues at any time, and
remove a friend or report a name. Friends are added only with a code you share.

**Where it is kept.** On our server, run on Cloudflare (Cloudflare, Inc.), reached over
HTTPS. Google and Apple handle sign-in only. We don't sell this data, use it for
advertising, or share it with anyone else unless the law requires it, apart from the
two cases below: other Respite users, for the league and friends details above, and an AI
provider that you choose to connect.

**Emails.** We email the address on your account only about your account: a link to confirm
a deletion you asked for on our website, a notice when a new sign-in method is added, and a
notice when two accounts of yours are merged. We send no marketing.

**Signing out** (You → Account and devices, or Delete everything) leaves your synced data on
the account so you can sign in again. **Delete account** (You → Account and devices)
removes your account and everything synced to it, from every device, including game
progress, friends, league seats and AI connections. It doesn't cancel a subscription; do
that in the App Store or Google Play. Things you delete while signed in are kept on our
server as a marker for 90 days, so your other devices learn about it, and then removed.

## Connecting an AI app (optional, Respite Plus)

You can let an AI assistant that you choose, such as Claude, ChatGPT or Cursor, read your
Respite data, so you can ask it things like "which site took most of my week?". This uses an
open standard called MCP. It is **off until you set it up**, you do it from the AI app (not
from the extension), and it needs **Respite Plus** and a Respite account.

**How it works.** You add Respite's address in your AI app. The AI app opens a Respite page in
your browser, where you sign in to your Respite account (with Google or Apple). The page shows
which AI app is asking and what it will be able to do. **Nothing is connected until you tap
Allow.** If you tap Deny, nothing is shared.

**What the AI can read** once you allow it, and only while you have Respite Plus:

- Your account email, whether you have Plus, and your devices (name, platform, last seen).
  This also works without Plus.
- **Time in apps and websites**, in minutes, by app or site, by day and by device, across all
  the devices you sync, with the names of the apps and sites, how often you opened them and
  how often your limit alert showed. For this browser that is the daily totals listed above
  for the sites you added.
- **Insights** that Respite calculates from that: totals, averages, top sites and apps, your
  busiest day, time-of-day patterns, days within your limits, how often you walked away from
  a pause, and your first-week baseline.
- **Your limits and schedules:** per-site and per-app limits, locks, how each pause is shown,
  streaks, blocking schedules (name, days, times and sites or apps) and your other synced
  settings.
- **Sessions and pauses** that your phones synced: when you used an app and what Respite
  showed you at a limit and what you chose, including the reason given when continuing (one of
  the three above), with a count of the reasons by app. From this browser it can read only the
  answers to launch pauses described above, not individual visits.
- **Your AI's own changes:** the pause messages, focus session and unblocks described below.
- **Your game progress:** acorns, level, streak, streak freezes, today's quests, items you
  own, recent acorn entries, and your own weekly league tier and rank. Never other people.

**What the AI can change, if you allow it.** On the approval page you choose, with a box that is not ticked for you, whether the AI may manage your limits, and, with another box, whether it may add short messages to your pauses. With the limits permission it can add a daily limit for an app, lower a limit, add a blocking schedule, or start a focus session of 5 to 180 minutes. These take effect at once and sync to your devices like a change you made yourself. **It can't loosen anything on its own:** raising or removing a limit, removing a schedule, ending a focus session early, or opening an app for 5 to 30 minutes ("unblocking" it) becomes a request that waits for you to approve it in Respite. Requests to end a session early or unblock an app expire after 1 hour, other requests after 7 days. An approved unblock never lifts a blocking schedule, a focus session or strict mode. An AI can undo changes it made, and you can approve, reject or undo AI changes in Respite's Connected AI screen. A connection can make at most 30 changes an hour. An AI can't write rules, write your usage history, or earn or spend acorns.

**Pause messages and focus sessions.** If you allow pause messages, the AI can add and remove short messages (1 to 140 characters of plain text, no links, up to 10 at a time) for some of your apps or all of them. We store each message's text, the name of the AI that wrote it, the apps it covers and when it was added, as a setting on your account, and it syncs to your devices. With Respite Plus your devices show one of them on a pause for a covered app. Respite doesn't write or review these messages; the AI does. You can remove any message, or all of them, in Connected AI. They are kept if Plus ends but not shown, and they are never sent to usage and crash data. A focus session an AI starts is also saved as a setting on your account (the apps it covers, when it ends and the AI's name) so that your devices can start it, and so is an unblock you approved (the app, the AI's name and when it ends). You can end a focus session on any of your devices at any time. Focus sessions you start yourself stay on your device, as before.

**Where the data goes.** When your AI app uses Respite's tools, the answers are sent to that AI
provider so it can read them and reply to you. From then on the provider handles that data
under **its own privacy policy and terms**, for example how long it keeps your chats and
whether it uses them to train models. **We don't control that. We don't choose which AI you
connect, and no AI provider pays us.** Read your AI provider's policy and settings before you
connect.

**What Respite does not do.** Respite doesn't run an AI of its own on your data, doesn't send your
data to an AI provider on its own, and doesn't use your data to train AI models. We don't keep a
copy of what your AI asked or was told; we keep only the pause messages, focus sessions and
unblocks described above and the facts about the connection below.

**What we store about a connection:**

- the AI app's name and the web addresses it registered to receive your approval;
- a log of each change an AI made or asked for (limits, schedules, pause messages, focus sessions and unblocks): which connection, the app or schedule affected
  (including the app's name) or the message text, the value before and after, the short reason the AI gave (up to
  280 characters, written by the AI), and when it was made, approved, rejected or undone.
  Entries are deleted 90 days after they were made, and all of them when you delete your
  account;
- which permissions you allowed (including whether it may add pause messages), when you connected, when it was last used, and when it was
  disconnected;
- the access and refresh tokens it uses, saved only as one-way hashes. Access tokens last one
  hour. Refresh tokens last 30 days and are replaced each time they are used;
- short-lived set-up records: a one-time code (60 seconds) and a record of your pending
  approval (10 minutes), tied to your browser with a short-lived cookie. The cookie only makes
  sure that the person who started the request is the person who approves it.

**Disconnecting.** You can disconnect an AI in Respite (You › Connected AI), or remove Respite from your AI app's connections. If your AI app tells us
when you remove it, access ends at once and its tokens are deleted. Otherwise its access
token expires within an hour and its refresh token stops working 30 days after it was last used.
If you can't disconnect either way, email us and we'll end the connection. A
disconnected connection leaves a record of its name, permissions and dates (and its change log entries until they are 90 days old) until you delete your
account. **Deleting your account removes all your AI connections.**

## Usage and crash data (on by default in Chrome, off by default in Firefox)

Respite can send anonymous statistics about how it is used, and reports of its own errors,
to help improve it. **In Chrome this is on from the first run, and you can turn it off at any
time** in You → Help and about → Privacy ("Share usage and crash data"). **In Firefox it is
off until you turn it on in the same place**, and Firefox asks you as well; you can take that
back in Firefox's own add-on settings. A copy of Respite built without analytics credentials
has none of this and no switch.

**While it is off:** nothing is collected for sending, nothing is sent, and no identifier
exists. If you are not signed in either, Respite makes no network requests, with one exception: opening
You → Account and devices asks our server which sign-in buttons to show. That request carries nothing about you
or your browsing.

**While it is on, Respite sends:**

- What happened inside Respite, as counts and choices: a pause was shown, skipped or put off and
  why, which kinds of pause work best for you, you went back or
  continued and how long that took, a lock or a Shorts/Reels block was shown, a goal was met
  or missed, a streak grew or ended, a setting was changed, which Respite page was opened,
  a reminder was shown or clicked.
- A summary of each day from the day sharing started: minutes and sessions per tracked
  site, your limit, and how many pauses you had. Earlier days are never sent, and a day
  missed because the browser was closed is caught up for at most seven days.
- If you use an account: that a sign-in (Google or Apple) worked or failed (the kind of
  failure only), that you signed out or deleted the account, and that a sync ran and how
  long it took, and the kind of error if it failed. Never your e-mail address or what was synced.
- Errors in Respite itself: when something in Respite fails, a short note of what kind of
  failure it was (the error's name and message with any web address, e-mail address, host
  name or long number removed and cut to 80 characters, never a stack or file name), which
  part of Respite it was in, and the version. At most five an hour.
- If you answer the optional ten questions: the seven multiple-choice answers (how much you think
  you use, when, what sets it off, why you use Respite, what is hardest, the kind of reminder you
  like and how aware of the time you are). The three where you rate yourself are not sent.
- A few broad facts about your setup, in buckets: how long you have had Respite, how many
  sites you track, light or heavy use and how often you kept to your limits over the last
  seven days, your most-used tracked site (named only if it is a well-known one), your
  streak, your pause mode and length, whether strict mode, locks, Shorts/Reels limits and reminders
  are on, which permissions Respite has, whether you use Chrome or Firefox, the usage pattern Respite works out from your use and your answers to time your pauses, whether you answered the
  ten questions, and your answer to "Who is Respite for?" (study, work or family).
- A random id made when sharing starts. It is not linked to you, your Respite
  account, your browser account or anything else, and it is deleted when you switch statistics off. Switching
  them on again makes a new one.

**How sites are named.** A well-known site from Respite's built-in list (YouTube,
Instagram and similar) is named. Any other site, including every address you typed in
yourself, is sent only as "other" with a broad category, such as "other, game" or "other, unknown". Its address never leaves your device.

**On every event:** the platform (`web`), the version of the statistics format, and how many
days you have had Respite.

**Never sent:** addresses of pages, page content, what you type, how you rated yourself in the ten
questions, the reason you give when you continue past a pause, the text of an AI pause message, or
your browsing on sites you have not added.

**Where it goes.** To Google Analytics (Google LLC), directly from your browser, over
HTTPS, marked as not for ad personalisation. Google receives your IP address as part of
any connection; Respite does not send it as data and does not use Google's advertising
features. Statistics are sent in small batches about a minute after they happen.

**Switching it off** sends one last message saying so, then deletes the id and anything
not yet sent. What was already sent cannot be recalled from here; it carries only the
random id, which no longer exists on your device.

The full list of events and their fields is in the extension's source code.

## What Respite does not do

- It does not send your data anywhere unless you sign in or usage and crash data is on.
- It does not record sites you have not added.
- It does not read page content, forms, passwords or messages.
- It does not sell data, show ads or use what it knows for advertising.
- It does not run an AI on your data. An AI app sees your data only if you connect it, as
  described above.

## Permissions

| Permission | Used for |
|---|---|
| Access to websites | Showing the pause on the sites you choose, whichever they are |
| Tabs, web navigation | Knowing which site the tab you are viewing is on |
| Scripting | Putting the pause, the lock or the Shorts/Reels block on the page; the video counter on TikTok when you switch its limit on |
| Block content on pages (declarativeNetRequestWithHostAccess) | Refusing to load a site you have locked once its daily limit is used up. Used for nothing else, and only on sites Respite already has access to |
| Idle | Not counting time when you are away |
| Alarms | Timekeeping while the browser is open, and the midnight rollover |
| Storage, unlimited storage | Keeping your data on this device |
| Identity | Opening the Google or Apple sign-in window when you choose to sign in. Not used otherwise, and it gives Respite no access to your browser's own Google account |
| History (optional) | The one-time seven-day estimate during setup |
| Notifications (optional) | Reminders, asked for only when you switch them on in Settings and handed back when you switch them off |

## Your data: a copy, or gone

**Export.** You → More settings → Your data → Export saves everything Respite has stored in this
browser as one file on your device (JSON, readable in any text editor). Nothing is
uploaded. The file does not include the short in-memory list of recently open pages
used for "go back", which is never stored.

**Delete.** You → More settings → Your data → Delete everything removes your sites, limits,
history, streaks, answers and settings from this browser, takes down anything Respite
had set up because of them (locks, reminders, the video counter), hands back the
optional permissions, and starts Respite over as if newly installed. If usage
and crash data was on, the random id and anything not yet sent are deleted without
sending anything. If you are signed in, it signs this browser out; your synced data
stays on your account until you delete the account. If you had
switched off sharing usage and crash data, it stays off. This cannot be undone.

Remove a single site on the Sites page to stop tracking it. Removing the extension
from your browser also deletes everything Respite stored.

## Children

Respite is not directed at children under 13. Without an account it collects no
personal information from anyone.

## Changes

If a later version changes what can leave your device, this policy will be updated
first, and anything new will be off until you switch it on or sign in.

## Contact

Questions or problems: [support@liveintently.app](mailto:support@liveintently.app)
