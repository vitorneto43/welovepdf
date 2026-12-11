// Builds the static pages of the site from assets/tools.js.
// Usage: npm run generate   (run from the project root; the output is committed)

import { mkdirSync, writeFileSync } from "node:fs";
import { CATEGORIES, TOOLS } from "../assets/tools.js";

const SITE = "https://www.pdfwelove.com";
const TODAY = new Date().toISOString().slice(0, 10);

const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="2" width="22" height="28" rx="5" fill="#4F46E5"/><path d="M19 2v6a3 3 0 0 0 3 3h5" fill="#A5B4FC"/><path d="M16 23.5s-6-3.6-6-7.6a3.2 3.2 0 0 1 6-1.6 3.2 3.2 0 0 1 6 1.6c0 4-6 7.6-6 7.6z" fill="#fff"/></svg>`;

const SHIELD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Copy and options for each tool
const DETAILS = {
  "pdf-to-word": {
    lead: "Turn the text of your PDF into a Word document (.docx) you can edit freely. Headings and paragraphs are kept.",
    note: "The Word file keeps the text, headings and paragraphs. Images, columns and the exact PDF layout are not copied. Scanned PDFs (images only) have no text to extract.",
  },
  "pdf-to-powerpoint": {
    lead: "Every page of your PDF becomes a PowerPoint slide (.pptx) that looks exactly like the original.",
    note: "Pages are placed on the slides as images: they look just like the PDF, but the text isn’t editable inside PowerPoint.",
  },
  "pdf-to-excel": {
    lead: "Move tables, statements and lists from your PDF into an Excel spreadsheet (.xlsx), with one tab per page.",
    note: "Works best with simple tables such as bank statements and reports. Numbers like 1,234.56 become real numbers in the sheet. Very complex tables may need some cleanup.",
  },
  "pdf-to-csv": {
    lead: "Extract the rows and columns of your PDF into a CSV file, ready for Excel, Google Sheets or any system.",
    note: "The CSV uses commas as separators and UTF-8 encoding.",
  },
  "pdf-to-jpg": { lead: "Convert every page of your PDF into a JPG image.", note: "With several pages, the images come together in a .zip file.", scale: true },
  "pdf-to-png": { lead: "Convert every page of your PDF into a lossless PNG image.", note: "With several pages, the images come together in a .zip file.", scale: true },
  "pdf-to-webp": { lead: "Convert your PDF pages into WebP images, lightweight and ideal for websites.", note: "With several pages, the images come together in a .zip file.", scale: true },
  "pdf-to-text": { lead: "Copy all the text from your PDF into a plain .txt file.", note: "Scanned PDFs (images only) have no text to extract." },
  "pdf-to-html": { lead: "Turn your PDF into a web page (.html) with headings and paragraphs.", note: "The HTML keeps the text well organized; PDF images and layout are not copied." },
  "pdf-to-markdown": { lead: "Convert your PDF to Markdown (.md), great for documentation, Notion and AI tools.", note: "Headings become # and ##; pages are separated by a horizontal rule." },
  "pdf-to-epub": { lead: "Turn your PDF into an EPUB e-book to read on Kindle, Kobo, Apple Books or your phone.", note: "The EPUB keeps the text, which reflows to fit the reader’s screen; PDF images are not copied." },
  "merge-pdf": { lead: "Combine several PDF files into one. Choose the order before merging.", note: "Use the arrows to change the order of the files.", button: "Merge PDFs" },
  "split-pdf": { lead: "Split the pages of your PDF into separate files, one by one or by ranges.", split: true, button: "Split PDF" },
  "extract-pages": { lead: "Create a new PDF with only the pages you choose, in the order you type them.", pages: "Pages (e.g. 1-3, 5, 8)", button: "Extract pages" },
  "remove-pages": { lead: "Delete the pages you no longer need from your PDF.", pages: "Pages to remove (e.g. 2, 4-6)", button: "Remove pages" },
  "rotate-pdf": { lead: "Rotate the pages of your PDF by 90°, 180° or 270°.", rotate: true, button: "Rotate PDF" },
  "compress-pdf": {
    lead: "Shrink your PDF so it’s easy to send by email or chat.",
    note: "Compression turns the pages into images: the PDF gets lighter, but the text is no longer selectable. Keep the original.",
    compress: true,
    button: "Compress PDF",
  },
  "images-to-pdf": { lead: "Combine photos and images (JPG, PNG, WebP) into a single PDF, in any order.", imgSize: true, button: "Create PDF" },
};

function optionsHtml(slug) {
  const d = DETAILS[slug];
  const parts = [];
  if (d.scale) {
    parts.push(`<label>Quality<select data-opt="scale"><option value="normal">Normal</option><option value="high" selected>High</option><option value="max">Maximum</option></select></label>`);
  }
  if (d.split) {
    parts.push(`<label>How to split<select data-opt="mode"><option value="each">Every page as a PDF</option><option value="ranges">By ranges</option></select></label>`);
    parts.push(`<label>Ranges (if you choose “by ranges”)<input type="text" data-opt="pages" placeholder="e.g. 1-3, 4-6, 7" inputmode="text"></label>`);
  }
  if (d.pages) parts.push(`<label>${esc(d.pages)}<input type="text" data-opt="pages" placeholder="e.g. 1-3, 5"></label>`);
  if (d.rotate) {
    parts.push(`<label>Rotate<select data-opt="angle"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">90° counterclockwise</option></select></label>`);
    parts.push(`<label>Only these pages (empty = all)<input type="text" data-opt="pages" placeholder="e.g. 1, 3-4"></label>`);
  }
  if (d.compress) parts.push(`<label>Compression<select data-opt="level"><option value="low">Low (best quality)</option><option value="medium" selected>Medium</option><option value="high">High (smallest file)</option></select></label>`);
  if (d.imgSize) parts.push(`<label>Page size<select data-opt="size"><option value="image">Same as the image</option><option value="a4">A4</option><option value="letter">US Letter</option></select></label>`);
  return parts.length ? `<div class="options">${parts.join("")}</div>` : "";
}

function layout({ title, description, path, body }) {
  const url = SITE + path;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#4F46E5">
<meta name="ainulon-site-verification" content="43b2ea77ce37bd888adab567b95a7cdd">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="en_US">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<header class="top"><div class="wrap">
<a class="brand" href="/" aria-label="pdfwelove home">${LOGO}<span>pdf<b>welove</b></span></a>
<nav><a href="/#convert">Convert</a><a href="/#organize">Organize</a><a href="/privacy">Privacy</a></nav>
</div></header>
${body}
<footer><div class="wrap">
<span>© ${new Date().getFullYear()} pdfwelove · Your files never leave your device.</span>
<span><a href="/privacy">Privacy</a> · <a href="/licenses">Licenses</a></span>
</div></footer>
<script type="module" src="/assets/app.js"></script>
</body>
</html>
`;
}

function card(t) {
  return `<a class="tool-card" href="/${t.slug}"><span class="ico${t.icon.length <= 2 ? " big" : ""}" style="background:${t.color}">${esc(t.icon)}</span><h3>${esc(t.title)}</h3><p>${esc(t.short)}</p></a>`;
}

function homePage() {
  const sections = CATEGORIES.map((c) => `<h2 class="section-title" id="${c.id}">${esc(c.title)}</h2>
<div class="grid">${TOOLS.filter((t) => t.cat === c.id).map(card).join("\n")}</div>`).join("\n");
  return layout({
    title: "pdfwelove — Convert PDF to Word, Excel, PowerPoint, JPG and more, free",
    description: "Convert PDF to Word, PowerPoint, Excel, CSV, JPG, PNG, text, HTML, Markdown and EPUB. Merge, split, rotate and compress PDFs. Free and private: everything happens in your browser.",
    path: "/",
    body: `<main class="wrap">
<section class="hero">
<h1>Turn your PDF into any format</h1>
<p>Word, PowerPoint, Excel, images, text, HTML, Markdown and EPUB. You can also merge, split, rotate and compress. Free, no sign-up.</p>
<span class="badge">${SHIELD}Your files never leave your device</span>
</section>
${sections}
<section class="how" aria-label="How it works">
<div><h3>Truly private</h3><p>Conversion happens in your browser. No file is ever uploaded to a server.</p></div>
<div><h3>Free, no sign-up</h3><p>No account, no usage limits and no watermarks on your files.</p></div>
<div><h3>Works on your phone</h3><p>Use it on your computer, tablet or phone, right in the browser.</p></div>
</section>
<section class="prose faq" id="faq" aria-label="Good to know">
<h2>Good to know</h2>
<h3>Will my Word file look exactly like the PDF?</h3>
<p>No. PDF to Word brings over the text, headings and paragraphs so you can edit them. Images, columns and the exact layout of the PDF are not copied.</p>
<h3>Can I edit the text in PowerPoint?</h3>
<p>Each page goes onto a slide as an image, so the slides look just like the PDF. The text itself isn’t editable in PowerPoint.</p>
<h3>Does PDF to Excel work with any table?</h3>
<p>It works best with simple tables, such as bank statements and reports. Very complex tables may need some cleanup in the spreadsheet.</p>
<h3>Why did my scanned PDF come out empty?</h3>
<p>A scanned PDF is just pictures of pages, with no real text inside. pdfwelove doesn’t do text recognition (OCR), so use PDF to JPG or PDF to PowerPoint to keep those pages as images.</p>
<h3>What happens when I compress a PDF?</h3>
<p>Compression turns the pages into images to make the file much smaller. The text is no longer selectable, so keep the original.</p>
<h3>Are my files uploaded anywhere?</h3>
<p>No. Everything happens in your browser, on your own device. Very large files may be slow on older phones.</p>
</section>
</main>`,
  });
}

function toolPage(t) {
  const d = DETAILS[t.slug];
  const accept = t.input === "images" ? "image/*" : "application/pdf,.pdf";
  const multiple = t.input === "pdf" ? "" : " multiple";
  const dropText = t.input === "images" ? "Choose images" : t.input === "pdfs" ? "Choose PDF files" : "Choose PDF file";
  const button = d.button || "Convert";
  const related = TOOLS.filter((o) => o.cat === t.cat && o.slug !== t.slug).slice(0, 4);
  return layout({
    title: `${t.title} — free online converter | pdfwelove`,
    description: `${d.lead} Free, no sign-up and private: your file never leaves your device.`,
    path: "/" + t.slug,
    body: `<main class="tool wrap" data-tool="${t.slug}">
<a class="back" href="/">← All tools</a>
<h1>${esc(t.title)}</h1>
<p class="lead">${esc(d.lead)}</p>
<div class="drop" role="button" tabindex="0" aria-label="${esc(dropText)}">
<strong>${esc(dropText)}</strong>
<span>or drop it here</span>
<input type="file" accept="${accept}"${multiple} hidden>
</div>
<ul class="files" aria-label="Selected files"></ul>
${optionsHtml(t.slug)}
<div class="actions"><button class="btn" id="run" type="button" disabled>${esc(button)}</button></div>
<div class="progress" aria-hidden="true"><div></div></div>
<p class="status" role="status" aria-live="polite"></p>
<div class="result"><p></p><div class="actions" style="margin-top:0"><a class="btn ok" href="#" download>Download</a><button class="btn ghost" id="again" type="button">Start over</button></div></div>
${d.note ? `<p class="note">${esc(d.note)}</p>` : ""}
<p class="note"><span class="badge" style="margin:0">${SHIELD}Processed in your browser: your file is never uploaded to any server.</span></p>
<h2 class="section-title">More tools</h2>
<div class="grid">${related.map(card).join("\n")}</div>
</main>`,
  });
}

function privacyPage() {
  return layout({
    title: "Privacy | pdfwelove",
    description: "On pdfwelove your files are processed in your browser and are never uploaded to any server.",
    path: "/privacy",
    body: `<main class="wrap prose">
<h1>Privacy</h1>
<p><strong>Your files never leave your device.</strong> Every pdfwelove conversion runs inside your browser, using code that loads with the site. The PDF you choose is read and converted on your own device, and the result is created right there.</p>
<p>We have no conversion server, we keep no copies of your files and we have no way to see their contents.</p>
<p>The site requires no sign-up and uses no tracking or advertising cookies. Our hosting provider may log basic technical data about page visits, like any website, but never your files.</p>
<p>When you close or reload the page, everything that was open in it is discarded.</p>
</main>`,
  });
}

function licensesPage() {
  const libs = [
    ["PDF.js (Mozilla)", "Apache-2.0", "https://github.com/mozilla/pdf.js"],
    ["pdf-lib", "MIT", "https://github.com/Hopding/pdf-lib"],
    ["docx", "MIT", "https://github.com/dolanmiu/docx"],
    ["PptxGenJS", "MIT", "https://github.com/gitbrent/PptxGenJS"],
    ["JSZip", "MIT", "https://github.com/Stuk/jszip"],
  ];
  return layout({
    title: "Licenses | pdfwelove",
    description: "Open-source libraries used by pdfwelove.",
    path: "/licenses",
    body: `<main class="wrap prose">
<h1>Licenses</h1>
<p>pdfwelove is built with these open-source libraries, under their authors’ licenses:</p>
<ul>${libs.map(([n, l, u]) => `<li><a href="${u}" rel="noopener">${esc(n)}</a> — ${l}</li>`).join("")}</ul>
</main>`,
  });
}

function write(path, content) {
  mkdirSync(path.split("/").slice(0, -1).join("/") || ".", { recursive: true });
  writeFileSync(path, content);
}

write("index.html", homePage());
for (const t of TOOLS) write(`${t.slug}/index.html`, toolPage(t));
write("privacy/index.html", privacyPage());
write("licenses/index.html", licensesPage());

const urls = ["/", ...TOOLS.map((t) => "/" + t.slug), "/privacy"];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod><priority>${u === "/" ? "1.0" : u === "/privacy" ? "0.3" : "0.8"}</priority></url>`).join("\n")}
</urlset>
`);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
write("favicon.svg", LOGO.replace('aria-hidden="true"', 'xmlns="http://www.w3.org/2000/svg"'));

console.log(`Built ${TOOLS.length + 3} pages.`);
