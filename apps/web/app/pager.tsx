'use client';

/** Buttons for a list with several pages. Shows nothing when one page is enough. */
export default function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" className="small" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span data-testid="page">Page {page} of {pages}</span>
      <button type="button" className="small" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
