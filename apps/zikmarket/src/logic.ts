import type { AppRecord } from '@zikim/sdk';
import {
  DEFAULT_CATEGORY_ID,
  DEFAULT_CATEGORY_SPECS,
  DEFAULT_DEAL_ID,
  DEFAULT_DEAL_SPECS,
  type CategoryField,
  type DealData,
  type CategoryData,
  type ItemKind,
  type ListingData,
  type ListingStatus,
  type ListingType,
  type ResolvedCategory,
  type ResolvedDeal,
} from './data';

export type BoardFilter = {
  kind: '' | ItemKind;
  catId: string;
  dealId: string;
  q: string;
  customFields: Record<string, string>;
};

export type AdminFilter = {
  q: string;
  catId: string;
  dealId: string;
  kind: '' | ItemKind;
  type: '' | ListingType;
  status: '' | 'reported' | ListingStatus;
};

export function emptyBoardFilter(): BoardFilter {
  return { kind: '', catId: '', dealId: '', q: '', customFields: {} };
}

export function emptyAdminFilter(): AdminFilter {
  return { q: '', catId: '', dealId: '', kind: '', type: '', status: '' };
}

export function resolveDeals(
  records: readonly AppRecord<DealData>[],
  t: (key: string) => string,
): ResolvedDeal[] {
  if (records.length > 0) {
    const list: ResolvedDeal[] = records.map((r) => ({
      ...r.data,
      recordId: r.id,
    }));
    const hasDefault = list.some((d) => d.dealId === DEFAULT_DEAL_ID);
    if (!hasDefault) {
      list.unshift({
        dealId: DEFAULT_DEAL_ID,
        name: t('deals.free'),
        hasPrice: false,
        recordId: null,
      });
    }
    return list;
  }
  return DEFAULT_DEAL_SPECS.map((spec) => ({
    dealId: spec.dealId,
    name: t(spec.nameKey),
    hasPrice: spec.hasPrice,
    recordId: null,
  }));
}

export function resolveCategories(
  records: readonly AppRecord<CategoryData>[],
  deals: readonly ResolvedDeal[],
  t: (key: string) => string,
): ResolvedCategory[] {
  const validDealIds = new Set(deals.map((d) => d.dealId));
  if (records.length > 0) {
    const list: ResolvedCategory[] = records.map((r) => {
      const filteredDeals = r.data.deals.filter((id) => validDealIds.has(id));
      return {
        ...r.data,
        deals: filteredDeals.length > 0 ? filteredDeals : [DEFAULT_DEAL_ID],
        fields: Array.isArray(r.data.fields) ? r.data.fields : [],
        recordId: r.id,
      };
    });
    const hasEtc = list.some((c) => c.catId === DEFAULT_CATEGORY_ID);
    if (!hasEtc) {
      list.push({
        catId: DEFAULT_CATEGORY_ID,
        icon: '✨',
        name: t('categories.etc'),
        kind: 'both',
        deals: deals.map((d) => d.dealId),
        fields: [],
        recordId: null,
      });
    }
    // Keep 'etc' at the end
    return list.sort((a, b) => {
      if (a.catId === DEFAULT_CATEGORY_ID) return 1;
      if (b.catId === DEFAULT_CATEGORY_ID) return -1;
      return 0;
    });
  }
  return DEFAULT_CATEGORY_SPECS.map((spec) => ({
    catId: spec.catId,
    icon: spec.icon,
    name: t(spec.nameKey),
    kind: spec.kind,
    deals: spec.deals.filter((id) => validDealIds.has(id)),
    fields: [],
    recordId: null,
  }));
}

export function findCategory(
  categories: readonly ResolvedCategory[],
  catId: string,
): ResolvedCategory {
  const found = categories.find((c) => c.catId === catId);
  if (found) return found;
  const etc = categories.find((c) => c.catId === DEFAULT_CATEGORY_ID);
  if (etc) return etc;
  if (categories[0]) return categories[0];
  return {
    catId: DEFAULT_CATEGORY_ID,
    icon: '✨',
    name: DEFAULT_CATEGORY_ID,
    kind: 'both',
    deals: [DEFAULT_DEAL_ID],
    fields: [],
    recordId: null,
  };
}

export function findDeal(deals: readonly ResolvedDeal[], dealId: string): ResolvedDeal {
  const found = deals.find((d) => d.dealId === dealId);
  if (found) return found;
  if (deals[0]) return deals[0];
  return { dealId: DEFAULT_DEAL_ID, name: DEFAULT_DEAL_ID, hasPrice: false, recordId: null };
}

export function fieldsFor(category: ResolvedCategory, type: ListingType): CategoryField[] {
  return category.fields.filter((f) => f.on === 'both' || f.on === type);
}

export function listingFacts(
  listing: ListingData,
  categories: readonly ResolvedCategory[],
): Array<{ label: string; value: string }> {
  const cat = findCategory(categories, listing.catId);
  const fields = fieldsFor(cat, listing.type);
  const result: Array<{ label: string; value: string }> = [];
  for (const field of fields) {
    const val = listing.fields[field.id];
    if (val && val.trim()) {
      result.push({ label: field.label, value: val.trim() });
    }
  }
  return result;
}

export function formatListingPrice(
  listing: ListingData,
  deals: readonly ResolvedDeal[],
  currencySymbol: string,
): string {
  const d = findDeal(deals, listing.dealId);
  if (d.hasPrice && listing.price !== null && listing.price > 0) {
    return `${listing.price} ${currencySymbol} · ${d.name}`;
  }
  return d.name;
}

export function filterBoardListings(
  records: readonly AppRecord<ListingData>[],
  mode: ListingType,
  filter: BoardFilter,
  categories: readonly ResolvedCategory[],
): AppRecord<ListingData>[] {
  const query = filter.q.trim().toLowerCase();
  return records.filter((rec) => {
    const x = rec.data;
    if (x.status !== 'active') return false;
    if (x.type !== mode) return false;
    if (filter.kind && x.kind !== filter.kind) return false;
    if (filter.catId && x.catId !== filter.catId) return false;
    if (filter.dealId && x.dealId !== filter.dealId) return false;
    for (const [fieldId, expected] of Object.entries(filter.customFields)) {
      if (expected && x.fields[fieldId] !== expected) return false;
    }
    if (query) {
      const cat = findCategory(categories, x.catId);
      const haystack = [x.title, x.desc, cat.name, rec.ownerName || '', ...Object.values(x.fields)]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function filterAdminListings(
  records: readonly AppRecord<ListingData>[],
  filter: AdminFilter,
): AppRecord<ListingData>[] {
  const query = filter.q.trim().toLowerCase();
  return records.filter((rec) => {
    const x = rec.data;
    if (filter.catId && x.catId !== filter.catId) return false;
    if (filter.dealId && x.dealId !== filter.dealId) return false;
    if (filter.kind && x.kind !== filter.kind) return false;
    if (filter.type && x.type !== filter.type) return false;
    if (filter.status) {
      if (filter.status === 'reported') {
        if (!x.reported) return false;
      } else if (x.status !== filter.status) {
        return false;
      }
    }
    if (query) {
      const haystack = [x.title, x.desc, rec.ownerName || '', x.phone].join(' ').toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function cleanPhoneForHref(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

export function isValidPhone(phone: string): boolean {
  return phone.replace(/\D/g, '').length >= 7;
}
