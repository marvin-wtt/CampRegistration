import type { Identifiable } from './Identifiable.js';
import type { Translatable } from './Translatable.js';

export type FinanceCategoryKind = 'EXPENSE' | 'INCOME';

/**
 * Per event. A category with a `parentId` is a leaf; one without is either a
 * group (it has children) or a leaf at the top level. Only leaves hold
 * records; expense and income categories are separate lists.
 */
export interface FinanceCategory extends Identifiable {
  kind: FinanceCategoryKind;
  parentId: string | null;
  name: Translatable;
  caption?: Translatable | null;
  position: number;
  archivedAt: string | null;
  /**
   * Records filed under it — expenses or income, by its kind. A used
   * category can only be archived.
   */
  recordCount: number;
}

export interface FinanceCategoryCreateData {
  caption?: Translatable | null | undefined;
  kind?: FinanceCategoryKind | undefined;
  parentId?: string | null | undefined;
  name: Translatable;
  position?: number | undefined;
}

export interface FinanceCategoryUpdateData {
  caption?: Translatable | null | undefined;
  name?: Translatable | undefined;
  archived?: boolean | undefined;
}

/** The whole tree's order in one request: drag to reorder and regroup. */
export interface FinanceCategoryOrderData {
  items: {
    id: string;
    parentId: string | null;
    position: number;
  }[];
}
