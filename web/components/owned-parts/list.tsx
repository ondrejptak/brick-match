"use client"

import type { GetOwnedPartsApiResponse } from "@brick-match/shared-types"
import { useQueryClient } from "@tanstack/react-query"
import { useQueryStates } from "nuqs"
import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import toast from "react-hot-toast"
import Pagination from "@/components/layout/pagination"
import CategoryHeader from "@/components/owned-parts/category-header"
import ListEmpty from "@/components/owned-parts/list-empty"
import ListHeader from "@/components/owned-parts/list-header"
import OwnedPart from "@/components/owned-parts/owned-part"
import { AsyncQueryState } from "@/components/query/async-query-state"
import OwnedPartsListSkeleton from "@/components/skeletons/owned-parts-list"
import { Button } from "@/components/ui/button"
import { FILTER_DEBOUNCE_MS } from "@/constants"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { parseApiError } from "@/lib/api/client"
import {
  ownedPartsSearchParams,
  toOwnedPartsQuery,
} from "@/lib/owned-parts/search-params"
import {
  ownedPartsQueryOptions,
  useCatalogColors,
  useCatalogPartCategories,
  useOwnedParts,
} from "@/lib/queries"
import ImportOwnedPartsDialog from "../dialogs/import-owned-parts-dialog"
import OwnedPartDialog from "../dialogs/owned-part-dialog"
import RemoveAllPartsDialog from "../dialogs/remove-all-parts-dialog"

function isEmptyOwnedParts(
  data: GetOwnedPartsApiResponse,
  hasFilters: boolean,
) {
  return !hasFilters && data.data.items.length === 0
}

function ownedPartKey(part: { partNum: string; colorId: number }) {
  return `${part.partNum}:${part.colorId}`
}

const List = () => {
  const [selectedPartKey, setSelectedPartKey] = useState<string | null>(null)
  const [removeAllOpen, setRemoveAllOpen] = useState(false)
  const [removeAllTotalItems, setRemoveAllTotalItems] = useState(0)
  const [importOpen, setImportOpen] = useState(false)
  const queryClient = useQueryClient()
  const [queryParams, setQueryParams] = useQueryStates(ownedPartsSearchParams)
  const colors = useCatalogColors()
  const partCategories = useCatalogPartCategories()

  const debouncedSearch = useDebouncedValue(
    queryParams.search,
    FILTER_DEBOUNCE_MS,
  )
  const query = toOwnedPartsQuery({
    ...queryParams,
    search: debouncedSearch,
  })
  const ownedParts = useOwnedParts(query)

  const listQueryKey = useMemo(
    () =>
      `${debouncedSearch}|${queryParams.page}|${queryParams.colorId ?? ""}|${queryParams.partCategoryId ?? ""}`,
    [
      debouncedSearch,
      queryParams.page,
      queryParams.colorId,
      queryParams.partCategoryId,
    ],
  )
  const prevListQueryKey = useRef<string | null>(null)

  const selectedPart =
    ownedParts.data?.data.items.find(
      (p) => ownedPartKey(p) === selectedPartKey,
    ) ?? null

  useEffect(() => {
    if (prevListQueryKey.current !== listQueryKey) {
      prevListQueryKey.current = listQueryKey
      setSelectedPartKey(null)
    }
  }, [listQueryKey])

  useEffect(() => {
    if (selectedPartKey && ownedParts.data && !selectedPart) {
      setSelectedPartKey(null)
    }
  }, [selectedPartKey, selectedPart, ownedParts.data])

  const activeFilters = useMemo(() => {
    const filters: { label: string; onClear: () => void }[] = []

    if (queryParams.colorId != null) {
      const colorName =
        colors.data?.find((color) => color.colorId === queryParams.colorId)
          ?.name ?? `Color ${queryParams.colorId}`

      filters.push({
        label: colorName,
        onClear: () => {
          void setQueryParams({ colorId: null, page: 1 })
        },
      })
    }

    if (queryParams.partCategoryId != null) {
      const categoryName =
        partCategories.data?.find(
          (category) => category.id === queryParams.partCategoryId,
        )?.name ?? `Category ${queryParams.partCategoryId}`

      filters.push({
        label: categoryName,
        onClear: () => {
          void setQueryParams({ partCategoryId: null, page: 1 })
        },
      })
    }

    if (queryParams.search.trim()) {
      filters.push({
        label: `"${queryParams.search.trim()}"`,
        onClear: () => {
          void setQueryParams({ search: "", page: 1 })
        },
      })
    }

    return filters
  }, [
    colors.data,
    partCategories.data,
    queryParams.colorId,
    queryParams.partCategoryId,
    queryParams.search,
    setQueryParams,
  ])

  const hasFilters =
    queryParams.search.trim().length > 0 ||
    queryParams.colorId != null ||
    queryParams.partCategoryId != null

  return (
    <>
      <AsyncQueryState
        isLoading={ownedParts.isPending}
        isFetching={ownedParts.isFetching}
        isError={ownedParts.isError}
        isSuccess={ownedParts.isSuccess}
        isStale={ownedParts.isStale}
        error={ownedParts.error}
        data={ownedParts.data}
        isEmpty={(data) => isEmptyOwnedParts(data, hasFilters)}
        onRetry={() => void ownedParts.refetch()}
        skeleton={<OwnedPartsListSkeleton />}
        empty={
          <ListEmpty
            hasFilters={hasFilters}
            onImportCsv={() => setImportOpen(true)}
          />
        }
        errorFallback={(error, retry) => (
          <div className="space-y-3 rounded-2xl border-2 border-destructive/30 bg-destructive/5 p-4">
            <p className="text-destructive text-sm">{error.message}</p>
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          </div>
        )}
      >
        {(data) => (
          <>
            <ListHeader
              totalItems={data.meta.totalItems}
              activeFilters={activeFilters}
              onImportCsv={() => setImportOpen(true)}
              onClearCollection={async () => {
                try {
                  const totalItems = hasFilters
                    ? (
                        await queryClient.ensureQueryData(
                          ownedPartsQueryOptions({ page: 1, pageSize: 1 }),
                        )
                      ).meta.totalItems
                    : data.meta.totalItems

                  setRemoveAllTotalItems(totalItems)
                  setRemoveAllOpen(true)
                } catch (error) {
                  toast.error(
                    parseApiError(error)?.body.message ??
                      "Failed to load the collection size.",
                  )
                }
              }}
            />

            {data.data.items.length === 0 ? (
              <ListEmpty hasFilters={hasFilters} />
            ) : (
              <>
                <div
                  className="grid gap-3"
                  style={{
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(130px, 1fr))",
                  }}
                >
                  {data.data.items.map((part, index) => {
                    const previousPart =
                      index > 0 ? data.data.items[index - 1] : null
                    const showCategoryHeader =
                      queryParams.partCategoryId == null &&
                      part.partCategoryName !== previousPart?.partCategoryName

                    return (
                      <Fragment key={`${part.partNum}-${part.colorId}`}>
                        {showCategoryHeader ? (
                          <CategoryHeader name={part.partCategoryName} />
                        ) : null}
                        <OwnedPart
                          part={part}
                          onClick={() => setSelectedPartKey(ownedPartKey(part))}
                        />
                      </Fragment>
                    )
                  })}
                </div>

                <Pagination
                  page={data.meta.page}
                  totalPages={data.meta.totalPages}
                  ariaLabel="Owned parts pagination"
                />
              </>
            )}
          </>
        )}
      </AsyncQueryState>
      <OwnedPartDialog
        selectedPart={selectedPart}
        setSelectedPart={() => setSelectedPartKey(null)}
        listQuery={query}
      />
      <RemoveAllPartsDialog
        open={removeAllOpen}
        onOpenChange={setRemoveAllOpen}
        totalItems={removeAllTotalItems}
      />
      <ImportOwnedPartsDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
  )
}

export default List
