"use client";
/**
 * One list of content (FR-112): open, add, and reorder by dragging or with
 * the ↑/↓ buttons (keyboard). The new order is saved as the complete list of
 * ids and takes effect on the site at once (recorded in the audit log).
 */
import { useState } from "react";
import { encodeId } from "@/admin/routes";
import type { ListItem } from "@/server/content/engine";
import { api } from "./api";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

export function ContentList({ base, csrf, typeKey, scope, items, thumbs, trash, canReorder }: {
  base: string; csrf: string; typeKey: string; scope: string | null; items: ListItem[]; thumbs: Record<string, string | null>;
  trash: boolean; canReorder: boolean;
}) {
  const [order, setOrder] = useState(items);
  const [saved, setSaved] = useState(items.map((x) => x.id).join(","));
  const [dragging, setDragging] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const changed = order.map((x) => x.id).join(",") !== saved;
  const reorderable = canReorder && !trash && order.length > 1;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setOrder(next);
    setMessage({ ok: true, text: `“${x.title}” moved to position ${to + 1} of ${next.length}. Save the order to apply it.` });
  };

  async function saveOrder() {
    setBusy(true);
    const ids = order.map((x) => x.id);
    const r = await api<{ refreshed?: boolean | null }>(base, csrf, "PUT", `order/${typeKey}`, { scope, ids });
    setBusy(false);
    if (r.ok) {
      setSaved(ids.join(","));
      setMessage({ ok: r.data.refreshed !== false, text: r.data.refreshed === false ? "Order saved, but the public pages couldn’t be refreshed yet (see the overview page)." : "Order saved. The site shows it now." });
    } else setMessage({ ok: false, text: r.error.title });
  }

  if (!order.length) return <p className="muted">{trash ? "Trash is empty." : "Nothing here yet."}</p>;

  return (
    <>
      {message ? <div className={`notice ${message.ok ? "ok" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</div> : null}
      {reorderable && changed ? (
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="btn primary" disabled={busy} onClick={() => void saveOrder()}>{busy ? "Saving…" : "Save order"}</button>
          <button className="btn" disabled={busy} onClick={() => { setOrder(items.filter((x) => saved.split(",").includes(x.id)).sort((a, b) => saved.split(",").indexOf(a.id) - saved.split(",").indexOf(b.id))); setMessage(null); }}>Undo</button>
        </div>
      ) : null}
      <table className="table">
        <thead>
          <tr>
            {reorderable ? <th scope="col"><span className="sr-only">Order</span></th> : null}
            <th scope="col"><span className="sr-only">Picture</span></th>
            <th scope="col">Title</th>
            <th scope="col">State</th>
            <th scope="col">Changed</th>
          </tr>
        </thead>
        <tbody>
          {order.map((x, i) => (
            <tr key={x.id} draggable={reorderable}
              onDragStart={(e) => { setDragging(x.id); e.dataTransfer.effectAllowed = "move"; }}
              onDragOver={(e) => { if (dragging) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (dragging) move(order.findIndex((y) => y.id === dragging), i); setDragging(null); }}
              onDragEnd={() => setDragging(null)}
              style={dragging === x.id ? { opacity: 0.5 } : undefined}>
              {reorderable ? (
                <td style={{ whiteSpace: "nowrap", width: 1 }}>
                  <span aria-hidden="true" style={{ cursor: "grab", color: "var(--cream-4)", marginRight: 6 }}>⋮⋮</span>
                  <button className="btn small" disabled={i === 0} aria-label={`Move “${x.title}” up`} onClick={() => move(i, i - 1)}>↑</button>{" "}
                  <button className="btn small" disabled={i === order.length - 1} aria-label={`Move “${x.title}” down`} onClick={() => move(i, i + 1)}>↓</button>
                </td>
              ) : null}
              <td style={{ width: 1 }}>
                {thumbs[x.id] ? <span className="thumb" style={{ backgroundImage: `url("${thumbs[x.id]!.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" }} role="presentation" /> : <span className="thumb" role="presentation" />}
              </td>
              <td><a href={`${base}/content/${typeKey}/${encodeId(x.id)}`}>{x.title}</a></td>
              <td>
                <span className={`badge ${x.status}`}>{x.status}</span>
                {x.hasPending ? <> <span className="badge pending">changes waiting</span></> : null}
              </td>
              <td className="small muted">{when(x.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
