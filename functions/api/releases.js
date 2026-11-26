const ALLOWED_REPOS = {
  lumina: "glghappy/Lumina",
  petio: "glghappy/Petio",
};

const CACHE_SECONDS = 300;

export async function onRequestGet(context) {
  const { request, env } = context;
  const key = (new URL(request.url).searchParams.get("repo") || "petio").toLowerCase();
  const repo = ALLOWED_REPOS[key];

  if (!repo) {
    return json({ error: "unknown_repo" }, 400);
  }

  const cache = caches.default;
  const cacheKey = new Request(new URL(`/__cache/releases/${key}`, request.url).toString(), {
    method: "GET",
  });

  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "lumina-petio-site",
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }

  let upstream;
  try {
    upstream = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
      headers,
      cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
    });
  } catch (error) {
    return json({ error: "upstream_unreachable", detail: String(error) }, 502);
  }

  if (!upstream.ok) {
    const detail = await upstream.text();
    return json({ error: "upstream_error", status: upstream.status, detail }, upstream.status);
  }

  const response = new Response(await upstream.text(), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${CACHE_SECONDS}`,
      "Access-Control-Allow-Origin": "*",
      "X-Data-Source": `github-releases:${key}`,
    },
  });

  context.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
