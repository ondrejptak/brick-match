"use client"

import {
  DownloadIcon,
  EllipsisIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { parseApiError } from "@/lib/api/client"
import { useExportOwnedPartsMutation } from "@/lib/queries"

type ActiveFilter = {
  label: string
  onClear: () => void
}

type ListHeaderProps = {
  totalItems: number
  activeFilters: ActiveFilter[]
  onImportCsv: () => void
  onClearCollection: () => void
}

const ListHeader = ({
  totalItems,
  activeFilters,
  onImportCsv,
  onClearCollection,
}: ListHeaderProps) => {
  const { mutate: exportOwnedParts, isPending: isExporting } =
    useExportOwnedPartsMutation()

  const handleExport = () => {
    if (isExporting) return

    exportOwnedParts(undefined, {
      onSuccess: () => {
        toast.success("CSV downloaded.")
      },
      onError: (error: unknown) => {
        const apiError = parseApiError(error)
        toast.error(apiError?.body.message ?? "Failed to export owned parts.")
      },
    })
  }

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-semibold text-muted-foreground text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          {totalItems} part{totalItems === 1 ? "" : "s"}
        </span>
        {activeFilters.map((filter) => (
          <Button
            key={filter.label}
            type="button"
            variant="outline"
            size="sm"
            className="h-auto rounded-full border-primary/20 bg-primary/10 px-2.5 py-1 font-black text-primary text-xs hover:bg-primary/20"
            onClick={filter.onClear}
          >
            {filter.label}
            <XIcon className="size-3" aria-hidden />
          </Button>
        ))}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="font-semibold"
            />
          }
        >
          <EllipsisIcon className="size-4" aria-hidden />
          Collection
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40" sideOffset={8}>
          <DropdownMenuItem
            onClick={handleExport}
            disabled={isExporting}
            className="cursor-pointer"
          >
            <DownloadIcon />
            {isExporting ? "Exporting…" : "Export CSV"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onImportCsv} className="cursor-pointer">
            <UploadIcon />
            Import CSV
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={onClearCollection}
            className="cursor-pointer"
          >
            <Trash2Icon />
            Clear entire collection…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export default ListHeader
