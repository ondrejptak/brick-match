import type { PartCategory } from "@brick-match/shared-types"
import { describe, expect, it } from "vitest"
import { filterPartCategoriesByIds } from "./category"

describe("owned-parts/category", () => {
  describe("filterPartCategoriesByIds", () => {
    const categories: PartCategory[] = [
      { id: 11, name: "Bricks" },
      { id: 14, name: "Plates" },
      { id: 19, name: "Tiles" },
    ]

    it("should keep includeCategoryIds that are not in the owned list", () => {
      expect(filterPartCategoriesByIds(categories, [11], [19])).toEqual([
        categories[0],
        categories[2],
      ])
    })

    it("should return an empty array when nothing matches", () => {
      expect(filterPartCategoriesByIds(categories, [99])).toEqual([])
    })

    it("should preserve catalog order rather than the id list order", () => {
      expect(filterPartCategoriesByIds(categories, [19, 11])).toEqual([
        categories[0],
        categories[2],
      ])
    })

    it("should include a category only once when it is in both id lists", () => {
      expect(filterPartCategoriesByIds(categories, [11, 19], [19])).toEqual([
        categories[0],
        categories[2],
      ])
    })

    it("should ignore includeCategoryIds that are not in the catalog", () => {
      expect(filterPartCategoriesByIds(categories, [11], [99])).toEqual([
        categories[0],
      ])
    })
  })
})
