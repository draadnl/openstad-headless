import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Button } from './button';
import { DocsLinkButton } from './docs-link-button';
import { useSaveController } from './save-controller';

export function SaveBar({ docsHref }: { docsHref?: string }) {
  const {
    state,
    errorMessage,
    isRegistered,
    isDirty,
    triggerSave,
    dismissError,
  } = useSaveController();

  const retryRef = useRef<HTMLButtonElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state === 'error') {
      retryRef.current?.focus();
    }
    // The save button is what the user pressed, and it is unmounted by this
    // transition. Without moving focus onto the confirmation, a keyboard user
    // is dropped back onto document.body with no idea what happened.
    if (state === 'success') {
      successRef.current?.focus();
    }
  }, [state]);

  const isSuccess = state === 'success';
  const isError = state === 'error';
  const isSaving = state === 'saving';
  const showBar = isSuccess || isError || isRegistered;

  if (!showBar && !docsHref) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-3 text-sm',
        showBar && 'rounded-md border px-4 py-2',
        showBar &&
          (isSuccess
            ? 'border-green-200 bg-green-50 text-green-800'
            : isError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-border bg-muted text-foreground')
      )}>
      {isSuccess && (
        <div
          role="status"
          ref={successRef}
          tabIndex={-1}
          className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Je wijzigingen zijn opgeslagen</span>
        </div>
      )}
      {isError && (
        <div role="alert" className="flex items-center gap-2">
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {errorMessage ||
              'Er is iets misgegaan bij het opslaan. Probeer het opnieuw.'}
          </span>
        </div>
      )}
      {!isSuccess && !isError && isRegistered && isDirty && (
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-amber-500"
            aria-hidden="true"
          />
          <span>Je hebt wijzigingen aangebracht op deze pagina.</span>
        </div>
      )}
      <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
        {docsHref && <DocsLinkButton href={docsHref} />}
        {showBar && (
          <Button
            ref={isError ? retryRef : undefined}
            size="sm"
            variant={isError ? 'default' : undefined}
            onClick={triggerSave}
            loading={isSaving}
            disabled={isSuccess || isSaving || (!isError && !isDirty)}>
            {isError ? 'Opnieuw proberen' : 'Wijzigingen opslaan'}
          </Button>
        )}
      </div>
      {isError && (
        <button
          type="button"
          onClick={dismissError}
          aria-label="Melding sluiten"
          className="rounded p-1 text-red-800 hover:bg-red-100">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
