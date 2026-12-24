# SDK proposal (draft, not sent): `MonthCalendar`

**What it does.** Shows one month and says something about each day in words, for example "Free". On a
phone with large text the days become a list. Days are reached with Tab and the arrow keys, in the
reading direction.

**API.** `month`, `onMonthChange`, `selected`, `onSelect`, `dayInfo(date)` (label, full description,
mark, tone), `min`, `max`, `today`, `labels`. Dates are `YYYY-MM-DD` text, so the device's time zone
doesn't matter.

**Who else could use it.** Events, volunteer shifts, equipment lending, a shared community calendar.

**Where it is now.** `apps/community-booking/src/shared-candidate/`. It knows nothing about bookings.
