import { useState, type FormEvent } from 'react';
import { useAppT, type AppRecord } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Group,
  IconBubble,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
  UserText,
} from '@zikim/ui';
import {
  DEFAULT_CATEGORY_ID,
  DEFAULT_DEAL_ID,
  type CategoryData,
  type CategoryField,
  type CategoryKind,
  type DealData,
  type FieldOn,
  type FieldType,
  type ListingData,
  type ResolvedCategory,
  type ResolvedDeal,
} from '../data';
import {
  emptyAdminFilter,
  filterAdminListings,
  findCategory,
  findDeal,
  formatListingPrice,
  type AdminFilter,
} from '../logic';

type AdminDashboardProps = {
  listings: readonly AppRecord<ListingData>[];
  categories: readonly ResolvedCategory[];
  deals: readonly ResolvedDeal[];
  onOpenListing: (record: AppRecord<ListingData>) => void;
  onMoveListingCategory: (record: AppRecord<ListingData>, nextCatId: string) => Promise<void>;
  onToggleHideListing: (record: AppRecord<ListingData>) => Promise<void>;
  onClearReport: (record: AppRecord<ListingData>) => Promise<void>;
  onDeleteListing: (record: AppRecord<ListingData>) => Promise<void>;
  onSaveCategory: (data: CategoryData, recordId: string | null) => Promise<void>;
  onDeleteCategory: (cat: ResolvedCategory) => Promise<void>;
  onSaveDeal: (data: DealData, recordId: string | null) => Promise<void>;
  onDeleteDeal: (deal: ResolvedDeal) => Promise<void>;
};

export function AdminDashboard({
  listings,
  categories,
  deals,
  onOpenListing,
  onMoveListingCategory,
  onToggleHideListing,
  onClearReport,
  onDeleteListing,
  onSaveCategory,
  onDeleteCategory,
  onSaveDeal,
  onDeleteDeal,
}: AdminDashboardProps) {
  const { t } = useAppT();
  const [tab, setTab] = useState<string>('list');
  const [filter, setFilter] = useState<AdminFilter>(emptyAdminFilter());

  // Category editor state
  const [editingCat, setEditingCat] = useState<ResolvedCategory | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('📦');
  const [catKind, setCatKind] = useState<CategoryKind>('item');
  const [catDeals, setCatDeals] = useState<string[]>([DEFAULT_DEAL_ID]);
  const [catFields, setCatFields] = useState<CategoryField[]>([]);
  const [catError, setCatError] = useState('');

  // Field sub-editor state
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [editingFieldIdx, setEditingFieldIdx] = useState<number>(-1);
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<FieldType>('text');
  const [fieldOptions, setFieldOptions] = useState('');
  const [fieldOn, setFieldOn] = useState<FieldOn>('both');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldFilter, setFieldFilter] = useState(false);
  const [fieldError, setFieldError] = useState('');

  // Deal editor state
  const [editingDeal, setEditingDeal] = useState<ResolvedDeal | null>(null);
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [dealName, setDealName] = useState('');
  const [dealHasPrice, setDealHasPrice] = useState(false);
  const [dealError, setDealError] = useState('');

  const activeCount = listings.filter((r) => r.data.status === 'active').length;
  const reportedCount = listings.filter((r) => r.data.reported).length;
  const etcCat = findCategory(categories, DEFAULT_CATEGORY_ID);
  const etcCount = listings.filter((r) => r.data.catId === DEFAULT_CATEGORY_ID).length;
  const filteredListings = filterAdminListings(listings, filter);

  const handleStatClick = (stat: 'active' | 'reported' | 'etc') => {
    const next = emptyAdminFilter();
    if (stat === 'etc') {
      next.catId = DEFAULT_CATEGORY_ID;
    } else {
      next.status = stat;
    }
    setFilter(next);
    setTab('list');
  };

  const openCategoryEditor = (cat: ResolvedCategory | null) => {
    setEditingCat(cat);
    setCatName(cat ? cat.name : '');
    setCatIcon(cat ? cat.icon : '📦');
    setCatKind(cat ? cat.kind : 'item');
    setCatDeals(cat ? [...cat.deals] : [DEFAULT_DEAL_ID]);
    setCatFields(cat ? cat.fields.map((f) => ({ ...f, options: [...f.options] })) : []);
    setCatError('');
    setCatModalOpen(true);
  };

  const openFieldEditor = (idx: number) => {
    setEditingFieldIdx(idx);
    if (idx >= 0 && catFields[idx]) {
      const f = catFields[idx];
      setFieldLabel(f.label);
      setFieldType(f.type);
      setFieldOptions(f.options.join(', '));
      setFieldOn(f.on);
      setFieldRequired(f.required);
      setFieldFilter(f.filter);
    } else {
      setFieldLabel('');
      setFieldType('text');
      setFieldOptions('');
      setFieldOn('both');
      setFieldRequired(false);
      setFieldFilter(false);
    }
    setFieldError('');
    setFieldModalOpen(true);
  };

  const handleSaveField = (e: FormEvent) => {
    e.preventDefault();
    const label = fieldLabel.trim();
    const opts = Array.from(
      new Set(
        fieldOptions
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
    if (!label) {
      setFieldError(t('admin.errFieldLabel'));
      return;
    }
    if (fieldType === 'choice' && opts.length < 2) {
      setFieldError(t('admin.errFieldOptions'));
      return;
    }
    const existingField = editingFieldIdx >= 0 ? catFields[editingFieldIdx] : undefined;
    const nextField: CategoryField = {
      id: existingField ? existingField.id : `f_${Date.now()}`,
      label,
      type: fieldType,
      on: fieldOn,
      required: fieldRequired,
      options: fieldType === 'choice' ? opts : [],
      filter: fieldType === 'choice' ? fieldFilter : false,
    };
    setCatFields((prev) => {
      if (editingFieldIdx >= 0) {
        return prev.map((f, i) => (i === editingFieldIdx ? nextField : f));
      }
      return [...prev, nextField];
    });
    setFieldModalOpen(false);
  };

  const handleSubmitCategory = async (e: FormEvent) => {
    e.preventDefault();
    const name = catName.trim();
    if (!name) {
      setCatError(t('admin.errCatName'));
      return;
    }
    if (catDeals.length === 0) {
      setCatError(t('admin.errCatDeals'));
      return;
    }
    const payload: CategoryData = {
      catId: editingCat ? editingCat.catId : `c_${Date.now()}`,
      icon: catIcon.trim() || '📦',
      name,
      kind: catKind,
      deals: catDeals,
      fields: catFields,
    };
    await onSaveCategory(payload, editingCat ? editingCat.recordId : null);
    setCatModalOpen(false);
  };

  const openDealEditor = (d: ResolvedDeal | null) => {
    setEditingDeal(d);
    setDealName(d ? d.name : '');
    setDealHasPrice(d ? d.hasPrice : false);
    setDealError('');
    setDealModalOpen(true);
  };

  const handleSubmitDeal = async (e: FormEvent) => {
    e.preventDefault();
    const name = dealName.trim();
    if (!name) {
      setDealError(t('admin.errDealName'));
      return;
    }
    const payload: DealData = {
      dealId: editingDeal ? editingDeal.dealId : `d_${Date.now()}`,
      name,
      hasPrice: dealHasPrice,
    };
    await onSaveDeal(payload, editingDeal ? editingDeal.recordId : null);
    setDealModalOpen(false);
  };

  return (
    <Stack gap="md">
      <SimpleGrid cols={3} spacing="sm">
        <Card
          component="button"
          type="button"
          onClick={() => handleStatClick('active')}
          p="md"
          radius="lg"
          shadow="sm"
          bg={tab === 'list' && filter.status === 'active' ? 'zikim.0' : 'white'}
          style={{ textAlign: 'center', cursor: 'pointer', border: 'none' }}
        >
          <Title order={2} c="zikim.8">
            {activeCount}
          </Title>
          <Text size="sm">{t('admin.statActive')}</Text>
        </Card>
        <Card
          component="button"
          type="button"
          onClick={() => handleStatClick('reported')}
          p="md"
          radius="lg"
          shadow="sm"
          bg={tab === 'list' && filter.status === 'reported' ? 'zikim.0' : 'white'}
          style={{ textAlign: 'center', cursor: 'pointer', border: 'none' }}
        >
          <Title order={2} c="zikim.8">
            {reportedCount}
          </Title>
          <Text size="sm">{t('admin.statReported')}</Text>
        </Card>
        <Card
          component="button"
          type="button"
          onClick={() => handleStatClick('etc')}
          p="md"
          radius="lg"
          shadow="sm"
          bg={tab === 'list' && filter.catId === DEFAULT_CATEGORY_ID ? 'zikim.0' : 'white'}
          style={{ textAlign: 'center', cursor: 'pointer', border: 'none' }}
        >
          <Title order={2} c="zikim.8">
            {etcCount}
          </Title>
          <Text size="sm">{t('admin.statEtc', { name: etcCat.name })}</Text>
        </Card>
      </SimpleGrid>

      <Tabs value={tab} onChange={(val) => setTab(val || 'list')}>
        <Tabs.List grow>
          <Tabs.Tab value="list">{t('admin.tabListings')}</Tabs.Tab>
          <Tabs.Tab value="cats">{t('admin.tabCategories')}</Tabs.Tab>
          <Tabs.Tab value="deals">{t('admin.tabDeals')}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="list" pt="md">
          <Stack gap="md">
            <Paper p="md" radius="lg" shadow="xs">
              <Stack gap="sm">
                <TextInput
                  label={t('admin.searchListing')}
                  placeholder={t('admin.searchPlaceholder')}
                  value={filter.q}
                  onChange={(e) => setFilter({ ...filter, q: e.currentTarget.value })}
                />
                <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
                  <Select
                    label={t('admin.filterStatus')}
                    value={filter.status || null}
                    onChange={(v) =>
                      setFilter({
                        ...filter,
                        status: (v || '') as AdminFilter['status'],
                      })
                    }
                    clearable
                    data={[
                      { value: 'reported', label: t('status.reported') },
                      { value: 'active', label: t('status.active') },
                      { value: 'lent', label: t('status.lent') },
                      { value: 'done', label: t('status.done') },
                      { value: 'hidden', label: t('status.hidden') },
                    ]}
                  />
                  <Select
                    label={t('admin.filterCategory')}
                    value={filter.catId || null}
                    onChange={(v) => setFilter({ ...filter, catId: v || '' })}
                    clearable
                    data={categories.map((c) => ({
                      value: c.catId,
                      label: `${c.icon} ${c.name}`,
                    }))}
                  />
                  <Select
                    label={t('admin.filterDeal')}
                    value={filter.dealId || null}
                    onChange={(v) => setFilter({ ...filter, dealId: v || '' })}
                    clearable
                    data={deals.map((d) => ({ value: d.dealId, label: d.name }))}
                  />
                </SimpleGrid>
                <Group justify="flex-end">
                  <Button variant="subtle" onClick={() => setFilter(emptyAdminFilter())}>
                    {t('admin.clearFilters')}
                  </Button>
                </Group>
              </Stack>
            </Paper>

            <Text size="sm" c="dimmed">
              {t('results.foundCount', { count: filteredListings.length })}
            </Text>

            {filteredListings.map((rec) => {
              const cat = findCategory(categories, rec.data.catId);
              return (
                <Card key={rec.id} p="md" radius="lg" shadow="sm">
                  <Stack gap="sm">
                    <Group wrap="nowrap">
                      <IconBubble color="sand" size="md">
                        {cat.icon}
                      </IconBubble>
                      <Stack gap={2} style={{ flex: 1 }}>
                        <Text fw={600}>
                          <UserText>{rec.data.title}</UserText>
                        </Text>
                        <Text size="sm" c="dimmed">
                          {(rec.ownerName || t('detail.formerMember')) +
                            ' · ' +
                            formatListingPrice(rec.data, deals, t('currency'))}
                        </Text>
                      </Stack>
                    </Group>

                    <Group gap="xs">
                      <Badge color={rec.data.type === 'offer' ? 'green' : 'sunset'} variant="light">
                        {t(rec.data.type === 'offer' ? 'types.offer' : 'types.seek')}
                      </Badge>
                      <Badge color="sand" variant="light">
                        {t(`status.${rec.data.status}`)}
                      </Badge>
                      {rec.data.reported ? (
                        <Badge color="red" variant="light">
                          {t('status.reported')}
                        </Badge>
                      ) : null}
                    </Group>

                    <Select
                      label={t('admin.moveCategory')}
                      value={rec.data.catId}
                      onChange={(next) => {
                        if (next && next !== rec.data.catId) {
                          void onMoveListingCategory(rec, next);
                        }
                      }}
                      data={categories.map((c) => ({
                        value: c.catId,
                        label: `${c.icon} ${c.name}`,
                      }))}
                    />

                    <Group gap="xs">
                      <Button variant="light" onClick={() => onOpenListing(rec)}>
                        {t('mine.view')}
                      </Button>
                      <Button variant="light" onClick={() => void onToggleHideListing(rec)}>
                        {t(rec.data.status === 'hidden' ? 'admin.unhide' : 'admin.hide')}
                      </Button>
                      {rec.data.reported ? (
                        <Button
                          variant="light"
                          color="green"
                          onClick={() => void onClearReport(rec)}
                        >
                          {t('admin.clearReport')}
                        </Button>
                      ) : null}
                      <Button
                        variant="subtle"
                        color="red"
                        onClick={() => void onDeleteListing(rec)}
                      >
                        {t('mine.delete')}
                      </Button>
                    </Group>
                  </Stack>
                </Card>
              );
            })}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="cats" pt="md">
          <Stack gap="md">
            <Group justify="space-between">
              <Text c="dimmed">{t('admin.categoriesHint')}</Text>
              <Button onClick={() => openCategoryEditor(null)}>{t('admin.addCategory')}</Button>
            </Group>

            {categories.map((c) => {
              const count = listings.filter((r) => r.data.catId === c.catId).length;
              return (
                <Card key={c.catId} p="md" radius="lg" shadow="sm">
                  <Stack gap="sm">
                    <Group>
                      <IconBubble color="sand" size="md">
                        {c.icon}
                      </IconBubble>
                      <Stack gap={2} style={{ flex: 1 }}>
                        <Text fw={600}>{c.name}</Text>
                        <Text size="sm" c="dimmed">
                          {t(`kinds.${c.kind}`)} · {t('admin.listingsCount', { count })}
                        </Text>
                      </Stack>
                    </Group>
                    <Group gap="xs">
                      {c.deals.map((id) => (
                        <Badge key={id} variant="light" color="zikim">
                          {findDeal(deals, id).name}
                        </Badge>
                      ))}
                    </Group>
                    <Group gap="xs">
                      {c.fields.length > 0 ? (
                        c.fields.map((f) => (
                          <Badge key={f.id} variant="light" color="sand">
                            {f.label}
                          </Badge>
                        ))
                      ) : (
                        <Text size="xs" c="dimmed">
                          {t('admin.noExtraFields')}
                        </Text>
                      )}
                    </Group>
                    <Group gap="xs">
                      <Button variant="light" onClick={() => openCategoryEditor(c)}>
                        {t('admin.editCategory')}
                      </Button>
                      <Button
                        variant="subtle"
                        onClick={() => {
                          setFilter({ ...emptyAdminFilter(), catId: c.catId });
                          setTab('list');
                        }}
                      >
                        {t('admin.viewCategoryListings')}
                      </Button>
                    </Group>
                  </Stack>
                </Card>
              );
            })}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="deals" pt="md">
          <Stack gap="md">
            <Group justify="flex-end">
              <Button onClick={() => openDealEditor(null)}>{t('admin.addDeal')}</Button>
            </Group>
            {deals.map((d) => {
              const count = listings.filter((r) => r.data.dealId === d.dealId).length;
              return (
                <Card key={d.dealId} p="md" radius="lg" shadow="sm">
                  <Group justify="space-between">
                    <Stack gap={2}>
                      <Text fw={600}>{d.name}</Text>
                      <Text size="sm" c="dimmed">
                        {t(d.hasPrice ? 'admin.withPrice' : 'admin.withoutPrice')} ·{' '}
                        {t('admin.listingsCount', { count })}
                        {d.dealId === DEFAULT_DEAL_ID ? ` · ${t('admin.defaultTag')}` : ''}
                      </Text>
                    </Stack>
                    <Button variant="light" onClick={() => openDealEditor(d)}>
                      {t('mine.edit')}
                    </Button>
                  </Group>
                </Card>
              );
            })}
          </Stack>
        </Tabs.Panel>
      </Tabs>

      {/* Category Modal */}
      <Modal
        opened={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={t(editingCat ? 'admin.editCategoryTitle' : 'admin.newCategoryTitle')}
        size="lg"
      >
        <form onSubmit={(e) => void handleSubmitCategory(e)} noValidate>
          <Stack gap="md">
            <SimpleGrid cols={2} spacing="sm">
              <TextInput
                label={t('admin.categoryName')}
                value={catName}
                onChange={(e) => setCatName(e.currentTarget.value)}
              />
              <TextInput
                label={t('admin.categoryIcon')}
                value={catIcon}
                maxLength={8}
                onChange={(e) => setCatIcon(e.currentTarget.value)}
              />
            </SimpleGrid>

            <Select
              label={t('form.itemOrService')}
              value={catKind}
              onChange={(v) => setCatKind((v || 'item') as CategoryKind)}
              data={[
                { value: 'item', label: t('kinds.item') },
                { value: 'service', label: t('kinds.service') },
                { value: 'both', label: t('kinds.both') },
              ]}
            />

            <Stack gap="xs">
              <Text fw={600} size="sm">
                {t('admin.allowedDeals')}
              </Text>
              <SimpleGrid cols={2} spacing="xs">
                {deals.map((d) => (
                  <Checkbox
                    key={d.dealId}
                    label={d.name}
                    checked={catDeals.includes(d.dealId)}
                    onChange={(e) => {
                      const checked = e.currentTarget.checked;
                      setCatDeals((prev) =>
                        checked ? [...prev, d.dealId] : prev.filter((id) => id !== d.dealId),
                      );
                    }}
                  />
                ))}
              </SimpleGrid>
            </Stack>

            <Group justify="space-between" mt="xs">
              <Text fw={600}>{t('admin.categoryFields')}</Text>
              <Button type="button" variant="light" onClick={() => openFieldEditor(-1)}>
                {t('admin.addField')}
              </Button>
            </Group>
            <Text size="xs" c="dimmed">
              {t('admin.fieldsBaseNote')}
            </Text>

            {catFields.map((f, idx) => (
              <Paper key={f.id} p="sm" bg="sand.0" radius="md">
                <Group justify="space-between">
                  <Stack gap={2}>
                    <Text fw={600}>{f.label}</Text>
                    <Text size="xs" c="dimmed">
                      {t(f.required ? 'admin.fieldRequired' : 'admin.fieldOptional')}
                      {f.type === 'choice' && f.filter ? ` · ${t('admin.fieldFilterable')}` : ''}
                    </Text>
                  </Stack>
                  <Group gap="xs">
                    <Button type="button" variant="subtle" onClick={() => openFieldEditor(idx)}>
                      {t('mine.edit')}
                    </Button>
                    <Button
                      type="button"
                      variant="subtle"
                      color="red"
                      onClick={() => setCatFields((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      {t('form.removePhoto')}
                    </Button>
                  </Group>
                </Group>
              </Paper>
            ))}

            {catError ? <Alert color="red">{catError}</Alert> : null}

            <Group justify="space-between">
              <Button type="submit">{t('admin.saveCategory')}</Button>
              {editingCat && editingCat.catId !== DEFAULT_CATEGORY_ID ? (
                <Button
                  type="button"
                  variant="subtle"
                  color="red"
                  onClick={() => {
                    void onDeleteCategory(editingCat).then(() => setCatModalOpen(false));
                  }}
                >
                  {t('admin.deleteCategory')}
                </Button>
              ) : null}
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Field Modal */}
      <Modal
        opened={fieldModalOpen}
        onClose={() => setFieldModalOpen(false)}
        title={t(editingFieldIdx >= 0 ? 'admin.editFieldTitle' : 'admin.newFieldTitle')}
      >
        <form onSubmit={handleSaveField} noValidate>
          <Stack gap="md">
            <TextInput
              label={t('admin.fieldLabel')}
              value={fieldLabel}
              onChange={(e) => setFieldLabel(e.currentTarget.value)}
            />
            <Select
              label={t('admin.fieldType')}
              value={fieldType}
              onChange={(v) => setFieldType((v || 'text') as FieldType)}
              data={[
                { value: 'text', label: t('admin.fieldTypeText') },
                { value: 'number', label: t('admin.fieldTypeNumber') },
                { value: 'date', label: t('admin.fieldTypeDate') },
                { value: 'choice', label: t('admin.fieldTypeChoice') },
              ]}
            />
            {fieldType === 'choice' ? (
              <TextInput
                label={t('admin.fieldOptions')}
                value={fieldOptions}
                onChange={(e) => setFieldOptions(e.currentTarget.value)}
              />
            ) : null}
            <Select
              label={t('admin.fieldOn')}
              value={fieldOn}
              onChange={(v) => setFieldOn((v || 'both') as FieldOn)}
              data={[
                { value: 'both', label: t('admin.fieldOnBoth') },
                { value: 'offer', label: t('admin.fieldOnOffer') },
                { value: 'seek', label: t('admin.fieldOnSeek') },
              ]}
            />
            <Checkbox
              label={t('admin.fieldMustFill')}
              checked={fieldRequired}
              onChange={(e) => setFieldRequired(e.currentTarget.checked)}
            />
            {fieldType === 'choice' ? (
              <Checkbox
                label={t('admin.fieldCanFilter')}
                checked={fieldFilter}
                onChange={(e) => setFieldFilter(e.currentTarget.checked)}
              />
            ) : null}
            {fieldError ? <Alert color="red">{fieldError}</Alert> : null}
            <Button type="submit" fullWidth>
              {t('admin.saveField')}
            </Button>
          </Stack>
        </form>
      </Modal>

      {/* Deal Modal */}
      <Modal
        opened={dealModalOpen}
        onClose={() => setDealModalOpen(false)}
        title={t(editingDeal ? 'admin.editDealTitle' : 'admin.newDealTitle')}
      >
        <form onSubmit={(e) => void handleSubmitDeal(e)} noValidate>
          <Stack gap="md">
            <TextInput
              label={t('admin.dealName')}
              value={dealName}
              onChange={(e) => setDealName(e.currentTarget.value)}
            />
            <Checkbox
              label={t('admin.dealHasPrice')}
              checked={dealHasPrice}
              onChange={(e) => setDealHasPrice(e.currentTarget.checked)}
            />
            {dealError ? <Alert color="red">{dealError}</Alert> : null}
            <Group justify="space-between">
              <Button type="submit">{t('admin.saveDeal')}</Button>
              {editingDeal && editingDeal.dealId !== DEFAULT_DEAL_ID ? (
                <Button
                  type="button"
                  variant="subtle"
                  color="red"
                  onClick={() => {
                    void onDeleteDeal(editingDeal).then(() => setDealModalOpen(false));
                  }}
                >
                  {t('admin.deleteDeal')}
                </Button>
              ) : null}
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
