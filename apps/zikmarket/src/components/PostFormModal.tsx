import { useState, type FormEvent } from 'react';
import { useAppT, type AppRecord } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Image,
  Modal,
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  UserText,
} from '@zikim/ui';
import {
  MAX_PHOTOS,
  compressPhotoToDataUrl,
  type ItemKind,
  type ListingData,
  type ListingType,
  type ResolvedCategory,
  type ResolvedDeal,
} from '../data';
import { fieldsFor, findCategory, findDeal, formatListingPrice, isValidPhone } from '../logic';

type PostFormModalProps = {
  opened: boolean;
  editingRecord: AppRecord<ListingData> | null;
  defaultCategoryId: string;
  defaultPhone: string;
  categories: readonly ResolvedCategory[];
  deals: readonly ResolvedDeal[];
  onSave: (data: ListingData, editingId: string | null) => Promise<void>;
  onClose: () => void;
};

export function PostFormModal({
  opened,
  editingRecord,
  defaultCategoryId,
  defaultPhone,
  categories,
  deals,
  onSave,
  onClose,
}: PostFormModalProps) {
  const { t } = useAppT();

  const initialCatId = editingRecord ? editingRecord.data.catId : defaultCategoryId;
  const initialCat = initialCatId ? findCategory(categories, initialCatId) : null;
  const initialDealId = editingRecord
    ? initialCat && initialCat.deals.includes(editingRecord.data.dealId)
      ? editingRecord.data.dealId
      : ''
    : initialCat && initialCat.deals.length === 1 && initialCat.deals[0]
      ? initialCat.deals[0]
      : '';

  const [type, setType] = useState<ListingType>(editingRecord ? editingRecord.data.type : 'offer');
  const [catId, setCatId] = useState<string>(initialCatId);
  const [kind, setKind] = useState<ItemKind>(
    editingRecord
      ? editingRecord.data.kind
      : initialCat && initialCat.kind !== 'both'
        ? initialCat.kind
        : 'item',
  );
  const [dealId, setDealId] = useState<string>(initialDealId);
  const [price, setPrice] = useState<string | number>(
    editingRecord && editingRecord.data.price !== null ? editingRecord.data.price : '',
  );
  const [title, setTitle] = useState<string>(editingRecord ? editingRecord.data.title : '');
  const [desc, setDesc] = useState<string>(editingRecord ? editingRecord.data.desc : '');
  const [phone, setPhone] = useState<string>(
    editingRecord ? editingRecord.data.phone : defaultPhone,
  );
  const [fields, setFields] = useState<Record<string, string>>(
    editingRecord ? { ...editingRecord.data.fields } : {},
  );
  const [photos, setPhotos] = useState<string[]>(
    editingRecord ? [...editingRecord.data.photos] : [],
  );
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const selectedCat = catId ? findCategory(categories, catId) : null;
  const selectedDeal = dealId ? findDeal(deals, dealId) : null;
  const visibleFields = selectedCat ? fieldsFor(selectedCat, type) : [];

  const handleCategoryChange = (nextCatId: string | null) => {
    const id = nextCatId || '';
    setCatId(id);
    if (!id) {
      setDealId('');
      return;
    }
    const c = findCategory(categories, id);
    if (c.kind !== 'both') {
      setKind(c.kind);
    }
    if (c.deals.length === 1 && c.deals[0]) {
      setDealId(c.deals[0]);
    } else if (!c.deals.includes(dealId)) {
      setDealId('');
    }
  };

  const handlePhotoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    const remaining = MAX_PHOTOS - photos.length;
    const files = Array.from(fileList).slice(0, remaining);
    const nextPhotos: string[] = [];
    for (const file of files) {
      try {
        const dataUrl = await compressPhotoToDataUrl(file);
        nextPhotos.push(dataUrl);
      } catch {
        setError(t('form.photoError'));
      }
    }
    if (nextPhotos.length > 0) {
      setPhotos((prev) => [...prev, ...nextPhotos].slice(0, MAX_PHOTOS));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedCat) {
      setError(t('form.errCategory'));
      return;
    }
    if (!title.trim()) {
      setError(t('form.errTitle'));
      return;
    }
    if (!selectedDeal) {
      setError(t('form.errDeal'));
      return;
    }
    const numericPrice = typeof price === 'number' ? price : Number(price);
    if (selectedDeal.hasPrice) {
      if (type === 'offer' && !(numericPrice > 0)) {
        setError(t('form.errPrice'));
        return;
      }
      if (price !== '' && numericPrice < 0) {
        setError(t('form.errPrice'));
        return;
      }
    }
    for (const field of visibleFields) {
      const raw = fields[field.id];
      const val = raw ? raw.trim() : '';
      if (field.required && !val) {
        setError(t('form.errField', { label: field.label }));
        return;
      }
    }
    if (!isValidPhone(phone)) {
      setError(t('form.errPhone'));
      return;
    }

    const keptFields: Record<string, string> = {};
    for (const field of visibleFields) {
      const raw = fields[field.id];
      const val = raw ? raw.trim() : '';
      if (val) keptFields[field.id] = val;
    }

    const payload: ListingData = {
      type,
      kind,
      catId: selectedCat.catId,
      title: title.trim(),
      desc: desc.trim(),
      dealId: selectedDeal.dealId,
      price: selectedDeal.hasPrice && numericPrice > 0 ? numericPrice : null,
      phone: phone.trim(),
      fields: keptFields,
      photos: kind === 'item' ? photos : [],
      status: editingRecord ? editingRecord.data.status : 'active',
      reported: editingRecord ? editingRecord.data.reported : false,
    };

    setSaving(true);
    try {
      await onSave(payload, editingRecord ? editingRecord.id : null);
      onClose();
    } catch {
      setError(t('form.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const previewListing: ListingData = {
    type,
    kind,
    catId: selectedCat ? selectedCat.catId : 'etc',
    title: title.trim() || t('form.previewPlaceholderTitle'),
    desc: desc.trim(),
    dealId: selectedDeal ? selectedDeal.dealId : 'free',
    price: selectedDeal && selectedDeal.hasPrice && Number(price) > 0 ? Number(price) : null,
    phone: phone.trim(),
    fields,
    photos: kind === 'item' ? photos : [],
    status: 'active',
    reported: false,
  };

  const previewPrice = selectedDeal
    ? formatListingPrice(previewListing, deals, t('currency'))
    : t('form.previewPlaceholderDeal');

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t(editingRecord ? 'form.editTitle' : 'form.newTitle')}
      size="xl"
    >
      <form onSubmit={handleSubmit} noValidate>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          <Stack gap="md">
            <Group grow gap="xs">
              <Button
                type="button"
                variant={type === 'offer' ? 'filled' : 'light'}
                onClick={() => setType('offer')}
              >
                {t('types.offering')}
              </Button>
              <Button
                type="button"
                variant={type === 'seek' ? 'filled' : 'light'}
                onClick={() => setType('seek')}
              >
                {t('types.seeking')}
              </Button>
            </Group>

            <Select
              label={t('form.category')}
              placeholder={t('form.chooseCategory')}
              value={catId || null}
              onChange={handleCategoryChange}
              data={categories.map((c) => ({
                value: c.catId,
                label: `${c.icon} ${c.name}`,
              }))}
            />

            {selectedCat && selectedCat.kind === 'both' ? (
              <Stack gap="xs">
                <Text fw={600} size="sm">
                  {t('form.itemOrService')}
                </Text>
                <Group grow gap="xs">
                  <Button
                    type="button"
                    variant={kind === 'item' ? 'filled' : 'light'}
                    onClick={() => setKind('item')}
                  >
                    {t('kinds.item')}
                  </Button>
                  <Button
                    type="button"
                    variant={kind === 'service' ? 'filled' : 'light'}
                    onClick={() => setKind('service')}
                  >
                    {t('kinds.service')}
                  </Button>
                </Group>
              </Stack>
            ) : null}

            {selectedCat && kind === 'item' ? (
              <Stack gap="xs">
                <Text fw={600} size="sm">
                  {t('form.photos')}
                </Text>
                {photos.length > 0 ? (
                  <SimpleGrid cols={3} spacing="xs">
                    {photos.map((photo, idx) => (
                      <Stack key={idx} gap={4}>
                        <Image src={photo} alt="" radius="md" h={80} fit="cover" />
                        <Button
                          type="button"
                          variant="subtle"
                          color="red"
                          onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          {t('form.removePhoto')}
                        </Button>
                      </Stack>
                    ))}
                  </SimpleGrid>
                ) : null}
                {photos.length < MAX_PHOTOS ? (
                  <Button component="label" variant="light">
                    {t('form.addPhotos', { max: MAX_PHOTOS })}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        void handlePhotoUpload(e.currentTarget.files);
                        e.currentTarget.value = '';
                      }}
                    />
                  </Button>
                ) : null}
              </Stack>
            ) : null}

            <TextInput
              label={t('form.title')}
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.currentTarget.value)}
            />

            {selectedCat ? (
              <Radio.Group label={t('form.deal')} value={dealId} onChange={(val) => setDealId(val)}>
                <Group mt="xs" gap="md">
                  {selectedCat.deals.map((id) => {
                    const d = findDeal(deals, id);
                    return <Radio key={id} value={id} label={d.name} />;
                  })}
                </Group>
              </Radio.Group>
            ) : null}

            {selectedDeal && selectedDeal.hasPrice ? (
              <NumberInput
                label={t(type === 'seek' ? 'form.priceOptional' : 'form.price')}
                min={0}
                value={price}
                onChange={setPrice}
              />
            ) : null}

            {visibleFields.map((field) => {
              const label = field.required ? field.label : `${field.label} ${t('form.optional')}`;
              const val = fields[field.id] || '';
              if (field.type === 'choice') {
                return (
                  <Select
                    key={field.id}
                    label={label}
                    placeholder={t('form.choose')}
                    value={val || null}
                    onChange={(next) => setFields((prev) => ({ ...prev, [field.id]: next || '' }))}
                    data={field.options.map((o) => ({ value: o, label: o }))}
                  />
                );
              }
              return (
                <TextInput
                  key={field.id}
                  label={label}
                  type={field.type}
                  value={val}
                  onChange={(e) =>
                    setFields((prev) => ({
                      ...prev,
                      [field.id]: e.currentTarget.value,
                    }))
                  }
                />
              );
            })}

            <Textarea
              label={t('form.desc')}
              value={desc}
              minRows={3}
              onChange={(e) => setDesc(e.currentTarget.value)}
            />

            <TextInput
              label={t('form.phone')}
              description={t('form.phoneHelp')}
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.currentTarget.value)}
            />
          </Stack>

          <Stack gap="md">
            <Text fw={600}>{t('form.previewTitle')}</Text>
            <Card p={0} radius="lg" shadow="md" style={{ overflow: 'hidden' }}>
              <Box
                style={{
                  position: 'relative',
                  height: 170,
                  background:
                    kind === 'service'
                      ? 'linear-gradient(145deg, var(--mantine-color-zikim-0), var(--mantine-color-zikim-1))'
                      : 'linear-gradient(145deg, var(--mantine-color-sand-1), var(--mantine-color-sand-2))',
                  display: 'grid',
                  placeItems: 'center',
                  overflow: 'hidden',
                }}
              >
                {kind === 'item' && photos.length > 0 ? (
                  <Image src={photos[0]} alt="" w="100%" h="100%" fit="cover" />
                ) : (
                  <Text span aria-hidden="true" style={{ fontSize: '4rem', lineHeight: 1 }}>
                    {selectedCat ? selectedCat.icon : '🛍️'}
                  </Text>
                )}
                {selectedCat ? (
                  <Badge
                    variant="white"
                    color="dark"
                    style={{ position: 'absolute', top: 10, insetInlineStart: 10 }}
                  >
                    {t(kind === 'service' ? 'kinds.service' : 'kinds.item')}
                  </Badge>
                ) : null}
              </Box>
              <Stack gap={6} p="md">
                <Title order={3}>
                  <UserText>{previewListing.title}</UserText>
                </Title>
                <Text fw={700} c="zikim.8">
                  {previewPrice}
                </Text>
                {previewListing.desc ? (
                  <Text size="sm">
                    <UserText>{previewListing.desc}</UserText>
                  </Text>
                ) : null}
                {phone.trim() ? (
                  <Text size="sm" c="dimmed" dir="ltr">
                    {phone.trim()}
                  </Text>
                ) : null}
              </Stack>
            </Card>

            {error ? <Alert color="red">{error}</Alert> : null}

            <Button type="submit" fullWidth loading={saving}>
              {saving ? t('form.saving') : t(editingRecord ? 'form.saveChanges' : 'form.publish')}
            </Button>
          </Stack>
        </SimpleGrid>
      </form>
    </Modal>
  );
}
