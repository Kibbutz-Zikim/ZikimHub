import { useAppT, type AppRecord } from '@zikim/sdk';
import { Badge, Box, Card, Image, Stack, Text, UserText } from '@zikim/ui';
import type { ListingData, ResolvedCategory, ResolvedDeal } from '../data';
import { findCategory, formatListingPrice, listingFacts } from '../logic';

type ListingCardProps = {
  record: AppRecord<ListingData>;
  categories: readonly ResolvedCategory[];
  deals: readonly ResolvedDeal[];
  onOpen: (record: AppRecord<ListingData>) => void;
};

export function ListingCard({ record, categories, deals, onOpen }: ListingCardProps) {
  const { t } = useAppT();
  const item = record.data;
  const cat = findCategory(categories, item.catId);
  const facts = listingFacts(item, categories);
  const firstFact = facts[0];
  const subtitle = firstFact ? firstFact.value : cat.name;
  const priceText = formatListingPrice(item, deals, t('currency'));
  const hasPhoto = item.photos.length > 0;

  return (
    <Card
      component="button"
      type="button"
      onClick={() => onOpen(record)}
      p={0}
      radius="lg"
      shadow="sm"
      style={{
        textAlign: 'start',
        cursor: 'pointer',
        overflow: 'hidden',
        border: 'none',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
      }}
    >
      <Box
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '1.25',
          background:
            item.kind === 'service'
              ? 'linear-gradient(145deg, var(--mantine-color-zikim-0), var(--mantine-color-zikim-1))'
              : 'linear-gradient(145deg, var(--mantine-color-sand-1), var(--mantine-color-sand-2))',
          display: 'grid',
          placeItems: 'center',
          overflow: 'hidden',
        }}
      >
        {hasPhoto ? (
          <Image src={item.photos[0]} alt="" w="100%" h="100%" fit="cover" />
        ) : (
          <Text span aria-hidden="true" style={{ fontSize: '3rem', lineHeight: 1 }}>
            {cat.icon}
          </Text>
        )}
        <Badge
          variant="white"
          color="dark"
          style={{ position: 'absolute', top: 10, insetInlineStart: 10 }}
        >
          {t(item.kind === 'service' ? 'kinds.service' : 'kinds.item')}
        </Badge>
      </Box>

      <Stack gap={4} p="sm" style={{ flex: 1 }}>
        <Text fw={600} lineClamp={2}>
          <UserText>{item.title}</UserText>
        </Text>
        <Text size="sm" c="dimmed" lineClamp={1}>
          <UserText>{subtitle}</UserText>
        </Text>
        <Text fw={600} c="zikim.8" mt="auto" pt={4}>
          {priceText}
        </Text>
      </Stack>
    </Card>
  );
}
