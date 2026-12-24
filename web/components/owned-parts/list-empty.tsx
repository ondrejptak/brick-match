import { SearchIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

type ListEmptyProps = {
  hasFilters: boolean
  onImportCsv?: () => void
}

const ListEmpty = ({ hasFilters, onImportCsv }: ListEmptyProps) => {
  return (
    <div className="rounded-2xl border-2 border-border bg-card py-16 text-center">
      <SearchIcon
        className="mx-auto mb-3 size-10 text-muted-foreground opacity-30"
        aria-hidden
      />
      <p className="font-black text-muted-foreground">
        {hasFilters
          ? "No parts match your filters"
          : "Your collection is empty"}
      </p>
      {!hasFilters && onImportCsv ? (
        <Button type="button" className="mt-4" onClick={onImportCsv}>
          Import CSV
        </Button>
      ) : null}
    </div>
  )
}

export default ListEmpty
