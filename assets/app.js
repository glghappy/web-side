/**
 * 新增产品只需在这里加一条：id 用作锚点，repo 决定 Releases 数据源，
 * accent / accentInk 控制该产品的主题色，页面其余部分会自动生成。
 */
const PRODUCTS = [
  {
    id: "lumina",
    label: "产品 01",
    name: "Lumina",
    repo: "glghappy/Lumina",
    tagline: "为大型生技服务器设计的新一代多线程服务端",
    desc: "以区域并行为前提重新设计调度，目标是让大型红石与生技场景稳定跑在多线程之上，而不是把单线程的瓶颈平移到另一条线程。",
    tags: ["多线程", "大型生技", "26.3"],
    accent: "#f5c26b",
    accentInk: "#241705",
  },
  {
    id: "petio",
    label: "产品 02",
    name: "Petio",
    repo: "glghappy/Petio",
    tagline: "Folia 下游：把区域化内核真正可用的链路接回去",
    desc: "保留 Folia 的区域调度与线程模型，修好数据包维度、探索地图、被禁用的命令与战利品等链路，让区域化内核在实际服务器上真正可用。",
    tags: ["Folia 下游", "区域线程", "26.3"],
    accent: "#5fe08f",
    accentInk: "#04210f",
  },
];

const HISTORY_LIMIT = 5;

const navProducts = document.getElementById("nav-products");
const heroActions = document.getElementById("hero-actions");
const pickers = document.getElementById("pickers");
const productsRoot = document.getElementById("products");
const footerLinks = document.getElementById("footer-links");

renderLayout();

function renderLayout() {
  navProducts.replaceChildren(
    ...PRODUCTS.map((product) =>
      el("a", { href: `#${product.id}` }, [product.name]),
    ),
  );

  heroActions.replaceChildren(
    ...PRODUCTS.map((product) => {
      const button = el("a", {
        class: "btn btn--accent",
        href: `#${product.id}`,
      }, [`下载 ${product.name} 构建`]);
      button.style.setProperty("--accent", product.accent);
      button.style.setProperty("--accent-ink", product.accentInk);
      return button;
    }),
  );

  pickers.replaceChildren(
    ...PRODUCTS.map((product) => {
      const picker = el("a", {
        class: "picker",
        href: `#${product.id}`,
      }, [
        el("span", { class: "picker__label" }, [product.label]),
        el("strong", {}, [product.name]),
        el("span", { class: "picker__desc" }, [product.tagline]),
      ]);
      picker.style.setProperty("--accent", product.accent);
      return picker;
    }),
  );

  footerLinks.replaceChildren(
    ...PRODUCTS.flatMap((product) => [
      el("a", { href: githubUrl(product), target: "_blank", rel: "noopener noreferrer" }, [`${product.name} 仓库`]),
      el("a", { href: releasesUrl(product), target: "_blank", rel: "noopener noreferrer" }, [`${product.name} Releases`]),
    ]),
  );

  productsRoot.replaceChildren(...PRODUCTS.map(buildProductSection));

  for (const product of PRODUCTS) {
    loadProduct(product);
  }
}

function buildProductSection(product) {
  const section = el("section", { id: product.id, class: "product" });
  section.style.setProperty("--accent", product.accent);
  section.style.setProperty("--accent-ink", product.accentInk);

  const head = el("div", { class: "product__head" }, [
    el("div", { class: "product__intro" }, [
      el("p", { class: "product__eyebrow" }, [product.label]),
      el("h2", {}, [product.name]),
      el("p", { class: "product__tagline" }, [product.tagline]),
      el("p", { class: "product__desc" }, [product.desc]),
      el("ul", { class: "tags" }, product.tags.map((tag) => el("li", {}, [tag]))),
    ]),
    el("a", {
      class: "btn btn--ghost",
      href: githubUrl(product),
      target: "_blank",
      rel: "noopener noreferrer",
    }, ["查看仓库"]),
  ]);

  const latest = el("div", { class: "latest", "aria-live": "polite" }, [
    el("div", { class: "skeleton skeleton--card" }),
  ]);
  const history = el("div", { class: "history" });
  const source = el("p", { class: "source", hidden: "" });

  section.append(
    head,
    el("div", { class: "product__body" }, [
      el("h3", { class: "block__title" }, ["最新构建"]),
      latest,
      history,
      source,
    ]),
  );

  section.__refs = { latest, history, source };
  return section;
}

/* ---------- 数据 ---------- */

async function loadProduct(product) {
  const section = document.getElementById(product.id);
  const refs = section?.__refs;
  if (!refs) return;

  try {
    const result = await fetchReleases(product.repo);

    if (result.releases.length === 0) {
      refs.latest.replaceChildren(emptyNotice(product));
      refs.history.replaceChildren();
      refs.source.hidden = true;
      return;
    }

    renderLatest(refs.latest, result.releases[0]);
    renderHistory(refs.history, result.releases.slice(1, 1 + HISTORY_LIMIT));

    refs.source.hidden = false;
    refs.source.textContent = `数据源：${product.repo} · 由 ${result.source} 提供 · 最近更新 ${formatDate(result.releases[0].published_at)}`;
  } catch (error) {
    refs.latest.replaceChildren(errorNotice(product, error));
    refs.history.replaceChildren();
    refs.source.hidden = true;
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

/* ---------- 渲染 ---------- */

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

function emptyNotice(product) {
  return el("div", { class: "notice" }, [
    el("h3", {}, [`${product.name} 暂无发布构建`]),
    el("p", {}, ["仓库还没有创建 Release。可以先查看 GitHub Actions 的构建产物，或直接使用源码构建。"]),
    el("div", { class: "notice__actions" }, [
      el("a", { class: "btn btn--ghost", href: releasesUrl(product), target: "_blank", rel: "noopener noreferrer" }, ["打开 Releases"]),
      el("a", { class: "btn btn--ghost", href: `${githubUrl(product)}/actions`, target: "_blank", rel: "noopener noreferrer" }, ["查看 Actions"]),
    ]),
  ]);
}

function errorNotice(product, error) {
  const message = error instanceof Error ? error.message : String(error);
  const retry = el("button", { type: "button", class: "btn btn--ghost" }, ["重试"]);
  retry.addEventListener("click", () => loadProduct(product));

  return el("div", { class: "notice notice--error" }, [
    el("h3", {}, ["没能获取发布信息"]),
    el("p", {}, [`${message}。可能是 GitHub API 限流，或站点函数尚未部署。`]),
    el("div", { class: "notice__actions" }, [
      retry,
      el("a", { class: "btn btn--ghost", href: releasesUrl(product), target: "_blank", rel: "noopener noreferrer" }, ["直接打开 GitHub Releases"]),
    ]),
  ]);
}

function githubUrl(product) {
  return `https://github.com/${product.repo}`;
}

function releasesUrl(product) {
  return `${githubUrl(product)}/releases`;
}

/* ---------- 格式化 ---------- */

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

/* ---------- DOM ---------- */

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
