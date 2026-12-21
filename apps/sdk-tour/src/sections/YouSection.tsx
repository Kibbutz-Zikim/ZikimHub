import { useAppT, useCurrentUser, type CurrentUser } from '@zikim/sdk';
import { Badge, Group, IconBubble, Image, Paper, SimpleGrid, Stack, Text, Title } from '@zikim/ui';
import { CodeSample, Demo, Fact } from '../parts';

const ME_CODE = `import { useCurrentUser } from '@zikim/sdk';

const me = useCurrentUser();
// null when sign-in is off (tests, the public showcase)
me?.displayName;  // show it with dir="auto"
me?.avatarUrl;    // a picture, or null
me?.roles;        // ['member'] or ['child']
me?.isAppAdmin;   // your app's admins and the hub's admins
// never an email or a phone number`;

const GUEST_CODE = `const me = useCurrentUser();
return me ? (
  <Text dir="auto">{t('hello', { name: me.displayName })}</Text>
) : (
  <Text>{t('helloGuest')}</Text>
);

// Admin-only tools: hide them, the database checks too
{me?.isAppAdmin && <AdminTools />}`;

/** Shown in place of a real person when nobody is signed in. A made-up name, never a real one. */
const SAMPLE: CurrentUser = {
  id: 'sample',
  displayName: '',
  avatarUrl: null,
  avatarEmoji: null,
  roles: ['member'],
  isAppAdmin: false,
};

export function YouSection() {
  const { t } = useAppT();
  const me = useCurrentUser();

  return (
    <Stack gap="xl">
      <Demo icon="🙋" title={t('you.me.title')} description={t('you.me.description')}>
        {me ? <SignedIn me={me} /> : <NobodyHere />}
        <Stack gap="xs">
          <Text fw={600} fz="sm" c="dimmed">
            {t('you.me.value')}
          </Text>
          <Paper
            component="pre"
            dir="ltr"
            lang="en"
            p="md"
            m={0}
            bg="sand.1"
            shadow="none"
            ff="monospace"
            fz="sm"
            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {JSON.stringify(me, null, 2)}
          </Paper>
        </Stack>
        <CodeSample code={ME_CODE} />
      </Demo>

      <Demo
        icon="👋"
        title={t('you.guest.title')}
        description={t('you.guest.description')}
        code={GUEST_CODE}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <Greeting
            label={me ? t('you.guest.signedInLabel') : t('you.guest.exampleLabel')}
            me={me ?? { ...SAMPLE, displayName: t('you.guest.sampleName') }}
          />
          <Greeting label={t('you.guest.guestLabel')} me={null} />
        </SimpleGrid>
      </Demo>
    </Stack>
  );
}

function SignedIn({ me }: { me: CurrentUser }) {
  const { t } = useAppT();
  return (
    <Stack gap="lg">
      <Group gap="md" wrap="wrap">
        <Avatar me={me} />
        <Stack gap={2} style={{ flex: '1 1 10rem', minWidth: 0 }}>
          <Text fz="sm" c="dimmed">
            {t('you.me.signedIn')}
          </Text>
          <Title order={3} fz="xl" dir="auto">
            {me.displayName}
          </Title>
        </Stack>
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
        <Fact label={t('you.me.roles')}>
          <Group gap="xs">
            {me.roles.map((role) => (
              <Badge key={role} variant="light" tt="none">
                {t(`app.roles.${role}`)}
              </Badge>
            ))}
          </Group>
        </Fact>
        <Fact label={t('you.me.admin')}>
          <Badge variant="light" color={me.isAppAdmin ? 'green' : 'gray'} tt="none">
            {me.isAppAdmin ? `✅ ${t('you.me.adminYes')}` : t('you.me.adminNo')}
          </Badge>
        </Fact>
        <Fact label={t('you.me.avatar')}>
          <Text fw={400}>{me.avatarUrl ? t('you.me.hasAvatar') : t('you.me.noAvatar')}</Text>
        </Fact>
        <Fact label={t('you.me.id')}>
          <Text
            component="span"
            ff="monospace"
            fz="sm"
            dir="ltr"
            style={{ overflowWrap: 'anywhere' }}
          >
            {me.id}
          </Text>
        </Fact>
      </SimpleGrid>
    </Stack>
  );
}

function NobodyHere() {
  const { t } = useAppT();
  return (
    <Group gap="md" wrap="wrap" align="flex-start">
      <IconBubble size="lg" color="sand">
        🚪
      </IconBubble>
      <Stack gap={4} style={{ flex: '1 1 10rem', minWidth: 0 }}>
        <Text fw={600}>{t('you.me.nobodyTitle')}</Text>
        <Text c="dimmed">{t('you.me.nobodyText')}</Text>
      </Stack>
    </Group>
  );
}

/** The kit has no Avatar yet: a picture when there is one, otherwise the first letter. */
function Avatar({ me }: { me: CurrentUser }) {
  const { t } = useAppT();
  if (me.avatarUrl) {
    return (
      <Image
        src={me.avatarUrl}
        alt={t('you.me.avatarAlt', { name: me.displayName })}
        w="4rem"
        h="4rem"
        radius="xl"
        fit="cover"
      />
    );
  }
  return (
    <IconBubble size="xl" color="sea">
      <span aria-hidden dir="auto">
        {Array.from(me.displayName.trim())[0] ?? '🙂'}
      </span>
    </IconBubble>
  );
}

/** What a screen in your app might say, for a signed-in person and for a guest. */
function Greeting({ label, me }: { label: string; me: CurrentUser | null }) {
  const { t } = useAppT();
  return (
    <Paper p="md" bg={me ? 'zikim.0' : 'sand.0'} shadow="none">
      <Stack gap="sm">
        <Text fz="sm" c="dimmed">
          {label}
        </Text>
        <Group gap="md" wrap="wrap" align="flex-start">
          <IconBubble size="md" color={me ? 'sea' : 'sand'}>
            {me ? '😊' : '👋'}
          </IconBubble>
          <Stack gap={4} style={{ flex: '1 1 10rem', minWidth: 0 }}>
            <Text fw={600} dir="auto">
              {me ? t('you.guest.hello', { name: me.displayName }) : t('you.guest.helloGuest')}
            </Text>
            <Text c="dimmed" fz="sm">
              {me
                ? me.isAppAdmin
                  ? t('you.guest.adminText')
                  : t('you.guest.memberText')
                : t('you.guest.guestText')}
            </Text>
          </Stack>
        </Group>
      </Stack>
    </Paper>
  );
}
