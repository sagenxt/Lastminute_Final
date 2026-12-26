import { useState } from "react";

const ITEMS_PER_PAGE = 10;

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ currentPage, totalItems, itemsPerPage = ITEMS_PER_PAGE, onPageChange }: PaginationProps) {
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  if (totalPages <= 1) return null;

  return (
    <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "2rem" }}>
      <button
        disabled={currentPage === 1}
        onClick={() => onPageChange(currentPage - 1)}
        style={{ padding: "0.5rem 1rem", cursor: currentPage === 1 ? "not-allowed" : "pointer" }}
      >
        ← Previous
      </button>

      {Array.from({ length: totalPages }).map((_, i) => {
        const page = i + 1;
        const show = page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;

        if (!show && page !== 2 && page !== totalPages - 1) return null;

        if ((page === 2 && currentPage > 3) || (page === totalPages - 1 && currentPage < totalPages - 2)) {
          return <span key={page}>…</span>;
        }

        return (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            style={{
              padding: "0.5rem 1rem",
              backgroundColor: page === currentPage ? "var(--green)" : "transparent",
              color: page === currentPage ? "white" : "inherit",
              cursor: "pointer",
            }}
          >
            {page}
          </button>
        );
      })}

      <button
        disabled={currentPage === totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        style={{ padding: "0.5rem 1rem", cursor: currentPage === totalPages ? "not-allowed" : "pointer" }}
      >
        Next →
      </button>
    </div>
  );
}

export function usePagination(items: any[], itemsPerPage = ITEMS_PER_PAGE) {
  const [currentPage, setCurrentPage] = useState(1);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedItems = items.slice(startIndex, endIndex);

  return {
    currentPage,
    setCurrentPage,
    paginatedItems,
    totalPages: Math.ceil(items.length / itemsPerPage),
  };
}
