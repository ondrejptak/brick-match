import type { PartCategory } from "@brick-match/shared-types"

export function filterPartCategoriesByIds(
  categories: PartCategory[],
  categoryIds: readonly number[],
  includeCategoryIds: readonly number[] = [],
): PartCategory[] {
  const idSet = new Set([...categoryIds, ...includeCategoryIds])
  return categories.filter((category) => idSet.has(category.id))
}

export function toPartCategoryOptions(categories: PartCategory[]) {
  return categories.map((category) => ({
    value: category.id,
    label: category.name,
  }))
}
