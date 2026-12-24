export const LISTINGS_COLLECTION = 'listings';
export const CATEGORIES_COLLECTION = 'categories';
export const DEALS_COLLECTION = 'deals';
export const ALERTS_COLLECTION = 'alerts';
export const SAVED_COLLECTION = 'saved';

export const DEFAULT_CATEGORY_ID = 'etc';
export const DEFAULT_DEAL_ID = 'free';
export const MAX_PHOTOS = 3;

export type ListingType = 'offer' | 'seek';
export type ItemKind = 'item' | 'service';
export type CategoryKind = 'item' | 'service' | 'both';
export type ListingStatus = 'active' | 'lent' | 'done' | 'hidden';
export type FieldType = 'text' | 'number' | 'date' | 'choice';
export type FieldOn = 'both' | 'offer' | 'seek';

export type CategoryField = {
  id: string;
  label: string;
  type: FieldType;
  on: FieldOn;
  required: boolean;
  options: string[];
  filter: boolean;
};

export type DealData = {
  dealId: string;
  name: string;
  hasPrice: boolean;
};

export type CategoryData = {
  catId: string;
  icon: string;
  name: string;
  kind: CategoryKind;
  deals: string[];
  fields: CategoryField[];
};

export type ListingData = {
  type: ListingType;
  kind: ItemKind;
  catId: string;
  title: string;
  desc: string;
  dealId: string;
  price: number | null;
  phone: string;
  fields: Record<string, string>;
  photos: string[];
  status: ListingStatus;
  reported: boolean;
};

export type AlertData = {
  catId: string;
  type: ListingType;
  lastSeenAt: string;
};

export type SavedData = {
  listingId: string;
};

export type ResolvedDeal = DealData & {
  recordId: string | null;
};

export type ResolvedCategory = CategoryData & {
  recordId: string | null;
};

export type DefaultDealSpec = {
  dealId: string;
  nameKey: string;
  hasPrice: boolean;
};

export type DefaultCategorySpec = {
  catId: string;
  icon: string;
  nameKey: string;
  kind: CategoryKind;
  deals: string[];
};

export const DEFAULT_DEAL_SPECS: readonly DefaultDealSpec[] = [
  { dealId: 'free', nameKey: 'deals.free', hasPrice: false },
  { dealId: 'paid', nameKey: 'deals.paid', hasPrice: true },
  { dealId: 'sale', nameKey: 'deals.sale', hasPrice: true },
  { dealId: 'lend', nameKey: 'deals.lend', hasPrice: false },
  { dealId: 'swap', nameKey: 'deals.swap', hasPrice: false },
  { dealId: 'volunteer', nameKey: 'deals.volunteer', hasPrice: false },
];

export const DEFAULT_CATEGORY_SPECS: readonly DefaultCategorySpec[] = [
  {
    catId: 'baby',
    icon: '🧸',
    nameKey: 'categories.baby',
    kind: 'service',
    deals: ['paid', 'free'],
  },
  {
    catId: 'gear',
    icon: '🔧',
    nameKey: 'categories.gear',
    kind: 'item',
    deals: ['lend', 'paid'],
  },
  {
    catId: 'second',
    icon: '🚲',
    nameKey: 'categories.second',
    kind: 'item',
    deals: ['sale', 'free', 'swap'],
  },
  {
    catId: 'food',
    icon: '🍞',
    nameKey: 'categories.food',
    kind: 'item',
    deals: ['sale', 'free'],
  },
  {
    catId: 'serv',
    icon: '🎓',
    nameKey: 'categories.serv',
    kind: 'service',
    deals: ['paid', 'free'],
  },
  {
    catId: 'hand',
    icon: '🤝',
    nameKey: 'categories.hand',
    kind: 'service',
    deals: ['volunteer'],
  },
  {
    catId: 'pets',
    icon: '🐾',
    nameKey: 'categories.pets',
    kind: 'service',
    deals: ['paid', 'free'],
  },
  {
    catId: 'prod',
    icon: '🍋',
    nameKey: 'categories.prod',
    kind: 'item',
    deals: ['sale', 'free', 'swap'],
  },
  {
    catId: 'etc',
    icon: '✨',
    nameKey: 'categories.etc',
    kind: 'both',
    deals: ['free', 'paid', 'sale', 'lend', 'swap', 'volunteer'],
  },
];

/**
 * Compresses an uploaded image into a compact JPEG data URL so up to 3 photos fit
 * comfortably inside the SDK's ~16 KB record limit.
 */
export function compressPhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.5));
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}
