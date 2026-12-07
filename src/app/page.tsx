"use client";

import { useCallback, useEffect, useState } from "react";
import { availableActions } from "@/lib/transitions";
import type { Action, RequestItem, User } from "@/lib/types";

interface ApiError {
  code: string;
  message: string;
  details?: { fieldErrors?: Record<string, string[]> };
}

async function api<T>(path: string, userId: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", "x-user-id": userId, ...(init?.headers ?? {}) },
  });
  const body = await res.json();
  if (!res.ok) throw body.error as ApiError;
  return body.data as T;
}

const ACTION_STYLE: Record<Action, string> = {
  submit: "",
  approve: "good",
  reject: "danger",
  cancel: "secondary",
};

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState<RequestItem[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const me = users.find((u) => u.id === userId);

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((b) => {
        setUsers(b.data);
        setUserId(b.data[0]?.id ?? "");
      });
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      setItems(await api<RequestItem[]>("/api/requests", userId));
    } catch (e) {
      setError((e as ApiError).message);
    }
  }, [userId]);

  useEffect(() => {
    setError(null);
    setFieldErrors({});
    refresh();
  }, [refresh]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      await api<RequestItem>("/api/requests", userId, {
        method: "POST",
        body: JSON.stringify({ title, description }),
      });
      setTitle("");
      setDescription("");
      refresh();
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message);
      setFieldErrors(apiErr.details?.fieldErrors ?? {});
    }
  }

  async function act(id: string, action: Action) {
    setError(null);
    try {
      await api<RequestItem>(`/api/requests/${id}/transition`, userId, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      refresh();
    } catch (err) {
      setError((err as ApiError).message);
    }
  }

  return (
    <main>
      <h1>Request Workflow</h1>
      <p className="sub">Draft, Submitted, then Approved, Rejected or Cancelled. Rules are enforced by the API.</p>

      <div className="card">
        <label htmlFor="user">Acting as</label>
        <select id="user" value={userId} onChange={(e) => setUserId(e.target.value)}>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="card err">{error}</div>}

      {me?.role === "Creator" && (
        <form className="card" onSubmit={create}>
          <strong>New request</strong>
          <label htmlFor="title">Title</label>
          <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
          {fieldErrors.title && <div className="err">{fieldErrors.title.join(", ")}</div>}
          <label htmlFor="desc">Description</label>
          <textarea id="desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          {fieldErrors.description && <div className="err">{fieldErrors.description.join(", ")}</div>}
          <div style={{ marginTop: 12 }}>
            <button type="submit">Create draft</button>
          </div>
        </form>
      )}

      <h2 style={{ fontSize: 18 }}>
        {me?.role === "Reviewer" ? "All requests" : "My requests"} ({items.length})
      </h2>
      {items.length === 0 && <p className="meta">Nothing here yet.</p>}
      {items.map((item) => {
        const actions = me
          ? availableActions({ role: me.role, actorId: me.id, ownerId: item.createdBy, current: item.status })
          : [];
        return (
          <div className="card item" key={item.id}>
            <div className="row spread">
              <h3>{item.title}</h3>
              <span className={`badge ${item.status}`}>{item.status}</span>
            </div>
            <p>{item.description}</p>
            <div className="row spread">
              <span className="meta">
                by {users.find((u) => u.id === item.createdBy)?.name ?? item.createdBy} on{" "}
                {new Date(item.createdAt).toLocaleString()}
              </span>
              <div className="row">
                {actions.map((a) => (
                  <button key={a} className={ACTION_STYLE[a]} onClick={() => act(item.id, a)}>
                    {a[0].toUpperCase() + a.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </main>
  );
}
