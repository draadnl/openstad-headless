import { Info } from 'lucide-react';

import { Button } from './button';

export function DocsLinkButton({ href }: { href: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noopener noreferrer">
        <Info className="h-4 w-4" aria-hidden="true" />
        Uitleg
        <span className="sr-only">(opent in nieuw tabblad)</span>
      </a>
    </Button>
  );
}
