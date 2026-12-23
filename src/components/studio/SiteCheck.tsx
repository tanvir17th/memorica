/**
 * The overview's "Site check" card: the latest report of the daily check
 * (FR-127, src/server/integrity.ts). Rendered on the server; no script.
 */
import { contentType } from "@/admin/types";
import { dateTime } from "@/admin/time";
import { problemCount, TRASH_REPORT_DAYS, type BrokenUse, type Finding, type IntegrityReport } from "@/server/integrity";

const LIST = 10;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function useLink(base: string, u: BrokenUse) {
  const what = {
    missing: "uses a file that no longer exists",
    "in Trash": "uses a file that is in Trash",
    failed: "uses a file whose upload failed",
  }[u.problem] ?? "uses a file that is still being processed";
  const state = u.state === "pending" ? "unpublished changes" : u.state;
  if (u.type === "media") return <><a href={`${base}/media/${u.id}`}>A video</a> {what} as its thumbnail</>;
  const type = contentType(u.type);
  return type
    ? <><a href={`${base}/content/${u.type}/${encodeURIComponent(u.id)}`}>{type.noun[0].toUpperCase() + type.noun.slice(1)} {u.id}</a> ({state}) {what}</>
    : <>{u.type} {u.id} ({state}) {what}</>;
}

function fileLines(base: string, list: Finding[], total: number) {
  return (
    <>
      {list.slice(0, LIST).map((f) => (
        <li key={f.id}><a href={`${base}/media/${f.id}`}>{f.name}</a>: {f.detail}</li>
      ))}
      {total > LIST ? <li>…and {total - LIST} more</li> : null}
    </>
  );
}

export function SiteCheck({ base, report }: { base: string; report: IntegrityReport | null }) {
  if (!report) {
    return (
      <div className="card" style={{ marginTop: 24 }}>
        <h2>Site check</h2>
        <p className="small muted">Every night at 03:15 (Dhaka time) the site checks its files and films: missing or broken files, failed uploads, films that no longer play. Nothing has been checked yet.</p>
      </div>
    );
  }
  const problems = problemCount(report);
  const files = [...report.missing, ...report.failed, ...report.deadVideos];
  const filesTotal = report.totals.missing + report.totals.failed + report.totals.deadVideos;
  return (
    <div className="card" style={{ marginTop: 24 }}>
      <h2>Site check</h2>
      <p className="small muted">Last checked {dateTime(report.at)} · {plural(report.files, "file")} checked. It reports only; it never deletes anything.</p>
      {problems === 0 ? (
        <div className="notice ok">No problems found.</div>
      ) : (
        <div className="notice error">
          <strong>{plural(problems, "problem")} found</strong>
          <ul>
            {report.broken.slice(0, LIST).map((u) => <li key={`${u.type}:${u.id}:${u.mediaId}`}>{useLink(base, u)}</li>)}
            {report.totals.broken > LIST ? <li>…and {report.totals.broken - LIST} more</li> : null}
            {fileLines(base, files, filesTotal)}
          </ul>
        </div>
      )}
      {report.totals.unused ? (
        <p className="small muted">{plural(report.totals.unused, "file is", "files are")} not used anywhere (not even in an item’s history). They can go to Trash from the media library if they aren’t needed.</p>
      ) : null}
      {report.oldTrash.items + report.oldTrash.files ? (
        <p className="small muted">
          In Trash for over {TRASH_REPORT_DAYS} days: {plural(report.oldTrash.items, "item")} and {plural(report.oldTrash.files, "file")}. An Owner can delete them for good from Trash.
        </p>
      ) : null}
      {report.skipped.length ? (
        <p className="small muted">Not checked this time: {report.skipped.join("; ")}.</p>
      ) : null}
    </div>
  );
}
