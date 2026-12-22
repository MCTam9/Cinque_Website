import type { MetalType } from '@/types';
import { SHOP_CATEGORIES } from '@/lib/shop/categories';

/**
 * The Shop's material groups — how the catalog is laid out and what the
 * sidebar lists. Gold comes first, then silver, then everything else.
 *
 * Kept dependency-free like categories.ts. A piece's group comes from its
 * default variant — the same variant whose material its card shows — so a
 * card never sits under a heading that contradicts its own Material row.
 */
export const MATERIAL_GROUPS = [
  {
    value: 'gold',
    label: 'Gold',
    metals: [
      '9ct_gold',
      '9ct_rose_gold',
      '9ct_white_gold',
      '14ct_gold',
      '14ct_rose_gold',
      '14ct_white_gold',
      '18ct_gold',
      '18ct_rose_gold',
      '18ct_white_gold',
    ],
  },
  { value: 'silver', label: 'Silver', metals: ['sterling_silver'] },
  // Gold vermeil, platinum, brass and mixed ("custom") materials.
  { value: 'other', label: 'Other', metals: [] },
] as const satisfies readonly {
  value: string;
  label: string;
  metals: readonly MetalType[];
}[];

export type MaterialGroup = (typeof MATERIAL_GROUPS)[number]['value'];

/** The group a metal belongs to; anything unlisted (or missing) is "other". */
export function materialGroupOf(metal?: MetalType): MaterialGroup {
  const found = MATERIAL_GROUPS.find((g) =>
    (g.metals as readonly MetalType[]).includes(metal as MetalType)
  );
  return found?.value ?? 'other';
}

/** Whether a variant is (or includes) sterling silver: what the EU silver pause applies to. */
export function hasSilver(v: { metalType?: string; metals?: readonly string[] | null }): boolean {
  return v.metalType === 'sterling_silver' || !!v.metals?.includes('sterling_silver');
}

/**
 * The listed metals, most precious first: how a mixed-metal variant names its
 * metals ("9ct Yellow Gold & Sterling Silver").
 */
export const METAL_VALUE_ORDER: readonly MetalType[] = [
  '18ct_gold',
  '18ct_rose_gold',
  '18ct_white_gold',
  '14ct_gold',
  '14ct_rose_gold',
  '14ct_white_gold',
  '9ct_gold',
  '9ct_rose_gold',
  '9ct_white_gold',
  'platinum',
  'sterling_silver',
  'gold_vermeil',
  'brass',
];

/** A mixed variant's metals, deduplicated, most precious first. */
export function metalsByValue(metals?: readonly MetalType[] | null): MetalType[] {
  return METAL_VALUE_ORDER.filter((m) => metals?.includes(m));
}

/**
 * The group a variant is listed under. A mixed-metal piece goes under its most
 * precious group: any gold puts it under Gold, else any silver under Silver.
 */
export function variantMaterialGroup(
  v?: { metalType?: MetalType; metals?: readonly MetalType[] | null } | null
): MaterialGroup {
  if (v?.metalType !== 'mixed') return materialGroupOf(v?.metalType);
  const groups = (v.metals ?? []).map(materialGroupOf);
  return MATERIAL_GROUPS.find((g) => groups.includes(g.value))?.value ?? 'other';
}

/**
 * Catalog order: by material group (gold first), then by category in sidebar
 * order, then A–Z by title. Anything without a known category goes last
 * within its group. `groupOf` says which group an item is in.
 */
export function sortByMaterialThenCategory<T extends { category?: string; title: string }>(
  items: T[],
  groupOf: (item: T) => MaterialGroup
): T[] {
  const groupRank = (g: MaterialGroup) => MATERIAL_GROUPS.findIndex((m) => m.value === g);
  const categoryRank = (c?: string) => {
    const i = SHOP_CATEGORIES.findIndex((cat) => cat.value === c);
    return i === -1 ? SHOP_CATEGORIES.length : i;
  };
  return [...items].sort(
    (a, b) =>
      groupRank(groupOf(a)) - groupRank(groupOf(b)) ||
      categoryRank(a.category) - categoryRank(b.category) ||
      a.title.localeCompare(b.title, 'en-GB', { sensitivity: 'base' })
  );
}

/** Stone types, as the Admin lists them and the site names them. */
export const STONE_TYPES = [
  { title: 'Diamond', value: 'diamond' },
  { title: 'Lab-Grown Diamond', value: 'lab_diamond' },
  { title: 'Sapphire', value: 'sapphire' },
  { title: 'Emerald', value: 'emerald' },
  { title: 'Ruby', value: 'ruby' },
  { title: 'Pearl', value: 'pearl' },
  { title: 'Moonstone', value: 'moonstone' },
  { title: 'Topaz', value: 'topaz' },
  { title: 'None', value: 'none' },
] as const;

/** "Pearl" for 'pearl'; nothing for no stone (or "None"). */
export function stoneLabel(type?: string | null): string | undefined {
  if (!type || type === 'none') return undefined;
  return STONE_TYPES.find((s) => s.value === type)?.title;
}
