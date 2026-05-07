"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface ShopifyPage {
  id: number;
  title: string;
  handle: string;
  updated_at: string;
  url: string;
  published: boolean;
  template_suffix: string | null;
}

interface GeneratedPage {
  id: number;
  handle: string;
  url: string;
}

type Tab = "generate" | "pages" | "templates" | "klaviyo" | "kontext";

// ─── Shared sub-components ────────────────────────────────────────────────────

function FileUpload({
  files,
  onChange,
  onRemove,
  inputRef,
}: {
  files: File[];
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (i: number) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
        Reference documents{" "}
        <span className="font-normal" style={{ color: "rgb(118 30 11 / 0.4)" }}>(optional)</span>
      </label>
      <div
        className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors"
        style={{ borderColor: "rgb(118 30 11 / 0.15)", background: "#fffaf7" }}
        onMouseEnter={e => (e.currentTarget.style.borderColor = "rgb(255 168 145)")}
        onMouseLeave={e => (e.currentTarget.style.borderColor = "rgb(118 30 11 / 0.15)")}
        onClick={() => inputRef.current?.click()}
      >
        <svg className="w-7 h-7 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: "rgb(118 30 11 / 0.25)" }}>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>Klicka för att ladda upp PDF, text eller bilder</p>
        <p className="text-xs mt-1" style={{ color: "rgb(118 30 11 / 0.35)" }}>Produktspec, varumärkesguide, referensbilder…</p>
      </div>
      <input ref={inputRef} type="file" multiple accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp" onChange={onChange} className="hidden" />
      {files.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {files.map((file, i) => (
            <li key={i} className="flex items-center justify-between rounded-lg px-3 py-2" style={{ background: "rgb(118 30 11 / 0.05)" }}>
              <span className="text-sm truncate max-w-xs" style={{ color: "rgb(118 30 11 / 0.8)" }}>{file.name}</span>
              <button type="button" onClick={() => onRemove(i)} className="ml-2 flex-shrink-0 transition-opacity hover:opacity-60" style={{ color: "rgb(118 30 11 / 0.4)" }}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SuccessCard({
  result,
  verb,
  changes,
  onReset,
  resetLabel,
}: {
  result: GeneratedPage;
  verb: string;
  changes?: string;
  onReset: () => void;
  resetLabel: string;
}) {
  const url = result.url;
  const shopifyAdminUrl = `https://admin.shopify.com/store/${url.split("/")[2].split(".")[0]}/pages/${result.id}`;
  const changeLines = changes ? changes.split("\n").map((l) => l.trim()).filter(Boolean) : [];

  return (
    <div className="rounded-2xl border p-8" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
      <div className="text-center mb-6">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgb(255 168 145 / 0.2)" }}>
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: "#761e0b" }}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-xl font-bold mb-1" style={{ color: "#761e0b" }}>Sidan {verb}!</h2>
        <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>Ändringarna är live i din Shopify-butik.</p>
      </div>

      {changeLines.length > 0 && (
        <div className="rounded-xl p-4 mb-4" style={{ background: "rgb(255 168 145 / 0.12)", border: "1px solid rgb(255 168 145 / 0.4)" }}>
          <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "#761e0b" }}>Ändringar av Claude</p>
          <ul className="space-y-1">
            {changeLines.map((line, i) => (
              <li key={i} className="text-sm flex gap-2" style={{ color: "#761e0b" }}>
                <span style={{ color: "#ffa891" }} className="flex-shrink-0">•</span>
                <span>{line.replace(/^[•\-\*]\s*/, "")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 mb-6">
        <div className="rounded-xl p-4" style={{ background: "#fffaf7" }}>
          <p className="text-xs font-semibold mb-1" style={{ color: "rgb(118 30 11 / 0.4)" }}>Live-URL</p>
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium break-all underline underline-offset-2" style={{ color: "#761e0b" }}>
            {url}
          </a>
        </div>
        <div className="rounded-xl p-4" style={{ background: "#fffaf7" }}>
          <p className="text-xs font-semibold mb-1" style={{ color: "rgb(118 30 11 / 0.4)" }}>Shopify Admin</p>
          <a href={shopifyAdminUrl} target="_blank" rel="noopener noreferrer" className="text-sm break-all underline underline-offset-2" style={{ color: "rgb(118 30 11 / 0.65)" }}>
            {shopifyAdminUrl}
          </a>
        </div>
      </div>

      <div className="flex gap-3 justify-center flex-wrap">
        <a href={url} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-full text-sm font-semibold transition-colors" style={{ background: "#ffa891", color: "#761e0b" }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#761e0b"; (e.currentTarget as HTMLElement).style.color = "white"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#ffa891"; (e.currentTarget as HTMLElement).style.color = "#761e0b"; }}>
          Visa live-sidan
        </a>
        <a href={shopifyAdminUrl} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors" style={{ background: "white", color: "#761e0b", borderColor: "rgb(118 30 11 / 0.2)" }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#fffaf7"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "white"; }}>
          Redigera i Shopify
        </a>
        <button onClick={onReset} className="px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors" style={{ background: "white", color: "#761e0b", borderColor: "rgb(118 30 11 / 0.2)" }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#fffaf7"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "white"; }}>
          {resetLabel}
        </button>
      </div>
    </div>
  );
}

// ─── Spinner ──────────────────────────────────────────────────────────────────

function Spinner({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

// ─── Primary button ───────────────────────────────────────────────────────────

function PrimaryButton({
  children,
  disabled,
  type = "button",
  onClick,
  className = "",
  color = "peach",
}: {
  children: React.ReactNode;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
  className?: string;
  color?: "peach" | "brand";
}) {
  const bg = color === "brand" ? "#761e0b" : "#ffa891";
  const fg = color === "brand" ? "white" : "#761e0b";
  const hoverBg = color === "brand" ? "#5a1708" : "#761e0b";
  const hoverFg = "white";

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-full font-semibold text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
      style={{ background: bg, color: fg }}
      onMouseEnter={e => { if (!disabled) { (e.currentTarget as HTMLElement).style.background = hoverBg; (e.currentTarget as HTMLElement).style.color = hoverFg; } }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = bg; (e.currentTarget as HTMLElement).style.color = fg; }}
    >
      {children}
    </button>
  );
}

// ─── Input / Textarea ─────────────────────────────────────────────────────────

const inputClass = "w-full px-4 py-2.5 rounded-xl border text-sm transition-shadow outline-none focus:ring-2 focus:ring-[#ffa891]/60 focus:border-[#ffa891]";
const inputStyle = { borderColor: "rgb(118 30 11 / 0.15)", background: "white", color: "#761e0b" };

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function filterFilesWithSizeCheck(fileList: FileList): File[] {
  const accepted: File[] = [];
  for (const f of Array.from(fileList)) {
    if (f.type.startsWith("image/") && f.size > MAX_IMAGE_BYTES) {
      alert(`"${f.name}" är ${(f.size / 1024 / 1024).toFixed(1)} MB — bilder måste vara under 5 MB. Filen hoppades över.`);
    } else {
      accepted.push(f);
    }
  }
  return accepted;
}

// ─── Generate tab ─────────────────────────────────────────────────────────────

function GenerateTab() {
  const [prompt, setPrompt] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [templateMode, setTemplateMode] = useState<"html" | "existing" | "clone" | "compose">("compose");
  const [existingTemplates, setExistingTemplates] = useState<string[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateFetchError, setTemplateFetchError] = useState<string | null>(null);
  const [clonePages, setClonePages] = useState<ShopifyPage[]>([]);
  const [clonePageId, setClonePageId] = useState<string>("homepage");
  const [loadingClonePages, setLoadingClonePages] = useState(false);
  const [composeRefPages, setComposeRefPages] = useState<ShopifyPage[]>([]);
  const [composeRefPageId, setComposeRefPageId] = useState<string>("");
  const [loadingComposeRefPages, setLoadingComposeRefPages] = useState(false);
  const [publishPage, setPublishPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GeneratedPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const removeFile = (i: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setStatus("Startar…");

    try {
      const formData = new FormData();
      formData.append("prompt", prompt);
      formData.append("pageTitle", pageTitle);
      formData.append("composeMode", String(templateMode === "compose"));
      if (templateMode === "existing" && selectedTemplate) {
        formData.append("existingTemplate", selectedTemplate);
      }
      if (templateMode === "clone" && clonePageId) {
        formData.append("clonePageId", clonePageId);
      }
      if (templateMode === "compose" && composeRefPageId) {
        formData.append("composeRefPageId", composeRefPageId);
      }
      formData.append("publishPage", String(publishPage));
      for (const file of files) formData.append("files", file);

      const res = await fetch("/api/generate", { method: "POST", body: formData });
      if (!res.body) throw new Error("Inget svar från servern");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      // Returns true when the done/error event has been handled
      const processLine = (line: string): boolean => {
        if (!line.startsWith("data: ")) return false;
        const json = line.slice(6).trim();
        if (!json) return false;
        const ev = JSON.parse(json);
        if (ev.type === "progress") { setStatus(ev.message); return false; }
        if (ev.type === "heartbeat") { return false; }
        if (ev.type === "done") { setResult(ev.page); setStatus(""); return true; }
        if (ev.type === "error") { throw new Error(ev.message); }
        return false;
      };

      while (!finished) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          if (finished) break;
          for (const line of part.split("\n")) {
            if (processLine(line)) { finished = true; break; }
          }
        }
      }

      // Flush any remaining buffered data (e.g. if the final \n\n was cut off)
      if (!finished && buffer.trim()) {
        for (const line of buffer.split("\n")) {
          if (processLine(line)) break;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Något gick fel");
      setStatus("");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError(null);
    setPrompt("");
    setPageTitle("");
    setFiles([]);
    setTemplateMode("compose");
    setSelectedTemplate("");
    setClonePageId("homepage");
    setClonePages([]);
    setComposeRefPageId("");
    setComposeRefPages([]);
    setPublishPage(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (result) {
    return <SuccessCard result={result} verb={publishPage ? "publicerad" : "sparad som utkast"} onReset={reset} resetLabel="Skapa en till" />;
  }

  const modes = [
    { id: "compose" as const,  label: "Juli-sektioner ✦" },
    { id: "clone" as const,    label: "Klona sidstruktur" },
    { id: "existing" as const, label: "Befintlig mall" },
    { id: "html" as const,     label: "Body HTML" },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="rounded-2xl border p-6 space-y-5" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>

        {/* Page title */}
        <div>
          <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
            Sidtitel <span style={{ color: "#ffa891" }}>*</span>
          </label>
          <input
            type="text"
            value={pageTitle}
            onChange={(e) => setPageTitle(e.target.value)}
            placeholder="t.ex. Sommarkampanj 2025"
            required
            className={inputClass}
            style={inputStyle}
          />
        </div>

        {/* Prompt */}
        <div>
          <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
            Beskriv din landningssida <span style={{ color: "#ffa891" }}>*</span>
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="t.ex. En startsida för vår nya sommarserie av blöjor. Lyft fram mjukheten i bambu, 12h läckageskydd och fri frakt. Inkludera erbjudandet 15% på första prenumerationen."
            required={templateMode !== "existing"}
            rows={5}
            className={`${inputClass} resize-none`}
            style={inputStyle}
          />
        </div>

        <FileUpload
          files={files}
          onChange={(e) => e.target.files && setFiles(filterFilesWithSizeCheck(e.target.files))}
          onRemove={removeFile}
          inputRef={fileInputRef}
        />

        {/* Template mode picker */}
        <div className="rounded-xl border p-4 space-y-3" style={{ background: "#fffaf7", borderColor: "rgb(118 30 11 / 0.08)" }}>
          <p className="text-sm font-bold" style={{ color: "#761e0b" }}>Sidmall</p>
          <div className="grid grid-cols-2 gap-2">
            {modes.map(({ id, label }) => {
              const active = templateMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={async () => {
                    setTemplateMode(id);
                    if (id === "existing" && existingTemplates.length === 0) {
                      setLoadingTemplates(true);
                      setTemplateFetchError(null);
                      try {
                        const res = await fetch("/api/templates");
                        const data = await res.json();
                        if (res.ok) {
                          setExistingTemplates(data.templates);
                          if (data.templates.length > 0) setSelectedTemplate(data.templates[0]);
                        } else {
                          setTemplateFetchError(data.error || `Misslyckades (${res.status})`);
                        }
                      } catch (e) {
                        setTemplateFetchError(e instanceof Error ? e.message : "Nätverksfel");
                      } finally {
                        setLoadingTemplates(false);
                      }
                    }
                    if (id === "clone" && clonePages.length === 0) {
                      setLoadingClonePages(true);
                      try {
                        const res = await fetch("/api/pages");
                        const data = await res.json();
                        if (res.ok) setClonePages(data.pages);
                      } catch { /* ignore */ }
                      finally { setLoadingClonePages(false); }
                    }
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-semibold border transition-all text-left"
                  style={{
                    background: active ? "#761e0b" : "white",
                    color: active ? "white" : "rgb(118 30 11 / 0.65)",
                    borderColor: active ? "#761e0b" : "rgb(118 30 11 / 0.15)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {templateMode === "compose" && (
            <div className="space-y-2">
              <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>
                Claude väljer och konfigurerar Bammies befintliga Juli Theme-sektioner (hero, marquee, love-shape, produkt-tiles m.fl.) utifrån din brief. Sidan ser ut precis som resten av sajten och är fullt redigerbar i tema-editorn.
              </p>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "rgb(118 30 11 / 0.6)" }}>
                  Referenssida{" "}
                  <span className="font-normal" style={{ color: "rgb(118 30 11 / 0.35)" }}>(valfritt)</span>
                </label>
                {loadingComposeRefPages ? (
                  <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar sidor…</p>
                ) : (
                  <select
                    value={composeRefPageId}
                    onChange={(e) => setComposeRefPageId(e.target.value)}
                    onFocus={async () => {
                      if (composeRefPages.length === 0 && !loadingComposeRefPages) {
                        setLoadingComposeRefPages(true);
                        try {
                          const res = await fetch("/api/pages");
                          const data = await res.json();
                          if (res.ok) setComposeRefPages(data.pages);
                        } catch { /* ignore */ }
                        finally { setLoadingComposeRefPages(false); }
                      }
                    }}
                    className={inputClass}
                    style={inputStyle}
                  >
                    <option value="">Ingen referenssida</option>
                    <option value="homepage">Startsida</option>
                    {composeRefPages.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                )}
                {composeRefPageId && (
                  <p className="text-xs mt-1" style={{ color: "rgb(118 30 11 / 0.4)" }}>
                    Claude använder sidan som inspirationskälla för sektionsval och innehållston — strukturen komponeras ändå fritt utifrån din brief.
                  </p>
                )}
              </div>
            </div>
          )}

          {templateMode === "html" && (
            <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>Claude genererar råHTML som lagras direkt i sidans body. Passar för enkla informationssidor.</p>
          )}

          {templateMode === "existing" && (
            <div>
              {loadingTemplates ? (
                <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar mallar…</p>
              ) : templateFetchError ? (
                <p className="text-xs" style={{ color: "#ef4444" }}>Fel: {templateFetchError}</p>
              ) : existingTemplates.length === 0 ? (
                <p className="text-xs" style={{ color: "#ef4444" }}>Inga sidmallar hittades i det aktiva temat.</p>
              ) : (
                <>
                  <select
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    className={inputClass}
                    style={inputStyle}
                  >
                    {existingTemplates.map((t) => (
                      <option key={t} value={t}>
                        {t === "" ? "Standard (templates/page.json)" : t}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs mt-1.5" style={{ color: "rgb(118 30 11 / 0.45)" }}>
                    {selectedTemplate === ""
                      ? "Sidan använder standardmallen. Body HTML renderas via {{ page.content }}."
                      : <><code className="px-1 rounded text-xs" style={{ background: "rgb(118 30 11 / 0.08)" }}>template_suffix: {selectedTemplate}</code> — tom body.</>}
                  </p>
                </>
              )}
            </div>
          )}

          {templateMode === "clone" && (
            <div className="space-y-2">
              <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>
                Kopierar den befintliga sidans drag-och-släpp-struktur och fyller den med nytt innehåll av Claude.
              </p>
              {loadingClonePages ? (
                <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar sidor…</p>
              ) : (
                <select
                  value={clonePageId}
                  onChange={(e) => setClonePageId(e.target.value)}
                  className={inputClass}
                  style={inputStyle}
                >
                  <option value="homepage">Startsida (templates/index.json)</option>
                  {clonePages.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title} {p.template_suffix ? `(${p.template_suffix})` : "(standardmall)"}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Publish toggle */}
      <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "white", border: "1px solid rgb(118 30 11 / 0.1)" }}>
        <div>
          <p className="text-sm font-semibold" style={{ color: "#761e0b" }}>Publicera direkt</p>
          <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>{publishPage ? "Sidan blir synlig för besökare omedelbart" : "Sparas som utkast — synlig bara i Shopify Admin"}</p>
        </div>
        <button
          type="button"
          onClick={() => setPublishPage((v) => !v)}
          className="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200"
          style={{ background: publishPage ? "#761e0b" : "rgb(118 30 11 / 0.15)" }}
          role="switch"
          aria-checked={publishPage}
        >
          <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${publishPage ? "translate-x-5" : "translate-x-0"}`} />
        </button>
      </div>

      {error && (
        <div className="rounded-xl px-4 py-3 border" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
          <p className="text-sm" style={{ color: "#b91c1c" }}>{error}</p>
        </div>
      )}

      <PrimaryButton
        type="submit"
        disabled={
          loading ||
          !pageTitle.trim() ||
          (templateMode !== "existing" && !prompt.trim()) ||
          (templateMode === "existing" && (!selectedTemplate || selectedTemplate === "")) ||
          (templateMode === "clone" && !clonePageId)
        }
        className="w-full py-3.5"
      >
        {loading ? (
          <><Spinner className="w-4 h-4" />{status || "Arbetar…"}</>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {templateMode === "existing"
              ? "Skapa sida med mall"
              : templateMode === "compose"
              ? "Komponera sektioner & publicera"
              : templateMode === "clone"
              ? "Klona struktur & publicera"
              : "Generera & publicera till Shopify"}
          </>
        )}
      </PrimaryButton>

      <p className="text-center text-xs" style={{ color: "rgb(118 30 11 / 0.4)" }}>
        {templateMode === "compose"
          ? "Claude bygger sidan med Bammies befintliga Juli Theme-sektioner — samma utseende som resten av sajten."
          : templateMode === "existing"
          ? "Skapar en sida som pekar på den valda mallen — ingen innehållsgenerering."
          : templateMode === "clone"
          ? "Claude fyller källsidans sektionsstruktur med nytt innehåll och sparar det som en ny mall."
          : "Claude genererar HTML som publiceras direkt i sidans body."}
      </p>
    </form>
  );
}

// ─── Edit tab ─────────────────────────────────────────────────────────────────

function EditTab() {
  const [pages, setPages] = useState<ShopifyPage[]>([]);
  const [loadingPages, setLoadingPages] = useState(true);
  const [pagesError, setPagesError] = useState<string | null>(null);
  const [selectedPage, setSelectedPage] = useState<ShopifyPage | null>(null);

  const [prompt, setPrompt] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<GeneratedPage | null>(null);
  const [changes, setChanges] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState(true);
  const [publishToggling, setPublishToggling] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchPages = useCallback(async () => {
    setLoadingPages(true);
    setPagesError(null);
    try {
      const res = await fetch("/api/pages");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kunde inte ladda sidor");
      setPages(data.pages);
    } catch (err) {
      setPagesError(err instanceof Error ? err.message : "Kunde inte ladda sidor");
    } finally {
      setLoadingPages(false);
    }
  }, []);

  useEffect(() => { fetchPages(); }, [fetchPages]);

  const removeFile = (i: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setChanges(undefined);
    try {
      const formData = new FormData();
      formData.append("prompt", prompt);
      for (const file of files) formData.append("files", file);
      setStatus("Hämtar aktuell sida…");
      await new Promise((r) => setTimeout(r, 300));
      setStatus("Redigerar med Claude…");
      const res = await fetch(`/api/pages/${selectedPage.id}`, { method: "PUT", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Redigering misslyckades");
      setStatus("Sparar till Shopify…");
      await new Promise((r) => setTimeout(r, 300));
      setResult(data.page);
      setChanges(data.changes);
      setStatus("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Något gick fel");
      setStatus("");
    } finally {
      setLoading(false);
    }
  };

  const resetEdit = () => {
    setResult(null); setChanges(undefined); setError(null);
    setPrompt(""); setFiles([]); setSelectedPage(null); setPublished(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
    fetchPages();
  };

  const backToList = () => {
    setSelectedPage(null); setPrompt(""); setFiles([]);
    setError(null); setResult(null); setPublished(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSelectPage = (page: ShopifyPage) => {
    setSelectedPage(page);
    setPublished(page.published);
  };

  const handleDelete = async (page: ShopifyPage) => {
    if (!confirm(`Ta bort mallfilerna för "${page.title}" (${page.template_suffix})? Sidan faller tillbaka till standardmallen. Kan inte ångras.`)) return;
    setDeletingId(page.id);
    try {
      const res = await fetch(`/api/pages/${page.id}`, { method: "DELETE" });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error || "Borttagning misslyckades"); }
      await fetchPages();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Borttagning misslyckades");
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePublished = async (newValue: boolean) => {
    if (!selectedPage || publishToggling) return;
    setPublishToggling(true);
    setPublished(newValue);
    try {
      const res = await fetch(`/api/pages/${selectedPage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: newValue }),
      });
      if (!res.ok) { setPublished(!newValue); const data = await res.json(); setError(data.error || "Misslyckades"); }
    } catch { setPublished(!newValue); setError("Misslyckades att uppdatera publiceringsstatus"); }
    finally { setPublishToggling(false); }
  };

  if (result) {
    return <SuccessCard result={result} verb="uppdaterad" changes={changes} onReset={resetEdit} resetLabel="Redigera en annan sida" />;
  }

  if (selectedPage) {
    return (
      <form onSubmit={handleEdit} className="space-y-5">
        <div className="rounded-2xl border p-6 space-y-5" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
          {/* Header row */}
          <div className="flex items-center gap-3">
            <button type="button" onClick={backToList} className="transition-opacity hover:opacity-60 flex-shrink-0" style={{ color: "rgb(118 30 11 / 0.4)" }}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex-1">
              <p className="text-xs font-semibold" style={{ color: "rgb(118 30 11 / 0.4)" }}>Redigerar</p>
              <p className="text-sm font-bold" style={{ color: "#761e0b" }}>{selectedPage.title}</p>
            </div>
            <a href={selectedPage.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs font-semibold flex-shrink-0 transition-opacity hover:opacity-70"
              style={{ color: "#761e0b" }}>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              Visa sida
            </a>
          </div>

          {/* Publish toggle */}
          <div className="border-t pt-4 flex items-center justify-between" style={{ borderColor: "rgb(118 30 11 / 0.08)" }}>
            <div>
              <p className="text-sm font-semibold" style={{ color: "#761e0b" }}>Publicerad</p>
              <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>{published ? "Synlig för besökare" : "Dold — utkastläge"}</p>
            </div>
            <button
              type="button"
              onClick={() => handleTogglePublished(!published)}
              disabled={publishToggling}
              className="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: published ? "#761e0b" : "rgb(118 30 11 / 0.15)" }}
              role="switch"
              aria-checked={published}
            >
              <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${published ? "translate-x-5" : "translate-x-0"}`} />
            </button>
          </div>

          {/* Edit prompt */}
          <div className="border-t pt-5" style={{ borderColor: "rgb(118 30 11 / 0.08)" }}>
            <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
              Vilka ändringar ska Claude göra? <span style={{ color: "#ffa891" }}>*</span>
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="t.ex. Ändra hero-rubriken till att lyfta fram fri frakt. Lägg till ett testimonials-avsnitt med 3 recensioner. Uppdatera CTA-knappens färg till röd."
              required
              rows={5}
              className={`${inputClass} resize-none`}
              style={inputStyle}
            />
          </div>

          <FileUpload
            files={files}
            onChange={(e) => e.target.files && setFiles(filterFilesWithSizeCheck(e.target.files))}
            onRemove={removeFile}
            inputRef={fileInputRef}
          />
        </div>

        {error && (
          <div className="rounded-xl px-4 py-3 border" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
            <p className="text-sm" style={{ color: "#b91c1c" }}>{error}</p>
          </div>
        )}

        <PrimaryButton type="submit" disabled={loading || !prompt.trim()} className="w-full py-3.5">
          {loading ? (
            <><Spinner className="w-4 h-4" />{status || "Redigerar…"}</>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Redigera &amp; spara till Shopify
            </>
          )}
        </PrimaryButton>
        <p className="text-center text-xs" style={{ color: "rgb(118 30 11 / 0.4)" }}>
          Claude redigerar befintligt innehåll och sparar den uppdaterade versionen.
        </p>
      </form>
    );
  }

  // Pages list
  return (
    <div className="space-y-4">
      {loadingPages ? (
        <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
          <Spinner className="w-6 h-6 mx-auto" style={{ color: "#761e0b" } as React.CSSProperties} />
          <p className="text-sm mt-3" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar sidor…</p>
        </div>
      ) : pagesError ? (
        <div className="rounded-xl px-4 py-3 border flex items-center justify-between" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
          <p className="text-sm" style={{ color: "#b91c1c" }}>{pagesError}</p>
          <button onClick={fetchPages} className="text-sm underline ml-4" style={{ color: "#b91c1c" }}>Försök igen</button>
        </div>
      ) : pages.length === 0 ? (
        <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
          <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>Inga sidor hittades.</p>
          <p className="text-xs mt-1" style={{ color: "rgb(118 30 11 / 0.35)" }}>Generera en sida först via fliken Generera.</p>
        </div>
      ) : (
        <>
          <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>{pages.length} sida{pages.length !== 1 ? "r" : ""} i din butik. Klicka på en för att redigera med Claude.</p>
          <div className="space-y-2">
            {pages.map((page) => (
              <div key={page.id} className="rounded-2xl border px-5 py-4 flex items-center justify-between transition-all group cursor-pointer"
                style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = "rgb(255 168 145 / 0.6)")}
                onMouseLeave={e => (e.currentTarget.style.borderColor = "rgb(118 30 11 / 0.1)")}>
                <button onClick={() => handleSelectPage(page)} className="flex-1 text-left min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold" style={{ color: "#761e0b" }}>{page.title}</p>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold"
                      style={{ background: page.published ? "rgb(255 168 145 / 0.2)" : "rgb(118 30 11 / 0.07)", color: "#761e0b" }}>
                      {page.published ? "Publicerad" : "Utkast"}
                    </span>
                    {page.template_suffix?.startsWith("lpg-") && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold"
                        style={{ background: "rgb(255 168 145 / 0.15)", color: "#761e0b" }}>
                        Mall
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "rgb(118 30 11 / 0.4)" }}>
                    /{page.handle} · Uppdaterad {new Date(page.updated_at).toLocaleDateString("sv-SE")}
                  </p>
                </button>
                <div className="flex items-center gap-3 ml-3 flex-shrink-0">
                  <a href={page.url} target="_blank" rel="noopener noreferrer" title="Visa live-sida"
                    className="transition-opacity hover:opacity-80"
                    style={{ color: "rgb(118 30 11 / 0.25)" }}
                    onClick={e => e.stopPropagation()}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                  <button onClick={() => handleSelectPage(page)} title="Redigera med Claude"
                    className="transition-opacity hover:opacity-80"
                    style={{ color: "rgb(118 30 11 / 0.25)" }}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  {page.template_suffix?.startsWith("lpg-") && (
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(page); }}
                      title="Ta bort mallfiler"
                      disabled={deletingId === page.id}
                      className="transition-opacity hover:opacity-80 disabled:opacity-40"
                      style={{ color: "rgb(118 30 11 / 0.25)" }}>
                      {deletingId === page.id ? <Spinner className="w-4 h-4" /> : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Templates tab ───────────────────────────────────────────────────────────

interface LpgTemplate {
  slug: string;
  templateKey: string | null;
  sectionKey: string | null;
  pageTitle: string | null;
  pageId: number | null;
}

function TemplatesTab() {
  const [templates, setTemplates] = useState<LpgTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [savingSlug, setSavingSlug] = useState<string | null>(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/templates/lpg");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kunde inte ladda mallar");
      setTemplates(data.templates);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte ladda mallar");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleDelete = async (slug: string) => {
    const t = templates.find((t) => t.slug === slug);
    const label = t?.pageTitle ?? slug;
    if (!confirm(`Ta bort mallen "${label}" och dess sektionsfil? Sidor som använder mallen faller tillbaka till standard. Kan inte ångras.`)) return;
    setDeletingSlug(slug);
    try {
      const res = await fetch("/api/templates/lpg", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error || "Borttagning misslyckades"); }
      setTemplates((prev) => prev.filter((t) => t.slug !== slug));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Borttagning misslyckades");
    } finally {
      setDeletingSlug(null);
    }
  };

  const startEdit = (t: LpgTemplate) => {
    setEditingSlug(t.slug);
    setEditTitle(t.pageTitle ?? t.slug);
  };

  const cancelEdit = () => { setEditingSlug(null); setEditTitle(""); };

  const handleRename = async (slug: string) => {
    const t = templates.find((t) => t.slug === slug);
    if (!t?.pageId || !editTitle.trim() || editTitle === t.pageTitle) { cancelEdit(); return; }
    setSavingSlug(slug);
    try {
      const res = await fetch(`/api/pages/${t.pageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTitle.trim() }),
      });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error || "Namnbyte misslyckades"); }
      setTemplates((prev) => prev.map((tmpl) => tmpl.slug === slug ? { ...tmpl, pageTitle: editTitle.trim() } : tmpl));
      cancelEdit();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Namnbyte misslyckades");
    } finally {
      setSavingSlug(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
        <Spinner className="w-6 h-6 mx-auto" />
        <p className="text-sm mt-3" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar mallar…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl px-4 py-3 border flex items-center justify-between" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
        <p className="text-sm" style={{ color: "#b91c1c" }}>{error}</p>
        <button onClick={fetchTemplates} className="text-sm underline ml-4" style={{ color: "#b91c1c" }}>Försök igen</button>
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
        <svg className="w-10 h-10 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: "rgb(118 30 11 / 0.15)" }}>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
        <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>Inga genererade mallar hittades.</p>
        <p className="text-xs mt-1" style={{ color: "rgb(118 30 11 / 0.35)" }}>Mallar skapade av den här appen (lpg-*) visas här.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>{templates.length} genererad{templates.length !== 1 ? "e" : ""} mall{templates.length !== 1 ? "ar" : ""} i ditt aktiva tema.</p>
      <div className="space-y-2">
        {templates.map((t) => (
          <div key={t.slug} className="rounded-2xl border px-5 py-4 flex items-center justify-between transition-all"
            style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = "rgb(255 168 145 / 0.6)")}
            onMouseLeave={e => (e.currentTarget.style.borderColor = "rgb(118 30 11 / 0.1)")}>
            <div className="min-w-0 flex-1">
              {editingSlug === t.slug ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleRename(t.slug); if (e.key === "Escape") cancelEdit(); }}
                    className="text-sm font-bold rounded-lg border px-2 py-0.5 min-w-0 flex-1"
                    style={{ color: "#761e0b", borderColor: "rgb(118 30 11 / 0.3)", outline: "none" }}
                  />
                  <button onClick={() => handleRename(t.slug)} disabled={savingSlug === t.slug || !editTitle.trim()}
                    className="text-xs px-2 py-1 rounded-lg transition-opacity hover:opacity-80 disabled:opacity-40 flex-shrink-0"
                    style={{ background: "#761e0b", color: "white" }}>
                    {savingSlug === t.slug ? <Spinner className="w-3 h-3" /> : "Spara"}
                  </button>
                  <button onClick={cancelEdit} className="text-xs px-2 py-1 rounded-lg transition-opacity hover:opacity-70 flex-shrink-0"
                    style={{ color: "rgb(118 30 11 / 0.5)", border: "1px solid rgb(118 30 11 / 0.15)" }}>
                    Avbryt
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-bold" style={{ color: "#761e0b" }}>
                    {t.pageTitle ?? t.slug}
                  </p>
                  {t.pageId && (
                    <button onClick={() => startEdit(t)} title="Byt namn"
                      className="transition-opacity hover:opacity-70 flex-shrink-0"
                      style={{ color: "rgb(118 30 11 / 0.3)" }}>
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-3 mt-1">
                <span className="inline-flex items-center gap-1 text-xs" style={{ color: "rgb(118 30 11 / 0.35)" }}>
                  {t.slug}
                </span>
                {t.templateKey && (
                  <span className="inline-flex items-center gap-1 text-xs" style={{ color: "rgb(118 30 11 / 0.4)" }}>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {t.templateKey}
                  </span>
                )}
                {t.sectionKey && (
                  <span className="inline-flex items-center gap-1 text-xs" style={{ color: "rgb(118 30 11 / 0.4)" }}>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                    {t.sectionKey}
                  </span>
                )}
              </div>
            </div>
            <button onClick={() => handleDelete(t.slug)} disabled={deletingSlug === t.slug || editingSlug === t.slug}
              title="Ta bort mallfiler"
              className="transition-opacity hover:opacity-70 disabled:opacity-40 flex-shrink-0 ml-4"
              style={{ color: "rgb(118 30 11 / 0.3)" }}>
              {deletingSlug === t.slug ? <Spinner className="w-5 h-5" /> : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Klaviyo tab ─────────────────────────────────────────────────────────────

interface KlaviyoTemplateItem {
  id: string;
  name: string;
  html: string;
  created: string;
  updated: string;
}

type KlaviyoView = "list" | "generate" | "edit" | "preview";

function KlaviyoTab() {
  const [templates, setTemplates] = useState<KlaviyoTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<KlaviyoView>("list");
  const [selectedTemplate, setSelectedTemplate] = useState<KlaviyoTemplateItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [templateName, setTemplateName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [productIds, setProductIds] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genStatus, setGenStatus] = useState("");
  const [genResult, setGenResult] = useState<KlaviyoTemplateItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editPrompt, setEditPrompt] = useState("");
  const [editFiles, setEditFiles] = useState<File[]>([]);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState("");
  const [editChanges, setEditChanges] = useState<string | undefined>(undefined);
  const [editResult, setEditResult] = useState<KlaviyoTemplateItem | null>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/klaviyo/templates");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kunde inte ladda mallar");
      setTemplates(data.templates);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte ladda");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Ta bort "${name}"? Kan inte ångras.`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/klaviyo/templates/${id}`, { method: "DELETE" });
      if (!res.ok) { const data = await res.json(); throw new Error(data.error || "Borttagning misslyckades"); }
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (err) { alert(err instanceof Error ? err.message : "Borttagning misslyckades"); }
    finally { setDeletingId(null); }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true); setGenError(null); setGenResult(null);
    try {
      const formData = new FormData();
      formData.append("templateName", templateName);
      formData.append("prompt", prompt);
      if (productIds.trim()) formData.append("productIds", productIds);
      for (const file of files) formData.append("files", file);
      setGenStatus("Genererar e-postmall med Claude…");
      const res = await fetch("/api/klaviyo/templates", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generering misslyckades");
      setGenStatus("Sparar till Klaviyo…");
      await new Promise((r) => setTimeout(r, 300));
      setGenResult(data.template);
      setGenStatus("");
      fetchTemplates();
    } catch (err) { setGenError(err instanceof Error ? err.message : "Något gick fel"); setGenStatus(""); }
    finally { setGenerating(false); }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setEditing(true); setEditError(null); setEditResult(null); setEditChanges(undefined);
    try {
      const formData = new FormData();
      formData.append("prompt", editPrompt);
      for (const file of editFiles) formData.append("files", file);
      setEditStatus("Redigerar mall med Claude…");
      const res = await fetch(`/api/klaviyo/templates/${selectedTemplate.id}`, { method: "PUT", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Redigering misslyckades");
      setEditStatus("");
      setEditResult(data.template);
      setEditChanges(data.changes);
      fetchTemplates();
    } catch (err) { setEditError(err instanceof Error ? err.message : "Något gick fel"); setEditStatus(""); }
    finally { setEditing(false); }
  };

  const resetGenerate = () => {
    setGenResult(null); setGenError(null);
    setTemplateName(""); setPrompt(""); setProductIds(""); setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const backToList = () => {
    setView("list"); setSelectedTemplate(null);
    setEditPrompt(""); setEditFiles([]); setEditError(null);
    setEditResult(null); setEditChanges(undefined);
    setGenResult(null); setGenError(null);
    resetGenerate();
  };

  // ── Preview ─────────────────────────────────────────────────────────────────
  if (view === "preview" && selectedTemplate) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={backToList} className="transition-opacity hover:opacity-60" style={{ color: "rgb(118 30 11 / 0.4)" }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-lg font-bold flex-1" style={{ color: "#761e0b" }}>{selectedTemplate.name}</h2>
          <PrimaryButton onClick={() => { setView("edit"); setEditResult(null); setEditChanges(undefined); }} className="px-4 py-2">
            Redigera med Claude
          </PrimaryButton>
        </div>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "rgb(118 30 11 / 0.1)" }}>
          <iframe srcDoc={selectedTemplate.html} sandbox="allow-same-origin" className="w-full border-0" style={{ height: "700px" }} title="E-postmall förhandsvisning" />
        </div>
      </div>
    );
  }

  // ── Generate ────────────────────────────────────────────────────────────────
  if (view === "generate") {
    if (genResult) {
      return (
        <div className="rounded-2xl border p-8" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgb(255 168 145 / 0.2)" }}>
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: "#761e0b" }}>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-bold mb-1" style={{ color: "#761e0b" }}>Mall skapad!</h2>
            <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>Din e-postmall har sparats i Klaviyo.</p>
          </div>
          <div className="rounded-xl p-4 mb-6" style={{ background: "#fffaf7" }}>
            <p className="text-xs font-semibold mb-1" style={{ color: "rgb(118 30 11 / 0.4)" }}>Mallnamn</p>
            <p className="text-sm font-bold" style={{ color: "#761e0b" }}>{genResult.name}</p>
          </div>
          <div className="flex gap-3 justify-center">
            <PrimaryButton onClick={() => { setSelectedTemplate(genResult); setView("preview"); setGenResult(null); }} className="px-5 py-2.5">
              Förhandsgranska
            </PrimaryButton>
            <button onClick={backToList} className="px-5 py-2.5 rounded-full text-sm font-semibold border transition-colors"
              style={{ background: "white", color: "#761e0b", borderColor: "rgb(118 30 11 / 0.2)" }}>
              Tillbaka till listan
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={backToList} className="transition-opacity hover:opacity-60" style={{ color: "rgb(118 30 11 / 0.4)" }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-lg font-bold" style={{ color: "#761e0b" }}>Skapa e-postmall</h2>
        </div>
        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="rounded-2xl border p-6 space-y-5" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
            <div>
              <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
                Mallnamn <span style={{ color: "#ffa891" }}>*</span>
              </label>
              <input type="text" value={templateName} onChange={(e) => setTemplateName(e.target.value)}
                placeholder="t.ex. Sommarnyheter" className={inputClass} style={inputStyle} required />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
                Beskriv e-postmeddelandet <span style={{ color: "#ffa891" }}>*</span>
              </label>
              <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
                placeholder="t.ex. Ett nyhetsbrev som marknadsför vår nya sommarkollektion med 3 utvalda produkter, rabattkod SOMMAR20, varm och vänlig ton."
                rows={4} className={`${inputClass} resize-none`} style={inputStyle} required />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
                Produkt-ID:n <span className="font-normal" style={{ color: "rgb(118 30 11 / 0.4)" }}>(valfritt — kommaseparerade Shopify-produkt-ID:n)</span>
              </label>
              <input type="text" value={productIds} onChange={(e) => setProductIds(e.target.value)}
                placeholder="t.ex. 8012345678, 8012345679" className={inputClass} style={inputStyle} />
              <p className="text-xs mt-1" style={{ color: "rgb(118 30 11 / 0.4)" }}>Produkter bäddas in dynamiskt via Klaviyo-katalogtaggar — priser uppdateras automatiskt.</p>
            </div>
            <FileUpload
              files={files}
              onChange={(e) => setFiles((prev) => [...prev, ...Array.from(e.target.files || [])])}
              onRemove={(i) => { setFiles((prev) => prev.filter((_, idx) => idx !== i)); if (fileInputRef.current) fileInputRef.current.value = ""; }}
              inputRef={fileInputRef}
            />
          </div>
          {genError && (
            <div className="rounded-xl px-4 py-3 border" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
              <p className="text-sm" style={{ color: "#b91c1c" }}>{genError}</p>
            </div>
          )}
          <PrimaryButton type="submit" disabled={generating || !templateName.trim() || !prompt.trim()} className="w-full py-3.5">
            {generating ? (
              <><Spinner className="w-4 h-4" />{genStatus || "Arbetar…"}</>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Generera &amp; spara till Klaviyo
              </>
            )}
          </PrimaryButton>
        </form>
      </div>
    );
  }

  // ── Edit ────────────────────────────────────────────────────────────────────
  if (view === "edit" && selectedTemplate) {
    if (editResult) {
      const changeLines = editChanges ? editChanges.split("\n").map((l) => l.trim()).filter(Boolean) : [];
      return (
        <div className="rounded-2xl border p-8" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgb(255 168 145 / 0.2)" }}>
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: "#761e0b" }}>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-bold mb-1" style={{ color: "#761e0b" }}>Mall uppdaterad!</h2>
            <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>{editResult.name}</p>
          </div>
          {changeLines.length > 0 && (
            <div className="rounded-xl p-4 mb-4" style={{ background: "rgb(255 168 145 / 0.12)", border: "1px solid rgb(255 168 145 / 0.4)" }}>
              <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "#761e0b" }}>Ändringar av Claude</p>
              <ul className="space-y-1">
                {changeLines.map((line, i) => (
                  <li key={i} className="text-sm flex gap-2" style={{ color: "#761e0b" }}>
                    <span style={{ color: "#ffa891" }} className="flex-shrink-0">•</span>
                    <span>{line.replace(/^[•\-\*]\s*/, "")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex gap-3 justify-center">
            <PrimaryButton onClick={() => { setSelectedTemplate(editResult); setView("preview"); setEditResult(null); setEditChanges(undefined); }} className="px-5 py-2.5">
              Förhandsgranska
            </PrimaryButton>
            <button onClick={backToList} className="px-5 py-2.5 rounded-full text-sm font-semibold border"
              style={{ background: "white", color: "#761e0b", borderColor: "rgb(118 30 11 / 0.2)" }}>
              Tillbaka till listan
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={backToList} className="transition-opacity hover:opacity-60" style={{ color: "rgb(118 30 11 / 0.4)" }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-lg font-bold" style={{ color: "#761e0b" }}>Redigera: {selectedTemplate.name}</h2>
        </div>
        <form onSubmit={handleEdit} className="space-y-5">
          <div className="rounded-2xl border p-6 space-y-5" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
            <div>
              <label className="block text-sm font-semibold mb-1.5" style={{ color: "rgb(118 30 11 / 0.75)" }}>
                Vilka ändringar ska Claude göra? <span style={{ color: "#ffa891" }}>*</span>
              </label>
              <textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="t.ex. Ändra rabattkoden till VINTER25 och uppdatera hero-avsnittet till ett vintertema"
                rows={4} className={`${inputClass} resize-none`} style={inputStyle} required />
            </div>
            <FileUpload
              files={editFiles}
              onChange={(e) => setEditFiles((prev) => [...prev, ...Array.from(e.target.files || [])])}
              onRemove={(i) => { setEditFiles((prev) => prev.filter((_, idx) => idx !== i)); if (editFileInputRef.current) editFileInputRef.current.value = ""; }}
              inputRef={editFileInputRef}
            />
          </div>
          {editError && (
            <div className="rounded-xl px-4 py-3 border" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
              <p className="text-sm" style={{ color: "#b91c1c" }}>{editError}</p>
            </div>
          )}
          <PrimaryButton type="submit" disabled={editing || !editPrompt.trim()} className="w-full py-3.5">
            {editing ? (
              <><Spinner className="w-4 h-4" />{editStatus || "Arbetar…"}</>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Redigera med Claude
              </>
            )}
          </PrimaryButton>
        </form>
      </div>
    );
  }

  // ── List ────────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
        <Spinner className="w-6 h-6 mx-auto" />
        <p className="text-sm mt-3" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar Klaviyo-mallar…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>
          {error ? "" : templates.length === 0 ? "Inga e-postmallar skapade ännu." : `${templates.length} e-postmall${templates.length !== 1 ? "ar" : ""} i Klaviyo.`}
        </p>
        <PrimaryButton onClick={() => setView("generate")} className="px-4 py-2 gap-1.5">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Ny mall
        </PrimaryButton>
      </div>

      {error ? (
        <div className="rounded-xl px-4 py-3 border flex items-center justify-between" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
          <p className="text-sm" style={{ color: "#b91c1c" }}>{error}</p>
          <button onClick={fetchTemplates} className="text-sm underline ml-4" style={{ color: "#b91c1c" }}>Försök igen</button>
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
          <svg className="w-10 h-10 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: "rgb(118 30 11 / 0.15)" }}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <p className="text-sm" style={{ color: "rgb(118 30 11 / 0.55)" }}>Inga e-postmallar ännu.</p>
          <p className="text-xs mt-1" style={{ color: "rgb(118 30 11 / 0.35)" }}>Klicka på &quot;Ny mall&quot; för att skapa en med Claude.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {templates.map((t) => (
            <div key={t.id} className="rounded-2xl border px-5 py-4 flex items-center justify-between transition-all"
              style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = "rgb(255 168 145 / 0.6)")}
              onMouseLeave={e => (e.currentTarget.style.borderColor = "rgb(118 30 11 / 0.1)")}>
              <button onClick={() => { setSelectedTemplate(t); setView("preview"); }} className="flex-1 text-left min-w-0">
                <p className="text-sm font-bold" style={{ color: "#761e0b" }}>{t.name}</p>
                <p className="text-xs mt-0.5" style={{ color: "rgb(118 30 11 / 0.4)" }}>
                  Uppdaterad {new Date(t.updated).toLocaleDateString("sv-SE")}
                </p>
              </button>
              <div className="flex items-center gap-3 ml-3 flex-shrink-0">
                <button onClick={() => { setSelectedTemplate(t); setView("preview"); }} title="Förhandsgranska"
                  className="transition-opacity hover:opacity-70" style={{ color: "rgb(118 30 11 / 0.25)" }}>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
                <button onClick={() => { setSelectedTemplate(t); setView("edit"); setEditResult(null); setEditChanges(undefined); }}
                  title="Redigera med Claude" className="transition-opacity hover:opacity-70" style={{ color: "rgb(118 30 11 / 0.25)" }}>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </button>
                <button onClick={() => handleDelete(t.id, t.name)} disabled={deletingId === t.id}
                  title="Ta bort mall" className="transition-opacity hover:opacity-70 disabled:opacity-40"
                  style={{ color: "rgb(118 30 11 / 0.25)" }}>
                  {deletingId === t.id ? <Spinner className="w-4 h-4" /> : (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Kontext tab ─────────────────────────────────────────────────────────────

function KontextTab() {
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenStatus, setRegenStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saveConfirmed, setSaveConfirmed] = useState(false);

  useEffect(() => {
    fetch("/api/site-context")
      .then((r) => r.json())
      .then((data) => { setContent(data.content); setSavedContent(data.content); })
      .catch(() => setError("Kunde inte ladda kontext"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/site-context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Sparning misslyckades"); }
      setSavedContent(content);
      setSaveConfirmed(true);
      setTimeout(() => setSaveConfirmed(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fel vid sparning");
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    setError(null);
    setRegenStatus("Startar…");
    try {
      const res = await fetch("/api/site-context/regenerate", { method: "POST" });
      if (!res.body) throw new Error("Inget svar från servern");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      const processLine = (line: string): boolean => {
        if (!line.startsWith("data: ")) return false;
        const json = line.slice(6).trim();
        if (!json) return false;
        const ev = JSON.parse(json);
        if (ev.type === "progress") { setRegenStatus(ev.message); return false; }
        if (ev.type === "heartbeat") return false;
        if (ev.type === "done") { setContent(ev.content); setSavedContent(ev.content); setRegenStatus(""); return true; }
        if (ev.type === "error") throw new Error(ev.message);
        return false;
      };

      while (!finished) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          if (finished) break;
          for (const line of part.split("\n")) {
            if (processLine(line)) { finished = true; break; }
          }
        }
      }
      if (!finished && buffer.trim()) {
        for (const line of buffer.split("\n")) { if (processLine(line)) break; }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fel vid crawl");
      setRegenStatus("");
    } finally {
      setRegenerating(false);
    }
  };

  const isDirty = content !== savedContent;

  if (loading) {
    return (
      <div className="rounded-2xl border p-12 text-center" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
        <Spinner className="w-6 h-6 mx-auto" />
        <p className="text-sm mt-3" style={{ color: "rgb(118 30 11 / 0.45)" }}>Laddar kontext…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border p-6 space-y-4" style={{ background: "white", borderColor: "rgb(118 30 11 / 0.1)" }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold" style={{ color: "#761e0b" }}>Sajt-kontext</p>
            <p className="text-xs mt-0.5" style={{ color: "rgb(118 30 11 / 0.45)" }}>
              Instruktioner som styr hur Claude genererar sidor. Redigera direkt eller uppdatera via crawl.
            </p>
          </div>
          <PrimaryButton
            onClick={handleRegenerate}
            disabled={regenerating || saving}
            className="px-4 py-2 flex-shrink-0 gap-1.5 text-xs"
            color="brand"
          >
            {regenerating ? (
              <><Spinner className="w-3.5 h-3.5" />{regenStatus || "Crawlar…"}</>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Uppdatera via crawl
              </>
            )}
          </PrimaryButton>
        </div>

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={regenerating}
          rows={28}
          className={`${inputClass} resize-y font-mono text-xs`}
          style={{ ...inputStyle, lineHeight: "1.6" }}
        />
      </div>

      {error && (
        <div className="rounded-xl px-4 py-3 border" style={{ background: "rgb(239 68 68 / 0.06)", borderColor: "rgb(239 68 68 / 0.2)" }}>
          <p className="text-sm" style={{ color: "#b91c1c" }}>{error}</p>
        </div>
      )}

      <PrimaryButton
        onClick={handleSave}
        disabled={saving || regenerating || !isDirty}
        className="w-full py-3"
      >
        {saving ? (
          <><Spinner className="w-4 h-4" />Sparar…</>
        ) : saveConfirmed ? (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Sparat
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            {isDirty ? "Spara ändringar" : "Inga ändringar"}
          </>
        )}
      </PrimaryButton>
    </div>
  );
}

// ─── Root layout ──────────────────────────────────────────────────────────────

const TAB_LABELS: Record<Tab, string> = {
  generate: "Generera",
  pages: "Redigera",
  templates: "Mallar",
  klaviyo: "Klaviyo",
  kontext: "Kontext",
};

export default function Home() {
  const [tab, setTab] = useState<Tab>("generate");

  return (
    <div className="min-h-screen" style={{ background: "#fffaf7" }}>
      {/* Header */}
      <header className="border-b" style={{ background: "#fffaf7", borderColor: "rgb(118 30 11 / 0.1)" }}>
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center gap-3">
          {/* Logotype mark */}
          <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: "#761e0b" }}>
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight" style={{ color: "#761e0b" }}>Bammies Page Builder</h1>
            <p className="text-xs" style={{ color: "rgb(118 30 11 / 0.45)" }}>Powered by Claude AI</p>
          </div>
        </div>

        {/* Tab bar */}
        <div className="max-w-3xl mx-auto px-6">
          <div className="flex gap-1">
            {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className="px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors"
                style={{
                  borderColor: tab === t ? "#761e0b" : "transparent",
                  color: tab === t ? "#761e0b" : "rgb(118 30 11 / 0.4)",
                }}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10">
        {tab === "generate" ? <GenerateTab />
          : tab === "pages" ? <EditTab />
          : tab === "templates" ? <TemplatesTab />
          : tab === "klaviyo" ? <KlaviyoTab />
          : <KontextTab />}
      </main>
    </div>
  );
}
