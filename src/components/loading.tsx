/** Quiet loading state: a small spinner, centred, with the word for screen readers. */
export function Loading({ className = "" }: { className?: string }) {
  return (
    <div role="status" className={`flex flex-1 items-center justify-center py-16 ${className}`}>
      <span aria-hidden className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-emerald-700 dark:border-zinc-700 dark:border-t-emerald-400" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
