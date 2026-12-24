import { useAppT, type AppRecord } from '@zikim/sdk';
import {
  Badge,
  Box,
  Button,
  Group,
  Image,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UserText,
} from '@zikim/ui';
import type { ListingData, ResolvedCategory, ResolvedDeal } from '../data';
import { cleanPhoneForHref, findCategory, formatListingPrice, listingFacts } from '../logic';

type ListingDetailModalProps = {
  record: AppRecord<ListingData> | null;
  categories: readonly ResolvedCategory[];
  deals: readonly ResolvedDeal[];
  isSaved: boolean;
  onClose: () => void;
  onEdit: (record: AppRecord<ListingData>) => void;
  onToggleSave: (record: AppRecord<ListingData>) => void;
  onReport: (record: AppRecord<ListingData>) => void;
};

export function ListingDetailModal({
  record,
  categories,
  deals,
  isSaved,
  onClose,
  onEdit,
  onToggleSave,
  onReport,
}: ListingDetailModalProps) {
  const { t } = useAppT();

  if (!record) return null;

  const item = record.data;
  const cat = findCategory(categories, item.catId);
  const priceText = formatListingPrice(item, deals, t('currency'));
  const facts = listingFacts(item, categories);
  const telHref = cleanPhoneForHref(item.phone);
  const ownerDisplay = record.ownerName || t('detail.formerMember');

  return (
    <Modal opened={record !== null} onClose={onClose} title={cat.name} size="lg">
      <Stack gap="md">
        <Group gap="xs">
          <Badge color={item.type === 'offer' ? 'green' : 'sunset'} variant="light">
            {t(item.type === 'offer' ? 'types.offer' : 'types.seek')}
          </Badge>
          <Badge color="sand" variant="light">
            {t(item.kind === 'service' ? 'kinds.service' : 'kinds.item')}
          </Badge>
        </Group>

        {item.photos.length > 0 ? (
          <SimpleGrid cols={{ base: 1, sm: item.photos.length > 1 ? 2 : 1 }} spacing="sm">
            {item.photos.map((photo, idx) => (
              <Image key={idx} src={photo} alt={item.title} radius="md" h={220} fit="cover" />
            ))}
          </SimpleGrid>
        ) : (
          <Box
            style={{
              height: 160,
              borderRadius: 'var(--mantine-radius-lg)',
              background:
                item.kind === 'service'
                  ? 'linear-gradient(145deg, var(--mantine-color-zikim-0), var(--mantine-color-zikim-1))'
                  : 'linear-gradient(145deg, var(--mantine-color-sand-1), var(--mantine-color-sand-2))',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Text span aria-hidden="true" style={{ fontSize: '4rem', lineHeight: 1 }}>
              {cat.icon}
            </Text>
          </Box>
        )}

        <Title order={2}>
          <UserText>{item.title}</UserText>
        </Title>

        <Text fw={700} size="lg" c="zikim.8">
          {priceText}
        </Text>

        {item.desc ? (
          <Text>
            <UserText>{item.desc}</UserText>
          </Text>
        ) : null}

        {facts.length > 0 ? (
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
            {facts.map((f) => (
              <Paper key={f.label} p="sm" bg="sand.0" radius="md">
                <Text size="xs" c="dimmed">
                  {f.label}
                </Text>
                <Text fw={500}>
                  <UserText>{f.value}</UserText>
                </Text>
              </Paper>
            ))}
          </SimpleGrid>
        ) : null}

        <Text size="sm" c="dimmed">
          {t('detail.postedBy', { name: ownerDisplay })}{' '}
          <Text span dir="ltr" fw={600} c="dark">
            {item.phone}
          </Text>
        </Text>

        {record.isMine ? (
          <Button fullWidth onClick={() => onEdit(record)}>
            {t('detail.edit')}
          </Button>
        ) : (
          <Stack gap="xs">
            <Group grow>
              <Button component="a" href={`tel:${telHref}`}>
                {t('detail.call')}
              </Button>
              <Button component="a" variant="light" href={`sms:${telHref}`}>
                {t('detail.message')}
              </Button>
            </Group>
            <Group justify="space-between">
              <Button variant="subtle" onClick={() => onToggleSave(record)}>
                {t(isSaved ? 'detail.saved' : 'detail.save')}
              </Button>
              <Button variant="subtle" color="red" onClick={() => onReport(record)}>
                {t('detail.report')}
              </Button>
            </Group>
          </Stack>
        )}
      </Stack>
    </Modal>
  );
}
