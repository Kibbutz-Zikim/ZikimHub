import { useState } from 'react';
import { useAppT } from '@zikim/sdk';
import { Button, Divider, Group, IconBubble, Modal, Stack, Text, TextInput } from '@zikim/ui';
import type { ItemKind, ListingType, ResolvedCategory, ResolvedDeal } from '../data';
import { findCategory, findDeal, type BoardFilter } from '../logic';

type SearchDrawerProps = {
  opened: boolean;
  mode: ListingType;
  filter: BoardFilter;
  categories: readonly ResolvedCategory[];
  deals: readonly ResolvedDeal[];
  matchCount: number;
  onChangeFilter: (next: BoardFilter) => void;
  onClear: () => void;
  onShowResults: () => void;
  onClose: () => void;
};

export function SearchDrawer({
  opened,
  mode,
  filter,
  categories,
  deals,
  matchCount,
  onChangeFilter,
  onClear,
  onShowResults,
  onClose,
}: SearchDrawerProps) {
  const { t } = useAppT();
  const [drillCatId, setDrillCatId] = useState<string | null>(null);

  const handleClose = () => {
    setDrillCatId(null);
    onClose();
  };

  const handleKind = (kind: '' | ItemKind) => {
    setDrillCatId(null);
    onChangeFilter({ ...filter, kind, catId: '', dealId: '', customFields: {} });
  };

  const handlePickCategory = (cat: ResolvedCategory) => {
    const nextFilter: BoardFilter = {
      ...filter,
      catId: cat.catId,
      dealId: '',
      customFields: {},
    };
    onChangeFilter(nextFilter);
    if (cat.deals.length > 1) {
      setDrillCatId(cat.catId);
    } else {
      setDrillCatId(null);
      onShowResults();
    }
  };

  const handlePickDeal = (dealId: string) => {
    if (!drillCatId) return;
    onChangeFilter({ ...filter, catId: drillCatId, dealId, customFields: {} });
    setDrillCatId(null);
    onShowResults();
  };

  const visibleCategories = categories.filter(
    (c) => !filter.kind || c.kind === 'both' || c.kind === filter.kind,
  );
  const drilledCategory = drillCatId ? findCategory(categories, drillCatId) : null;

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={t(mode === 'offer' ? 'search.buyingPrompt' : 'search.sellingPrompt')}
      size="md"
    >
      <Stack gap="md">
        <TextInput
          value={filter.q}
          onChange={(e) => onChangeFilter({ ...filter, q: e.currentTarget.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              setDrillCatId(null);
              onShowResults();
            }
          }}
          placeholder={t('search.placeholder')}
          aria-label={t('search.sub')}
        />

        <Group grow gap="xs">
          <Button variant={filter.kind === '' ? 'filled' : 'light'} onClick={() => handleKind('')}>
            {t('search.all')}
          </Button>
          <Button
            variant={filter.kind === 'item' ? 'filled' : 'light'}
            onClick={() => handleKind('item')}
          >
            {t('search.items')}
          </Button>
          <Button
            variant={filter.kind === 'service' ? 'filled' : 'light'}
            onClick={() => handleKind('service')}
          >
            {t('search.services')}
          </Button>
        </Group>

        <Divider />

        {drilledCategory ? (
          <Stack gap="xs">
            <Button
              variant="subtle"
              justify="flex-start"
              onClick={() => {
                setDrillCatId(null);
                onChangeFilter({ ...filter, catId: '', dealId: '', customFields: {} });
              }}
            >
              {t('search.allCategories')}
            </Button>
            <Button variant="light" justify="flex-start" onClick={() => handlePickDeal('')}>
              {t('search.allInCategory', { name: drilledCategory.name })}
            </Button>
            {drilledCategory.deals.map((dealId) => {
              const d = findDeal(deals, dealId);
              return (
                <Button
                  key={dealId}
                  variant="subtle"
                  justify="flex-start"
                  onClick={() => handlePickDeal(dealId)}
                >
                  {d.name}
                </Button>
              );
            })}
          </Stack>
        ) : (
          <Stack gap="xs">
            <Text size="sm" c="dimmed" fw={600}>
              {t('search.categories')}
            </Text>
            {visibleCategories.map((c) => (
              <Button
                key={c.catId}
                variant={filter.catId === c.catId ? 'light' : 'subtle'}
                justify="flex-start"
                onClick={() => handlePickCategory(c)}
                leftSection={
                  <IconBubble color="sand" size="md">
                    {c.icon}
                  </IconBubble>
                }
              >
                {c.name}
              </Button>
            ))}
          </Stack>
        )}

        <Divider />

        <Group justify="space-between">
          <Button
            variant="subtle"
            onClick={() => {
              setDrillCatId(null);
              onClear();
            }}
          >
            {t('search.clearAll')}
          </Button>
          <Button
            onClick={() => {
              setDrillCatId(null);
              onShowResults();
            }}
          >
            {t('search.showResults', { count: matchCount })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
