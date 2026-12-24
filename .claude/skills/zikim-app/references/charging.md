# When something in your app costs money

Read this if people can sign up for, order or buy something. **The app never charges anyone.** Members
have a charge number in the kibbutz's own account system. Your app collects who agreed to pay how
much, and the organizer charges those numbers outside the app (ADR 0018). Needs SDK 0.8.0.

## Three separate things

| In code                 | Meaning                                                            | Who sets it |
| ----------------------- | ------------------------------------------------------------------ | ----------- |
| `me?.canBeCharged`      | This person agreed to be charged this way                          | A hub admin |
| `me?.isAppAdmin`        | Manages your app, so they can read its `private` records           | A hub admin |
| `me?.seesChargeNumbers` | May see charge numbers. The pub's admin may; the library's may not | A hub admin |

An organizer needs both of the last two. Handle an admin who has only one of them.

## Rules

1. **Never ask people for their number, and never save one in a record.** Other people could read it.
   Look numbers up with `useChargeNumbers()` at the moment you show the list.
2. **Ask before anyone commits:** what it is, how much, and that it goes to their kibbutz account.
   The button says what happens ("Yes, charge me ₪40"), and there is a way to cancel.
3. **Save the agreement as a `private` record**, so only that person and your app's admins see it.
4. **Don't trust the amount in the record.** People can change or remove their own records. Work out what they owe
   from the event's price, which only the organizer can change.
5. **Decide what happens without charge approval.** Don't just hide the button: say why, and what they
   can do instead, such as paying in cash.

## Signing up

```tsx
const me = useCurrentUser();
const agreements = useCollection<Agreement>('agreements'); // type Agreement = { eventId: string }

// In the confirmation Modal, after the person presses "Yes, charge me ₪40":
await agreements.add({ eventId: event.id }, { visibility: 'private' });

// Without approval:
{
  !me?.canBeCharged && <Alert color="blue">{t('payCash')}</Alert>;
}
```

## The organizer's list

```tsx
const { records, status } = useRecords<Agreement>('agreements', { where: { eventId }, limit: 500 });
const charges = useChargeNumbers(records.map((r) => r.ownerId ?? ''));

if (charges.status === 'notAllowed') return <Text>{t('askForPermission')}</Text>;
// Each row: r.ownerName, the event's price, charges.numbers[r.ownerId ?? ''] ?? t('noNumber')
```

- A missing number means their approval ended after they signed up. Show the row and say so.
- Two people with the same number are normal: a household can share one.
- Numbers are text. `012` and `12` differ, so don't turn them into a `number`.

## Trying it

With a test account, `canBeCharged` and the permissions are off until a hub admin turns them on. Use
**made-up numbers only**. In tests, set the fields on the fake `UserContext` user:

```tsx
<UserContext.Provider value={{ ...TESTER, canBeCharged: true, seesChargeNumbers: true }}>
```
