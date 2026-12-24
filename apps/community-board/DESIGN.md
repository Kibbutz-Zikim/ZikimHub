# Community events and activities board: design

**Agreed 2026-12-24. Managers added 2026-12-25.**

## Why

News about events, activities and services is spread over many chat groups, so residents keep asking
the same thing, most often "is it open now?". This board is one place that is always up to date.

## What it does

1. **Open now:** every place with "open" or "closed" worked out from its hours, and when it changes next.
   Hours are a regular week plus special dates (holidays, closures), which win over the week.
2. **Events:** a list (today, this week, later) or one week at a time, a day per row on a phone and side
   by side on a wide screen. An event is on once, every week, or on several dates. Past events leave the
   list by themselves; a cancelled one stays, marked as cancelled, until its time has passed.
   - **Category** is shown by colour, always with an emoji and a word. **Audience** ("teens", "seniors")
     is shown in words. Both are filters. An event for everyone matches every audience filter.
   - **Subscribing** works the same way at three levels: a category (by subject or by audience), every
     date of an event that repeats, or one date. Categories are separate from each other: someone gets
     every event that is in any of theirs.
   - **Signing up** also says how many people are coming, and shows the name to everyone signed in; the
     button says so. Someone who comes every time can leave out one date. "Only updates" is the private
     way. Managers can turn sign-up off for an event.
   - **Their own calendar:** after signing up, two buttons: a link that opens Google Calendar with the
     event filled in, and a calendar file for iPhones and computers. The one likelier to work on the
     device comes first. Subscribing never opens anything by itself: the events of someone's categories
     that aren't in their calendar yet wait behind one button, which puts them all in one file. This can
     be turned off.
   - **New for you**, at the top of the board: reminders from the day before, changes of time or place,
     cancellations (also of a later date, at once) and deletions, and new events in their categories.
     Nothing from before someone subscribed. Choices are a private record, saved on each press.
3. **Notices:** each has a last day, after which it disappears. Important ones are shown at the top.
4. **Sharing:** one event as text for a chat group, and for managers a weekly summary.
5. **Management**, only for managers: a card at the top of the board with "Add an event", and one screen
   with everything else: notices, places and hours, who is coming, and past events and notices, to use again.
   Leaving a form with unsaved changes asks first, also with the phone's back button.

## Who updates it

- **Managers** add and change events, notices and opening hours. They are this app's admins, chosen by a hub
  admin in the People app. These records are in `admin-` collections, so the database refuses anyone else
  (ADR 0019). Everyone else sees whom to ask.
- **Everyone** writes only their own sign-ups, which all can read, and their own choices, which are private.
- **Before the app is part of the hub** nobody is its admin yet, except hub admins. To try the management
  area with a test account, make it an admin of this app (`docs/runbooks/people-and-access.md`).
- Each place shows when its hours were last confirmed, and warns after 30 days.
- A cancelled date stays on the board with its reason. Deleting is for events added by mistake.

## Post once

In a chat group, an invitation has to be sent again and again to be seen. Here, whoever organises
something posts it once; the board reminds, and passes on changes.

**What it can't do yet:** alert a phone while the board is closed (#26), or put a new event in someone's
calendar without them pressing a button (#38). Apps never get an email address (ADR 0007), so only the
hub can send an invitation. Until then the calendar's own reminder rings on the phone.
`src/whatsNew.ts` and `src/myCalendar.ts` already work out who should get what, so they can feed both
later. Everything in `src/shared-candidate/` is proposed for the SDK (ADR 0012): the calendar file, the
Google Calendar link, and the phone's back button closing one screen instead of leaving the app (#10).

## Decisions

- All times are Israel time, wherever the reader is.
- The board loads again when someone comes back to it, at most once a minute, and reads up to 500 records
  of each kind, to limit how much is read from the database (`docs/cost-watch.md`).
- An event without an end time is taken to last two hours.
- Phone numbers and emails are refused: records are not the place for contact details (ADR 0015).
- A calendar entry is a copy, and opening a new file may add a second one instead of replacing it. So
  when the time changes, the board offers the new one and says to delete the old one.
- No monthly repeat: the activities that call themselves monthly don't keep to a fixed day. They use
  several dates, which also go in the calendar file one by one because calendars differ in how they
  read lists of dates.
- No limit on places: two people could take the last one at the same moment, and nothing would stop it.
- The examples are typical activities with invented times and places, because this code is public.
- A Google Calendar link holds one entry and can't skip a cancelled week. For the rest there is the file.
- Left out: waiting lists, "maybe", sign-up deadlines, search (the filters are enough), buying and selling, rides, lost and found, replies, pictures, emergency alerts.

## Approaches considered

- **Who keeps the hours right:** one keeper per place (depends on every place taking part), any resident
  (mistakes are likelier), or a small team. **Chosen: a small team.**
- **Who posts events and notices:** any resident (the first version) or managers. **Chosen: managers**, so that
  people can trust what is on the board. It costs a step for residents with an idea.
- **"Open now" typed by hand** goes stale within hours, so it is always calculated.
