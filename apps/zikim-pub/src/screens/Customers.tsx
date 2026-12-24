import { useState, type FormEvent } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Modal,
  Section,
  Stack,
  StateMessage,
  Switch,
  Text,
  TextInput,
} from '@zikim/ui';
import type { CustomerSource } from '../customerSource';
import type { Customer } from '../logic';
import {
  HubListClosed,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  SaveFailed,
  useCustomerLabel,
  useSaving,
} from '../parts';
import type { StatementSync } from '../statements';
import { CustomerCard } from './CustomerCard';

export function Customers({ source, sync }: { source: CustomerSource; sync: StatementSync }) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const nameOf = useCustomerLabel();
  const { status, customers } = source;
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  /** 'new', the person being changed, or null when the form is closed. */
  const [editing, setEditing] = useState<Customer | 'new' | null>(null);

  const open = customers.find((c) => c.id === openId);
  const wanted = search.trim().toLocaleLowerCase();
  const shown = customers
    .filter((c) => c.name.toLocaleLowerCase().includes(wanted))
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  return (
    <>
      {status === 'error' ? (
        <LoadFailed onRetry={source.reload} />
      ) : status === 'loading' && customers.length === 0 ? (
        <LoadingRows />
      ) : open ? (
        <CustomerCard
          key={open.id}
          customer={open}
          customers={customers}
          sync={sync}
          onBack={() => setOpenId(null)}
          onEdit={open.canBeCharged ? undefined : () => setEditing(open)}
          onOpen={setOpenId}
        />
      ) : customers.length === 0 ? (
        <>
          {source.hubListClosed && <HubListClosed />}
          <StateMessage
            icon="👥"
            title={t('customers.empty')}
            message={t('customers.emptyHint')}
            action={{ label: t('customers.add'), onClick: () => setEditing('new') }}
          />
        </>
      ) : (
        <Section title={t('customers.title')} description={t('customers.about')} icon="👥">
          <TextInput
            label={t('customers.search')}
            type="search"
            dir="auto"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
          <Button variant="default" onClick={() => setEditing('new')}>
            {t('customers.add')}
          </Button>
          {source.hubListClosed && <HubListClosed />}
          {source.full && <ListIsFull />}
          {shown.length === 0 && <Text role="status">{t('customers.noMatch')}</Text>}
          <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
            {shown.map((customer) => (
              <li key={customer.id}>
                {/* The whole row opens the customer. */}
                <Button
                  variant="default"
                  fullWidth
                  h="auto"
                  py="sm"
                  px="md"
                  styles={{ label: { whiteSpace: 'normal', flex: 1, textAlign: 'start' } }}
                  aria-label={t('customers.openOf', { name: nameOf(customer) })}
                  onClick={() => setOpenId(customer.id)}
                >
                  <Group justify="space-between" gap="xs" w="100%">
                    <CustomerName customer={customer} />
                    <Text span c="zikim.8" fw={600}>
                      {t('customers.open')}
                    </Text>
                  </Group>
                </Button>
              </li>
            ))}
          </Stack>
        </Section>
      )}
      <Modal
        opened={editing !== null}
        onClose={() => setEditing(null)}
        title={t(editing === 'new' ? 'customers.add' : 'customers.editTitle')}
      >
        {editing && (
          <CustomerForm
            customer={editing === 'new' ? null : editing}
            source={source}
            onDone={() => setEditing(null)}
          />
        )}
      </Modal>
    </>
  );
}

export function CustomerName({
  customer,
}: {
  customer: Pick<Customer, 'id' | 'name' | 'child' | 'emoji' | 'code'>;
}) {
  const { t } = useAppT();
  return (
    <Group gap="md" wrap="nowrap" miw={0} style={{ flex: '1 1 10rem' }}>
      <Avatar name={customer.name} seed={customer.id} emoji={customer.emoji} />
      <Stack gap={2} miw={0} align="flex-start" style={{ overflowWrap: 'anywhere' }}>
        <Text fw={600}>
          <bdi>{customer.name}</bdi>
        </Text>
        {customer.code && (
          <Text c="dimmed" fz="sm">
            {t('customers.code', { code: customer.code })}
          </Text>
        )}
        {customer.child && (
          <Badge variant="light" color="sunset">
            {t('customers.child')}
          </Badge>
        )}
      </Stack>
    </Group>
  );
}

function CustomerForm({
  customer,
  source,
  onDone,
}: {
  customer: Customer | null;
  source: CustomerSource;
  onDone: () => void;
}) {
  const { t } = useAppT();
  const { busy, failed, run } = useSaving();
  const [name, setName] = useState(customer?.name ?? '');
  const [child, setChild] = useState(customer?.child ?? false);
  const [checked, setChecked] = useState(false);

  const cleanName = name.trim();
  // Two people with the same name couldn't be told apart when selling.
  const taken = source.customers.some((c) => c.id !== customer?.id && c.name === cleanName);
  const problem = !cleanName ? 'customers.nameMissing' : taken ? 'customers.nameTaken' : null;

  async function save(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (problem) return;
    if (await run(() => source.save(customer?.id ?? null, { name: cleanName, child }))) onDone();
  }

  return (
    <form onSubmit={(e) => void save(e)} noValidate>
      <Stack gap="lg">
        <Alert color="blue" variant="light">
          <Text>{t('customers.privacy')}</Text>
        </Alert>
        <TextInput
          label={t('customers.name')}
          value={name}
          maxLength={60}
          dir="auto"
          data-autofocus
          error={checked && problem && t(problem)}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Switch
          label={t('customers.isChild')}
          description={t('customers.isChildHint')}
          checked={child}
          onChange={(e) => setChild(e.currentTarget.checked)}
        />
        {failed && <SaveFailed />}
        <Button type="submit" loading={busy}>
          {t('customers.save')}
        </Button>
      </Stack>
    </form>
  );
}
