"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { homeFor, useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { GuestOnly } from "@/components/GuestOnly";

type Errors = Partial<Record<"name" | "email" | "password" | "confirm" | "form", string>>;

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  function validate(): Errors {
    const e: Errors = {};
    if (form.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email address";
    if (form.password.length < 8) e.password = "Password must be at least 8 characters";
    else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) e.password = "Use at least one letter and one number";
    if (form.confirm !== form.password) e.confirm = "Passwords do not match";
    return e;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length) return;
    setSubmitting(true);
    try {
      const user = await register(form.name.trim(), form.email.trim(), form.password);
      router.replace(homeFor(user));
    } catch (err) {
      if (err instanceof ApiError) setErrors({ ...err.fieldErrors(), form: err.message });
      else setErrors({ form: "Registration failed" });
    } finally {
      setSubmitting(false);
    }
  }

  const field = (id: keyof typeof form, text: string, type = "text", autoComplete?: string) => (
    <div>
      <label htmlFor={id} className="label">{text}</label>
      <input id={id} type={type} autoComplete={autoComplete} className="input" value={form[id]} onChange={set(id)} aria-invalid={!!errors[id]} />
      {errors[id] && <p className="field-error">{errors[id]}</p>}
    </div>
  );

  return (
    <GuestOnly>
      <h2 className="mb-1 text-lg font-semibold text-ink">Create an account</h2>
      <p className="mb-6 text-sm text-slate-500">Register to submit and track service requests.</p>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errors.form && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            {errors.form}
          </div>
        )}
        {field("name", "Full name", "text", "name")}
        {field("email", "Email", "email", "email")}
        {field("password", "Password", "password", "new-password")}
        {field("confirm", "Confirm password", "password", "new-password")}
        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">Sign in</Link>
      </p>
    </GuestOnly>
  );
}
