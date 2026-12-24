# What the SDK doesn't have yet, and how to plan around it

The SDK covers the app frame, language, settings, translations, formatting, the signed-in person
and saving data. A few services come next. Build so that adopting them later changes as little as
possible, and read `packages/sdk/CHANGELOG.md` whenever you update the repo: each new version
explains how to move from the stand-ins below.

## The current user: available since SDK 0.2.0

Use `useCurrentUser()` (see `packages/sdk/CATALOG.md`). It returns the signed-in person's ID,
display name, avatar, roles and whether they administer your app, or `null` when sign-in is off
(tests, the public showcase). Handle `null` by showing a neutral "guest" view. There is never an
email or phone number: don't ask people for them. If your app's admins need to call someone, use
`usePhoneNumbers()` (SDK 0.11.0): people can add an optional number in their hub profile.

## Saving and sharing data: available since SDK 0.3.0

Use `useCollection(name)` to add, change and remove records, and `useRecords(name)` to show them
(see `packages/sdk/CATALOG.md`). No SQL, no setup, and the access rules are built in: records are
readable by all members unless added as `private`, and only their owner or your app's admins can
change them. If only your app's admins should add records (prices, purchases, results), start the
collection's name with `admin-`: hiding the button isn't enough. Don't connect to any other database or API, and don't store contact details or secrets
in records.

### Loading data without lint errors

For records, `useRecords` handles the loading/error state, late results and retry; you still
add the 300 ms delay before showing a skeleton. For anything else you load
asynchronously, use this pattern.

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
- **Missing components:** no Chip, Menu, toast notification, Accordion, date picker or image
  picker. Build simple versions from `Button`, `Badge`, `Card` and `Group`, or use `TextInput` with
  `type="date"` / `type="time"`.
- **SegmentedControl** moves options that don't fit to the next row. With more than three or four
  choices, or long labels, `OptionCard`s in a `SimpleGrid` are easier to read.
- **Button sizes:** keep the default size (48 px tall). Don't pass `size="md"` or smaller: it makes
  touch targets too small. The same goes for the small up/down arrows of `NumberInput`: offer
  `Button`s for "−" and "+" next to it when people will change the number often.
- **Extra-large text, especially in Portuguese and Spanish:** long words in an
  `AppTile` get split in two columns. Where that reads badly, switch the grid to one column when
  `useSettings().textSize === 'xlarge'`.
- **High contrast:** an `Alert`'s colour shows only as a thick edge. Don't rely on colour to carry
  meaning; the text must say it.
- **Styling:** use kit props first (`variant`, `color`, `size`, spacing props like `p`, `mt`, `gap`).
  A small `style` or `styles` tweak inside your own component is acceptable when a prop can't do it.
  Don't add CSS files, global styles or hard-coded colours.

## Real money

No payments, cards or balances: the app never moves money. A wallet app may show demo numbers only.
If something in your app costs money, collect who agreed to pay and let the organizer charge them
outside the app: see `charging.md`.
