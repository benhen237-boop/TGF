(function installSafeText(global) {
  const invalidValue = /\b(?:undefined|null|NaN)\b|\[object Object\]/gi;

  function safeText(value, fallback = "") {
    if (value === null || value === undefined) return fallback;
    if (Array.isArray(value)) {
      return value.map((item) => safeText(item)).filter(Boolean).join(", ") || fallback;
    }
    if (typeof value === "object") return fallback;
    if (typeof value === "number" && !Number.isFinite(value)) return fallback;

    const text = String(value)
      .replace(invalidValue, "")
      .split(/\r?\n/)
      .filter((line) => !/^\s*Learning objectives:\s*$/i.test(line))
      .join("\n")
      .trim();
    return text || fallback;
  }

  global.tgfSafeText = safeText;
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
  const root = document.documentElement;
  if (!root) return;

  const sanitizeNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE &&
        !node.parentElement?.closest("script, style, textarea, input, [contenteditable='true']")) {
      const clean = safeText(node.nodeValue);
      if (clean !== node.nodeValue) node.nodeValue = clean;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walker.nextNode())) sanitizeNode(textNode);
  };
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") sanitizeNode(record.target);
      for (const addedNode of record.addedNodes) sanitizeNode(addedNode);
    }
  }).observe(root, {
    childList: true,
    characterData: true,
    subtree: true,
  });
})(globalThis);
