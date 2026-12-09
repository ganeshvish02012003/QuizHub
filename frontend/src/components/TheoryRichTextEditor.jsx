import { useEffect, useRef } from "react";
import { Bold, Italic, List, Underline } from "lucide-react";

const textColors = ["#111827", "#dc2626", "#2563eb", "#15803d"];
const highlightColors = ["#fef08a", "#bbf7d0", "#bfdbfe", "#fecdd3"];

function TheoryRichTextEditor({ block, onChange }) {
  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    if (document.activeElement === editor) return;

    if (block.html && editor.innerHTML !== block.html) {
      editor.innerHTML = block.html;
    } else if (!block.html && editor.textContent !== (block.text || "")) {
      editor.textContent = block.text || "";
    }
  }, [block.html, block.text]);

  function syncContent() {
    const editor = editorRef.current;
    if (!editor) return;
    onChange({
      text: editor.innerText,
      html: editor.innerHTML,
    });
  }

  function saveSelection() {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSelection(editor) {
    editor.focus();
    const selection = window.getSelection();
    if (!selection) return;

    if (savedRangeRef.current) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function runCommand(command, value) {
    const editor = editorRef.current;
    if (!editor) return;

    restoreSelection(editor);
    saveSelection();
    document.execCommand("styleWithCSS", false, true);
    const applied = document.execCommand(command, false, value);
    if (command === "hiliteColor" && !applied) {
      document.execCommand("backColor", false, value);
    }
    saveSelection();
    syncContent();
  }

  function handlePaste(event) {
    event.preventDefault();
    const plainText = event.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, plainText);
    syncContent();
  }

  function toolbarButton(label, icon, command, value) {
    const Icon = icon;
    return (
      <button
        key={label}
        type="button"
        aria-label={label}
        title={label}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => runCommand(command, value)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-violet-50"
      >
        <Icon size={17} />
      </button>
    );
  }

  function colorButton(label, color, command) {
    return (
      <button
        key={`${label}-${color}`}
        type="button"
        aria-label={`${label} ${color}`}
        title={`${label} ${color}`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => runCommand(command, color)}
        className="h-6 w-6 rounded-full border border-slate-300"
        style={{ backgroundColor: color }}
      />
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 focus-within:border-violet-500">
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 rounded-t-xl border-b border-slate-200 bg-slate-50 p-2 shadow-sm">
        {toolbarButton("Bold", Bold, "bold")}
        {toolbarButton("Italic", Italic, "italic")}
        {toolbarButton("Underline", Underline, "underline")}
        {toolbarButton("Bulleted list", List, "insertUnorderedList")}
        <span className="mx-1 h-6 border-l border-slate-300" />
        <span className="px-1 text-xs font-semibold text-slate-500">
          Text
        </span>
        {textColors.map((color) =>
          colorButton("Text color", color, "foreColor")
        )}
        <span className="mx-1 h-6 border-l border-slate-300" />
        <span className="px-1 text-xs font-semibold text-slate-500">
          Highlight
        </span>
        {highlightColors.map((color) =>
          colorButton("Highlight", color, "hiliteColor")
        )}
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Theory paragraph"
        data-placeholder="Write theory text here..."
        onInput={syncContent}
        onPaste={handlePaste}
        onMouseUp={saveSelection}
        onKeyUp={saveSelection}
        onSelect={saveSelection}
        className="theory-rich-editor min-h-36 whitespace-pre-wrap break-words px-4 py-3 leading-7 outline-none"
      />
    </div>
  );
}

export default TheoryRichTextEditor;
