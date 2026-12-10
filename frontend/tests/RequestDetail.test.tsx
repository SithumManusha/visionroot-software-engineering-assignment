import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ServiceRequestDetail, Status, User } from "@/lib/types";

// --- mocks: router params, logged-in user and the API ---
let currentUser: User;
let currentRequest: ServiceRequestDetail;

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "req-1" }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: currentUser, loading: false }),
  homeFor: () => "/",
}));
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  api: vi.fn(async () => ({ data: currentRequest })),
}));

import RequestDetailPage from "@/app/requests/[id]/page";
import { ToastProvider } from "@/components/Toast";

const makeUser = (id: string, role: "USER" | "ADMIN"): User => ({
  id,
  role,
  name: role === "ADMIN" ? "Admin" : "Owner",
  email: `${id}@test.lk`,
  isActive: true,
  createdAt: "",
  updatedAt: "",
});

const makeRequest = (status: Status): ServiceRequestDetail => ({
  id: "req-1",
  title: "Printer jam",
  description: "Floor 2 printer is jammed",
  category: "TECHNICAL",
  priority: "HIGH",
  status,
  ownerId: "owner-1",
  owner: { id: "owner-1", name: "Owner", email: "owner@test.lk" },
  createdAt: "2026-12-10T09:00:00Z",
  updatedAt: "2026-12-10T09:00:00Z",
  history: [],
  attachments: [],
});

async function renderPage() {
  render(
    <ToastProvider>
      <RequestDetailPage />
    </ToastProvider>,
  );
  await screen.findByRole("heading", { name: "Printer jam" });
}

const buttons = () => screen.queryAllByRole("button").map((b) => b.textContent);

describe("Request detail – role-based actions", () => {
  beforeEach(() => {
    currentRequest = makeRequest("PENDING");
  });

  it("owner of a PENDING request can edit and cancel, but not start progress", async () => {
    currentUser = makeUser("owner-1", "USER");
    await renderPage();
    expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
    expect(buttons()).toContain("Cancel request");
    expect(buttons()).not.toContain("Start progress");
  });

  it("admin sees the next valid statuses for a PENDING request and cannot edit content", async () => {
    currentUser = makeUser("admin-1", "ADMIN");
    await renderPage();
    expect(buttons()).toEqual(expect.arrayContaining(["Start progress", "Cancel request"]));
    expect(buttons()).not.toContain("Mark resolved");
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("admin sees Mark resolved for an IN_PROGRESS request", async () => {
    currentUser = makeUser("admin-1", "ADMIN");
    currentRequest = makeRequest("IN_PROGRESS");
    await renderPage();
    expect(buttons()).toEqual(expect.arrayContaining(["Mark resolved", "Cancel request"]));
  });

  it("owner cannot change an IN_PROGRESS request", async () => {
    currentUser = makeUser("owner-1", "USER");
    currentRequest = makeRequest("IN_PROGRESS");
    await renderPage();
    expect(buttons()).not.toContain("Cancel request");
    expect(screen.getByText("This request is being handled by the support team.")).toBeInTheDocument();
  });

  it.each(["RESOLVED", "CANCELLED"] as const)("a %s request is final: no actions, no uploads", async (status) => {
    currentUser = makeUser("admin-1", "ADMIN");
    currentRequest = makeRequest(status);
    await renderPage();
    expect(buttons()).not.toContain("Start progress");
    expect(buttons()).not.toContain("Cancel request");
    expect(screen.queryByText("+ Attach file")).not.toBeInTheDocument();
    expect(screen.getByText(/can no longer be changed/)).toBeInTheDocument();
  });
});
