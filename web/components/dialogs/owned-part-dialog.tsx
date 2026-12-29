import type {
  GetOwnedPartsQuery,
  OwnedPartDetail,
} from "@brick-match/shared-types"
import { Loader2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import toast from "react-hot-toast"
import useIsAuthenticated from "@/hooks/use-is-authenticated"
import { parseApiError } from "@/lib/api/client"
import { toColorOptions } from "@/lib/owned-parts/color"
import {
  usePartColorSelect,
  useRemoveOwnedPartMutation,
  useUpdateOwnedPartMutation,
} from "@/lib/queries"
import SelectErrorFallback from "../fallbacks/select-error"
import { AsyncQueryState } from "../query/async-query-state"
import PartImage from "../search/part-image"
import { searchSurfaceClassName } from "../search/search"
import FilterSelect from "../skeletons/filter-select"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"
import QuantityInput from "../ui/quantity-input"
import SearchableSelect from "../ui/searchable-select"
import ConfirmDialog from "./confirm-dialog"

type RemoveTarget = {
  partNum: string
  colorId: number
}

type OwnedPartDialogProps = {
  selectedPart: OwnedPartDetail | null
  setSelectedPart: () => void
  listQuery: GetOwnedPartsQuery
}

function matchesRemoveTarget(
  part: OwnedPartDetail | null,
  target: RemoveTarget | null,
): part is OwnedPartDetail {
  return (
    part !== null &&
    target !== null &&
    part.partNum === target.partNum &&
    part.colorId === target.colorId
  )
}

const OwnedPartDialog = ({
  selectedPart,
  setSelectedPart,
  listQuery,
}: OwnedPartDialogProps) => {
  const [colorId, setColorId] = useState<number | null>(
    selectedPart?.colorId ?? null,
  )
  const [quantity, setQuantity] = useState(selectedPart?.quantity ?? 1)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null)
  const lastKnownPartRef = useRef<OwnedPartDetail | null>(null)
  const colors = usePartColorSelect(
    selectedPart?.partNum ?? null,
    selectedPart ? [selectedPart.colorId] : [],
  )
  const isAuthenticated = useIsAuthenticated()
  const { mutate: removePart, isPending: isRemovingPart } =
    useRemoveOwnedPartMutation()
  const { mutate: updatePart, isPending: isUpdating } =
    useUpdateOwnedPartMutation()

  const isMutating = isUpdating || isRemovingPart

  useEffect(() => {
    setColorId(selectedPart?.colorId ?? null)
    setQuantity(selectedPart?.quantity ?? 1)
  }, [selectedPart])

  const isDirty =
    selectedPart !== null &&
    colorId !== null &&
    (colorId !== selectedPart.colorId || quantity !== selectedPart.quantity)

  const resetConfirm = () => {
    setConfirmOpen(false)
    setRemoveTarget(null)
    lastKnownPartRef.current = null
  }

  const closeEditor = () => {
    setSelectedPart()
    setColorId(null)
    setQuantity(1)
    resetConfirm()
  }

  const handleUpdatePart = () => {
    if (!selectedPart || colorId === null) return
    updatePart(
      {
        from: {
          partNum: selectedPart.partNum,
          colorId: selectedPart.colorId,
        },
        to: {
          partNum: selectedPart.partNum,
          colorId,
          quantity,
        },
      },
      {
        onSuccess: (response) => {
          const { part, merged } = response.data
          if (merged) {
            toast.success(
              `Merged into existing part, now ×${part.quantity} total.`,
            )
          } else if (colorId !== selectedPart.colorId) {
            const color = colors.data?.find(
              (color) => color.colorId === colorId,
            )
            if (color) {
              toast.success(`Color updated to ${color.name}.`)
            }
          } else {
            toast.success(`Updated to ×${quantity} ${selectedPart.partName}.`)
          }
          closeEditor()
        },
        onError: (error) => {
          const apiError = parseApiError(error)
          toast.error(apiError?.body.message ?? "Failed to update part.")
        },
      },
    )
  }

  const handleOpenRemoveConfirm = () => {
    if (!selectedPart) return
    lastKnownPartRef.current = selectedPart
    setRemoveTarget({
      partNum: selectedPart.partNum,
      colorId: selectedPart.colorId,
    })
    setConfirmOpen(true)
  }

  const livePart = matchesRemoveTarget(selectedPart, removeTarget)
    ? selectedPart
    : null
  if (livePart) {
    lastKnownPartRef.current = livePart
  }
  const confirmPart = livePart ?? lastKnownPartRef.current

  const handleRemovePart = () => {
    if (!removeTarget || !confirmPart) return
    const { partNum, colorId: removeColorId } = removeTarget
    const { partName } = confirmPart
    removePart(
      {
        partNum,
        colorId: removeColorId,
        listQuery,
      },
      {
        onSuccess: () => {
          toast.success(`Removed ${partName}`)
          closeEditor()
        },
        onError: (error) => {
          const apiError = parseApiError(error)
          toast.error(apiError?.body.message ?? "Failed to remove part.")
        },
      },
    )
  }

  const confirmDescription = confirmPart
    ? `This will permanently remove ${confirmPart.partName} (${confirmPart.colorName}, ×${confirmPart.quantity}) from your collection. This cannot be undone.`
    : ""

  return (
    <>
      <Dialog
        open={selectedPart !== null}
        onOpenChange={(open) => {
          if (!open && !isRemovingPart) {
            closeEditor()
          }
        }}
      >
        <DialogContent>
          {selectedPart ? (
            <>
              <PartImage
                partNum={selectedPart.partNum}
                colorId={colorId ?? undefined}
                alt={selectedPart.partName}
                variant="hero"
              />
              <DialogHeader>
                <DialogTitle>{selectedPart.partName}</DialogTitle>
                <DialogDescription>{selectedPart.partNum}</DialogDescription>
              </DialogHeader>
              <AsyncQueryState
                isLoading={colors.isPending}
                isFetching={colors.isFetching}
                isError={colors.isError}
                isSuccess={colors.isSuccess}
                isStale={colors.isStale}
                error={colors.error}
                data={colors.data}
                onRetry={() => void colors.refetch()}
                skeleton={<FilterSelect label="Color" />}
                errorFallback={SelectErrorFallback}
              >
                {(data) => (
                  <SearchableSelect
                    id="owned-parts-color"
                    label="Color"
                    placeholder="Select color"
                    emptyMessage="No colors found."
                    value={colorId}
                    onValueChange={(colorId) => {
                      setColorId(colorId)
                    }}
                    options={toColorOptions(data)}
                    triggerClassName={searchSurfaceClassName}
                  />
                )}
              </AsyncQueryState>
              <QuantityInput
                id="part-dialog-quantity"
                value={quantity}
                onValueChange={setQuantity}
                disabled={isMutating}
              />
              <DialogFooter className="flex-col gap-3 sm:flex-row sm:justify-stretch">
                <Button
                  variant="destructive"
                  onClick={handleOpenRemoveConfirm}
                  disabled={!isAuthenticated || isMutating}
                  className="h-10 w-full sm:flex-1 sm:basis-0"
                >
                  Remove Part
                </Button>
                <Button
                  onClick={handleUpdatePart}
                  disabled={
                    !isAuthenticated ||
                    isUpdating ||
                    isRemovingPart ||
                    colorId === null ||
                    !isDirty
                  }
                  className="h-10 w-full sm:flex-1 sm:basis-0"
                >
                  {isUpdating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Update Part"
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open) {
            resetConfirm()
          }
        }}
        title="Remove this part?"
        description={confirmDescription}
        confirmLabel="Remove Part"
        isPending={isRemovingPart}
        onConfirm={handleRemovePart}
      />
    </>
  )
}

export default OwnedPartDialog
