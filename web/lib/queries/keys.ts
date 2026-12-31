import type {
  GetMatchesQuery,
  GetOwnedPartsQuery,
  SearchPartsQuery,
  SearchSetsQuery,
} from "@brick-match/shared-types"

export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    user: () => [...queryKeys.auth.all, "user"] as const,
  },
  catalog: {
    all: ["catalog"] as const,
    sets: (query: SearchSetsQuery) =>
      [...queryKeys.catalog.all, "sets", query] as const,
    parts: (query: SearchPartsQuery) =>
      [...queryKeys.catalog.all, "parts", query] as const,
    colors: () => [...queryKeys.catalog.all, "colors"] as const,
    partColors: (partNum: string) =>
      [...queryKeys.catalog.all, "partColors", partNum] as const,
    themes: () => [...queryKeys.catalog.all, "themes"] as const,
    partCategories: () => [...queryKeys.catalog.all, "partCategories"] as const,
  },
  ownedParts: {
    all: ["ownedParts"] as const,
    lists: () => [...queryKeys.ownedParts.all, "list"] as const,
    list: (query: GetOwnedPartsQuery) =>
      [...queryKeys.ownedParts.lists(), query] as const,
    filters: () => [...queryKeys.ownedParts.all, "filters"] as const,
  },
  matches: {
    all: ["matches"] as const,
    list: (query: GetMatchesQuery) =>
      [...queryKeys.matches.all, query] as const,
  },
} as const
