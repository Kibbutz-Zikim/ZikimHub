import { useEffect, useMemo, useState } from 'react';
import {
  useAppT,
  useCollection,
  useCurrentUser,
  usePhoneNumbers,
  useRecords,
  type AppRecord,
} from '@zikim/sdk';
import {
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Group,
  Hero,
  IconBubble,
  Page,
  Paper,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  StateMessage,
  Tabs,
  Text,
  Title,
  UserText,
} from '@zikim/ui';
import { AdminDashboard } from './components/AdminDashboard';
import { ListingCard } from './components/ListingCard';
import { ListingDetailModal } from './components/ListingDetailModal';
import { PostFormModal } from './components/PostFormModal';
import { SearchDrawer } from './components/SearchDrawer';
import {
  ALERTS_COLLECTION,
  CATEGORIES_COLLECTION,
  DEALS_COLLECTION,
  DEFAULT_CATEGORY_ID,
  DEFAULT_DEAL_ID,
  LISTINGS_COLLECTION,
  SAVED_COLLECTION,
  type AlertData,
  type CategoryData,
  type DealData,
  type ItemKind,
  type ListingData,
  type ListingType,
  type ResolvedCategory,
  type ResolvedDeal,
  type SavedData,
} from './data';
import {
  emptyBoardFilter,
  fieldsFor,
  filterBoardListings,
  findCategory,
  formatListingPrice,
  resolveCategories,
  resolveDeals,
  type BoardFilter,
} from './logic';

type MainView = 'home' | 'results' | 'alerts' | 'mine' | 'admin';

export default function ZikMarketApp() {
  const { t } = useAppT();
  const me = useCurrentUser();
  const isAdmin = me !== null && me.isAppAdmin;
  const userIds = useMemo(() => (me ? [me.id] : []), [me]);
  const { phones } = usePhoneNumbers(userIds);
  const defaultPhone = me && phones[me.id] ? phones[me.id] : '';

  // Collections
  const listingsCol = useCollection<ListingData>(LISTINGS_COLLECTION);
  const categoriesCol = useCollection<CategoryData>(CATEGORIES_COLLECTION);
  const dealsCol = useCollection<DealData>(DEALS_COLLECTION);
  const alertsCol = useCollection<AlertData>(ALERTS_COLLECTION);
  const savedCol = useCollection<SavedData>(SAVED_COLLECTION);

  // Records
  const listingsState = useRecords<ListingData>(LISTINGS_COLLECTION, { order: 'newest' });
  const categoriesState = useRecords<CategoryData>(CATEGORIES_COLLECTION, { order: 'oldest' });
  const dealsState = useRecords<DealData>(DEALS_COLLECTION, { order: 'oldest' });
  const alertsState = useRecords<AlertData>(ALERTS_COLLECTION, { mine: true });
  const savedState = useRecords<SavedData>(SAVED_COLLECTION, { mine: true });

  // UI state
  const [view, setView] = useState<MainView>('home');
  const [mode, setMode] = useState<ListingType>('offer');
  const [filter, setFilter] = useState<BoardFilter>(emptyBoardFilter());
  const [mineTab, setMineTab] = useState<string>('list');
  const [searchOpen, setSearchOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<AppRecord<ListingData> | null>(null);
  const [postOpen, setPostOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AppRecord<ListingData> | null>(null);
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (listingsState.status !== 'loading') return;
    const timer = setTimeout(() => setShowSkeleton(true), 300);
    return () => clearTimeout(timer);
  }, [listingsState.status]);

  const deals = useMemo(() => resolveDeals(dealsState.records, t), [dealsState.records, t]);
  const categories = useMemo(
    () => resolveCategories(categoriesState.records, deals, t),
    [categoriesState.records, deals, t],
  );

  const activeListings = useMemo(
    () => listingsState.records.filter((r) => r.data.status === 'active'),
    [listingsState.records],
  );
  const modeListings = useMemo(
    () => activeListings.filter((r) => r.data.type === mode),
    [activeListings, mode],
  );
  const filteredListings = useMemo(
    () => filterBoardListings(listingsState.records, mode, filter, categories),
    [listingsState.records, mode, filter, categories],
  );

  const savedIds = useMemo(
    () => new Set(savedState.records.map((r) => r.data.listingId)),
    [savedState.records],
  );

  // Matching listings for user's alerts
  const alertMatches = useMemo(() => {
    if (alertsState.records.length === 0) return [];
    return activeListings.filter((rec) => {
      if (rec.isMine) return false;
      return alertsState.records.some(
        (a) =>
          a.data.catId === rec.data.catId &&
          a.data.type === rec.data.type &&
          rec.createdAt > a.data.lastSeenAt,
      );
    });
  }, [activeListings, alertsState.records]);

  const hasAlert = (catId: string, type: ListingType) =>
    alertsState.records.some((a) => a.data.catId === catId && a.data.type === type);

  const handleToggleAlert = async (catId: string, type: ListingType) => {
    const existing = alertsState.records.find(
      (a) => a.data.catId === catId && a.data.type === type,
    );
    if (existing) {
      await alertsCol.remove(existing.id);
    } else {
      await alertsCol.add(
        { catId, type, lastSeenAt: new Date().toISOString() },
        { visibility: 'private' },
      );
    }
    alertsState.reload();
  };

  const handleMarkAlertsSeen = async () => {
    const now = new Date().toISOString();
    for (const a of alertsState.records) {
      await alertsCol.update(a.id, { ...a.data, lastSeenAt: now });
    }
    alertsState.reload();
  };

  const handleToggleSave = async (record: AppRecord<ListingData>) => {
    const existing = savedState.records.find((r) => r.data.listingId === record.id);
    if (existing) {
      await savedCol.remove(existing.id);
    } else {
      await savedCol.add({ listingId: record.id }, { visibility: 'private' });
    }
    savedState.reload();
  };

  const handleReport = async (record: AppRecord<ListingData>) => {
    await listingsCol.update(record.id, { ...record.data, reported: true });
    listingsState.reload();
    setDetailRecord(null);
  };

  const handleSaveListing = async (data: ListingData, editingId: string | null) => {
    if (editingId) {
      await listingsCol.update(editingId, data);
    } else {
      await listingsCol.add(data, { visibility: 'members' });
    }
    listingsState.reload();
    setEditingRecord(null);
    setView('mine');
    setMineTab('list');
  };

  const handleUpdateListingStatus = async (
    record: AppRecord<ListingData>,
    status: ListingData['status'],
  ) => {
    await listingsCol.update(record.id, { ...record.data, status });
    listingsState.reload();
  };

  const handleDeleteListing = async (record: AppRecord<ListingData>) => {
    await listingsCol.remove(record.id);
    listingsState.reload();
    if (detailRecord && detailRecord.id === record.id) {
      setDetailRecord(null);
    }
  };

  // Ensure default categories/deals are persisted before admin mutates them
  const ensureCategoriesPersisted = async () => {
    if (categoriesState.records.length > 0) return;
    for (const c of categories) {
      await categoriesCol.add(
        {
          catId: c.catId,
          icon: c.icon,
          name: c.name,
          kind: c.kind,
          deals: c.deals,
          fields: c.fields,
        },
        { visibility: 'members' },
      );
    }
    categoriesState.reload();
  };

  const ensureDealsPersisted = async () => {
    if (dealsState.records.length > 0) return;
    for (const d of deals) {
      await dealsCol.add(
        { dealId: d.dealId, name: d.name, hasPrice: d.hasPrice },
        { visibility: 'members' },
      );
    }
    dealsState.reload();
  };

  const handleSaveCategory = async (data: CategoryData, recordId: string | null) => {
    await ensureCategoriesPersisted();
    if (recordId) {
      await categoriesCol.update(recordId, data);
    } else {
      const existing = categoriesState.records.find((r) => r.data.catId === data.catId);
      if (existing) {
        await categoriesCol.update(existing.id, data);
      } else {
        await categoriesCol.add(data, { visibility: 'members' });
      }
    }
    categoriesState.reload();
  };

  const handleDeleteCategory = async (cat: ResolvedCategory) => {
    await ensureCategoriesPersisted();
    for (const rec of listingsState.records) {
      if (rec.data.catId === cat.catId) {
        await listingsCol.update(rec.id, { ...rec.data, catId: DEFAULT_CATEGORY_ID });
      }
    }
    if (cat.recordId) {
      await categoriesCol.remove(cat.recordId);
    }
    listingsState.reload();
    categoriesState.reload();
  };

  const handleSaveDeal = async (data: DealData, recordId: string | null) => {
    await ensureDealsPersisted();
    if (recordId) {
      await dealsCol.update(recordId, data);
    } else {
      const existing = dealsState.records.find((r) => r.data.dealId === data.dealId);
      if (existing) {
        await dealsCol.update(existing.id, data);
      } else {
        await dealsCol.add(data, { visibility: 'members' });
      }
    }
    dealsState.reload();
  };

  const handleDeleteDeal = async (deal: ResolvedDeal) => {
    await ensureDealsPersisted();
    for (const rec of listingsState.records) {
      if (rec.data.dealId === deal.dealId) {
        await listingsCol.update(rec.id, {
          ...rec.data,
          dealId: DEFAULT_DEAL_ID,
          price: null,
        });
      }
    }
    if (deal.recordId) {
      await dealsCol.remove(deal.recordId);
    }
    listingsState.reload();
    dealsState.reload();
  };

  const openNewPost = () => {
    setEditingRecord(null);
    setPostOpen(true);
  };

  const openEditPost = (record: AppRecord<ListingData>) => {
    setDetailRecord(null);
    setEditingRecord(record);
    setPostOpen(true);
  };

  const selectedCategory = filter.catId ? findCategory(categories, filter.catId) : null;
  const customFilterFields = selectedCategory
    ? fieldsFor(selectedCategory, mode).filter((f) => f.type === 'choice' && f.filter)
    : [];

  const myListings = useMemo(
    () => listingsState.records.filter((r) => r.isMine),
    [listingsState.records],
  );
  const mySavedListings = useMemo(
    () => listingsState.records.filter((r) => savedIds.has(r.id) && r.data.status !== 'hidden'),
    [listingsState.records, savedIds],
  );

  const renderSectionRow = (
    title: string,
    items: AppRecord<ListingData>[],
    onSeeAll: () => void,
  ) => {
    if (items.length === 0) return null;
    return (
      <Stack gap="xs">
        <Group justify="space-between">
          <Title order={3}>{title}</Title>
          <Button variant="subtle" onClick={onSeeAll}>
            {t('home.seeAll')}
          </Button>
        </Group>
        <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="md">
          {items.slice(0, 4).map((rec) => (
            <ListingCard
              key={rec.id}
              record={rec}
              categories={categories}
              deals={deals}
              onOpen={setDetailRecord}
            />
          ))}
        </SimpleGrid>
      </Stack>
    );
  };

  return (
    <Page>
      <Stack gap="lg" pb={110}>
        {view === 'home' || view === 'results' ? (
          <>
            <Box>
              <Hero title={t('appTitle')} subtitle={t('appSubtitle')}>
                {isAdmin ? (
                  <Group justify="flex-end" mt="xs">
                    <Button
                      variant="white"
                      color="zikim"
                      radius="xl"
                      size="sm"
                      onClick={() => setView('admin')}
                    >
                      <Text span aria-hidden="true" me={6}>
                        {'🛠️'}
                      </Text>
                      {t('nav.admin')}
                    </Button>
                  </Group>
                ) : null}
              </Hero>
              <Paper
                p="xs"
                radius="xl"
                shadow="md"
                bg="white"
                style={{ marginTop: -28, position: 'relative', zIndex: 2 }}
              >
                <Stack gap={6}>
                  <SimpleGrid
                    cols={2}
                    spacing={6}
                    p={5}
                    style={{
                      background: 'var(--mantine-color-sand-1)',
                      borderRadius: 18,
                    }}
                  >
                    <Box
                      component="button"
                      type="button"
                      aria-pressed={mode === 'offer'}
                      onClick={() => {
                        setMode('offer');
                        setFilter((prev) => ({ ...prev, customFields: {} }));
                      }}
                      style={{
                        border: 'none',
                        borderRadius: 14,
                        padding: '10px 8px',
                        cursor: 'pointer',
                        background:
                          mode === 'offer' ? 'var(--mantine-color-zikim-7)' : 'transparent',
                        color: mode === 'offer' ? '#fff' : 'var(--mantine-color-sand-9)',
                        boxShadow: mode === 'offer' ? 'var(--mantine-shadow-sm)' : 'none',
                        textAlign: 'center',
                      }}
                    >
                      <Text fw={700} size="md" c={mode === 'offer' ? 'white' : 'dark'}>
                        <Text span aria-hidden="true" me={6}>
                          {'🛍️'}
                        </Text>
                        {t('modes.buying')}
                      </Text>
                      <Text
                        size="xs"
                        c={mode === 'offer' ? 'zikim.0' : 'dimmed'}
                        style={{ lineHeight: 1.3 }}
                      >
                        {t('modes.buyingSub')}
                      </Text>
                    </Box>

                    <Box
                      component="button"
                      type="button"
                      aria-pressed={mode === 'seek'}
                      onClick={() => {
                        setMode('seek');
                        setFilter((prev) => ({ ...prev, customFields: {} }));
                      }}
                      style={{
                        border: 'none',
                        borderRadius: 14,
                        padding: '10px 8px',
                        cursor: 'pointer',
                        background:
                          mode === 'seek' ? 'var(--mantine-color-zikim-7)' : 'transparent',
                        color: mode === 'seek' ? '#fff' : 'var(--mantine-color-sand-9)',
                        boxShadow: mode === 'seek' ? 'var(--mantine-shadow-sm)' : 'none',
                        textAlign: 'center',
                      }}
                    >
                      <Text fw={700} size="md" c={mode === 'seek' ? 'white' : 'dark'}>
                        <Text span aria-hidden="true" me={6}>
                          {'🙋'}
                        </Text>
                        {t('modes.selling')}
                      </Text>
                      <Text
                        size="xs"
                        c={mode === 'seek' ? 'zikim.0' : 'dimmed'}
                        style={{ lineHeight: 1.3 }}
                      >
                        {t('modes.sellingSub')}
                      </Text>
                    </Box>
                  </SimpleGrid>

                  <Box
                    component="button"
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      borderRadius: 16,
                      padding: '8px 10px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      textAlign: 'start',
                      width: '100%',
                      minHeight: 56,
                    }}
                  >
                    <IconBubble color="sea" size="md">
                      🔍
                    </IconBubble>
                    <Stack gap={0}>
                      <Text fw={600} size="md" c="dark">
                        {t(mode === 'offer' ? 'search.buyingPrompt' : 'search.sellingPrompt')}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {t('search.sub')}
                      </Text>
                    </Stack>
                  </Box>
                </Stack>
              </Paper>
            </Box>

            {listingsState.status === 'loading' && showSkeleton ? (
              <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="md">
                <Skeleton height={220} radius="lg" />
                <Skeleton height={220} radius="lg" />
                <Skeleton height={220} radius="lg" />
                <Skeleton height={220} radius="lg" />
              </SimpleGrid>
            ) : listingsState.status === 'error' ? (
              <StateMessage
                icon="⚠️"
                title={t('common.errorTitle')}
                message={t('common.errorText')}
                action={{ label: t('common.retry'), onClick: listingsState.reload }}
              />
            ) : view === 'home' ? (
              modeListings.length === 0 ? (
                <StateMessage
                  icon="🛍️"
                  title={t('home.emptyTitle')}
                  message={t('home.emptyText')}
                  action={{ label: t('home.postFirst'), onClick: openNewPost }}
                />
              ) : (
                <Stack gap="xl">
                  {renderSectionRow(t('home.newOnBoard'), modeListings, () => {
                    setFilter(emptyBoardFilter());
                    setView('results');
                  })}
                  {renderSectionRow(
                    t(mode === 'offer' ? 'home.items' : 'home.lookingForItems'),
                    modeListings.filter((r) => r.data.kind === 'item'),
                    () => {
                      setFilter({ ...emptyBoardFilter(), kind: 'item' });
                      setView('results');
                    },
                  )}
                  {renderSectionRow(
                    t(mode === 'offer' ? 'home.services' : 'home.lookingForServices'),
                    modeListings.filter((r) => r.data.kind === 'service'),
                    () => {
                      setFilter({ ...emptyBoardFilter(), kind: 'service' });
                      setView('results');
                    },
                  )}
                  {renderSectionRow(
                    t('home.free'),
                    modeListings.filter((r) => r.data.dealId === DEFAULT_DEAL_ID),
                    () => {
                      setFilter({ ...emptyBoardFilter(), dealId: DEFAULT_DEAL_ID });
                      setView('results');
                    },
                  )}
                </Stack>
              )
            ) : (
              <Stack gap="md">
                <Group justify="space-between">
                  <Title order={2}>
                    {selectedCategory
                      ? `${selectedCategory.icon} ${selectedCategory.name}`
                      : t('results.allListings')}
                  </Title>
                  <Button
                    variant="subtle"
                    onClick={() => {
                      setFilter(emptyBoardFilter());
                      setView('home');
                    }}
                  >
                    {t('results.clear')}
                  </Button>
                </Group>

                <Paper p="md" radius="lg" shadow="xs">
                  <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
                    <Select
                      label={t('results.dealType')}
                      value={filter.dealId || null}
                      onChange={(v) => setFilter({ ...filter, dealId: v || '' })}
                      clearable
                      data={
                        selectedCategory
                          ? selectedCategory.deals.map((id) => {
                              const deal = deals.find((d) => d.dealId === id);
                              return { value: id, label: deal && deal.name ? deal.name : id };
                            })
                          : deals.map((d) => ({ value: d.dealId, label: d.name }))
                      }
                    />
                    {!selectedCategory || selectedCategory.kind === 'both' ? (
                      <Select
                        label={t('results.itemOrService')}
                        value={filter.kind || null}
                        onChange={(v) => setFilter({ ...filter, kind: (v || '') as '' | ItemKind })}
                        clearable
                        data={[
                          { value: 'item', label: t('kinds.item') },
                          { value: 'service', label: t('kinds.service') },
                        ]}
                      />
                    ) : null}
                    {customFilterFields.map((field) => (
                      <Select
                        key={field.id}
                        label={field.label}
                        value={filter.customFields[field.id] || null}
                        onChange={(v) =>
                          setFilter({
                            ...filter,
                            customFields: {
                              ...filter.customFields,
                              [field.id]: v || '',
                            },
                          })
                        }
                        clearable
                        data={field.options.map((o) => ({ value: o, label: o }))}
                      />
                    ))}
                  </SimpleGrid>
                </Paper>

                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    {t('results.foundCount', { count: filteredListings.length })}
                  </Text>
                  {selectedCategory ? (
                    <Button
                      variant={hasAlert(selectedCategory.catId, mode) ? 'light' : 'subtle'}
                      color={hasAlert(selectedCategory.catId, mode) ? 'green' : 'zikim'}
                      onClick={() => void handleToggleAlert(selectedCategory.catId, mode)}
                    >
                      {t(
                        hasAlert(selectedCategory.catId, mode)
                          ? 'alerts.notifying'
                          : 'alerts.notifyMe',
                      )}
                    </Button>
                  ) : null}
                </Group>

                {filteredListings.length === 0 ? (
                  <StateMessage
                    icon="🔍"
                    title={t('results.emptyTitle')}
                    message={t(
                      selectedCategory ? 'results.emptyCategoryText' : 'results.emptySearchText',
                    )}
                    action={
                      selectedCategory
                        ? {
                            label: t(
                              hasAlert(selectedCategory.catId, mode)
                                ? 'alerts.notifying'
                                : 'alerts.notifyMe',
                            ),
                            onClick: () => void handleToggleAlert(selectedCategory.catId, mode),
                          }
                        : {
                            label: t('results.clearSearch'),
                            onClick: () => {
                              setFilter(emptyBoardFilter());
                              setView('home');
                            },
                          }
                    }
                  />
                ) : (
                  <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="md">
                    {filteredListings.map((rec) => (
                      <ListingCard
                        key={rec.id}
                        record={rec}
                        categories={categories}
                        deals={deals}
                        onOpen={setDetailRecord}
                      />
                    ))}
                  </SimpleGrid>
                )}
              </Stack>
            )}
          </>
        ) : null}

        {view === 'alerts' ? (
          <Stack gap="md">
            <Hero title={t('alerts.title')} subtitle={t('alerts.subtitle')} />

            {alertMatches.length > 0 ? (
              <Stack gap="sm">
                <Group justify="space-between">
                  <Title order={3}>{t('alerts.newForYou')}</Title>
                  <Button variant="subtle" onClick={() => void handleMarkAlertsSeen()}>
                    {t('alerts.markSeen')}
                  </Button>
                </Group>
                {alertMatches.map((rec) => {
                  const cat = findCategory(categories, rec.data.catId);
                  return (
                    <Card key={rec.id} p="md" radius="lg" shadow="sm">
                      <Group justify="space-between">
                        <Group>
                          <IconBubble color="sea" size="md">
                            {cat.icon}
                          </IconBubble>
                          <Stack gap={2}>
                            <Text fw={600}>
                              <UserText>{rec.data.title}</UserText>
                            </Text>
                            <Text size="sm" c="dimmed">
                              {cat.name} · {formatListingPrice(rec.data, deals, t('currency'))}
                            </Text>
                          </Stack>
                        </Group>
                        <Button onClick={() => setDetailRecord(rec)}>{t('mine.view')}</Button>
                      </Group>
                    </Card>
                  );
                })}
              </Stack>
            ) : null}

            <Title order={3}>{t('alerts.whatToNotify')}</Title>
            <Text size="sm" c="dimmed">
              {t('alerts.hint')}
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              {categories.map((c) => (
                <Card key={c.catId} p="md" radius="lg" shadow="sm">
                  <Stack gap="sm">
                    <Group>
                      <IconBubble color="sand" size="md">
                        {c.icon}
                      </IconBubble>
                      <Text fw={600}>{c.name}</Text>
                    </Group>
                    <Group gap="lg">
                      <Checkbox
                        label={t('alerts.offers')}
                        checked={hasAlert(c.catId, 'offer')}
                        onChange={() => void handleToggleAlert(c.catId, 'offer')}
                      />
                      <Checkbox
                        label={t('alerts.requests')}
                        checked={hasAlert(c.catId, 'seek')}
                        onChange={() => void handleToggleAlert(c.catId, 'seek')}
                      />
                    </Group>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>
          </Stack>
        ) : null}

        {view === 'mine' ? (
          <Stack gap="md">
            <Hero title={t('mine.title')} subtitle={t('mine.subtitle')} />
            <Tabs value={mineTab} onChange={(v) => setMineTab(v || 'list')}>
              <Tabs.List grow>
                <Tabs.Tab value="list">{t('mine.myListings')}</Tabs.Tab>
                <Tabs.Tab value="saved">{t('mine.savedListings')}</Tabs.Tab>
              </Tabs.List>

              <Tabs.Panel value="list" pt="md">
                {myListings.length === 0 ? (
                  <StateMessage
                    icon="🧺"
                    title={t('mine.emptyListingsTitle')}
                    message={t('mine.emptyListingsText')}
                    action={{ label: t('home.postFirst'), onClick: openNewPost }}
                  />
                ) : (
                  <Stack gap="sm">
                    {myListings.map((rec) => {
                      const cat = findCategory(categories, rec.data.catId);
                      return (
                        <Card key={rec.id} p="md" radius="lg" shadow="sm">
                          <Stack gap="sm">
                            <Group>
                              <IconBubble color="sand" size="md">
                                {cat.icon}
                              </IconBubble>
                              <Stack gap={2} style={{ flex: 1 }}>
                                <Text fw={600}>
                                  <UserText>{rec.data.title}</UserText>
                                </Text>
                                <Text size="sm" c="dimmed">
                                  {formatListingPrice(rec.data, deals, t('currency'))}
                                </Text>
                              </Stack>
                              <Badge color="sand" variant="light">
                                {t(`status.${rec.data.status}`)}
                              </Badge>
                            </Group>
                            <Group gap="xs">
                              <Button variant="light" onClick={() => setDetailRecord(rec)}>
                                {t('mine.view')}
                              </Button>
                              <Button variant="light" onClick={() => openEditPost(rec)}>
                                {t('mine.edit')}
                              </Button>
                              {rec.data.status === 'active' ? (
                                <>
                                  {rec.data.dealId === 'lend' ? (
                                    <Button
                                      variant="light"
                                      onClick={() => void handleUpdateListingStatus(rec, 'lent')}
                                    >
                                      {t('mine.markLent')}
                                    </Button>
                                  ) : null}
                                  <Button
                                    variant="light"
                                    onClick={() => void handleUpdateListingStatus(rec, 'done')}
                                  >
                                    {t('mine.markDone')}
                                  </Button>
                                </>
                              ) : rec.data.status !== 'hidden' ? (
                                <Button
                                  variant="light"
                                  onClick={() => void handleUpdateListingStatus(rec, 'active')}
                                >
                                  {t('mine.reopen')}
                                </Button>
                              ) : null}
                              <Button
                                variant="subtle"
                                color="red"
                                onClick={() => void handleDeleteListing(rec)}
                              >
                                {t('mine.delete')}
                              </Button>
                            </Group>
                          </Stack>
                        </Card>
                      );
                    })}
                  </Stack>
                )}
              </Tabs.Panel>

              <Tabs.Panel value="saved" pt="md">
                {mySavedListings.length === 0 ? (
                  <StateMessage
                    icon="🔖"
                    title={t('mine.emptySavedTitle')}
                    message={t('mine.emptySavedText')}
                    action={{
                      label: t('mine.goToBoard'),
                      onClick: () => setView('home'),
                    }}
                  />
                ) : (
                  <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="md">
                    {mySavedListings.map((rec) => (
                      <ListingCard
                        key={rec.id}
                        record={rec}
                        categories={categories}
                        deals={deals}
                        onOpen={setDetailRecord}
                      />
                    ))}
                  </SimpleGrid>
                )}
              </Tabs.Panel>
            </Tabs>
          </Stack>
        ) : null}

        {view === 'admin' && isAdmin ? (
          <Stack gap="md">
            <Hero title={t('admin.title')} subtitle={t('admin.subtitle')} />
            <AdminDashboard
              listings={listingsState.records}
              categories={categories}
              deals={deals}
              onOpenListing={setDetailRecord}
              onMoveListingCategory={async (rec, nextCatId) => {
                const c = findCategory(categories, nextCatId);
                await listingsCol.update(rec.id, {
                  ...rec.data,
                  catId: nextCatId,
                  kind: c.kind !== 'both' ? c.kind : rec.data.kind,
                });
                listingsState.reload();
              }}
              onToggleHideListing={async (rec) => {
                await listingsCol.update(rec.id, {
                  ...rec.data,
                  status: rec.data.status === 'hidden' ? 'active' : 'hidden',
                });
                listingsState.reload();
              }}
              onClearReport={async (rec) => {
                await listingsCol.update(rec.id, { ...rec.data, reported: false });
                listingsState.reload();
              }}
              onDeleteListing={handleDeleteListing}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveDeal={handleSaveDeal}
              onDeleteDeal={handleDeleteDeal}
            />
          </Stack>
        ) : null}
      </Stack>

      {/* Bottom navigation bar with floating center + button */}
      <Box
        component="nav"
        aria-label={t('appTitle')}
        style={{
          position: 'fixed',
          bottom: 0,
          insetInline: 0,
          zIndex: 100,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <Paper
          shadow="lg"
          radius="xl"
          p="xs"
          bg="white"
          style={{
            width: 'min(100%, 560px)',
            pointerEvents: 'auto',
            borderBottomLeftRadius: 0,
            borderBottomRightRadius: 0,
            position: 'relative',
          }}
        >
          <Box
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              alignItems: 'end',
              gap: 4,
            }}
          >
            <Box
              component="button"
              type="button"
              aria-current={view === 'home' || view === 'results' ? 'page' : undefined}
              onClick={() => {
                setFilter(emptyBoardFilter());
                setView('home');
              }}
              style={{
                border: 'none',
                borderRadius: 14,
                minHeight: 58,
                padding: '6px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background:
                  view === 'home' || view === 'results'
                    ? 'var(--mantine-color-zikim-0)'
                    : 'transparent',
                color:
                  view === 'home' || view === 'results'
                    ? 'var(--mantine-color-zikim-8)'
                    : 'var(--mantine-color-sand-7)',
                fontWeight: view === 'home' || view === 'results' ? 600 : 400,
              }}
            >
              <Text span aria-hidden="true" style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                🏡
              </Text>
              <Text size="xs" fw="inherit" c="inherit">
                {t('nav.board')}
              </Text>
            </Box>

            <Box
              component="button"
              type="button"
              aria-current={view === 'alerts' ? 'page' : undefined}
              onClick={() => setView('alerts')}
              style={{
                position: 'relative',
                border: 'none',
                borderRadius: 14,
                minHeight: 58,
                padding: '6px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: view === 'alerts' ? 'var(--mantine-color-zikim-0)' : 'transparent',
                color:
                  view === 'alerts'
                    ? 'var(--mantine-color-zikim-8)'
                    : 'var(--mantine-color-sand-7)',
                fontWeight: view === 'alerts' ? 600 : 400,
              }}
            >
              <Text span aria-hidden="true" style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                🔔
              </Text>
              <Text size="xs" fw="inherit" c="inherit">
                {t('nav.alerts')}
              </Text>
              {alertMatches.length > 0 ? (
                <Badge
                  color="sunset"
                  variant="filled"
                  style={{ position: 'absolute', top: 2, insetInlineEnd: 10 }}
                >
                  {alertMatches.length}
                </Badge>
              ) : null}
            </Box>

            <Box
              component="button"
              type="button"
              onClick={openNewPost}
              style={{
                position: 'relative',
                border: 'none',
                background: 'transparent',
                minHeight: 58,
                padding: '6px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                color: 'var(--mantine-color-zikim-8)',
                fontWeight: 600,
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: -34,
                  width: 62,
                  height: 62,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  fontSize: '2.1rem',
                  lineHeight: 1,
                  background:
                    'linear-gradient(145deg, var(--mantine-color-zikim-6), var(--mantine-color-zikim-9))',
                  boxShadow: '0 8px 20px rgba(6, 67, 99, 0.42)',
                }}
              >
                +
              </Box>
              <Text size="xs" fw={600} c="zikim.8">
                {t('nav.post')}
              </Text>
            </Box>

            <Box
              component="button"
              type="button"
              aria-current={view === 'mine' && mineTab === 'saved' ? 'page' : undefined}
              onClick={() => {
                setView('mine');
                setMineTab('saved');
              }}
              style={{
                border: 'none',
                borderRadius: 14,
                minHeight: 58,
                padding: '6px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background:
                  view === 'mine' && mineTab === 'saved'
                    ? 'var(--mantine-color-zikim-0)'
                    : 'transparent',
                color:
                  view === 'mine' && mineTab === 'saved'
                    ? 'var(--mantine-color-zikim-8)'
                    : 'var(--mantine-color-sand-7)',
                fontWeight: view === 'mine' && mineTab === 'saved' ? 600 : 400,
              }}
            >
              <Text span aria-hidden="true" style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                {'❤️'}
              </Text>
              <Text size="xs" fw="inherit" c="inherit">
                {t('nav.saved')}
              </Text>
            </Box>

            <Box
              component="button"
              type="button"
              aria-current={view === 'mine' && mineTab === 'list' ? 'page' : undefined}
              onClick={() => {
                setView('mine');
                setMineTab('list');
              }}
              style={{
                border: 'none',
                borderRadius: 14,
                minHeight: 58,
                padding: '6px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background:
                  view === 'mine' && mineTab === 'list'
                    ? 'var(--mantine-color-zikim-0)'
                    : 'transparent',
                color:
                  view === 'mine' && mineTab === 'list'
                    ? 'var(--mantine-color-zikim-8)'
                    : 'var(--mantine-color-sand-7)',
                fontWeight: view === 'mine' && mineTab === 'list' ? 600 : 400,
              }}
            >
              <Text span aria-hidden="true" style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                {'🧺'}
              </Text>
              <Text size="xs" fw="inherit" c="inherit">
                {t('nav.mine')}
              </Text>
            </Box>
          </Box>
        </Paper>
      </Box>

      {/* Modals */}
      <SearchDrawer
        opened={searchOpen}
        mode={mode}
        filter={filter}
        categories={categories}
        deals={deals}
        matchCount={filteredListings.length}
        onChangeFilter={setFilter}
        onClear={() => setFilter(emptyBoardFilter())}
        onShowResults={() => {
          setSearchOpen(false);
          setView('results');
        }}
        onClose={() => setSearchOpen(false)}
      />

      <ListingDetailModal
        record={detailRecord}
        categories={categories}
        deals={deals}
        isSaved={detailRecord !== null && savedIds.has(detailRecord.id)}
        onClose={() => setDetailRecord(null)}
        onEdit={openEditPost}
        onToggleSave={(rec) => void handleToggleSave(rec)}
        onReport={(rec) => void handleReport(rec)}
      />

      {postOpen ? (
        <PostFormModal
          opened={postOpen}
          editingRecord={editingRecord}
          defaultCategoryId={view === 'results' ? filter.catId : ''}
          defaultPhone={defaultPhone || ''}
          categories={categories}
          deals={deals}
          onSave={handleSaveListing}
          onClose={() => {
            setPostOpen(false);
            setEditingRecord(null);
          }}
        />
      ) : null}
    </Page>
  );
}
