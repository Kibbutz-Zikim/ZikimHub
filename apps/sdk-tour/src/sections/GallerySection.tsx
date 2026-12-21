import { useState, type ReactNode } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import {
  Alert,
  AppTile,
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  Group,
  IconBubble,
  List,
  Loader,
  Modal,
  NumberInput,
  OptionCard,
  Paper,
  Radio,
  SegmentedControl,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  StateMessage,
  Switch,
  Table,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@zikim/ui';
import { Demo } from '../parts';

const TABS = ['actions', 'inputs', 'choices', 'display', 'feedback', 'kit'] as const;
type Tab = (typeof TABS)[number];
const FRUITS = ['apple', 'banana', 'cherry'] as const;
const FRUIT_EMOJI = { apple: '🍎', banana: '🍌', cherry: '🍒' } as const;

const CODE: Record<Tab, string> = {
  actions: `import { Button } from '@zikim/ui';

// the one main action
<Button onClick={save}>{t('save')}</Button>
// secondary
<Button variant="light">{t('more')}</Button>
<Button variant="default">{t('cancel')}</Button>
// quietest
<Button variant="subtle">{t('skip')}</Button>
// can't be tapped twice
<Button loading={busy} onClick={run}>{t('run')}</Button>
<Button disabled>{t('later')}</Button>
// Keep the default size (48 px). Never icon-only.`,
  inputs: `<TextInput label={t('name')} description={t('nameHint')} />
// says how to fix it
<TextInput label={t('name')} error={t('nameError')} />
<Textarea label={t('note')} autosize minRows={2} />
<NumberInput label={t('howMany')} min={0} max={10} />
<Select label={t('fruit')} data={[{ value: 'apple', label: t('apple') }]} />
// until a date picker exists
<TextInput type="date" label={t('day')} />`,
  choices: `<Checkbox label={t('ripe')} checked={ripe} onChange={…} />
<Radio.Group label={t('fruit')} value={fruit} onChange={setFruit}>
  <Stack gap="sm"><Radio value="apple" label={t('apple')} />…</Stack>
</Radio.Group>
<Switch label={t('sound')} checked={on} onChange={…} />
// short labels only
<SegmentedControl data={[…]} />
// preferred
<OptionCard selected={x === 'a'} onClick={() => setX('a')}>…</OptionCard>`,
  display: `// tt="none" until the theme fixes caps
<Badge variant="light" tt="none">{t('new')}</Badge>
// soft shadow, no border needed
<Card>…</Card>
<Paper p="md">…</Paper>
<Divider />
<List><List.Item>…</List.Item></List>
<Table>
  <Table.Thead><Table.Tr><Table.Th>…</Table.Th></Table.Tr></Table.Thead>
  <Table.Tbody>…</Table.Tbody>
</Table>`,
  feedback: `// words, not colour alone
<Alert color="green" title={t('done')}>{t('doneText')}</Alert>
<Group gap="sm"><Loader size="sm" /><Text>{t('loading')}</Text></Group>
<Skeleton height="1.5rem" radius="md" />
<Modal opened={open} onClose={close} title={t('title')}>
  …
  // labelled close
  <Button variant="default" onClick={close}>{t('close')}</Button>
</Modal>`,
  kit: `import { IconBubble, AppTile, OptionCard, Section, StateMessage } from '@zikim/ui';

// sand | sea | sunset; md | lg | xl
<IconBubble color="sea" size="lg">🍋</IconBubble>
<AppTile icon="🍋" label={t('tile')} description={t('tileText')} onClick={…} />
<Section icon="🍋" title={t('group')} description={…}>…</Section>
<StateMessage icon="🧺" title={t('empty')} message={…}
  action={{ label: t('add'), onClick: add }} />`,
};

export function GallerySection() {
  const { t } = useAppT();
  const [tab, setTab] = useState<Tab>('actions');

  return (
    <Demo
      icon="🎨"
      title={t('gallery.title')}
      description={t('gallery.description')}
      code={CODE[tab]}
    >
      <Tabs value={tab} onChange={(v) => v && setTab(v as Tab)} keepMounted={false}>
        <Tabs.List>
          {TABS.map((id) => (
            <Tabs.Tab key={id} value={id}>
              {t(`gallery.tabs.${id}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="actions" pt="lg">
          <Actions />
        </Tabs.Panel>
        <Tabs.Panel value="inputs" pt="lg">
          <Inputs />
        </Tabs.Panel>
        <Tabs.Panel value="choices" pt="lg">
          <Choices />
        </Tabs.Panel>
        <Tabs.Panel value="display" pt="lg">
          <Display />
        </Tabs.Panel>
        <Tabs.Panel value="feedback" pt="lg">
          <Feedback />
        </Tabs.Panel>
        <Tabs.Panel value="kit" pt="lg">
          <Kit />
        </Tabs.Panel>
      </Tabs>
    </Demo>
  );
}

/** A labelled sample inside the gallery. */
function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap="xs">
      <Text fz="sm" c="dimmed">
        {label}
      </Text>
      {children}
    </Stack>
  );
}

function Actions() {
  const { t } = useAppT();
  const [busy, setBusy] = useState(false);
  const [taps, setTaps] = useState(0);

  function run() {
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      setTaps((n) => n + 1);
    }, 1500);
  }

  return (
    <Stack gap="lg">
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="lg">
        <Sample label={t('gallery.actions.filled')}>
          <Button onClick={() => setTaps((n) => n + 1)}>{t('gallery.actions.tapMe')}</Button>
        </Sample>
        <Sample label={t('gallery.actions.light')}>
          <Button variant="light" onClick={() => setTaps((n) => n + 1)}>
            {t('gallery.actions.tapMe')}
          </Button>
        </Sample>
        <Sample label={t('gallery.actions.default')}>
          <Button variant="default" onClick={() => setTaps((n) => n + 1)}>
            {t('gallery.actions.tapMe')}
          </Button>
        </Sample>
        <Sample label={t('gallery.actions.subtle')}>
          <Button variant="subtle" onClick={() => setTaps((n) => n + 1)}>
            {t('gallery.actions.tapMe')}
          </Button>
        </Sample>
        <Sample label={t('gallery.actions.loading')}>
          <Button variant="light" loading={busy} onClick={run}>
            {t('gallery.actions.wait')}
          </Button>
        </Sample>
        <Sample label={t('gallery.actions.disabled')}>
          <Button disabled>{t('gallery.actions.notNow')}</Button>
        </Sample>
        <Sample label={t('gallery.actions.danger')}>
          <Button color="red" variant="light" onClick={() => setTaps(0)}>
            {t('gallery.actions.reset')}
          </Button>
        </Sample>
        <Sample label={t('gallery.actions.fullWidth')}>
          <Button fullWidth variant="default" onClick={() => setTaps((n) => n + 1)}>
            {t('gallery.actions.tapMe')}
          </Button>
        </Sample>
      </SimpleGrid>
      <Text fw={600} aria-live="polite">
        {t('gallery.actions.taps', { count: taps })}
      </Text>
    </Stack>
  );
}

function Inputs() {
  const { t } = useAppT();
  const [word, setWord] = useState('');
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
      <TextInput
        label={t('gallery.inputs.word')}
        description={t('gallery.inputs.wordHint')}
        value={word}
        onChange={(e) => setWord(e.currentTarget.value)}
      />
      <TextInput
        label={t('gallery.inputs.colour')}
        defaultValue="🟪"
        error={t('gallery.inputs.colourError')}
      />
      <TextInput label={t('gallery.inputs.locked')} value="123" disabled readOnly />
      <NumberInput label={t('gallery.inputs.number')} defaultValue={3} min={0} max={10} />
      <Select
        label={t('gallery.inputs.fruit')}
        placeholder={t('gallery.inputs.pick')}
        data={FRUITS.map((f) => ({ value: f, label: `${FRUIT_EMOJI[f]} ${t(`fruit.${f}`)}` }))}
      />
      <TextInput type="date" label={t('gallery.inputs.day')} />
      <TextInput type="time" label={t('gallery.inputs.hour')} />
      <Textarea
        label={t('gallery.inputs.note')}
        description={t('gallery.inputs.optional')}
        autosize
        minRows={2}
      />
    </SimpleGrid>
  );
}

function Choices() {
  const { t } = useAppT();
  const [ripe, setRipe] = useState(true);
  const [fruit, setFruit] = useState<string>('apple');
  const [sound, setSound] = useState(false);
  const [seg, setSeg] = useState('one');
  const [card, setCard] = useState<string>('banana');

  return (
    <Stack gap="xl">
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
        <Stack gap="md">
          <Checkbox
            label={t('gallery.choices.ripe')}
            checked={ripe}
            onChange={(e) => setRipe(e.currentTarget.checked)}
          />
          <Switch
            label={t('gallery.choices.sound')}
            checked={sound}
            onChange={(e) => setSound(e.currentTarget.checked)}
          />
        </Stack>
        <Radio.Group label={t('gallery.choices.fruit')} value={fruit} onChange={setFruit}>
          <Stack gap="sm" mt="xs">
            {FRUITS.map((f) => (
              <Radio key={f} value={f} label={`${FRUIT_EMOJI[f]} ${t(`fruit.${f}`)}`} />
            ))}
          </Stack>
        </Radio.Group>
      </SimpleGrid>
      <Sample label={t('gallery.choices.segmented')}>
        <SegmentedControl
          value={seg}
          onChange={setSeg}
          data={['one', 'two', 'three'].map((v) => ({
            value: v,
            label: t(`gallery.choices.${v}`),
          }))}
        />
      </Sample>
      <Sample label={t('gallery.choices.cards')}>
        <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
          {FRUITS.map((f) => (
            <OptionCard key={f} selected={card === f} onClick={() => setCard(f)}>
              <Stack gap={4} align="center">
                <Text fz="xl" aria-hidden>
                  {FRUIT_EMOJI[f]}
                </Text>
                <Text fw={600}>{t(`fruit.${f}`)}</Text>
              </Stack>
            </OptionCard>
          ))}
        </SimpleGrid>
      </Sample>
    </Stack>
  );
}

function Display() {
  const { t } = useAppT();
  const format = useFormat();
  const counts = { apple: 12, banana: 7, cherry: 240 } as const;
  return (
    <Stack gap="xl">
      <Sample label={t('gallery.display.badges')}>
        <Group gap="sm">
          <Badge tt="none">{t('gallery.display.filled')}</Badge>
          <Badge variant="light" tt="none">
            {t('gallery.display.light')}
          </Badge>
          <Badge variant="outline" tt="none">
            {t('gallery.display.outline')}
          </Badge>
          <Badge variant="dot" tt="none">
            {t('gallery.display.dot')}
          </Badge>
          <Badge color="sunset" variant="light" tt="none">
            {t('gallery.display.accent')}
          </Badge>
        </Group>
      </Sample>
      <Sample label={t('gallery.display.text')}>
        <Stack gap={4}>
          <Title order={3}>{t('gallery.display.heading')}</Title>
          <Text>{t('gallery.display.body')}</Text>
          <Text c="dimmed" fz="sm">
            {t('gallery.display.secondary')}
          </Text>
        </Stack>
      </Sample>
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
        <Card>
          <Text fw={600}>{t('gallery.display.card')}</Text>
          <Text c="dimmed" fz="sm">
            {t('gallery.display.cardText')}
          </Text>
        </Card>
        <Paper p="md" bg="sand.1" shadow="none">
          <Text fw={600}>{t('gallery.display.paper')}</Text>
          <Text c="dimmed" fz="sm">
            {t('gallery.display.paperText')}
          </Text>
        </Paper>
      </SimpleGrid>
      <Divider />
      <Sample label={t('gallery.display.list')}>
        <List spacing="xs">
          <List.Item>{t('gallery.display.item', { n: format.number(1) })}</List.Item>
          <List.Item>{t('gallery.display.item', { n: format.number(2) })}</List.Item>
          <List.Item>{t('gallery.display.item', { n: format.number(3) })}</List.Item>
        </List>
      </Sample>
      <Sample label={t('gallery.display.table')}>
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('gallery.display.fruitCol')}</Table.Th>
              <Table.Th>{t('gallery.display.countCol')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {FRUITS.map((f) => (
              <Table.Tr key={f}>
                <Table.Td>
                  {FRUIT_EMOJI[f]} {t(`fruit.${f}`)}
                </Table.Td>
                <Table.Td>{format.number(counts[f])}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Sample>
    </Stack>
  );
}

function Feedback() {
  const { t } = useAppT();
  const [open, setOpen] = useState(false);
  return (
    <Stack gap="xl">
      <Stack gap="sm">
        <Alert color="blue" title={`ℹ️ ${t('gallery.feedback.infoTitle')}`}>
          {t('gallery.feedback.infoText')}
        </Alert>
        <Alert color="green" title={`✅ ${t('gallery.feedback.successTitle')}`}>
          {t('gallery.feedback.successText')}
        </Alert>
        <Alert color="yellow" title={`⚠️ ${t('gallery.feedback.warningTitle')}`}>
          {t('gallery.feedback.warningText')}
        </Alert>
        <Alert color="red" title={`⛔ ${t('gallery.feedback.errorTitle')}`}>
          {t('gallery.feedback.errorText')}
        </Alert>
      </Stack>
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="lg">
        <Sample label={t('gallery.feedback.loader')}>
          <Group gap="sm">
            <Loader size="sm" />
            <Text>{t('gallery.feedback.loading')}</Text>
          </Group>
        </Sample>
        <Sample label={t('gallery.feedback.skeleton')}>
          <Stack gap="xs" aria-hidden>
            <Skeleton height="1.25rem" radius="md" />
            <Skeleton height="1.25rem" width="70%" radius="md" />
          </Stack>
        </Sample>
      </SimpleGrid>
      <Sample label={t('gallery.feedback.modal')}>
        <Group>
          <Button variant="light" onClick={() => setOpen(true)}>
            {t('gallery.feedback.openModal')}
          </Button>
        </Group>
      </Sample>
      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        title={t('gallery.feedback.modalTitle')}
        closeButtonProps={{ 'aria-label': t('common.close') }}
      >
        <Stack gap="lg">
          <Text>{t('gallery.feedback.modalText')}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setOpen(false)}>
              {t('common.close')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

function Kit() {
  const { t } = useAppT();
  const [taps, setTaps] = useState(0);
  return (
    <Stack gap="xl">
      <Sample label={t('gallery.kit.bubbles')}>
        <Group gap="md" align="center">
          <IconBubble color="sand" size="md">
            🍋
          </IconBubble>
          <IconBubble color="sea" size="lg">
            🌊
          </IconBubble>
          <IconBubble color="sunset" size="xl">
            🌅
          </IconBubble>
        </Group>
      </Sample>
      <Sample label={t('gallery.kit.tile')}>
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
          <AppTile
            icon="🍋"
            label={t('gallery.kit.tileLabel')}
            description={t('gallery.kit.tileTaps', { count: taps })}
            onClick={() => setTaps((n) => n + 1)}
          />
        </SimpleGrid>
      </Sample>
      <Sample label={t('gallery.kit.state')}>
        <Paper bg="sand.0" shadow="none">
          <StateMessage
            icon="🧺"
            title={t('gallery.kit.stateTitle')}
            message={t('gallery.kit.stateText')}
            action={{ label: t('gallery.kit.stateAction'), onClick: () => setTaps((n) => n + 1) }}
          />
        </Paper>
      </Sample>
      <Text c="dimmed" fz="sm">
        {t('gallery.kit.elsewhere')}
      </Text>
    </Stack>
  );
}
