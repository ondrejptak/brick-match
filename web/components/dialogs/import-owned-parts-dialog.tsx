"use client"

import { useEffect, useRef, useState } from "react"
import toast from "react-hot-toast"
import { parseApiError } from "@/lib/api/client"
import { useImportOwnedPartsMutation } from "@/lib/queries"
import { cn } from "@/lib/utils"
import { searchSurfaceClassName } from "../search/search"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"

type ImportOwnedPartsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const ImportOwnedPartsDialog = ({
  open,
  onOpenChange,
}: ImportOwnedPartsDialogProps) => {
  const { mutate, isPending } = useImportOwnedPartsMutation()
  const [file, setFile] = useState<File | null>(null)
  const [isReading, setIsReading] = useState(false)
  const fileReadIdRef = useRef(0)
  const inFlightRef = useRef(false)
  const mutationPendingRef = useRef(false)
  const isBusy = isPending || isReading

  const releaseInFlight = () => {
    inFlightRef.current = false
    setIsReading(false)
  }

  const invalidateFileRead = () => {
    fileReadIdRef.current += 1
  }

  useEffect(() => {
    return () => {
      fileReadIdRef.current += 1
    }
  }, [])

  const closeDialog = () => {
    invalidateFileRead()
    setFile(null)
    onOpenChange(false)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && mutationPendingRef.current) {
      return
    }

    if (!nextOpen) {
      invalidateFileRead()
      setFile(null)
    }
    onOpenChange(nextOpen)
  }

  const handleImport = async () => {
    if (inFlightRef.current || isPending) {
      return
    }

    if (!file) {
      toast.error("Choose a CSV file to import.")
      return
    }

    inFlightRef.current = true
    setIsReading(true)

    const selectedFile = file
    invalidateFileRead()
    const readId = fileReadIdRef.current

    let csv: string
    try {
      csv = await selectedFile.text()
    } catch {
      if (readId !== fileReadIdRef.current) {
        releaseInFlight()
        return
      }
      toast.error("Failed to read the selected file.")
      releaseInFlight()
      return
    }

    if (readId !== fileReadIdRef.current) {
      releaseInFlight()
      return
    }

    mutationPendingRef.current = true
    mutate(
      { csv },
      {
        onSuccess: (response) => {
          closeDialog()
          const { importedCount, addedCount, updatedCount } = response.data
          toast.success(
            `Imported ${importedCount} part${importedCount === 1 ? "" : "s"} (${addedCount} added, ${updatedCount} updated).`,
          )
        },
        onError: (error) => {
          const apiError = parseApiError(error)
          toast.error(apiError?.body.message ?? "Failed to import owned parts.")
        },
        onSettled: () => {
          mutationPendingRef.current = false
          releaseInFlight()
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>Import CSV</DialogTitle>
          <DialogDescription>
            Upload a Part, Color, Quantity CSV. Matching quantities are added to
            your current collection.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="owned-parts-import-file">CSV file</Label>
          <Input
            id="owned-parts-import-file"
            type="file"
            accept=".csv,text/csv"
            disabled={isBusy}
            className={cn(searchSurfaceClassName)}
            onChange={(event) => {
              invalidateFileRead()
              setFile(event.target.files?.[0] ?? null)
            }}
          />
        </div>

        <DialogFooter className="flex-col gap-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            disabled={isBusy || file == null}
            className="h-10 w-full sm:w-auto"
            onClick={() => {
              void handleImport()
            }}
          >
            {isBusy ? "Importing…" : "Import"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            className="h-10 w-full sm:w-auto"
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ImportOwnedPartsDialog
