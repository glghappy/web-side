const PRODUCTS = [
  {
    id: "lumina",
    repo: "glghappy/Lumina",
    fallbackName: "Lumina",
    releasesUrl: "https://github.com/glghappy/Lumina/releases",
    actionsUrl: "https://github.com/glghappy/Lumina/actions",
  },
  {
    id: "petio",
    repo: "glghappy/Petio",
    fallbackName: "Petio",
    releasesUrl: "https://github.com/glghappy/Petio/releases",
    actionsUrl: "https://github.com/glghappy/Petio/actions",
  },
];

const HISTORY_LIMIT = 5;

for (const product of PRODUCTS) {
  loadProduct(product);
}

async function loadProduct(product) {
  const latestEl = document.querySelector(`[data-latest="${product.id}"]`);
  const historyEl = document.querySelector(`[data-history="${product.id}"]`);
  const sourceEl = document.querySelector(`[data-source="${product.id}"]`);
  if (!latestEl || !historyEl) return;

  try {
    const result = await fetchReleases(product.repo);

    if (result.releases.length === 0) {
      latestEl.replaceChildren(
        el("div", { class: "notice" }, [
          el("h3", {}, [`${product.fallbackName} 暂无发布构建`]),
          el("p", {}, ["仓库还没有创建 Release。可以先查看 GitHub Actions 的构建产物，或直接使用源码构建。"]),
          el("div", { class: "notice__actions" }, [
            el("a", { class: "btn btn--ghost", href: product.releasesUrl, target: "_blank", rel: "noopener noreferrer" }, ["打开 Releases"]),
            el("a", { class: "btn btn--ghost", href: product.actionsUrl, target: "_blank", rel: "noopener noreferrer" }, ["查看 Actions"]),
          ]),
        ]),
      );
      historyEl.replaceChildren();
      if (sourceEl) sourceEl.hidden = true;
      return;
    }

    renderLatest(latestEl, result.releases[0]);
    renderHistory(historyEl, result.releases.slice(1, 1 + HISTORY_LIMIT));

    if (sourceEl) {
      const latest = result.releases[0];
      sourceEl.hidden = false;
      sourceEl.textContent = `数据源：${product.repo} · 由 ${result.source} 提供 · 最近更新 ${formatDate(latest.published_at)}`;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    latestEl.replaceChildren(
      el("div", { class: "notice notice--error" }, [
        el("h3", {}, ["没能获取发布信息"]),
        el("p", {}, [`${message}。可能是 GitHub API 限流，或站点函数尚未部署。`]),
        el("div", { class: "notice__actions" }, [
          (() => {
            const retry = el("button", { type: "button", class: "btn btn--ghost" }, ["重试"]);
            retry.addEventListener("click", () => loadProduct(product));
            return retry;
          })(),
          el("a", { class: "btn btn--ghost", href: product.releasesUrl, target: "_blank", rel: "noopener noreferrer" }, ["直接打开 GitHub Releases"]),
        ]),
      ]),
    );
    historyEl.replaceChildren();
    if (sourceEl) sourceEl.hidden = true;
  }
}

async function fetchReleases(repo) {
  const attempts = [
    { url: `/api/releases?repo=${encodeURIComponent(repo.split("/")[1].toLowerCase())}`, source: "Cloudflare Pages Function" },
    { url: `https://api.github.com/repos/${repo}/releases?per_page=10`, source: "GitHub API 直连" },
  ];
  let lastError = null;

  for (const attempt of attempts) {
    try {
      const response = await fetch(attempt.url, { headers: { Accept: "application/vnd.github+json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("响应格式不正确");
      return { releases: data.filter((release) => !release.draft), source: attempt.source };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("无法获取发布信息");
}

/* ---------- rendering ---------- */

function renderLatest(container, release) {
  const assets = [...(release.assets ?? [])].sort(compareAssets);
  const totalDownloads = assets.reduce((sum, asset) => sum + (asset.download_count ?? 0), 0);

  const head = el("div", { class: "release__head" }, [
    el("div", { class: "release__title" }, [
      el("h4", { class: "release__tag" }, [
        document.createTextNode(release.tag_name || release.name || "未命名构建"),
        release.prerelease ? chip("预发布", "chip--pre") : chip("最新", "chip--latest"),
      ]),
      el("p", { class: "release__name" }, [release.name || "（无标题）"]),
    ]),
    el("div", { class: "release__meta" }, [
      el("span", {}, [`发布于 ${formatDate(release.published_at)}`]),
      el("span", {}, [`${assets.length} 个资产`]),
      el("span", {}, [`${formatNumber(totalDownloads)} 次下载`]),
      el("a", { href: release.html_url, target: "_blank", rel: "noopener noreferrer", class: "history__link" }, ["GitHub"]),
    ]),
  ]);

  const card = el("article", { class: "release fade-in" }, [
    head,
    el("ul", { class: "assets" }, assets.map(renderAsset)),
  ]);

  if (release.body && release.body.trim()) {
    card.append(
      el("details", { class: "release__notes" }, [
        el("summary", {}, ["更新说明"]),
        el("div", { class: "markdown", html: renderMarkdown(release.body) }),
      ]),
    );
  }

  container.replaceChildren(card);
}

function renderAsset(asset) {
  const extension = (asset.name.split(".").pop() || "").toUpperCase();
  const downloads = asset.download_count ?? 0;

  return el("li", { class: "asset" }, [
    el("div", { class: "asset__id" }, [
      el("span", { class: "asset__icon", "aria-hidden": "true" }, [extension.slice(0, 5) || "FILE"]),
      el("div", {}, [
        el("p", { class: "asset__name" }, [asset.name]),
        el("p", { class: "asset__sub" }, [`${formatBytes(asset.size)} · ${formatNumber(downloads)} 次下载`]),
      ]),
    ]),
    el("div", { class: "asset__actions" }, [
      copyButton(asset.browser_download_url),
      el("a", {
        class: "asset__download",
        href: asset.browser_download_url,
        target: "_blank",
        rel: "noopener noreferrer",
      }, ["下载"]),
    ]),
  ]);
}

function copyButton(url) {
  const button = el("button", {
    type: "button",
    class: "icon-btn",
    title: "复制下载链接",
    "aria-label": `复制 ${url.split("/").pop()} 的下载链接`,
    html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/></svg>',
  });
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(url);
      button.classList.add("copy-flash");
      button.title = "已复制";
      setTimeout(() => {
        button.classList.remove("copy-flash");
        button.title = "复制下载链接";
      }, 1400);
    } catch {
      button.title = "复制失败，请手动复制";
    }
  });
  return button;
}

function renderHistory(container, releases) {
  if (releases.length === 0) {
    container.replaceChildren();
    return;
  }

  container.replaceChildren(
    ...releases.map((release) => {
      const downloads = (release.assets ?? []).reduce((sum, asset) => sum + (asset.download_count ?? 0), 0);
      return el("article", { class: "history__item fade-in" }, [
        el("div", {}, [
          el("h4", { class: "history__tag" }, [
            document.createTextNode(release.tag_name || release.name || "未命名"),
            release.prerelease ? chip("预发布", "chip--pre") : null,
          ].filter(Boolean)),
          el("p", { class: "history__name" }, [release.name || "（无标题）"]),
        ]),
        el("span", { class: "history__meta" }, [`${formatDate(release.published_at)} · ${formatNumber(downloads)} 次下载`]),
        el("a", { class: "history__link", href: release.html_url, target: "_blank", rel: "noopener noreferrer" }, ["查看"]),
      ]);
    }),
  );
}

/* ---------- formatting ---------- */

function formatDate(value) {
  if (!value) return "未知时间";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未知时间";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatBytes(bytes) {
  if (typeof bytes !== "number" || !Number.isFinite(bytes)) return "未知大小";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("zh-CN").format(value ?? 0);
}

function compareAssets(a, b) {
  const rank = (name) => {
    if (/\.jar$/i.test(name)) return 0;
    if (/\.zip$/i.test(name)) return 1;
    return 2;
  };
  const delta = rank(a.name) - rank(b.name);
  return delta !== 0 ? delta : a.name.localeCompare(b.name);
}

/* ---------- markdown ---------- */

function renderMarkdown(markdown) {
  const lines = escapeHtml(markdown).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let inCode = false;
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      closeList();
      inCode = !inCode;
      out.push(inCode ? "<pre><code>" : "</code></pre>");
      continue;
    }
    if (inCode) {
      out.push(line);
      continue;
    }
    if (trimmed === "") {
      closeList();
      continue;
    }

    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = Math.min(heading[1].length + 2, 6);
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    const item = trimmed.match(/^[-*]\s+(.+)$/);
    if (item) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${renderInline(item[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${renderInline(trimmed)}</p>`);
  }

  closeList();
  if (inCode) out.push("</code></pre>");
  return out.join("\n");
}

function renderInline(text) {
  return text
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

function escapeHtml(text) {
  return String(text).replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
}

/* ---------- dom helpers ---------- */

function chip(label, variant) {
  return el("span", { class: `chip ${variant}` }, [label]);
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    if (key === "html") node.innerHTML = value;
    else if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}
