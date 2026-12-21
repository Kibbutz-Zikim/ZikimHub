# What the SDK doesn't have yet, and how to plan around it

SDK 0.1.0 covers the app frame, language, settings, translations and formatting. Sign-in, data and
a few services come next. Build so that adopting them later changes as little of your code as
possible, and read `packages/sdk/CHANGELOG.md` whenever you update the repo: each new version
explains how to move from the stand-ins below.

## The current user

**Coming:** a hook that returns the signed-in resident: an ID, display name, avatar and roles
(`member`, `child`, and app-admin roles). Sub-apps will **never** get emails or phone numbers.

**Meanwhile:** put a fake user in `src/data.ts` with only those fields, and read it through one
function, e.g. `getCurrentUser()`. Use clearly fake names. Don't build a login screen, ask for an
email, or store anything that identifies a real person.

## Saving and sharing data

**Coming:** a data client scoped to your app's own database schema (`app_<slug>`), with row-level
security, plus a migrations folder in your app.

**Meanwhile:** keep demo data in memory, or in `localStorage` under keys that start with
`zikim.app.<slug>.`, all behind `src/data.ts` with async functions (`listItems()`, `addItem()`), so
the rest of your app already waits for data the way it will with a real database. Show loading and
error states for those calls. Don't connect to any outside database or API.

### Loading data without lint errors

The usual "set loading inside `useEffect`" pattern fails lint (`react-hooks/set-state-in-effect`).
Set "loading" in the event that starts a load, and let the effect set state only when the data
arrives. This version also waits 300 ms before showing a skeleton, so fast loads don't flicker:

```tsx
type Status<T> = { kind: 'loading' } | { kind: 'ready'; data: T } | { kind: 'error' };

const [status, setStatus] = useState<Status<Item[]>>({ kind: 'loading' });
const [showSkeleton, setShowSkeleton] = useState(false);
const [attempt, setAttempt] = useState(0);

// Start (or retry) a load from an event, e.g. the error message's "Try again" button.
const retry = () => {
  setStatus({ kind: 'loading' });
  setShowSkeleton(false);
  setAttempt((n) => n + 1);
};

useEffect(() => {
  let alive = true; // ignore results that arrive after the screen closed
  const timer = setTimeout(() => alive && setShowSkeleton(true), 300);
  listItems().then(
    (data) => alive && setStatus({ kind: 'ready', data }),
    () => alive && setStatus({ kind: 'error' }),
  );
  return () => {
    alive = false;
    clearTimeout(timer);
  };
}, [attempt]);
```

Then render: `loading` → nothing for the first 300 ms, then `Skeleton`s; `error` → `StateMessage`
with `action={{ label: t('retry'), onClick: retry }}`; `ready` with no items → an empty
`StateMessage`; otherwise the content.

## Navigation

**Coming:** an SDK way to have screens with their own URLs inside your app (deep links, the back
button).

**Meanwhile:** switch between screens with React state or `Tabs`, and open details in a `Modal`.
Don't import a router and don't change `window.location`. The hub header already links home.

## Images, uploads, notifications, maps, calendars

Not available. Use emoji and text, or leave the feature for later. If your app really needs one,
that's an SDK proposal (see SKILL.md): build the smallest version under `src/shared-candidate/`
and open the issue.

## Kit gaps and known issues

- **Icons:** sub-apps have no icon set. Use emoji (on an `IconBubble` for emphasis), always with a
  text label.
- **Missing components:** no Avatar, Chip, Menu, toast notification, Accordion, date picker or image
  picker. Build simple versions from `Button`, `Badge`, `Card` and `Group`, or use `TextInput` with
  `type="date"` / `type="time"`.
- **Badge** text is upper-case in English, Spanish and Portuguese by default. Pass `tt="none"` until
  the theme fixes it.
- **Modal**'s close button is an icon without a label. Add a labelled "Close" `Button` inside the
  modal as well.
- **SegmentedControl** doesn't wrap, so long labels get cut off at large text sizes. Prefer
  `OptionCard`s in a `SimpleGrid` for choices.
- **Button sizes:** keep the default size (48 px tall). Don't pass `size="md"` or smaller: it makes
  touch targets too small. The same goes for the small up/down arrows of `NumberInput`: offer
  `Button`s for "−" and "+" next to it when people will change the number often.
- **Extra-large text, especially in Portuguese and Spanish:** button labels don't wrap and
  `AppTile` text can overflow in two columns. Keep button labels to a few words, and switch grids to
  one column when `useSettings().textSize === 'xlarge'`.
- **NumberInput** shows a negative number as "2-" in Hebrew. Pass `dir="ltr"` to it.
- **High contrast:** `Alert` keeps its tinted background and `Skeleton` is hard to see. Don't rely on
  them alone to carry meaning; the text must say it.
- **Styling:** use kit props first (`variant`, `color`, `size`, spacing props like `p`, `mt`, `gap`).
  A small `style` or `styles` tweak inside your own component is acceptable when a prop can't do it.
  Don't add CSS files, global styles or hard-coded colours.
- **Hebrew relative time:** `format.relative` shows "לפני שעה (1)" for one or two hours or minutes.

## Real money

Out of scope for the hackathon: no payments, balances or charges. A wallet app may show demo
numbers only.
