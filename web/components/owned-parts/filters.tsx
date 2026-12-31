"use client"

import { useQueryStates } from "nuqs"
import { useState } from "react"
import { AsyncQueryState } from "@/components/query/async-query-state"
import { searchSurfaceClassName } from "@/components/search/search"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FieldLabel } from "@/components/ui/field-label"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import SearchableSelect from "@/components/ui/searchable-select"
import { PAGE_SIZE_OPTIONS } from "@/constants"
import {
  filterPartCategoriesByIds,
  toPartCategoryOptions,
} from "@/lib/owned-parts/category"
import { filterColorsByIds, toColorOptions } from "@/lib/owned-parts/color"
import {
  DEFAULT_OWNED_PARTS_PAGE_SIZE,
  ownedPartsSearchParams,
} from "@/lib/owned-parts/search-params"
import {
  useCatalogColors,
  useCatalogPartCategories,
  useOwnedPartsFilters,
} from "@/lib/queries"
import { cn } from "@/lib/utils"
import SelectErrorFallback from "../fallbacks/select-error"
import FilterSelect from "../skeletons/filter-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select"

export { fieldLabelClassName as labelClassName } from "@/components/ui/field-label"

const Filters = () => {
  const [queryParams, setQueryParams] = useQueryStates(ownedPartsSearchParams)
  const [ownedOnly, setOwnedOnly] = useState(false)
  const colors = useCatalogColors()
  const partCategories = useCatalogPartCategories()
  const ownedFilters = useOwnedPartsFilters(ownedOnly)

  const colorOptions =
    colors.data == null
      ? undefined
      : ownedOnly
        ? ownedFilters.data
          ? filterColorsByIds(
              colors.data,
              ownedFilters.data.colorIds,
              queryParams.colorId != null ? [queryParams.colorId] : [],
            )
          : undefined
        : colors.data

  const categoryOptions =
    partCategories.data == null
      ? undefined
      : ownedOnly
        ? ownedFilters.data
          ? filterPartCategoriesByIds(
              partCategories.data,
              ownedFilters.data.partCategoryIds,
              queryParams.partCategoryId != null
                ? [queryParams.partCategoryId]
                : [],
            )
          : undefined
        : partCategories.data

  return (
    <div className="mb-6 flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <FieldLabel htmlFor="owned-parts-search">Search</FieldLabel>
          <Input
            id="owned-parts-search"
            type="search"
            placeholder="Part name or number…"
            value={queryParams.search}
            onChange={(event) => {
              void setQueryParams({
                search: event.target.value,
                page: 1,
              })
            }}
            className={cn("h-9 font-semibold", searchSurfaceClassName)}
          />
        </div>

        <AsyncQueryState
          isLoading={colors.isPending || (ownedOnly && ownedFilters.isPending)}
          isFetching={
            colors.isFetching || (ownedOnly && ownedFilters.isFetching)
          }
          isError={colors.isError || (ownedOnly && ownedFilters.isError)}
          isSuccess={colors.isSuccess && (!ownedOnly || ownedFilters.isSuccess)}
          isStale={colors.isStale || (ownedOnly && ownedFilters.isStale)}
          error={colors.error ?? (ownedOnly ? ownedFilters.error : null)}
          data={colorOptions}
          onRetry={() => {
            void colors.refetch()
            if (ownedOnly) {
              void ownedFilters.refetch()
            }
          }}
          skeleton={<FilterSelect label="Color" />}
          errorFallback={SelectErrorFallback}
        >
          {(data) => (
            <SearchableSelect
              id="owned-parts-color"
              label="Color"
              placeholder="All colors"
              emptyMessage="No colors found."
              value={queryParams.colorId}
              onValueChange={(colorId) => {
                void setQueryParams({ colorId, page: 1 })
              }}
              options={toColorOptions(data)}
              triggerClassName={searchSurfaceClassName}
            />
          )}
        </AsyncQueryState>

        <AsyncQueryState
          isLoading={
            partCategories.isPending || (ownedOnly && ownedFilters.isPending)
          }
          isFetching={
            partCategories.isFetching || (ownedOnly && ownedFilters.isFetching)
          }
          isError={
            partCategories.isError || (ownedOnly && ownedFilters.isError)
          }
          isSuccess={
            partCategories.isSuccess && (!ownedOnly || ownedFilters.isSuccess)
          }
          isStale={
            partCategories.isStale || (ownedOnly && ownedFilters.isStale)
          }
          error={
            partCategories.error ?? (ownedOnly ? ownedFilters.error : null)
          }
          data={categoryOptions}
          onRetry={() => {
            void partCategories.refetch()
            if (ownedOnly) {
              void ownedFilters.refetch()
            }
          }}
          skeleton={<FilterSelect label="Category" />}
          errorFallback={SelectErrorFallback}
        >
          {(data) => (
            <SearchableSelect
              id="owned-parts-category"
              label="Category"
              placeholder="All categories"
              emptyMessage="No categories found."
              value={queryParams.partCategoryId}
              onValueChange={(partCategoryId) => {
                void setQueryParams({ partCategoryId, page: 1 })
              }}
              options={toPartCategoryOptions(data)}
              triggerClassName={searchSurfaceClassName}
            />
          )}
        </AsyncQueryState>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="owned-parts-page-size">Page size</FieldLabel>
          <Select
            value={String(queryParams.pageSize)}
            onValueChange={(value) => {
              void setQueryParams({ pageSize: Number(value), page: 1 })
            }}
          >
            <SelectTrigger
              id="owned-parts-page-size"
              className={cn("h-9 w-24 font-semibold", searchSurfaceClassName)}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex h-9 items-center gap-2">
          <Checkbox
            id="owned-parts-owned-only"
            checked={ownedOnly}
            onCheckedChange={(checked) => {
              setOwnedOnly(checked === true)
            }}
          />
          <Label
            htmlFor="owned-parts-owned-only"
            className="cursor-pointer text-sm font-semibold"
          >
            Only colors and categories I own
          </Label>
        </div>

        <Button
          variant="outline"
          onClick={() => {
            setOwnedOnly(false)
            void setQueryParams({
              search: "",
              colorId: null,
              partCategoryId: null,
              page: 1,
              pageSize: DEFAULT_OWNED_PARTS_PAGE_SIZE,
            })
          }}
        >
          Reset filters
        </Button>
      </div>
    </div>
  )
}

export default Filters
