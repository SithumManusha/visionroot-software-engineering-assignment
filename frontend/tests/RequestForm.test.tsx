import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RequestForm } from "@/components/RequestForm";
import { ApiError } from "@/lib/api";

function setup(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(<RequestForm submitLabel="Submit request" onSubmit={onSubmit} onCancel={vi.fn()} />);
  return { onSubmit, user: userEvent.setup() };
}

describe("RequestForm", () => {
  it("shows validation errors and does not submit an empty form", async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole("button", { name: "Submit request" }));

    expect(screen.getByText("Title must be at least 3 characters")).toBeInTheDocument();
    expect(screen.getByText("Description must be at least 10 characters")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits trimmed values with the chosen category and priority", async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText("Title"), "  Printer jam  ");
    await user.type(screen.getByLabelText("Description"), "The printer on floor 2 is jammed.");
    await user.selectOptions(screen.getByLabelText("Category"), "BILLING");
    await user.selectOptions(screen.getByLabelText("Priority"), "URGENT");
    await user.click(screen.getByRole("button", { name: "Submit request" }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: "Printer jam",
      description: "The printer on floor 2 is jammed.",
      category: "BILLING",
      priority: "URGENT",
    });
  });

  it("shows field errors returned by the server", async () => {
    const serverError = new ApiError(400, "VALIDATION_ERROR", "Request validation failed", [
      { field: "title", message: "Title already used" },
    ]);
    const { user } = setup(vi.fn().mockRejectedValue(serverError));
    await user.type(screen.getByLabelText("Title"), "Valid title");
    await user.type(screen.getByLabelText("Description"), "A long enough description.");
    await user.click(screen.getByRole("button", { name: "Submit request" }));

    expect(await screen.findByText("Title already used")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Request validation failed");
  });
});
