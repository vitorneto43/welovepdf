// Single list of tools: used by the site and by the page generator (scripts/build.mjs).

export const CATEGORIES = [
  { id: "convert", title: "Convert PDF to…" },
  { id: "organize", title: "Organize PDF" },
  { id: "create", title: "Create PDF" },
];

export const TOOLS = [
  { slug: "pdf-to-word", cat: "convert", icon: "DOC", color: "#2B579A", title: "PDF to Word", short: "Turn PDF text and paragraphs into an editable .docx file.", input: "pdf", output: "docx" },
  { slug: "pdf-to-powerpoint", cat: "convert", icon: "PPT", color: "#B7472A", title: "PDF to PowerPoint", short: "Every page becomes a .pptx slide that looks just like the original.", input: "pdf", output: "pptx" },
  { slug: "pdf-to-excel", cat: "convert", icon: "XLS", color: "#1E7145", title: "PDF to Excel", short: "Tables and rows from your PDF in an .xlsx sheet, one tab per page.", input: "pdf", output: "xlsx" },
  { slug: "pdf-to-csv", cat: "convert", icon: "CSV", color: "#166534", title: "PDF to CSV", short: "Rows and columns from your PDF in a .csv file.", input: "pdf", output: "csv" },
  { slug: "pdf-to-jpg", cat: "convert", icon: "JPG", color: "#A15C07", title: "PDF to JPG", short: "Each page as a high-quality JPG image.", input: "pdf", output: "jpg" },
  { slug: "pdf-to-png", cat: "convert", icon: "PNG", color: "#0E7490", title: "PDF to PNG", short: "Pages as lossless PNG images.", input: "pdf", output: "png" },
  { slug: "pdf-to-webp", cat: "convert", icon: "WEBP", color: "#6D28D9", title: "PDF to WebP", short: "Lightweight images, perfect for websites.", input: "pdf", output: "webp" },
  { slug: "pdf-to-text", cat: "convert", icon: "TXT", color: "#4B5563", title: "PDF to Text", short: "All the text from your PDF in a .txt file.", input: "pdf", output: "txt" },
  { slug: "pdf-to-html", cat: "convert", icon: "HTML", color: "#BE185D", title: "PDF to HTML", short: "A web page with the headings and paragraphs of your PDF.", input: "pdf", output: "html" },
  { slug: "pdf-to-markdown", cat: "convert", icon: "MD", color: "#1F2937", title: "PDF to Markdown", short: "Text with Markdown headings, ready for docs and AI tools.", input: "pdf", output: "md" },
  { slug: "pdf-to-epub", cat: "convert", icon: "EPUB", color: "#0F766E", title: "PDF to EPUB", short: "An e-book to read on Kindle, Kobo or your phone.", input: "pdf", output: "epub" },

  { slug: "merge-pdf", cat: "organize", icon: "+", color: "#4F46E5", title: "Merge PDF", short: "Combine several PDFs into one, in any order.", input: "pdfs", output: "merge" },
  { slug: "split-pdf", cat: "organize", icon: "÷", color: "#4F46E5", title: "Split PDF", short: "Save every page as a separate PDF.", input: "pdf", output: "split" },
  { slug: "extract-pages", cat: "organize", icon: "↗", color: "#4F46E5", title: "Extract pages", short: "Create a PDF with only the pages you pick.", input: "pdf", output: "extract" },
  { slug: "remove-pages", cat: "organize", icon: "−", color: "#4F46E5", title: "Remove pages", short: "Delete the pages you don’t need.", input: "pdf", output: "remove" },
  { slug: "rotate-pdf", cat: "organize", icon: "↻", color: "#4F46E5", title: "Rotate PDF", short: "Rotate all pages or just a few.", input: "pdf", output: "rotate" },
  { slug: "compress-pdf", cat: "organize", icon: "↓", color: "#4F46E5", title: "Compress PDF", short: "Make your file smaller and easier to send.", input: "pdf", output: "compress" },

  { slug: "images-to-pdf", cat: "create", icon: "IMG", color: "#C2410C", title: "Images to PDF", short: "Turn JPG, PNG or WebP photos into one PDF.", input: "images", output: "images2pdf" },
];
