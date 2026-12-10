"use client";

import { useRef, useState } from "react";
import { api, ApiError, downloadFile } from "@/lib/api";
import { formatDate } from "@/lib/constants";
import type { Attachment, User } from "@/lib/types";
import { useToast } from "./Toast";

const MAX_FILES = 5;
const MAX_MB = 5;
const ACCEPT = ".png,.jpg,.jpeg,.webp,.pdf,.txt";

export const formatSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function Attachments({
  requestId,
  attachments,
  canModify,
  user,
  onChange,
}: {
  requestId: string;
  attachments: Attachment[];
  canModify: boolean; // false once the request is RESOLVED / CANCELLED
  user: User;
  onChange: () => void;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    if (file.size > MAX_MB * 1024 * 1024) return toast(`File must be at most ${MAX_MB} MB`, "error");
    const form = new FormData();
    form.append("file", file);
    setUploading(true);
    try {
      await api(`/requests/${requestId}/attachments`, { method: "POST", body: form });
      toast(`Uploaded ${file.name}`);
      onChange();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Upload failed", "error");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(a: Attachment) {
    try {
      await api(`/requests/${requestId}/attachments/${a.id}`, { method: "DELETE" });
      toast(`Deleted ${a.originalName}`);
      onChange();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Delete failed", "error");
    }
  }

  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-medium text-slate-500">
          Attachments ({attachments.length}/{MAX_FILES})
        </h2>
        {canModify && attachments.length < MAX_FILES && (
          <>
            <input
              ref={input}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              id="attachment-input"
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
            />
            <label htmlFor="attachment-input" className={`btn-secondary cursor-pointer px-3 py-1.5 text-xs ${uploading ? "pointer-events-none opacity-50" : ""}`}>
              {uploading ? "Uploading..." : "+ Attach file"}
            </label>
          </>
        )}
      </div>

      {attachments.length === 0 ? (
        <p className="text-sm text-slate-400">No files attached.{canModify && ` PNG, JPG, PDF or TXT up to ${MAX_MB} MB.`}</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <div className="min-w-0">
                <button
                  className="truncate font-medium text-brand-700 hover:underline"
                  onClick={() => downloadFile(`/requests/${requestId}/attachments/${a.id}`, a.originalName).catch(() => toast("Download failed", "error"))}
                >
                  {a.originalName}
                </button>
                <p className="text-xs text-slate-500">
                  {formatSize(a.size)} · {a.uploadedBy.name} · {formatDate(a.createdAt)}
                </p>
              </div>
              {canModify && (user.role === "ADMIN" || a.uploadedBy.id === user.id) && (
                <button className="text-xs text-rose-600 hover:underline" onClick={() => remove(a)} aria-label={`Delete ${a.originalName}`}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
