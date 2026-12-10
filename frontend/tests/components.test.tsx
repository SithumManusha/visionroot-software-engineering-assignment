import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StatusBadge } from "@/components/Badges";
import { Pagination } from "@/components/Pagination";
import { DashboardCharts } from "@/components/Charts";
import { formatSize } from "@/components/Attachments";
import { label, NEXT_STATUSES } from "@/lib/constants";
import type { Stats } from "@/lib/types";

describe("StatusBadge", () => {
  it("shows a readable label", () => {
    render(<StatusBadge status="IN_PROGRESS" />);
    expect(screen.getByText("In Progress")).toBeInTheDocument();
  });
});

describe("Pagination", () => {
  const meta = { page: 1, limit: 10, total: 25, totalPages: 3, hasNextPage: true, hasPrevPage: false };

  it("shows the range and disables Previous on the first page", () => {
    render(<Pagination meta={meta} onPage={vi.fn()} />);
    expect(screen.getByText(/Showing/)).toHaveTextContent("Showing 1–10 of 25");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });

  it("asks for the next page", async () => {
    const onPage = vi.fn();
    render(<Pagination meta={meta} onPage={onPage} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Next" }));
    expect(onPage).toHaveBeenCalledWith(2);
  });

  it("renders nothing when there are no results", () => {
    const { container } = render(<Pagination meta={{ ...meta, total: 0 }} onPage={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("DashboardCharts", () => {
  const stats: Stats = {
    total: 4,
    byStatus: { PENDING: 2, IN_PROGRESS: 1, RESOLVED: 1, CANCELLED: 0 },
    byCategory: { TECHNICAL: 4, BILLING: 0, ACCOUNT: 0, OTHER: 0 },
    byPriority: { LOW: 1, MEDIUM: 1, HIGH: 1, URGENT: 1 },
  };

  it("shows a bar per value with count and percentage", () => {
    render(<DashboardCharts stats={stats} />);
    expect(screen.getByRole("meter", { name: "Pending: 2" })).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Technical: 4" })).toHaveAttribute("aria-valuenow", "4");
    expect(screen.getAllByText("(50%)").length).toBeGreaterThan(0);
  });

  it("is hidden when there is no data", () => {
    const { container } = render(<DashboardCharts stats={{ ...stats, total: 0 }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("helpers", () => {
  it("formats enum values as labels", () => {
    expect(label("IN_PROGRESS")).toBe("In Progress");
  });

  it("mirrors the backend status workflow (final states have no next status)", () => {
    expect(NEXT_STATUSES.PENDING).toEqual(["IN_PROGRESS", "CANCELLED"]);
    expect(NEXT_STATUSES.RESOLVED).toEqual([]);
    expect(NEXT_STATUSES.CANCELLED).toEqual([]);
  });

  it("formats file sizes", () => {
    expect(formatSize(500)).toBe("500 B");
    expect(formatSize(2048)).toBe("2.0 KB");
    expect(formatSize(3 * 1024 * 1024)).toBe("3.0 MB");
  });
});
