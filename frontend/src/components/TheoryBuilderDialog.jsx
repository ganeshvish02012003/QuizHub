import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  LoaderCircle,
  Plus,
  Table2,
  Trash2,
  Video,
  X,
} from "lucide-react";
import TheoryRichTextEditor from "./TheoryRichTextEditor.jsx";

function getImagePreviewSource(block) {
  if (block.imageUrl) {
    try {
      const url = new URL(block.imageUrl);
      if (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        (!url.port || url.port === "443")
      ) {
        return block.imageUrl;
      }
    } catch {
      return "";
    }
  }

  return typeof block.image === "string" &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(
      block.image
    )
    ? block.image
    : "";
}

function TheoryBuilderDialog({
  open,
  editingTheoryId,
  theoryDraft,
  setTheoryDraft,
  error,
  saving,
  onClose,
  onSubmit,
  onUpdateBlock,
  onInsertTextBlock,
  onInsertDiagramBlock,
  onInsertTableBlock,
  onInsertYouTubeBlock,
  onMoveBlock,
  onRemoveBlock,
}) {
  const [tableMenuIndex, setTableMenuIndex] = useState(null);
  const [tableRows, setTableRows] = useState(3);
  const [tableColumns, setTableColumns] = useState(3);

  if (!open) return null;

  const diagramCount = theoryDraft.contentBlocks.filter(
    (block) => block.type === "image"
  ).length;
  const diagramLimitReached = diagramCount >= 8;
  const contentBlockLimitReached = theoryDraft.contentBlocks.length >= 40;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="theory-builder-title"
        className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-violet-600">
              Theory creator
            </p>
            <h2
              id="theory-builder-title"
              className="mt-2 text-2xl font-extrabold"
            >
              {editingTheoryId ? "Edit theory" : "Add theory"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Share clear notes to help other learners understand a topic.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close theory editor"
          >
            <X />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-semibold sm:col-span-2">
              Lesson title
              <input
                required
                maxLength={120}
                value={theoryDraft.title}
                onChange={(event) =>
                  setTheoryDraft((draft) => ({
                    ...draft,
                    title: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                placeholder="e.g. Newton's Laws of Motion"
              />
            </label>
            <label className="space-y-2 text-sm font-semibold">
              Subject
              <input
                required
                maxLength={60}
                value={theoryDraft.subject}
                onChange={(event) =>
                  setTheoryDraft((draft) => ({
                    ...draft,
                    subject: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                placeholder="e.g. Physics"
              />
            </label>
            <label className="space-y-2 text-sm font-semibold">
              Topic
              <input
                required
                maxLength={80}
                value={theoryDraft.topic}
                onChange={(event) =>
                  setTheoryDraft((draft) => ({
                    ...draft,
                    topic: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                placeholder="e.g. Motion"
              />
            </label>
            <label className="space-y-2 text-sm font-semibold sm:col-span-2">
              Short description
              <textarea
                required
                maxLength={500}
                rows={2}
                value={theoryDraft.description}
                onChange={(event) =>
                  setTheoryDraft((draft) => ({
                    ...draft,
                    description: event.target.value,
                  }))
                }
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                placeholder="What will learners understand?"
              />
            </label>
            <label className="space-y-2 text-sm font-semibold">
              Difficulty
              <select
                value={theoryDraft.level}
                onChange={(event) =>
                  setTheoryDraft((draft) => ({
                    ...draft,
                    level: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-violet-500"
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Theory content</h3>
              <p className="mt-1 text-xs text-slate-500">
                Format selected text with bold, italic, underline, bullets,
                color, or highlight. Add tables, HTTPS diagrams, and YouTube
                classes below any content block. Up to 8 diagrams and 40 blocks.
              </p>
            </div>
            {theoryDraft.contentBlocks.map((block, blockIndex) => {
              const needsFollowingText =
                theoryDraft.contentBlocks[blockIndex + 1]?.type !== "text";
              const canInsertMedia =
                theoryDraft.contentBlocks.length +
                  1 +
                  Number(needsFollowingText) <=
                40;
              const canInsertDiagram =
                !diagramLimitReached &&
                canInsertMedia;

              return (
              <div
                key={block.key || blockIndex}
                className="rounded-2xl border border-slate-200 p-4"
              >
                {block.type === "text" ? (
                  <div className="space-y-2">
                    <span className="block text-sm font-semibold">
                      {block.html?.includes("<table")
                        ? "Paragraph / table"
                        : "Paragraph"}
                    </span>
                    <TheoryRichTextEditor
                      block={block}
                      onChange={(changes) =>
                        onUpdateBlock(blockIndex, changes)
                      }
                    />
                  </div>
                ) : block.type === "image" ? (
                  <div>
                    {getImagePreviewSource(block) && (
                      <img
                        src={getImagePreviewSource(block)}
                        alt={block.alt || "Theory diagram preview"}
                        className="max-h-64 max-w-full rounded-xl border border-slate-200 object-contain"
                      />
                    )}
                    <label className="mt-3 block space-y-2 text-sm font-semibold">
                      Direct image URL (HTTPS)
                      <input
                        required
                        type="url"
                        maxLength={2048}
                        value={block.imageUrl || ""}
                        onChange={(event) =>
                          onUpdateBlock(blockIndex, {
                            imageUrl: event.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                        placeholder="https://example.com/diagram.png"
                      />
                    </label>
                    {block.image && !block.imageUrl && (
                      <p className="mt-2 text-xs text-amber-700">
                        This is an older uploaded diagram. Add its HTTPS image
                        link to keep it, or remove this block.
                      </p>
                    )}
                    <label className="mt-3 block space-y-2 text-sm font-semibold">
                      Diagram description
                      <input
                        required
                        maxLength={200}
                        value={block.alt || ""}
                        onChange={(event) =>
                          onUpdateBlock(blockIndex, {
                            alt: event.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                        placeholder="Describe the diagram for learners"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="block space-y-2 text-sm font-semibold">
                    YouTube class video
                    <input
                      required
                      type="url"
                      maxLength={2048}
                      value={block.videoUrl || ""}
                      onChange={(event) =>
                        onUpdateBlock(blockIndex, {
                          videoUrl: event.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500"
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                    <span className="block text-xs font-normal text-slate-500">
                      Paste a YouTube watch, youtu.be, Shorts, or embed link.
                    </span>
                  </label>
                )}

                <div className="relative mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onInsertTextBlock(blockIndex)}
                    disabled={contentBlockLimitReached}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={16} /> Add paragraph below
                  </button>
                  <button
                    type="button"
                    onClick={() => onInsertDiagramBlock(blockIndex)}
                    disabled={!canInsertDiagram}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold ${
                      !canInsertDiagram
                        ? "cursor-not-allowed opacity-50"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <ImagePlus size={16} /> Add diagram below
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTableMenuIndex((current) =>
                        current === blockIndex ? null : blockIndex
                      )
                    }
                    disabled={contentBlockLimitReached}
                    aria-expanded={tableMenuIndex === blockIndex}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Table2 size={16} /> Add table below
                  </button>
                  <button
                    type="button"
                    onClick={() => onInsertYouTubeBlock(blockIndex)}
                    disabled={!canInsertMedia}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Video size={16} /> Add YouTube class below
                  </button>
                  {tableMenuIndex === blockIndex && (
                    <div className="absolute left-0 top-full z-30 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs font-semibold text-slate-600">
                          Rows
                          <select
                            value={tableRows}
                            onChange={(event) =>
                              setTableRows(Number(event.target.value))
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm"
                          >
                            {Array.from(
                              { length: 19 },
                              (_, index) => index + 2
                            ).map((count) => (
                              <option key={count} value={count}>
                                {count}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs font-semibold text-slate-600">
                          Columns
                          <select
                            value={tableColumns}
                            onChange={(event) =>
                              setTableColumns(Number(event.target.value))
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm"
                          >
                            {Array.from(
                              { length: 7 },
                              (_, index) => index + 2
                            ).map((count) => (
                              <option key={count} value={count}>
                                {count}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onInsertTableBlock(
                            blockIndex,
                            tableRows,
                            tableColumns
                          );
                          setTableMenuIndex(null);
                        }}
                        className="mt-3 w-full rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700"
                      >
                        Add table
                      </button>
                    </div>
                  )}
                  {theoryDraft.contentBlocks.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onMoveBlock(blockIndex, -1)}
                        disabled={blockIndex === 0}
                        aria-label="Move block up"
                        title="Move up"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowUp size={16} /> Move up
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveBlock(blockIndex, 1)}
                        disabled={
                          blockIndex === theoryDraft.contentBlocks.length - 1
                        }
                        aria-label="Move block down"
                        title="Move down"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowDown size={16} /> Move down
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBlock(blockIndex)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={16} /> Remove block
                      </button>
                    </>
                  )}
                </div>
              </div>
              );
            })}
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {saving && <LoaderCircle className="animate-spin" size={18} />}
              {editingTheoryId ? "Update theory" : "Publish theory"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default TheoryBuilderDialog;
