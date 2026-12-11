// pdfwelove: everything runs in the browser. No file is ever uploaded to a server.

import { TOOLS } from "./tools.js";

const root = document.querySelector("[data-tool]");
if (root) initTool(root);

// ---------------------------------------------------------------------------
// Libraries (loaded only when a tool needs them)

let pdfjsPromise = null;
function loadPdfjs() {
  pdfjsPromise ||= import("/vendor/pdf.min.mjs").then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    return m;
  });
  return pdfjsPromise;
}

const scriptCache = {};
function loadScript(src, globalName) {
  scriptCache[src] ||= new Promise((resolve, reject) => {
    if (window[globalName]) return resolve(window[globalName]);
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve(window[globalName]);
    s.onerror = () => reject(new Error("Could not load " + src));
    document.head.appendChild(s);
  });
  return scriptCache[src];
}
const loadPdfLib = () => loadScript("/vendor/pdf-lib.min.js", "PDFLib");
const loadJSZip = () => loadScript("/vendor/jszip.min.js", "JSZip");
const loadDocx = () => loadScript("/vendor/docx.iife.js", "docx");
const loadPptx = () => loadScript("/vendor/pptxgen.bundle.js", "PptxGenJS");

// ---------------------------------------------------------------------------
// Tool interface

function initTool(el) {
  const tool = TOOLS.find((t) => t.slug === el.dataset.tool);
  if (!tool) return;

  const drop = el.querySelector(".drop");
  const input = el.querySelector("input[type=file]");
  const list = el.querySelector(".files");
  const run = el.querySelector("#run");
  const bar = el.querySelector(".progress");
  const status = el.querySelector(".status");
  const result = el.querySelector(".result");
  const again = el.querySelector("#again");
  let files = [];
  let lastUrl = null;

  const multiple = tool.input !== "pdf";

  function setStatus(text, isError = false) {
    status.textContent = text || "";
    status.classList.toggle("error", isError);
  }

  function setProgress(fraction, text) {
    bar.style.display = "block";
    bar.firstElementChild.style.width = Math.round(Math.max(0, Math.min(1, fraction)) * 100) + "%";
    if (text) setStatus(text);
  }

  function renderList() {
    list.innerHTML = "";
    files.forEach((file, index) => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = file.name;
      const size = document.createElement("span");
      size.className = "size";
      size.textContent = formatSize(file.size);
      li.append(name, size);
      if (multiple && files.length > 1) {
        li.append(
          iconButton("↑", "Move up", () => move(index, -1), index === 0),
          iconButton("↓", "Move down", () => move(index, 1), index === files.length - 1)
        );
      }
      li.append(iconButton("×", "Remove file", () => { files.splice(index, 1); renderList(); }));
      list.append(li);
    });
    run.disabled = files.length === 0 || (tool.input === "pdfs" && files.length < 2);
    if (tool.input === "pdfs" && files.length === 1) setStatus("Add at least one more PDF to merge.");
    else if (!result.style.display || result.style.display === "none") setStatus("");
  }

  function move(index, delta) {
    const [item] = files.splice(index, 1);
    files.splice(index + delta, 0, item);
    renderList();
  }

  function addFiles(newFiles) {
    const accepted = [];
    for (const f of newFiles) {
      const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
      const isImg = /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
      if (tool.input === "images" ? isImg : isPdf) accepted.push(f);
    }
    if (!accepted.length) {
      setStatus(tool.input === "images" ? "Please choose image files (JPG, PNG, WebP)." : "Please choose a PDF file.", true);
      return;
    }
    files = multiple ? files.concat(accepted) : [accepted[0]];
    result.style.display = "none";
    renderList();
  }

  drop.addEventListener("click", () => input.click());
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  input.addEventListener("change", () => { addFiles(input.files); input.value = ""; });
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));

  again.addEventListener("click", () => {
    files = [];
    result.style.display = "none";
    bar.style.display = "none";
    renderList();
    setStatus("");
    drop.focus();
  });

  run.addEventListener("click", async () => {
    run.disabled = true;
    result.style.display = "none";
    setProgress(0.02, "Getting ready…");
    const options = readOptions(el);
    try {
      const out = await process(tool, files, options, setProgress);
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(out.blob);
      const link = result.querySelector("a");
      link.href = lastUrl;
      link.download = out.name;
      result.querySelector("p").textContent = out.message || `Done: ${out.name} (${formatSize(out.blob.size)})`;
      result.style.display = "block";
      setProgress(1, "");
      link.focus();
    } catch (err) {
      if (!(err instanceof UserError)) console.error(err);
      bar.style.display = "none";
      setStatus(friendlyError(err), true);
    } finally {
      run.disabled = files.length === 0;
    }
  });

  renderList();
}

function iconButton(label, title, onClick, disabled = false) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.title = title;
  b.setAttribute("aria-label", title);
  b.disabled = disabled;
  b.addEventListener("click", onClick);
  return b;
}

function readOptions(el) {
  const options = {};
  el.querySelectorAll("[data-opt]").forEach((field) => { options[field.dataset.opt] = field.value; });
  return options;
}

function friendlyError(err) {
  const name = err?.name || "";
  const msg = err?.message || String(err);
  if (name === "PasswordException" || /password|encrypt/i.test(msg)) return "This PDF is password-protected. Remove the password and try again.";
  if (name === "InvalidPDFException" || /Invalid PDF|No PDF header/i.test(msg)) return "This file doesn’t look like a valid PDF.";
  if (err instanceof UserError) return msg;
  return "Something went wrong while processing the file: " + msg;
}

class UserError extends Error {}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

const baseName = (file) => file.name.replace(/\.[^.]+$/, "") || "file";
const pad = (n, total) => String(n).padStart(String(total).length, "0");

// ---------------------------------------------------------------------------
// Tool routing

async function process(tool, files, options, progress) {
  const out = tool.output;
  if (["docx", "xlsx", "csv", "txt", "html", "md", "epub"].includes(out)) return convertText(tool, files[0], options, progress);
  if (["jpg", "png", "webp"].includes(out)) return convertImages(tool, files[0], options, progress);
  if (out === "pptx") return toPptx(files[0], progress);
  if (out === "merge") return mergePdfs(files, progress);
  if (out === "split") return splitPdf(files[0], options, progress);
  if (out === "extract") return extractPages(files[0], options, progress);
  if (out === "remove") return removePages(files[0], options, progress);
  if (out === "rotate") return rotatePdf(files[0], options, progress);
  if (out === "compress") return compressPdf(files[0], options, progress);
  if (out === "images2pdf") return imagesToPdf(files, options, progress);
  throw new Error("Unknown tool");
}

async function openPdf(file) {
  const pdfjs = await loadPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  return pdfjs.getDocument({ data, isEvalSupported: false }).promise;
}

// ---------------------------------------------------------------------------
// Text extraction: lines, columns, paragraphs and headings

async function extractStructure(pdf, progress) {
  const pages = [];
  let totalChars = 0;
  const sizes = [];

  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const items = content.items
      .filter((it) => typeof it.str === "string" && it.str.length)
      .map((it) => {
        const t = it.transform;
        const h = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]) || 10;
        return { x: t[4], y: t[5], w: it.width || 0, h, s: it.str };
      })
      // Whitespace-only items are ignored: the gap between words (or columns)
      // is measured from the real position of the text.
      .filter((it) => it.s.trim().length);

    items.sort((a, b) => b.y - a.y || a.x - b.x);

    const lines = [];
    for (const it of items) {
      const line = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, Math.min(l.h, it.h) * 0.45));
      if (line) { line.items.push(it); line.h = Math.max(line.h, it.h); }
      else lines.push({ y: it.y, h: it.h, items: [it] });
    }
    lines.sort((a, b) => b.y - a.y);

    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      let text = "";
      const cells = [];
      let cell = "";
      let prev = null;
      for (const it of line.items) {
        if (prev) {
          const gap = it.x - (prev.x + prev.w);
          if (gap > line.h * 1.6) {
            cells.push(cell.trim());
            cell = "";
            text += text.endsWith(" ") ? "" : " ";
          } else if (gap > line.h * 0.18 && !/\s$/.test(text) && !/^\s/.test(it.s)) {
            text += " ";
            cell += " ";
          }
        }
        text += it.s;
        cell += it.s;
        prev = it;
      }
      cells.push(cell.trim());
      line.text = text.replace(/\s+/g, " ").trim();
      line.cells = cells.filter((c, i) => c.length || i < cells.length - 1);
      totalChars += line.text.length;
      for (let i = 0; i < line.text.length; i += 20) sizes.push(line.h);
    }

    pages.push({ lines: lines.filter((l) => l.text.length) });
    progress((n / pdf.numPages) * 0.7, `Reading page ${n} of ${pdf.numPages}…`);
  }

  if (totalChars === 0) {
    throw new UserError("This PDF has no selectable text (it looks scanned, images only). Use “PDF to JPG” or “PDF to PowerPoint” to keep the pages as images.");
  }

  sizes.sort((a, b) => a - b);
  const body = sizes[Math.floor(sizes.length / 2)] || 10;

  for (const page of pages) {
    const paras = [];
    let current = null;
    let prevLine = null;
    for (const line of page.lines) {
      const level = line.text.length < 120 ? (line.h >= body * 1.6 ? 1 : line.h >= body * 1.25 ? 2 : 0) : 0;
      const gap = prevLine ? prevLine.y - line.y : 0;
      const startsNew =
        !current ||
        level !== current.level ||
        gap > Math.max(prevLine.h, line.h) * 1.7 ||
        (current.level === 0 && /^([•\-–*]|\d+[.)])\s/.test(line.text));
      if (startsNew) {
        current = { level, text: line.text };
        paras.push(current);
      } else if (/[A-Za-zÀ-ÿ]-$/.test(current.text) && /^[a-zà-ÿ]/.test(line.text)) {
        current.text = current.text.slice(0, -1) + line.text;
      } else {
        current.text += " " + line.text;
      }
      prevLine = line;
    }
    page.paras = paras;
  }

  return pages;
}

async function convertText(tool, file, options, progress) {
  const pdf = await openPdf(file);
  const pages = await extractStructure(pdf, progress);
  const name = baseName(file);
  progress(0.8, "Creating your file…");

  switch (tool.output) {
    case "txt":
      return { blob: new Blob([toTxt(pages)], { type: "text/plain;charset=utf-8" }), name: name + ".txt" };
    case "md":
      return { blob: new Blob([toMarkdown(pages)], { type: "text/markdown;charset=utf-8" }), name: name + ".md" };
    case "html":
      return { blob: new Blob([toHtml(pages, name)], { type: "text/html;charset=utf-8" }), name: name + ".html" };
    case "csv":
      return { blob: new Blob(["﻿" + toCsv(pages)], { type: "text/csv;charset=utf-8" }), name: name + ".csv" };
    case "docx":
      return { blob: await toDocx(pages, name), name: name + ".docx" };
    case "xlsx":
      return { blob: await toXlsx(pages), name: name + ".xlsx" };
    case "epub":
      return { blob: await toEpub(pages, name), name: name + ".epub" };
  }
  throw new Error("Unknown format");
}

function toTxt(pages) {
  return pages.map((p) => p.paras.map((x) => x.text).join("\n\n")).join("\n\n\n") + "\n";
}

function toMarkdown(pages) {
  return pages
    .map((p) =>
      p.paras
        .map((x) => (x.level === 1 ? "# " : x.level === 2 ? "## " : "") + x.text.replace(/^#/, "\\#"))
        .join("\n\n")
    )
    .join("\n\n---\n\n") + "\n";
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function parasToHtml(paras) {
  return paras.map((x) => (x.level === 1 ? `<h1>${esc(x.text)}</h1>` : x.level === 2 ? `<h2>${esc(x.text)}</h2>` : `<p>${esc(x.text)}</p>`)).join("\n");
}

function toHtml(pages, title) {
  const body = pages.map((p, i) => `<section aria-label="Page ${i + 1}">\n${parasToHtml(p.paras)}\n</section>`).join("\n<hr>\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#17162B}h1,h2{line-height:1.2}hr{border:0;border-top:1px solid #ddd;margin:40px 0}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

function csvCell(value) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function toCsv(pages) {
  return pages.flatMap((p) => p.lines.map((l) => l.cells.map(csvCell).join(","))).join("\r\n") + "\r\n";
}

async function toDocx(pages, title) {
  const docx = await loadDocx();
  const children = [];
  pages.forEach((page, index) => {
    page.paras.forEach((para, i) => {
      const options = { children: [new docx.TextRun(para.text)] };
      if (para.level === 1) options.heading = docx.HeadingLevel.HEADING_1;
      if (para.level === 2) options.heading = docx.HeadingLevel.HEADING_2;
      if (index > 0 && i === 0) options.pageBreakBefore = true;
      children.push(new docx.Paragraph(options));
    });
  });
  const doc = new docx.Document({
    creator: "pdfwelove",
    title,
    sections: [{ children }],
  });
  return docx.Packer.toBlob(doc);
}

function colName(i) {
  let s = "";
  i += 1;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
}

function xlsxCell(ref, value) {
  const v = value.trim();
  let num = null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) num = v.replace(/,/g, ""); // 1,234.56
  else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) num = v.replace(/\./g, "").replace(",", "."); // 1.234,56
  else if (/^-?\d+(\.\d+)?$/.test(v)) num = v; // 1234.56
  else if (/^-?\d+,\d{1,2}$/.test(v)) num = v.replace(",", "."); // 89,90
  if (num !== null && v.length < 16) return `<c r="${ref}"><v>${num}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
}

async function toXlsx(pages) {
  const JSZip = await loadJSZip();
  const zip = new JSZip();
  const sheets = pages.map((p, i) => ({ name: `Page ${i + 1}`, rows: p.lines.map((l) => l.cells) }));

  zip.file("[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  zip.file("_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`);

  sheets.forEach((s, i) => {
    const rows = s.rows.map((cells, r) => `<row r="${r + 1}">${cells.map((c, ci) => xlsxCell(colName(ci) + (r + 1), c)).join("")}</row>`).join("");
    zip.file(`xl/worksheets/sheet${i + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`);
  });

  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function toEpub(pages, title) {
  const JSZip = await loadJSZip();
  const zip = new JSZip();
  const id = "urn:uuid:" + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");

  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);

  const chapters = pages.map((p, i) => ({
    file: `page-${i + 1}.xhtml`,
    label: p.paras.find((x) => x.level > 0)?.text.slice(0, 80) || `Page ${i + 1}`,
    html: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en" lang="en"><head><title>${esc(title)} – ${i + 1}</title></head><body>\n${parasToHtml(p.paras)}\n</body></html>`,
  }));
  chapters.forEach((c) => zip.file("OEBPS/" + c.file, c.html));

  zip.file("OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en"><head><title>Contents</title></head><body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${chapters.map((c) => `<li><a href="${c.file}">${esc(c.label)}</a></li>`).join("")}</ol></nav></body></html>`);

  zip.file("OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${id}</dc:identifier><dc:title>${esc(title)}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">${modified}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((c, i) => `<item id="p${i + 1}" href="${c.file}" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine>${chapters.map((_, i) => `<itemref idref="p${i + 1}"/>`).join("")}</spine></package>`);

  return zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
}

// ---------------------------------------------------------------------------
// Pages as images

async function renderPage(page, scale) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the image"))), type, quality));

const SCALES = { normal: 1.5, high: 2, max: 3 };

async function convertImages(tool, file, options, progress) {
  const pdf = await openPdf(file);
  const type = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }[tool.output];
  const scale = SCALES[options.scale] || 2;
  const name = baseName(file);
  const images = [];

  for (let n = 1; n <= pdf.numPages; n++) {
    progress((n - 1) / pdf.numPages * 0.9, `Converting page ${n} of ${pdf.numPages}…`);
    const page = await pdf.getPage(n);
    const canvas = await renderPage(page, scale);
    images.push(await canvasToBlob(canvas, type, 0.92));
    canvas.width = canvas.height = 0;
  }

  if (images.length === 1) return { blob: images[0], name: `${name}.${tool.output}` };

  progress(0.95, "Zipping the images…");
  const JSZip = await loadJSZip();
  const zip = new JSZip();
  images.forEach((img, i) => zip.file(`${name}-page-${pad(i + 1, images.length)}.${tool.output}`, img));
  const blob = await zip.generateAsync({ type: "blob" });
  return { blob, name: `${name}-${tool.output}.zip`, message: `Done: ${images.length} images in a .zip file (${formatSize(blob.size)})` };
}

async function toPptx(file, progress) {
  const [pdf, PptxGenJS] = await Promise.all([openPdf(file), loadPptx()]);
  const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
  const width = first.width / 72;
  const height = first.height / 72;

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: "PDF", width, height });
  pptx.layout = "PDF";
  pptx.title = baseName(file);

  for (let n = 1; n <= pdf.numPages; n++) {
    progress((n - 1) / pdf.numPages * 0.9, `Creating slide ${n} of ${pdf.numPages}…`);
    const page = await pdf.getPage(n);
    const canvas = await renderPage(page, 2);
    const data = canvas.toDataURL("image/jpeg", 0.9);
    canvas.width = canvas.height = 0;
    const slide = pptx.addSlide();
    slide.addImage({ data, x: 0, y: 0, w: width, h: height });
  }

  progress(0.95, "Building the PowerPoint…");
  const blob = await pptx.write({ outputType: "blob" });
  return { blob, name: baseName(file) + ".pptx" };
}

// ---------------------------------------------------------------------------
// Organize PDF

function parseRanges(text, total) {
  const groups = [];
  const parts = (text || "").split(/[,;]/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) throw new UserError("Enter the pages, for example: 1-3, 5");
  for (const part of parts) {
    const m = part.match(/^(\d+)?\s*(?:-\s*(\d+)?)?$/);
    if (!m || (!m[1] && !m[2])) throw new UserError(`I couldn’t read “${part}”. Use numbers and ranges, like 1-3, 5, 8-10.`);
    const isRange = part.includes("-");
    const start = m[1] ? parseInt(m[1], 10) : 1;
    const end = isRange ? (m[2] ? parseInt(m[2], 10) : total) : start;
    if (start < 1 || end > total || start > end) throw new UserError(`“${part}” is not in this PDF, which has ${total} page${total === 1 ? "" : "s"}.`);
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i - 1);
    groups.push(pages);
  }
  return groups;
}

async function loadPdfLibDoc(file) {
  const PDFLib = await loadPdfLib();
  const bytes = await file.arrayBuffer();
  try {
    return { PDFLib, doc: await PDFLib.PDFDocument.load(bytes) };
  } catch (err) {
    if (/encrypt/i.test(err.message)) throw new UserError("This PDF is password-protected. Remove the password and try again.");
    throw err;
  }
}

async function savePdf(doc) {
  const bytes = await doc.save();
  return new Blob([bytes], { type: "application/pdf" });
}

async function mergePdfs(files, progress) {
  const PDFLib = await loadPdfLib();
  const out = await PDFLib.PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    progress(i / files.length * 0.9, `Merging ${files[i].name}…`);
    const { doc } = await loadPdfLibDoc(files[i]);
    const pages = await out.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return { blob: await savePdf(out), name: "merged.pdf" };
}

async function pagesToPdf(PDFLib, doc, indices) {
  const out = await PDFLib.PDFDocument.create();
  const pages = await out.copyPages(doc, indices);
  pages.forEach((p) => out.addPage(p));
  return savePdf(out);
}

async function splitPdf(file, options, progress) {
  const { PDFLib, doc } = await loadPdfLibDoc(file);
  const total = doc.getPageCount();
  const name = baseName(file);
  const groups = options.mode === "ranges" ? parseRanges(options.pages, total) : doc.getPageIndices().map((i) => [i]);

  if (groups.length === 1) {
    return { blob: await pagesToPdf(PDFLib, doc, groups[0]), name: `${name}-part.pdf` };
  }

  const JSZip = await loadJSZip();
  const zip = new JSZip();
  for (let g = 0; g < groups.length; g++) {
    progress(g / groups.length * 0.9, `Creating PDF ${g + 1} of ${groups.length}…`);
    const pages = groups[g];
    const label = pages.length === 1 ? `page-${pad(pages[0] + 1, total)}` : `pages-${pages[0] + 1}-${pages[pages.length - 1] + 1}`;
    zip.file(`${name}-${label}.pdf`, await pagesToPdf(PDFLib, doc, pages));
  }
  const blob = await zip.generateAsync({ type: "blob" });
  return { blob, name: `${name}-split.zip`, message: `Done: ${groups.length} PDFs in a .zip file (${formatSize(blob.size)})` };
}

async function extractPages(file, options) {
  const { PDFLib, doc } = await loadPdfLibDoc(file);
  const indices = parseRanges(options.pages, doc.getPageCount()).flat();
  return { blob: await pagesToPdf(PDFLib, doc, indices), name: `${baseName(file)}-pages.pdf` };
}

async function removePages(file, options) {
  const { PDFLib, doc } = await loadPdfLibDoc(file);
  const total = doc.getPageCount();
  const remove = new Set(parseRanges(options.pages, total).flat());
  const keep = doc.getPageIndices().filter((i) => !remove.has(i));
  if (!keep.length) throw new UserError("You can’t remove every page of the PDF.");
  return {
    blob: await pagesToPdf(PDFLib, doc, keep),
    name: `${baseName(file)}-edited.pdf`,
    message: `Done: ${remove.size} page${remove.size === 1 ? "" : "s"} removed, ${keep.length} left in the new PDF.`,
  };
}

async function rotatePdf(file, options) {
  const { PDFLib, doc } = await loadPdfLibDoc(file);
  const angle = parseInt(options.angle, 10) || 90;
  const total = doc.getPageCount();
  const targets = options.pages && options.pages.trim() ? new Set(parseRanges(options.pages, total).flat()) : null;
  doc.getPages().forEach((page, i) => {
    if (targets && !targets.has(i)) return;
    page.setRotation(PDFLib.degrees((page.getRotation().angle + angle) % 360));
  });
  return { blob: await savePdf(doc), name: `${baseName(file)}-rotated.pdf` };
}

const COMPRESSION = {
  low: { scale: 1.6, quality: 0.8 },
  medium: { scale: 1.3, quality: 0.65 },
  high: { scale: 1.0, quality: 0.5 },
};

async function compressPdf(file, options, progress) {
  const level = COMPRESSION[options.level] || COMPRESSION.medium;
  const [pdf, PDFLib] = await Promise.all([openPdf(file), loadPdfLib()]);
  const out = await PDFLib.PDFDocument.create();

  for (let n = 1; n <= pdf.numPages; n++) {
    progress((n - 1) / pdf.numPages * 0.9, `Compressing page ${n} of ${pdf.numPages}…`);
    const page = await pdf.getPage(n);
    const size = page.getViewport({ scale: 1 });
    const canvas = await renderPage(page, level.scale);
    const jpg = await (await canvasToBlob(canvas, "image/jpeg", level.quality)).arrayBuffer();
    canvas.width = canvas.height = 0;
    const image = await out.embedJpg(jpg);
    const newPage = out.addPage([size.width, size.height]);
    newPage.drawImage(image, { x: 0, y: 0, width: size.width, height: size.height });
  }

  const blob = await savePdf(out);
  if (blob.size >= file.size) {
    throw new UserError(`This PDF is already well optimized: the compressed version would be larger (${formatSize(blob.size)}) than the original (${formatSize(file.size)}).`);
  }
  const saved = Math.round((1 - blob.size / file.size) * 100);
  return {
    blob,
    name: `${baseName(file)}-compressed.pdf`,
    message: `Done: from ${formatSize(file.size)} to ${formatSize(blob.size)} (${saved}% smaller).`,
  };
}

async function imageToJpegBytes(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  return blob.arrayBuffer();
}

async function imagesToPdf(files, options, progress) {
  const PDFLib = await loadPdfLib();
  const out = await PDFLib.PDFDocument.create();
  const A4 = [595.28, 841.89];

  for (let i = 0; i < files.length; i++) {
    progress(i / files.length * 0.9, `Adding image ${i + 1} of ${files.length}…`);
    const file = files[i];
    let image;
    if (/jpe?g$/i.test(file.type) || /\.jpe?g$/i.test(file.name)) image = await out.embedJpg(await file.arrayBuffer());
    else if (/png$/i.test(file.type) || /\.png$/i.test(file.name)) image = await out.embedPng(await file.arrayBuffer());
    else image = await out.embedJpg(await imageToJpegBytes(file));

    if (options.size === "a4" || options.size === "letter") {
      const base = options.size === "letter" ? [612, 792] : A4;
      const landscape = image.width > image.height;
      const [pw, ph] = landscape ? [base[1], base[0]] : base;
      const margin = 24;
      const ratio = Math.min((pw - margin * 2) / image.width, (ph - margin * 2) / image.height);
      const w = image.width * ratio;
      const h = image.height * ratio;
      const page = out.addPage([pw, ph]);
      page.drawImage(image, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
    } else {
      const w = image.width * 0.75;
      const h = image.height * 0.75;
      const page = out.addPage([w, h]);
      page.drawImage(image, { x: 0, y: 0, width: w, height: h });
    }
  }

  return { blob: await savePdf(out), name: "images.pdf" };
}
