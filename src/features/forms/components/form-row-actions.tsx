"use client";

import Link from "next/link";
import { useRef } from "react";
import {
  Archive,
  Copy,
  Eye,
  FileText,
  MoreHorizontal,
  RotateCcw,
  SquarePen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  archiveFormAction,
  duplicateFormAction,
  restoreFormAction,
} from "@/app/(dashboard)/forms/actions";

interface FormRowActionsProps {
  formId: string;
  title: string;
  canUpdate: boolean;
  canDuplicate: boolean;
  canArchive: boolean;
  canRestore: boolean;
}

/**
 * Contextual actions for a forms-list row. Navigation items are plain links;
 * mutations submit hidden forms to the same Server Actions the form details
 * page uses, so behavior and authorization stay identical.
 */
export function FormRowActions({
  formId,
  title,
  canUpdate,
  canDuplicate,
  canArchive,
  canRestore,
}: FormRowActionsProps) {
  const duplicateRef = useRef<HTMLFormElement>(null);
  const archiveRef = useRef<HTMLFormElement>(null);
  const restoreRef = useRef<HTMLFormElement>(null);
  const hasMutations = canDuplicate || canArchive || canRestore;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              aria-label={`Actions for ${title}`}
            />
          }
        >
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem render={<Link href={`/forms/${formId}`} />}>
            <FileText aria-hidden="true" />
            Open details
          </DropdownMenuItem>
          {canUpdate ? (
            <DropdownMenuItem
              render={<Link href={`/forms/${formId}/builder`} />}
            >
              <SquarePen aria-hidden="true" />
              Open builder
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem render={<Link href={`/forms/${formId}/preview`} />}>
            <Eye aria-hidden="true" />
            Preview
          </DropdownMenuItem>
          {hasMutations ? <DropdownMenuSeparator /> : null}
          {canDuplicate ? (
            <DropdownMenuItem
              onClick={() => duplicateRef.current?.requestSubmit()}
            >
              <Copy aria-hidden="true" />
              Duplicate
            </DropdownMenuItem>
          ) : null}
          {canArchive ? (
            <DropdownMenuItem
              onClick={() => archiveRef.current?.requestSubmit()}
            >
              <Archive aria-hidden="true" />
              Archive
            </DropdownMenuItem>
          ) : null}
          {canRestore ? (
            <DropdownMenuItem
              onClick={() => restoreRef.current?.requestSubmit()}
            >
              <RotateCcw aria-hidden="true" />
              Restore to drafts
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {canDuplicate ? (
        <form
          ref={duplicateRef}
          action={duplicateFormAction}
          className="hidden"
          aria-hidden="true"
        >
          <input type="hidden" name="formId" value={formId} />
        </form>
      ) : null}
      {canArchive ? (
        <form
          ref={archiveRef}
          action={archiveFormAction}
          className="hidden"
          aria-hidden="true"
        >
          <input type="hidden" name="formId" value={formId} />
        </form>
      ) : null}
      {canRestore ? (
        <form
          ref={restoreRef}
          action={restoreFormAction}
          className="hidden"
          aria-hidden="true"
        >
          <input type="hidden" name="formId" value={formId} />
        </form>
      ) : null}
    </>
  );
}
