/**
 * 新增产品只需在 PRODUCTS 里加一条：id 用作锚点，repo 决定 Releases 数据源，
 * 其余界面（卡片、标签页、下载面板、页脚）全部自动生成。
 */
const PRODUCTS = [
  {
    id: "lumina",
    code: "01",
    name: "Lumina",
    repo: "glghappy/Lumina",
    tagline: "为大型生技服务器设计的多线程服务端，把红石与实体分散到多个区域线程。",
    desc: "以区域并行为前提重新设计调度，让大型红石与生技场景真正跑在多线程上，而不是把单线程的瓶颈平移到另一条线程。",
    tags: ["多线程", "大型生技", "26.3"],
    icon: "sun",
    features: [
      { icon: "cpu", title: "区域并行调度", desc: "以区块区域为单位分配 tick，红石与实体不再共用一个主线程。" },
      { icon: "activity", title: "生技场景优先", desc: "针对高频实体、漏斗与红石链路调优，压测下保持稳定 tick。" },
      { icon: "plug", title: "插件生态兼容", desc: "沿用 Bukkit / Spigot / Paper 插件接口，迁移成本低。" },
      { icon: "zap", title: "低开销网络层", desc: "减少主线程上的包处理开销，玩家密集时延迟更平滑。" },
    ],
  },
  {
    id: "petio",
    code: "02",
    name: "Petio",
    repo: "glghappy/Petio",
    tagline: "跟着 Folia 上游走的区域化下游，把被禁用的命令与链路一条条接回去。",
    desc: "保留 Folia 的区域调度与线程模型，修好数据包维度、探索地图、被禁用的命令与战利品等链路，让区域化内核在实际服务器上真正可用。",
    tags: ["Folia 下游", "区域线程", "26.3"],
    icon: "leaf",
    features: [
      { icon: "git", title: "跟随 Folia 上游", desc: "每次上游更新都在同一套补丁流水线上重建，不做分叉漂移。" },
      { icon: "terminal", title: "恢复区域安全命令", desc: "/function、/item、/loot、/tag 等 11 条命令按区域线程正确执行。" },
      { icon: "layers", title: "数据包维度修复", desc: "保留数据包自定义维度的世界设置，不再被默认值覆盖。" },
      { icon: "map", title: "探索地图修复", desc: "改用线程安全的 structure reference，制图师与宝藏地图不再抛异常。" },
    ],
  },
];

const HISTORY_LIMIT = 5;

/** 站点自身的名称，与产品列表解耦：新增内核不需要改这里。 */
const SITE = {
  name: "服务端构建站",
  title: "Minecraft 服务端构建站 — 最新构建下载",
};

const ICONS = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/>',
  leaf: '<path d="M4 20c0-8 5-13 16-15 1 11-4 16-12 16"/><path d="M4 20c3-4 7-6 11-7"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  activity: '<path d="M3 12h3.5l2.5-7 4 14 2.5-7H21"/>',
  plug: '<path d="M9 3v6M15 3v6"/><path d="M6 9h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6V9Z"/><path d="M12 18v3"/>',
  zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
  git: '<circle cx="6" cy="6" r="2.4"/><circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="12" r="2.4"/><path d="M6 8.4v7.2M8.4 6H14a4 4 0 0 1 4 4v0"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 9 3 3-3 3M13 15h4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  map: '<path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
};

const TERMINAL_SCRIPT = [
  { kind: "cmd", text: "java -jar petio-26.3-paperclip.jar --nogui" },
  { kind: "out", text: "[Region] 4 region threads online" },
  { kind: "out", text: "[Region] chunks ticking in parallel" },
  { kind: "out", text: "[Petio] restored /function, /item, /loot" },
  { kind: "out", text: "[Petio] datapack dimensions preserved" },
  { kind: "ok", text: 'Done (2.418s)! For help, type "help"' },
  { kind: "cmd", text: "players can join" },
];

const stats = { releases: 0, downloads: 0, pending: PRODUCTS.length };

const tabsRoot = document.getElementById("product-tabs");
const productsRoot = document.getElementById("products");
const cardsRoot = document.getElementById("software-cards");
const footerLinks = document.getElementById("footer-links");

renderShell();
for (const product of PRODUCTS) loadProduct(product);
bindHash();
bindSnippets();
bindNav();
startTerminal();

/* ---------- 骨架 ---------- */

function renderShell() {
  document.title = SITE.title;
  for (const node of document.querySelectorAll("[data-site-name]")) {
    node.textContent = SITE.name;
  }

  cardsRoot.replaceChildren(
    ...PRODUCTS.map((product) => {
      const card = el("a", {
        class: "card",
        href: "#download",
        "data-product": product.id,
      }, [
        el("div", { class: "card__head" }, [
          iconTile(product.icon),
          el("h3", {}, [product.name]),
        ]),
        el("p", {}, [product.tagline]),
      ]);
      card.addEventListener("click", () => activate(product.id, true));
      return card;
    }),
  );

  tabsRoot.replaceChildren(
    ...PRODUCTS.map((product) => {
      const tab = el("button", {
        type: "button",
        class: "tab",
        role: "tab",
        id: `tab-${product.id}`,
        "aria-selected": "false",
        "aria-controls": `panel-${product.id}`,
      }, [
        el("span", { class: "tab__dot", "aria-hidden": "true" }),
        el("span", { class: "tab__text" }, [
          el("span", { class: "tab__name" }, [product.name]),
          el("span", { class: "tab__code" }, [product.code]),
          el("span", { class: "tab__tagline" }, [product.tagline]),
        ]),
        el("span", { class: "tab__latest" }, ["载入中"]),
      ]);
      tab.addEventListener("click", () => activate(product.id, true));
      return tab;
    }),
  );

  productsRoot.replaceChildren(...PRODUCTS.map(buildPanel));

  footerLinks.replaceChildren(
    ...PRODUCTS.flatMap((product) => [
      el("a", { href: githubUrl(product), target: "_blank", rel: "noopener noreferrer" }, [`${product.name} 源码`]),
      el("a", { href: releasesUrl(product), target: "_blank", rel: "noopener noreferrer" }, [`${product.name} Releases`]),
    ]),
  );

  const initial = location.hash.replace("#", "");
  activate(PRODUCTS.some((product) => product.id === initial) ? initial : PRODUCTS[0].id, false);
}

function iconTile(icon) {
  const tile = el("span", { class: "card__icon", "aria-hidden": "true" });
  tile.innerHTML = svg(icon, 24);
  return tile;
}

function svg(name, size = 20) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] ?? ICONS.zap}</svg>`;
}

function buildPanel(product) {
  const panel = el("section", {
    class: "panel",
    id: `panel-${product.id}`,
    role: "tabpanel",
    "aria-labelledby": `tab-${product.id}`,
    hidden: "",
  });

  const latest = el("div", { "aria-live": "polite" }, [el("div", { class: "skeleton skeleton--card" })]);
  const history = el("div", { class: "history" });
  const source = el("p", { class: "source", hidden: "" });

  panel.append(
    el("div", { class: "panel__intro" }, [
      el("div", {}, [
        el("h3", { class: "panel__title" }, [
          product.name,
          el("small", {}, [`// ${product.code}`]),
        ]),
        el("p", { class: "panel__desc" }, [product.desc]),
        el("ul", { class: "tags" }, product.tags.map((tag) => el("li", {}, [tag]))),
      ]),
      el("a", {
        class: "btn btn--outline",
        href: githubUrl(product),
        target: "_blank",
        rel: "noopener noreferrer",
      }, ["查看源码"]),
    ]),
    latest,
    history,
    source,
    el("div", { class: "features" }, product.features.map(renderFeature)),
  );

  panel.__refs = { latest, history, source };
  return panel;
}

function renderFeature(feature) {
  const tile = el("span", { class: "feature__icon", "aria-hidden": "true" });
  tile.innerHTML = svg(feature.icon, 18);
  return el("article", { class: "feature" }, [
    tile,
    el("h3", {}, [feature.title]),
    el("p", {}, [feature.desc]),
  ]);
}

function activate(id, syncHash) {
  for (const product of PRODUCTS) {
    const active = product.id === id;
    const tab = document.getElementById(`tab-${product.id}`);
    const panel = document.getElementById(`panel-${product.id}`);
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
    panel.classList.toggle("is-active", active);
    if (active) panel.removeAttribute("hidden");
    else panel.setAttribute("hidden", "");
  }
  if (syncHash && location.hash !== `#${id}`) {
    history.replaceState(null, "", `#${id}`);
  }
}

function bindHash() {
  window.addEventListener("hashchange", () => {
    const id = location.hash.replace("#", "");
    if (PRODUCTS.some((product) => product.id === id)) activate(id, false);
  });
}

function bindNav() {
  const nav = document.getElementById("nav");
  const toggle = document.getElementById("nav-toggle");
  const menu = document.getElementById("nav-menu");

  window.addEventListener("scroll", () => {
    nav.classList.toggle("is-scrolled", window.scrollY > 1);
  }, { passive: true });

  toggle?.addEventListener("click", () => {
    const open = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  menu?.addEventListener("click", (event) => {
    if (event.target.closest("a")) menu.classList.remove("is-open");
  });
}

/* ---------- 终端 ---------- */

function startTerminal() {
  const root = document.getElementById("terminal");
  if (!root) return;

  const reduce = typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reduce ? 0 : ms));

  const pushLine = () => {
    const line = el("div", { class: "term-line" });
    root.append(line);
    while (root.children.length > 12) root.firstElementChild.remove();
    return line;
  };

  const run = async () => {
    do {
      root.replaceChildren();
      for (const entry of TERMINAL_SCRIPT) {
        const line = pushLine();
        if (entry.kind === "cmd") {
          line.append(el("span", { class: "term-prompt" }, ["$ "]));
          const text = el("span", { class: "term-cmd" });
          line.append(text);
          if (reduce) text.textContent = entry.text;
          else {
            for (const char of entry.text) {
              text.textContent += char;
              await sleep(18);
            }
          }
          const caret = el("span", { class: "term-caret" });
          line.append(caret);
          await sleep(420);
          caret.remove();
        } else {
          line.append(el("span", { class: entry.kind === "ok" ? "term-ok" : "term-out" }, [entry.text]));
          await sleep(240);
        }
      }
      const caret = el("div", { class: "term-line" }, [
        el("span", { class: "term-prompt" }, ["$ "]),
        el("span", { class: "term-caret" }),
      ]);
      root.append(caret);
      while (root.children.length > 12) root.firstElementChild.remove();
      await sleep(5200);
    } while (!reduce);
  };

  run();
}

/* ---------- 数据 ---------- */

async function loadProduct(product) {
  const panel = document.getElementById(`panel-${product.id}`);
  const refs = panel?.__refs;
  if (!refs) return;

  try {
    const result = await fetchReleases(product.repo);
    const tabLatest = document.querySelector(`#tab-${product.id} .tab__latest`);
    if (tabLatest) tabLatest.textContent = result.releases[0]?.tag_name || "—";

    if (result.releases.length === 0) {
      refs.latest.replaceChildren(emptyNotice(product));
      refs.history.replaceChildren();
      refs.source.hidden = true;
      return;
    }

    renderLatest(refs.latest, result.releases[0]);
    renderHistory(refs.history, result.releases.slice(1, 1 + HISTORY_LIMIT));

    refs.source.hidden = false;
    refs.source.textContent = `数据源 ${product.repo} · ${result.source} · 更新于 ${formatDate(result.releases[0].published_at)}`;

    collectStats(result.releases);
  } catch (error) {
    const tabLatest = document.querySelector(`#tab-${product.id} .tab__latest`);
    if (tabLatest) tabLatest.textContent = "获取失败";
    refs.latest.replaceChildren(errorNotice(product, error));
    refs.history.replaceChildren();
    refs.source.hidden = true;
    stats.pending -= 1;
  }
}

function collectStats(releases) {
  stats.releases += releases.length;
  stats.downloads += releases.reduce(
    (sum, release) => sum + (release.assets ?? []).reduce((inner, asset) => inner + (asset.download_count ?? 0), 0),
    0,
  );
  stats.pending -= 1;
  updateStats();
}

function updateStats() {
  const releasesNode = document.getElementById("stat-releases");
  const downloadsNode = document.getElementById("stat-downloads");
  if (releasesNode) releasesNode.textContent = formatNumber(stats.releases);
  if (downloadsNode) downloadsNode.textContent = formatNumber(stats.downloads);
}

async function fetchReleases(repo) {
  const attempts = [
    { url: `/api/releases?repo=${encodeURIComponent(repo.split("/")[1].toLowerCase())}`, source: "Cloudflare 边缘缓存" },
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
  const primary = assets.find((asset) => /\.jar$/i.test(asset.name));

  const head = el("div", { class: "release-card__head" }, [
    el("div", {}, [
      el("p", { class: "release-card__label" }, [release.prerelease ? "最新构建 · 预发布通道" : "最新构建 · 稳定通道"]),
      el("div", { class: "release-card__tag" }, [
        document.createTextNode(release.tag_name || release.name || "未命名构建"),
        release.prerelease ? chip("预发布", "chip--pre") : chip("最新", "chip--latest"),
      ]),
      el("p", { class: "release-card__name" }, [release.name || "（无标题）"]),
    ]),
    el("div", { class: "release-card__meta" }, [
      el("span", {}, [`发布于 ${formatDate(release.published_at)}`]),
      el("span", {}, [`${assets.length} 个资产`]),
      el("span", {}, [`${formatNumber(totalDownloads)} 次下载`]),
      el("a", { href: release.html_url, target: "_blank", rel: "noopener noreferrer" }, ["在 GitHub 查看"]),
    ]),
  ]);

  const card = el("article", { class: "release-card" }, [
    head,
    el("ul", { class: "assets" }, assets.map((asset) => renderAsset(asset, asset === primary))),
  ]);

  if (release.body && release.body.trim()) {
    card.append(
      el("details", { class: "release-card__notes" }, [
        el("summary", {}, ["更新说明"]),
        el("div", { class: "markdown", html: renderMarkdown(release.body) }),
      ]),
    );
  }

  container.replaceChildren(card);
}

function renderAsset(asset, isPrimary) {
  const extension = (asset.name.split(".").pop() || "").toUpperCase();
  const downloads = asset.download_count ?? 0;

  return el("li", { class: `asset${isPrimary ? " asset--primary" : ""}` }, [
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
      }, [isPrimary ? "下载服务端" : "下载"]),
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
    el("p", { class: "history__title" }, ["历史构建"]),
    ...releases.map((release) => {
      const downloads = (release.assets ?? []).reduce((sum, asset) => sum + (asset.download_count ?? 0), 0);
      return el("article", { class: "history__item" }, [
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
    el("h3", {}, [`${product.name} 还没有发布构建`]),
    el("p", {}, ["仓库尚未创建 Release。可以先看 Actions 的构建产物，或按源码说明自行编译。"]),
    el("div", { class: "notice__actions" }, [
      el("a", { class: "btn btn--outline", href: releasesUrl(product), target: "_blank", rel: "noopener noreferrer" }, ["打开 Releases"]),
      el("a", { class: "btn btn--outline", href: `${githubUrl(product)}/actions`, target: "_blank", rel: "noopener noreferrer" }, ["查看 Actions"]),
    ]),
  ]);
}

function errorNotice(product, error) {
  const message = error instanceof Error ? error.message : String(error);
  const retry = el("button", { type: "button", class: "btn btn--outline" }, ["重试"]);
  retry.addEventListener("click", () => loadProduct(product));

  return el("div", { class: "notice notice--error" }, [
    el("h3", {}, ["没能获取发布信息"]),
    el("p", {}, [`${message}。可能是 GitHub API 限流，稍后重试即可。`]),
    el("div", { class: "notice__actions" }, [
      retry,
      el("a", { class: "btn btn--outline", href: releasesUrl(product), target: "_blank", rel: "noopener noreferrer" }, ["直接打开 GitHub Releases"]),
    ]),
  ]);
}

/* ---------- 开服代码块 ---------- */

function bindSnippets() {
  const tabs = [...document.querySelectorAll(".snippet__tab")];
  const blocks = [...document.querySelectorAll(".snippet__code")];
  const copy = document.querySelector("[data-copy]");
  if (!tabs.length || !copy) return;

  const show = (os) => {
    for (const tab of tabs) {
      const active = tab.dataset.os === os;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    }
    for (const block of blocks) {
      block.hidden = block.dataset.os !== os;
    }
  };

  for (const tab of tabs) tab.addEventListener("click", () => show(tab.dataset.os));

  copy.addEventListener("click", async () => {
    const block = blocks.find((candidate) => !candidate.hidden);
    if (!block) return;
    try {
      await navigator.clipboard.writeText(block.textContent.trim());
      copy.textContent = "已复制";
      copy.classList.add("is-copied");
      setTimeout(() => {
        copy.textContent = "复制";
        copy.classList.remove("is-copied");
      }, 1500);
    } catch {
      copy.textContent = "复制失败";
    }
  });
}

/* ---------- 工具 ---------- */

function githubUrl(product) {
  return `https://github.com/${product.repo}`;
}

function releasesUrl(product) {
  return `${githubUrl(product)}/releases`;
}

function chip(label, variant) {
  return el("span", { class: `chip ${variant}` }, [label]);
}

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
