import {
  AddOwnedPartApiResponseSchema,
  type AddOwnedPartRequest,
  AddOwnedPartRequestSchema,
  AddSetApiResponseSchema,
  type AddSetRequest,
  AddSetRequestSchema,
  ApiErrorResponseSchema,
  type GetOwnedPartsApiResponse,
  type GetOwnedPartsQuery,
  ImportOwnedPartsApiResponseSchema,
  type ImportOwnedPartsRequest,
  ImportOwnedPartsRequestSchema,
  type RemoveOwnedPartQuery,
  UpdateOwnedPartApiResponseSchema,
  type UpdateOwnedPartRequest,
  UpdateOwnedPartRequestSchema,
} from "@brick-match/shared-types"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ApiRequestError, apiFetch, buildUrl } from "@/lib/api/client"
import { invalidateCollectionQueries } from "@/lib/queries/invalidation"
import { queryKeys } from "@/lib/queries/keys"

const OWNED_PARTS_EXPORT_PATH = "/api/v1/owned-parts/export"

async function fetchOwnedPartsCsv(): Promise<string> {
  const response = await fetch(buildUrl(OWNED_PARTS_EXPORT_PATH), {
    method: "GET",
    credentials: "include",
    headers: { Accept: "text/csv" },
  })

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const parsed = ApiErrorResponseSchema.safeParse(payload)
    if (parsed.success) {
      throw new ApiRequestError(parsed.data)
    }
    throw new ApiRequestError({
      statusCode: response.status,
      message: response.statusText || "Export failed",
      path: OWNED_PARTS_EXPORT_PATH,
      timestamp: new Date().toISOString(),
    })
  }

  return response.text()
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function useExportOwnedPartsMutation() {
  return useMutation({
    mutationFn: () => fetchOwnedPartsCsv(),
    onSuccess: (csv) => downloadCsv(csv, "owned-parts.csv"),
  })
}

export function useImportOwnedPartsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ImportOwnedPartsRequest) =>
      apiFetch("/api/v1/owned-parts/import", {
        method: "POST",
        body: ImportOwnedPartsRequestSchema.parse(input),
        schema: ImportOwnedPartsApiResponseSchema,
      }),
    onSuccess: async () => {
      await invalidateCollectionQueries(queryClient)
    },
  })
}

type RemoveOwnedPartVariables = RemoveOwnedPartQuery & {
  listQuery: GetOwnedPartsQuery
}

export function useAddOwnedPartMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: AddOwnedPartRequest) =>
      apiFetch("/api/v1/owned-parts", {
        method: "POST",
        body: AddOwnedPartRequestSchema.parse(input),
        schema: AddOwnedPartApiResponseSchema,
      }),
    onSuccess: async () => {
      await invalidateCollectionQueries(queryClient)
    },
  })
}

export function useAddSetMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: AddSetRequest) =>
      apiFetch("/api/v1/owned-parts/sets", {
        method: "POST",
        body: AddSetRequestSchema.parse(input),
        schema: AddSetApiResponseSchema,
      }),
    onSuccess: async () => {
      await invalidateCollectionQueries(queryClient)
    },
  })
}

export function useUpdateOwnedPartMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateOwnedPartRequest) =>
      apiFetch("/api/v1/owned-parts", {
        method: "PATCH",
        body: UpdateOwnedPartRequestSchema.parse(input),
        schema: UpdateOwnedPartApiResponseSchema,
      }),
    onSuccess: async () => {
      await invalidateCollectionQueries(queryClient)
    },
  })
}

export function useRemoveOwnedPartMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ partNum, colorId }: RemoveOwnedPartVariables) =>
      apiFetch("/api/v1/owned-parts", {
        method: "DELETE",
        searchParams: { partNum, colorId },
      }),
    onMutate: async ({ partNum, colorId, listQuery }) => {
      const queryKey = queryKeys.ownedParts.list(listQuery)
      await queryClient.cancelQueries({ queryKey })

      const previousData =
        queryClient.getQueryData<GetOwnedPartsApiResponse>(queryKey)

      if (previousData) {
        queryClient.setQueryData<GetOwnedPartsApiResponse>(queryKey, {
          ...previousData,
          data: {
            items: previousData.data.items.filter(
              (item) => !(item.partNum === partNum && item.colorId === colorId),
            ),
          },
          meta: {
            ...previousData.meta,
            totalItems: Math.max(0, previousData.meta.totalItems - 1),
          },
        })
      }

      return { previousData, queryKey }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(context.queryKey, context.previousData)
      }
    },
    onSettled: async () => {
      await invalidateCollectionQueries(queryClient)
    },
  })
}

export function useRemoveAllOwnedPartsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/owned-parts/all", {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await invalidateCollectionQueries(queryClient)
    },
  })
}
