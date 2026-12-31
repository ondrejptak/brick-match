import {
  type OwnedPartsFiltersApiResponse,
  OwnedPartsFiltersApiResponseSchema,
  type OwnedPartsFiltersResponse,
} from "@brick-match/shared-types"
import { queryOptions, useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api/client"
import { queryKeys } from "@/lib/queries/keys"

const OWNED_PARTS_FILTERS_STALE_TIME = 30_000

export async function fetchOwnedPartsFilters(): Promise<OwnedPartsFiltersApiResponse> {
  return apiFetch("/api/v1/owned-parts/filters", {
    schema: OwnedPartsFiltersApiResponseSchema,
  })
}

export function ownedPartsFiltersQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.ownedParts.filters(),
    queryFn: fetchOwnedPartsFilters,
    staleTime: OWNED_PARTS_FILTERS_STALE_TIME,
    select: (response): OwnedPartsFiltersResponse => response.data,
  })
}

export function useOwnedPartsFilters(enabled: boolean) {
  return useQuery({
    ...ownedPartsFiltersQueryOptions(),
    enabled,
  })
}
