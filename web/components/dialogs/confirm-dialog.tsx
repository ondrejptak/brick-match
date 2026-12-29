"use client"

import { Loader2 } from "lucide-react"
import type { ComponentProps } from "react"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"

type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  confirmVariant?: ComponentProps<typeof Button>["variant"]
  isPending?: boolean
  onConfirm: () => void
}

const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "destructive",
  isPending = false,
  onConfirm,
}: ConfirmDialogProps) => {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isPending) {
      return
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant={confirmVariant}
            disabled={isPending}
            className="h-10 w-full sm:w-auto"
            onClick={onConfirm}
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden />
                <span className="sr-only">{confirmLabel}</span>
              </>
            ) : (
              confirmLabel
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            className="h-10 w-full sm:w-auto"
            onClick={() => handleOpenChange(false)}
          >
            {cancelLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ConfirmDialog
