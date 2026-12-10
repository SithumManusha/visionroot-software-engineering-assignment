import type { PageMeta } from "@/lib/types";

export function Pagination({ meta, onPage }: { meta: PageMeta; onPage: (page: number) => void }) {
  if (meta.total === 0) return null;
  const from = (meta.page - 1) * meta.limit + 1;
  const to = Math.min(meta.page * meta.limit, meta.total);

  return (
    <nav className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm" aria-label="Pagination">
      <p className="text-slate-600">
        Showing <b>{from}</b>–<b>{to}</b> of <b>{meta.total}</b>
      </p>
      <div className="flex items-center gap-2">
        <button className="btn-secondary px-3 py-1.5" disabled={!meta.hasPrevPage} onClick={() => onPage(meta.page - 1)}>
          Previous
        </button>
        <span className="text-slate-600">
          Page {meta.page} / {meta.totalPages}
        </span>
        <button className="btn-secondary px-3 py-1.5" disabled={!meta.hasNextPage} onClick={() => onPage(meta.page + 1)}>
          Next
        </button>
      </div>
    </nav>
  );
}
