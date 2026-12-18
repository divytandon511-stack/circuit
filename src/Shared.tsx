import { useState, useEffect } from "react";
import { decode, encode } from "./share";
import type { Project } from "./engine";
export function Share({ p }: { p: Project }) {
  const [url, set] = useState(""),
    [msg, update] = useState("Preparing link…");
  useEffect(() => {
    const origin =
      location.protocol === "file:"
        ? "https://circuit-system-studio.onrender.com"
        : location.origin;
    encode(p)
      .then((token) => {
        set(origin + "/#v1=" + token);
        update("");
      })
      .catch(() =>
        update("Link unavailable. Use Export to send the JSON file."),
      );
  }, [p]);
  return (
    <>
      <p>
        Anyone with the link can inspect and edit a copy. It includes component
        names, settings and connections. Keep sensitive details out of labels.
      </p>
      {url && (
        <>
          <input
            aria-label="Architecture link"
            className="name"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="primary"
            style={{ margin: "16px 0" }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                update("Link copied");
              } catch {
                update("Select the link above and copy it manually.");
              }
            }}
          >
            Copy link
          </button>
        </>
      )}
      <p aria-live="polite">{msg}</p>
    </>
  );
}
export function Shared({
  token,
  render,
}: {
  token: string;
  render: (p: Project) => React.ReactNode;
}) {
  const [data, set] = useState<Project | false>();
  useEffect(() => {
    let ok = true;
    decode(token)
      .then((p) => ok && set(p))
      .catch(() => ok && set(false));
    return () => {
      ok = false;
    };
  }, [token]);
  return data ? (
    render(data)
  ) : (
    <article style={{ margin: "10vh auto" }}>
      {data === false ? (
        <>
          <h2>Link unavailable</h2>
          <p>
            Check the full link or ask for a JSON export. Your saved project is
            unchanged.
          </p>
          <a href="#studio">Open my studio →</a>
        </>
      ) : (
        "Opening shared architecture…"
      )}
    </article>
  );
}
