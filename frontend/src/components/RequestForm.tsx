"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { CATEGORIES, label, PRIORITIES } from "@/lib/constants";
import type { Category, Priority } from "@/lib/types";

export interface RequestFormValues {
  title: string;
  description: string;
  category: Category;
  priority: Priority;
}

type Errors = Partial<Record<keyof RequestFormValues | "form", string>>;

/** Same rules as the backend, checked first in the browser for instant feedback. */
function validate(v: RequestFormValues): Errors {
  const e: Errors = {};
  if (v.title.trim().length < 3) e.title = "Title must be at least 3 characters";
  if (v.title.trim().length > 150) e.title = "Title must be at most 150 characters";
  if (v.description.trim().length < 10) e.description = "Description must be at least 10 characters";
  if (v.description.trim().length > 5000) e.description = "Description must be at most 5000 characters";
  return e;
}

export function RequestForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: RequestFormValues;
  submitLabel: string;
  onSubmit: (values: RequestFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<RequestFormValues>(
    initial ?? { title: "", description: "", category: "TECHNICAL", priority: "MEDIUM" },
  );
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof RequestFormValues>(key: K, value: RequestFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit({ ...values, title: values.title.trim(), description: values.description.trim() });
    } catch (err) {
      // Show the server's field errors under the matching inputs.
      if (err instanceof ApiError) setErrors({ ...err.fieldErrors(), form: err.message });
      else setErrors({ form: "Something went wrong" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {errors.form && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {errors.form}
        </div>
      )}

      <div>
        <label htmlFor="title" className="label">
          Title
        </label>
        <input
          id="title"
          className="input"
          value={values.title}
          maxLength={150}
          onChange={(e) => set("title", e.target.value)}
          aria-invalid={!!errors.title}
          placeholder="Short summary of the issue"
        />
        {errors.title && <p className="field-error">{errors.title}</p>}
      </div>

      <div>
        <label htmlFor="description" className="label">
          Description
        </label>
        <textarea
          id="description"
          rows={6}
          className="input"
          value={values.description}
          maxLength={5000}
          onChange={(e) => set("description", e.target.value)}
          aria-invalid={!!errors.description}
          placeholder="Explain what happened, steps to reproduce, etc."
        />
        <div className="flex justify-between">
          {errors.description ? <p className="field-error">{errors.description}</p> : <span />}
          <span className="mt-1 text-xs text-slate-400">{values.description.length}/5000</span>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="label">
            Category
          </label>
          <select id="category" className="input" value={values.category} onChange={(e) => set("category", e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="priority" className="label">
            Priority
          </label>
          <select id="priority" className="input" value={values.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {label(p)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
