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

type Tab = "generate" | "pages" | "templates";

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
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        Reference documents{" "}
        <span className="text-gray-400 font-normal">(optional)</span>
      </label>
      <div
        className="border-2 border-dashed border-gray-200 rounded-lg p-6 text-center cursor-pointer hover:border-green-400 transition-colors"
        onClick={() => inputRef.current?.click()}
      >
        <svg className="w-8 h-8 text-gray-300 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-sm text-gray-500">Click to upload PDFs, text files, or images</p>
        <p className="text-xs text-gray-400 mt-1">Product specs, brand guidelines, reference images…</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp"
        onChange={onChange}
        className="hidden"
      />
      {files.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {files.map((file, i) => (
            <li key={i} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
              <span className="text-sm text-gray-700 truncate max-w-xs">{file.name}</span>
              <button type="button" onClick={() => onRemove(i)} className="text-gray-400 hover:text-gray-600 ml-2 flex-shrink-0">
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
  const changeLines = changes
    ? changes.split("\n").map((l) => l.trim()).filter(Boolean)
    : [];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-8">
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Page {verb}!</h2>
        <p className="text-gray-500 text-sm">Your changes are live on your Shopify store.</p>
      </div>

      {changeLines.length > 0 && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-4">
          <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Changes made by Claude</p>
          <ul className="space-y-1">
            {changeLines.map((line, i) => (
              <li key={i} className="text-sm text-blue-900 flex gap-2">
                <span className="text-blue-400 flex-shrink-0">•</span>
                <span>{line.replace(/^[•\-\*]\s*/, "")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 mb-6">
        <div className="bg-gray-50 rounded-lg p-4">
          <p className="text-xs text-gray-400 font-medium mb-1">Live page URL</p>
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-green-600 hover:text-green-700 text-sm font-medium break-all">
            {url}
          </a>
        </div>
        <div className="bg-gray-50 rounded-lg p-4">
          <p className="text-xs text-gray-400 font-medium mb-1">Stored in Shopify Admin</p>
          <a href={shopifyAdminUrl} target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-gray-800 text-sm break-all">
            {shopifyAdminUrl}
          </a>
        </div>
      </div>

      <div className="flex gap-3 justify-center">
        <a href={url} target="_blank" rel="noopener noreferrer" className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
          View live page
        </a>
        <a href={shopifyAdminUrl} target="_blank" rel="noopener noreferrer" className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
          Edit in Shopify
        </a>
        <button onClick={onReset} className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
          {resetLabel}
        </button>
      </div>
    </div>
  );
}

// ─── Generate tab ─────────────────────────────────────────────────────────────

function GenerateTab() {
  const [prompt, setPrompt] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [templateMode, setTemplateMode] = useState<"html" | "existing" | "generate" | "clone">("html");
  const [existingTemplates, setExistingTemplates] = useState<string[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateFetchError, setTemplateFetchError] = useState<string | null>(null);
  const [styleReferenceUrl, setStyleReferenceUrl] = useState("");
  const [clonePages, setClonePages] = useState<ShopifyPage[]>([]);
  const [clonePageId, setClonePageId] = useState<string>("");
  const [loadingClonePages, setLoadingClonePages] = useState(false);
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

    try {
      const formData = new FormData();
      formData.append("prompt", prompt);
      formData.append("pageTitle", pageTitle);
      formData.append("useTemplate", String(templateMode === "generate"));
      if (templateMode === "existing" && selectedTemplate) {
        formData.append("existingTemplate", selectedTemplate);
      }
      if (templateMode === "clone" && clonePageId) {
        formData.append("clonePageId", clonePageId);
      }
      if (styleReferenceUrl.trim()) {
        formData.append("styleReferenceUrl", styleReferenceUrl.trim());
      }
      for (const file of files) formData.append("files", file);

      setStatus("Uploading documents…");
      await new Promise((r) => setTimeout(r, 500));
      setStatus(
        templateMode === "generate"
          ? "Generating Shopify theme template with Claude…"
          : templateMode === "clone"
          ? "Reading source page structure…"
          : templateMode === "existing"
          ? "Creating page with existing template…"
          : "Generating landing page with Claude…"
      );

      const res = await fetch("/api/generate", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Generation failed");

      setStatus(
        templateMode === "generate" || templateMode === "clone"
          ? "Uploading template to Shopify theme…"
          : "Publishing to Shopify…"
      );
      await new Promise((r) => setTimeout(r, 300));
      setResult(data.page);
      setStatus("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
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
    setTemplateMode("html");
    setSelectedTemplate("");
    setStyleReferenceUrl("");
    setClonePageId("");
    setClonePages([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (result) {
    return <SuccessCard result={result} verb="published" onReset={reset} resetLabel="Generate another" />;
  }


  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Page title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={pageTitle}
            onChange={(e) => setPageTitle(e.target.value)}
            placeholder="e.g. Summer Sale 2024"
            required
            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Describe your landing page <span className="text-red-500">*</span>
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. A landing page for our new line of eco-friendly water bottles. Target audience is fitness enthusiasts. Emphasize sustainability, durability, and BPA-free materials. Include a 20% off launch promo."
            required
            rows={5}
            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
          />
        </div>
        <FileUpload
          files={files}
          onChange={(e) => e.target.files && setFiles(Array.from(e.target.files))}
          onRemove={removeFile}
          inputRef={fileInputRef}
        />

        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
          <p className="text-sm font-medium text-gray-800">Page template</p>
          <div className="grid grid-cols-2 gap-2">
            {(["html", "existing", "generate", "clone"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={async () => {
                  setTemplateMode(mode);
                  if (mode === "existing" && existingTemplates.length === 0) {
                    setLoadingTemplates(true);
                    setTemplateFetchError(null);
                    try {
                      const res = await fetch("/api/templates");
                      const data = await res.json();
                      if (res.ok) {
                        setExistingTemplates(data.templates);
                        if (data.templates.length > 0) setSelectedTemplate(data.templates[0]);
                      } else {
                        setTemplateFetchError(data.error || `Request failed (${res.status})`);
                      }
                    } catch (e) {
                      setTemplateFetchError(e instanceof Error ? e.message : "Network error");
                    } finally {
                      setLoadingTemplates(false);
                    }
                  }
                  if (mode === "clone" && clonePages.length === 0) {
                    setLoadingClonePages(true);
                    try {
                      const res = await fetch("/api/pages");
                      const data = await res.json();
                      if (res.ok) {
                        setClonePages(data.pages);
                        if (data.pages.length > 0) setClonePageId(String(data.pages[0].id));
                      }
                    } catch {
                      // ignore
                    } finally {
                      setLoadingClonePages(false);
                    }
                  }
                }}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors text-left ${
                  templateMode === mode
                    ? mode === "generate"
                      ? "bg-purple-600 border-purple-600 text-white"
                      : mode === "existing"
                      ? "bg-blue-600 border-blue-600 text-white"
                      : mode === "clone"
                      ? "bg-orange-500 border-orange-500 text-white"
                      : "bg-gray-800 border-gray-800 text-white"
                    : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
              >
                {mode === "html" && "Body HTML"}
                {mode === "existing" && "Use existing template"}
                {mode === "generate" && "Generate new template"}
                {mode === "clone" && "Clone page structure"}
              </button>
            ))}
          </div>

          {templateMode === "html" && (
            <p className="text-xs text-gray-400">Claude generates raw HTML stored directly in the page body.</p>
          )}

          {templateMode === "generate" && (
            <div className="space-y-2">
              <p className="text-xs text-gray-400">Claude generates a Liquid section + JSON template, uploaded to your active theme. Editable in the theme editor.</p>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Style reference URL <span className="text-gray-400 font-normal">(optional — paste an existing page to match its look)</span>
                </label>
                <input
                  type="url"
                  value={styleReferenceUrl}
                  onChange={(e) => setStyleReferenceUrl(e.target.value)}
                  placeholder="https://www.thebammies.com/pages/about-us"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
            </div>
          )}

          {templateMode === "existing" && (
            <div>
              {loadingTemplates ? (
                <p className="text-xs text-gray-400">Loading templates…</p>
              ) : templateFetchError ? (
                <p className="text-xs text-red-400">Error: {templateFetchError}</p>
              ) : existingTemplates.length === 0 ? (
                <p className="text-xs text-red-400">Could not find any page templates in your active theme.</p>
              ) : (
                <>
                  <select
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {existingTemplates.map((t) => (
                      <option key={t} value={t}>
                        {t === "" ? "Default (templates/page.json)" : t}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-400 mt-1.5">
                    {selectedTemplate === ""
                      ? "Page will use the default page template. Body HTML will be rendered via {{ page.content }}."
                      : <>Page will be created with <code className="bg-gray-100 px-1 rounded">template_suffix: {selectedTemplate}</code> and empty body.</>}
                  </p>
                </>
              )}
            </div>
          )}

          {templateMode === "clone" && (
            <div className="space-y-2">
              <p className="text-xs text-gray-400">
                Copies the drag-and-drop section structure of an existing page and fills it with new content generated by Claude. The new page will look and feel like the source but with different text.
              </p>
              {loadingClonePages ? (
                <p className="text-xs text-gray-400">Loading pages…</p>
              ) : clonePages.length === 0 ? (
                <p className="text-xs text-red-400">No pages found in your store.</p>
              ) : (
                <select
                  value={clonePageId}
                  onChange={(e) => setClonePageId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  {clonePages.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title} {p.template_suffix ? `(${p.template_suffix})` : "(default template)"}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={
          loading ||
          !pageTitle.trim() ||
          (templateMode !== "existing" && !prompt.trim()) ||
          (templateMode === "existing" && !selectedTemplate) ||
          (templateMode === "clone" && !clonePageId)
        }
        className="w-full py-3 bg-green-600 text-white rounded-lg font-medium text-sm hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {status || "Working…"}
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {templateMode === "existing"
              ? "Create page with template"
              : templateMode === "generate"
              ? "Generate template & publish"
              : templateMode === "clone"
              ? "Clone structure & publish"
              : "Generate & publish to Shopify"}
          </>
        )}
      </button>
      <p className="text-center text-xs text-gray-400">
        {templateMode === "generate"
          ? "Claude generates a Liquid section + JSON template uploaded to your active theme."
          : templateMode === "existing"
          ? "Creates a page pointing at the selected template — no content generation."
          : templateMode === "clone"
          ? "Claude fills the source page's section structure with new content and saves it as a new template."
          : "Claude generates HTML published directly into the page body."}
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
      if (!res.ok) throw new Error(data.error || "Failed to load pages");
      setPages(data.pages);
    } catch (err) {
      setPagesError(err instanceof Error ? err.message : "Failed to load pages");
    } finally {
      setLoadingPages(false);
    }
  }, []);

  useEffect(() => {
    fetchPages();
  }, [fetchPages]);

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

      setStatus("Fetching current page…");
      await new Promise((r) => setTimeout(r, 300));
      setStatus("Editing with Claude…");

      const res = await fetch(`/api/pages/${selectedPage.id}`, { method: "PUT", body: formData });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Edit failed");

      setStatus("Saving to Shopify…");
      await new Promise((r) => setTimeout(r, 300));
      setResult(data.page);
      setChanges(data.changes);
      setStatus("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("");
    } finally {
      setLoading(false);
    }
  };

  const resetEdit = () => {
    setResult(null);
    setChanges(undefined);
    setError(null);
    setPrompt("");
    setFiles([]);
    setSelectedPage(null);
    setPublished(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
    fetchPages();
  };

  const backToList = () => {
    setSelectedPage(null);
    setPrompt("");
    setFiles([]);
    setError(null);
    setResult(null);
    setPublished(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSelectPage = (page: ShopifyPage) => {
    setSelectedPage(page);
    setPublished(page.published);
  };

  const handleDelete = async (page: ShopifyPage) => {
    if (!confirm(`Delete the template files for "${page.title}" (${page.template_suffix})? The page itself will remain but will fall back to the default template. This cannot be undone.`)) return;
    setDeletingId(page.id);
    try {
      const res = await fetch(`/api/pages/${page.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Delete failed");
      }
      await fetchPages();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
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
      if (!res.ok) {
        // Revert on failure
        setPublished(!newValue);
        const data = await res.json();
        setError(data.error || "Failed to update publish status");
      }
    } catch {
      setPublished(!newValue);
      setError("Failed to update publish status");
    } finally {
      setPublishToggling(false);
    }
  };

  // Success state
  if (result) {
    return <SuccessCard result={result} verb="updated" changes={changes} onReset={resetEdit} resetLabel="Edit another page" />;
  }

  // Edit form
  if (selectedPage) {
    return (
      <form onSubmit={handleEdit} className="space-y-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={backToList}
              className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex-1">
              <p className="text-xs text-gray-400">Editing</p>
              <p className="text-sm font-medium text-gray-900">{selectedPage.title}</p>
            </div>
            <a
              href={selectedPage.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-green-600 transition-colors flex-shrink-0"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              View page
            </a>
          </div>

          <div className="border-t border-gray-100 pt-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-700">Published</p>
              <p className="text-xs text-gray-400">{published ? "Visible to visitors on your store" : "Hidden — draft mode"}</p>
            </div>
            <button
              type="button"
              onClick={() => handleTogglePublished(!published)}
              disabled={publishToggling}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${published ? "bg-green-600" : "bg-gray-200"}`}
              role="switch"
              aria-checked={published}
            >
              <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${published ? "translate-x-5" : "translate-x-0"}`} />
            </button>
          </div>

          <div className="border-t border-gray-100 pt-5">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              What changes should Claude make? <span className="text-red-500">*</span>
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Change the hero headline to emphasize free shipping. Add a testimonials section with 3 reviews. Update the CTA button colour to red."
              required
              rows={5}
              className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
            />
          </div>

          <FileUpload
            files={files}
            onChange={(e) => e.target.files && setFiles(Array.from(e.target.files))}
            onRemove={removeFile}
            inputRef={fileInputRef}
          />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          className="w-full py-3 bg-green-600 text-white rounded-lg font-medium text-sm hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              {status || "Editing…"}
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit &amp; save to Shopify
            </>
          )}
        </button>
        <p className="text-center text-xs text-gray-400">
          Claude will edit the existing HTML and save the updated version.
        </p>
      </form>
    );
  }

  // Pages list
  return (
    <div className="space-y-4">
      {loadingPages ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <svg className="w-6 h-6 animate-spin text-green-600 mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-sm text-gray-400 mt-3">Loading pages…</p>
        </div>
      ) : pagesError ? (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-red-700">{pagesError}</p>
          <button onClick={fetchPages} className="text-sm text-red-600 underline ml-4">Retry</button>
        </div>
      ) : pages.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-500 text-sm">No pages found in your Shopify store.</p>
          <p className="text-gray-400 text-xs mt-1">Generate a page first using the Generate tab.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-500">{pages.length} page{pages.length !== 1 ? "s" : ""} in your store. Click one to edit it with Claude.</p>
          <div className="space-y-2">
            {pages.map((page) => (
              <div
                key={page.id}
                className="bg-white rounded-xl border border-gray-200 px-5 py-4 flex items-center justify-between hover:border-green-400 hover:shadow-sm transition-all group"
              >
                <button
                  onClick={() => handleSelectPage(page)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-gray-900">{page.title}</p>
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${page.published ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {page.published ? "Published" : "Draft"}
                    </span>
                    {page.template_suffix?.startsWith("lpg-") && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700">
                        Template
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    /{page.handle} · Updated {new Date(page.updated_at).toLocaleDateString()}
                  </p>
                </button>
                <div className="flex items-center gap-3 ml-3 flex-shrink-0">
                  <a
                    href={page.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="View live page"
                    className="text-gray-300 hover:text-green-500 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                  <button
                    onClick={() => handleSelectPage(page)}
                    title="Edit with Claude"
                    className="text-gray-300 group-hover:text-green-500 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  {page.template_suffix?.startsWith("lpg-") && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(page); }}
                    title="Delete template files"
                    disabled={deletingId === page.id}
                    className="text-gray-300 hover:text-red-500 transition-colors disabled:opacity-40"
                  >
                    {deletingId === page.id ? (
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                    ) : (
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
}

function TemplatesTab() {
  const [templates, setTemplates] = useState<LpgTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/templates/lpg");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load templates");
      setTemplates(data.templates);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load templates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const handleDelete = async (slug: string) => {
    if (!confirm(`Delete template "${slug}" and its section file? Pages using this template will fall back to the default. This cannot be undone.`)) return;
    setDeletingSlug(slug);
    try {
      const res = await fetch("/api/templates/lpg", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Delete failed");
      }
      setTemplates((prev) => prev.filter((t) => t.slug !== slug));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingSlug(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
        <svg className="w-6 h-6 text-gray-300 animate-spin mx-auto mb-3" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <p className="text-sm text-gray-400">Loading templates…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between">
        <p className="text-sm text-red-700">{error}</p>
        <button onClick={fetchTemplates} className="text-sm text-red-600 underline ml-4">Retry</button>
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
        <svg className="w-10 h-10 text-gray-200 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
        <p className="text-gray-500 text-sm">No generated templates found.</p>
        <p className="text-gray-400 text-xs mt-1">Templates created by this app (lpg-*) will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">{templates.length} generated template{templates.length !== 1 ? "s" : ""} in your active theme.</p>
      <div className="space-y-2">
        {templates.map((t) => (
          <div
            key={t.slug}
            className="bg-white rounded-xl border border-gray-200 px-5 py-4 flex items-center justify-between group hover:border-purple-300 transition-all"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900">{t.slug}</p>
              <div className="flex gap-3 mt-1">
                {t.templateKey && (
                  <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {t.templateKey}
                  </span>
                )}
                {t.sectionKey && (
                  <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                    {t.sectionKey}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => handleDelete(t.slug)}
              disabled={deletingSlug === t.slug}
              title="Delete template files"
              className="text-gray-300 hover:text-red-500 transition-colors disabled:opacity-40 flex-shrink-0 ml-4"
            >
              {deletingSlug === t.slug ? (
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              ) : (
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

// ─── Root layout ──────────────────────────────────────────────────────────────

export default function Home() {
  const [tab, setTab] = useState<Tab>("generate");

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Shopify Landing Page Generator</h1>
            <p className="text-xs text-gray-500">Powered by Claude AI</p>
          </div>
        </div>

        <div className="max-w-3xl mx-auto px-6">
          <div className="flex gap-1">
            {(["generate", "pages", "templates"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  tab === t
                    ? "border-green-600 text-green-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                {t === "generate" ? "Generate" : t === "pages" ? "Edit existing" : "Templates"}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10">
        {tab === "generate" ? <GenerateTab /> : tab === "pages" ? <EditTab /> : <TemplatesTab />}
      </main>
    </div>
  );
}
