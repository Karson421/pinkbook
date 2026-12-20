<script>


  let entering = false;
  let demoError = "";

  async function enterDemo() {
    if (entering) return;
    entering = true;
    demoError = "";
    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/auth`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "showcase", password: "blog-showcase-demo" })
      });
      if (!response.ok) throw new Error();
      await checkLogin();
      if (!$logedIn) throw new Error();
    } catch {
      demoError = "Couldn’t open the demo. Please try again shortly.";
    } finally {
      entering = false;
    }
  }

  import { getExcerpt, formatDate } from "$lib/utils/story";
  import { PUBLIC_API_BASE_URL } from "$env/static/public";
  import { onMount, onDestroy, tick } from "svelte";
  import { replaceState } from "$app/navigation";
  import StorySearch from "$lib/components/StorySearch.svelte";
  import StoryCover from "$lib/components/StoryCover.svelte";
  import { iconName, logedIn } from "$lib/store/userStore";

  export let data;

  let articles = data.articles ?? [];
  let searchQuery = "";
  let filterBy = "all";
  let sortBy = "date_time";
  let exactDate = "";
  let order = "DESC";
  let loading = false;
  let searchBox;
  let loadError = data.initialLoadError
    ? "Stories couldn’t load. Check your connection and try again."
    : "";

  const categories = {
    "book1.jpg": "Reading",
    "open-book.jpg": "Reading",
    "reading.jpg": "Reading",
    "forest.jpg": "Outdoors",
    "hiking.jpg": "Outdoors",
    "mountain.jpg": "Outdoors",
    "cake.jpg": "Food",
    "laptop.jpg": "Technology",
    "travel1.jpg": "Places",
    "climate1.jpg": "Climate",
    "paris1.jpg": "Travel",
    "fashion1.jpg": "Design",
    "recipe1.jpg": "Food",
    "workout1.jpg": "Wellbeing",
    "music1.jpg": "Culture",
    "tech1.jpg": "Technology",
    "sports1.jpg": "Movement",
    "architecture-1850689_1920.jpg": "Architecture",
    "woman-7009979_1920.jpg": "Photography"
  };

  const featuredArticle = (data.articles ?? []).find((article) =>
    article.title === "The useful beauty of everyday objects"
  ) ?? (data.articles ?? [])[0];

  onMount(() => {
    checkLogin();
    restoreFiltersFromUrl();
    rememberListUrl();
  });

  function rememberListUrl() {
    try {
      sessionStorage.setItem("pinkbook:lastListUrl", window.location.pathname + window.location.search);
    } catch {
      // Storage unavailable: the story page falls back to the home link.
    }
  }

  async function clearSearch() {
    searchQuery = "";
    exactDate = "";
    fetchArticles();
    await tick();
    searchBox?.focusSearch();
  }

  // Filters live in the URL so a filtered view can be shared, reloaded or reached with Back.
  function restoreFiltersFromUrl() {
    const params = new URLSearchParams(window.location.search);
    let changed = false;
    const q = params.get("q");
    if (q !== null) { searchQuery = q; changed = true; }
    const by = params.get("by");
    if (["all", "title", "username", "date_time"].includes(by)) { filterBy = by; changed = true; }
    const sort = params.get("sort");
    if (["date_time", "title", "username"].includes(sort)) { sortBy = sort; changed = true; }
    const ord = params.get("order");
    if (ord === "ASC" || ord === "DESC") { order = ord; changed = true; }
    const date = params.get("date");
    if (date) { exactDate = date; changed = true; }
    if (changed) fetchArticles();
  }

  function syncFiltersToUrl() {
    const params = new URLSearchParams();
    if (filterBy === "date_time") {
      if (exactDate) params.set("date", exactDate);
    } else if (searchQuery.trim()) {
      params.set("q", searchQuery.trim());
    }
    if (filterBy !== "all") params.set("by", filterBy);
    if (sortBy !== "date_time") params.set("sort", sortBy);
    if (order !== "DESC") params.set("order", order);
    const query = params.toString();
    try {
      replaceState(query ? `/?${query}` : "/", { keepFocus: true, noScroll: true });
    } catch {
      // History updates are best-effort; filtering still works without them.
    }
    rememberListUrl();
  }

  async function checkLogin() {
    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/auth/session`, {
        credentials: "include"
      });
      if (!response.ok) return;
      if (!(await response.json()).signedIn) {
        if (!entering) logedIn.set(false);
        return;
      }

      const iconResponse = await fetch(`${PUBLIC_API_BASE_URL}/users/icon`, {
        credentials: "include"
      });
      if (iconResponse.ok) {
        iconName.set(await iconResponse.json());
        logedIn.set(true);
      }
    } catch (error) {
      console.error("Unable to restore the local session", error);
    }
  }

  // Restore the filter controls when returning from a story. Never store article bodies.
  export const snapshot = {
    capture: () => ({ searchQuery, filterBy, sortBy, exactDate, order }),
    restore: (saved) => {
      if (!saved) return;
      ({ searchQuery, filterBy, sortBy, exactDate, order } = saved);
      if (searchQuery || exactDate || filterBy !== "all" || sortBy !== "date_time" || order !== "DESC") fetchArticles();
    }
  };

  let pending;
  onDestroy(() => pending?.abort());

  async function fetchArticles() {
    pending?.abort();
    pending = new AbortController();
    const { signal } = pending;
    loading = true;
    loadError = "";
    syncFiltersToUrl();
    const queryParams = new URLSearchParams({
      search: filterBy === "date_time" ? "" : searchQuery.trim(),
      filterBy,
      sortBy,
      order,
      ...(filterBy === "date_time" && exactDate ? { exactDate } : {})
    });

    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/articles?${queryParams}`, { signal });
      if (!response.ok) throw new Error("The stories could not be loaded.");
      const rows = await response.json();
      if (!signal.aborted) articles = rows;
    } catch (error) {
      if (signal.aborted) return;
      loadError = "Stories couldn’t load. Check your connection and try again.";
    } finally {
      if (!signal.aborted) loading = false;
    }
  }

  function getCategory(article) {
    const key = article.image_url || article.image_path || "";
    if (categories[key]) return categories[key];
    const title = (article.title || "").toLowerCase();
    if (/recipe|food|cake|cook|meal|coffee|tea/.test(title)) return "Food";
    if (/travel|trip|city|place|walk|journey|paris/.test(title)) return "Places";
    if (/book|read|story|poem|library|write/.test(title)) return "Reading";
    if (/garden|forest|hike|mountain|nature|river|sea|outdoor/.test(title)) return "Outdoors";
    if (/design|art|craft|object|architecture/.test(title)) return "Design";
    if (/music|film|culture|festival/.test(title)) return "Culture";
    if (/health|mind|sleep|habit|wellbeing|run/.test(title)) return "Wellbeing";
    if (/tech|digital|computer|code/.test(title)) return "Technology";
    return "Journal";
  }

</script>

<svelte:head>
  <title>Pinkbook Journal — stories for everyday life</title>
  <meta
    name="description"
    content="Thoughtful notes on places, culture, wellbeing, and the little things worth noticing."
  />
</svelte:head>

<main class="home-shell">
  <section class="intro" aria-labelledby="home-title">
    <div class="intro-copy">
      <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> COMMUNITY</p>
      <h1 id="home-title">A little more room for <em>curiosity.</em></h1>
      <p class="intro-text">
        Notes on places, culture, wellbeing, and the everyday details that make life feel richer.
      </p>
      <a class="text-link" href="#stories">Explore the stories <span aria-hidden="true">↓</span></a>
    </div>
    <aside class="intro-note" aria-label="Journal shortcuts">
      {#if !$logedIn}
        <span class="note-label">WRITER DEMO</span>
        <p>Try writing a story or join the conversation.</p>
        <button class="writer-demo" disabled={entering} on:click={enterDemo}>
          {entering ? "Signing in…" : "Try the writer demo →"}
        </button>
        {#if demoError}<small role="alert">{demoError}</small>{/if}
      {:else}
        <span class="note-label">YOUR JOURNAL</span>
        <p>Pick up where you left off.</p>
        <a href="/myArticles">My stories →</a>
      {/if}
    </aside>
  </section>

  {#if featuredArticle}
    <a class="featured-story" href={`/articles/${featuredArticle.id}`}>
      <div class="featured-media">
        <StoryCover article={featuredArticle} category={getCategory(featuredArticle)} variant="featured" />
      </div>
      <div class="featured-copy">
        <p class="eyebrow">A STORY TO BEGIN WITH</p>
        <h2>{featuredArticle.title}</h2>
        <p class="featured-excerpt">{getExcerpt(featuredArticle.content)}</p>
        <span class="story-meta">{featuredArticle.username} <span>·</span> {formatDate(featuredArticle.date_time)}</span>
        <span class="read-link">Read the story <span aria-hidden="true">↗</span></span>
      </div>
    </a>
  {/if}

  <section class="story-section" id="stories" aria-labelledby="stories-title">
    <div class="section-heading">
      <div>
        <p class="eyebrow">THE LATEST</p>
        <h2 id="stories-title">Stories worth your time</h2>
      </div>
      <span class="story-count" aria-live="polite">{articles.length} {articles.length === 1 ? "story" : "stories"}</span>
    </div>

    <StorySearch bind:this={searchBox} bind:searchQuery bind:filterBy bind:sortBy bind:order bind:exactDate on:change={fetchArticles} />

    {#if loadError}
      <div class="empty-state" role="alert">
        <p>{loadError}</p>
        <button class="text-link" type="button" on:click={fetchArticles}>Try again</button>
      </div>
    {:else if loading && !articles.length}
      <p class="status-message" role="status">Finding stories…</p>
    {:else if articles.length === 0}
      <div class="empty-state">
        <p>No stories match that search yet.</p>
        <button class="text-link" type="button" on:click={clearSearch}>Clear search</button>
      </div>
    {:else}
      {#if loading}<span class="sr-only" role="status">Updating stories…</span>{/if}
      <div class="story-grid" aria-busy={loading}>
        {#each articles as article (article.id)}
            <article class="story-card">
              <a href={`/articles/${article.id}`} class="story-card-link">
                <div class="card-image-wrap">
                  <StoryCover article={article} category={getCategory(article)} />
                  <span class="category-pill">{getCategory(article)}</span>
                </div>
                <div class="card-copy">
                  <div class="card-meta"><span>{article.username}</span><span>{formatDate(article.date_time)}</span></div>
                  <h3>{article.title}</h3>
                  <p class="card-excerpt">{getExcerpt(article.content)}</p>
                  <span class="card-read">Read story <span aria-hidden="true">↗</span></span>
                </div>
              </a>
            </article>
        {/each}
      </div>
    {/if}
  </section>

  <footer class="home-footer"><span>Pinkbook Journal</span><span>Made for ideas worth sharing.</span></footer>
</main>

<style>
  .writer-demo { min-height:44px; background:#792640; color:white; border:0; border-radius:24px; padding:12px 18px; font-weight:600; cursor:pointer; }
  .intro-note small { display:block; margin-top:12px; color:#963d32; }

  :global(body) { background: #f8f7f4; color: #202b34; }
  .home-shell { max-width: 1180px; margin: 0 auto; padding: 44px 32px 36px; }
  .intro { min-height: 272px; display: grid; grid-template-columns: 1.3fr 0.7fr; align-items: center; gap: 40px; margin-bottom: 36px; }
  .intro-copy { max-width: 650px; padding: 20px 0 24px; }
  .eyebrow { margin: 0 0 14px; color: #6e5549; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.16em; }
  .eyebrow span { padding: 0 7px; color: #d18a75; }
  h1, h2, h3, p { margin-top: 0; }
  .intro h1 { max-width: 620px; margin-bottom: 14px; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.7rem, 5vw, 4.5rem); font-weight: 400; letter-spacing: -0.055em; line-height: 1.02; }
  .intro h1 em { color: #ad3965; font-weight: 400; }
  .intro-text { max-width: 470px; margin-bottom: 22px; color: #667077; font-size: 1.03rem; line-height: 1.7; }
  .text-link { display: inline-flex; align-items: center; gap: 10px; border: 0; padding: 0; background: none; color: #872547; font: inherit; font-size: 0.9rem; font-weight: 700; text-decoration: none; cursor: pointer; }
  .text-link span { transition: transform 180ms ease; }
  .text-link:hover span { transform: translate(3px, 2px); }
  .intro-note { justify-self:end; max-width:260px; padding:28px; border:1px solid #edcdd9; border-radius:4px; background:#fff1f5; box-shadow:12px 12px 0 #f2d5e0; }
  .note-label { font-size:.62rem; font-weight:700; letter-spacing:.16em; color:#88405b; }
  .intro-note p { margin:25px 0; font-family:Georgia,serif; font-size:1.45rem; line-height:1.35; color:#35434a; }
  .intro-note a { color:#805d4d; font-size:.78rem; font-weight:700; text-decoration:none; }
  @media(max-width:600px) { .intro-note { justify-self:stretch; max-width:none; padding:20px; margin:8px 12px 8px 0; } .intro-note p { margin:12px 0; font-size:1.15rem; } }
  .featured-story { min-height: 300px; display: grid; grid-template-columns: 1.1fr 0.9fr; overflow: hidden; margin: 0 0 66px; border: 1px solid #eae5dc; border-radius: 8px; background: #eeebe4; color: inherit; text-decoration: none; transition: box-shadow 180ms ease, transform 180ms ease; }
  .featured-story:hover { box-shadow: 0 18px 38px rgba(48, 43, 35, 0.11); transform: translateY(-3px); }
  .featured-media { min-height: 300px; overflow: hidden; }
  .featured-media :global(img), .featured-media :global(.editorial-cover) { width: 100%; height: 100%; min-height: 300px; }
  .featured-copy { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 36px clamp(28px, 5vw, 64px); }
  .featured-copy h2 { max-width: 430px; margin: 0 0 13px; font-family: Georgia, "Times New Roman", serif; font-size: clamp(1.8rem, 3vw, 2.6rem); font-weight: 400; letter-spacing: -0.035em; line-height: 1.12; }
  .featured-excerpt { display: -webkit-box; max-width: 420px; margin-bottom: 20px; overflow: hidden; color: #657077; font-size: 0.94rem; line-height: 1.65; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
  .story-meta { margin-bottom: 24px; color: #667077; font-size: 0.75rem; letter-spacing: 0.04em; }
  .story-meta span { padding: 0 6px; color: #ad3965; }
  .read-link, .card-read { color: #872547; font-size: 0.8rem; font-weight: 700; letter-spacing: 0.02em; }
  .read-link span, .card-read span { display: inline-block; margin-left: 7px; transition: transform 180ms ease; }
  .featured-story:hover .read-link span, .story-card:hover .card-read span { transform: translate(3px, -3px); }
  .story-section { scroll-margin-top: calc(var(--header-gap) + 14px); }
  .section-heading { display: flex; justify-content: space-between; align-items: end; margin-bottom: 18px; }
  .section-heading .eyebrow { margin-bottom: 8px; }
  .section-heading h2 { margin-bottom: 0; font-family: Georgia, "Times New Roman", serif; font-size: clamp(1.7rem, 3vw, 2.35rem); font-weight: 400; letter-spacing: -0.035em; }
  .story-count { padding-bottom: 5px; color: #5c676a; font-size: 0.8rem; }
  .story-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; }
  .story-card { min-width: 0; overflow: hidden; border: 1px solid #e9e5dd; border-radius: 6px; background: #fff; transition: transform 180ms ease, box-shadow 180ms ease; }
  .story-card:hover { box-shadow: 0 14px 30px rgba(42, 39, 33, 0.09); transform: translateY(-3px); }
  .story-card-link { display: block; height: 100%; color: inherit; text-decoration: none; }
  .card-image-wrap { position: relative; aspect-ratio: 1.58; overflow: hidden; background: #e9e4da; }
  .card-image-wrap :global(img), .card-image-wrap :global(.editorial-cover) { width: 100%; height: 100%; }
  .card-image-wrap :global(.editorial-cover) { transition: transform 400ms ease; }
  .story-card:hover .card-image-wrap :global(img), .story-card:hover .card-image-wrap :global(.editorial-cover) { transform: scale(1.035); }
  .category-pill { position: absolute; bottom: 12px; left: 12px; padding: 6px 9px; border: 1px solid rgba(255,255,255,0.6); border-radius: 3px; background: rgba(250, 249, 246, 0.94); color: #4d5c5f; font-size: 0.65rem; font-weight: 700; letter-spacing: 0.05em; }
  .card-copy { padding: 18px 19px 20px; }
  .card-meta { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 12px; color: #616b6b; font-size: 0.69rem; letter-spacing: 0.035em; }
  .card-meta span:first-child { color: #872547; font-weight: 700; }
  .card-copy h3 { display: -webkit-box; min-height: 2.6em; margin-bottom: 9px; overflow: hidden; font-family: Georgia, "Times New Roman", serif; font-size: 1.3rem; font-weight: 400; letter-spacing: -0.02em; line-height: 1.25; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .card-excerpt { display: -webkit-box; min-height: 4.5em; margin-bottom: 16px; overflow: hidden; color: #687378; font-size: 0.83rem; line-height: 1.55; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
  .card-read { font-size: 0.74rem; }
  .status-message, .empty-state { padding: 36px 0; color: #687378; }
  .empty-state p { margin-bottom: 12px; }
  .home-footer { display: flex; justify-content: space-between; margin-top: 72px; border-top: 1px solid #e4dfd6; padding-top: 18px; color: #5f6a68; font-size: 0.73rem; letter-spacing: 0.03em; }
  .home-footer span:first-child { color: #872547; font-weight: 700; }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
  :global(a:focus-visible), :global(button:focus-visible), :global(input:focus-visible), :global(select:focus-visible) { outline: 3px solid #d58a73; outline-offset: 3px; }

  @media (max-width: 850px) {
    .home-shell { padding: 34px 22px 28px; }
    .intro { grid-template-columns: 1fr 240px; gap: 20px; }
    .featured-story { min-height: 260px; }
    .story-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  }
  @media (max-width: 600px) {
    .home-shell { padding: 22px 16px 24px; }
    .intro { min-height: 0; grid-template-columns: 1fr; gap: 2px; margin-bottom: 26px; }
    .intro-copy { padding: 14px 0 12px; }
    .intro h1 { max-width: 440px; font-size: clamp(2.45rem, 12vw, 3.5rem); }
    .intro-text { font-size: 0.94rem; }
    .featured-story { grid-template-columns: 1fr; margin-bottom: 46px; }
    .featured-media { min-height: 190px; max-height: 220px; }
    .featured-media :global(img), .featured-media :global(.editorial-cover) { min-height: 190px; max-height: 220px; }
    .featured-copy { padding: 23px 22px 24px; }
    .featured-copy h2 { font-size: 1.85rem; }
    .featured-excerpt { margin-bottom: 14px; }
    .story-meta { margin-bottom: 16px; }
    .section-heading { align-items: end; gap: 10px; }
    .section-heading h2 { font-size: 1.65rem; }
    .story-count { flex-shrink: 0; font-size: 0.72rem; }
    .story-grid { grid-template-columns: 1fr; gap: 14px; }
    .card-image-wrap { aspect-ratio: 1.8; }
    .card-copy { padding: 16px 16px 18px; }
    .card-copy h3 { min-height: 0; }
    .card-excerpt { min-height: 0; }
    .home-footer { flex-direction: column; gap: 6px; margin-top: 48px; }
  }
  .writer-demo:hover { background:#5a1c32 }
  .story-grid[aria-busy="true"] {opacity:.65}
  .card-meta span:first-child {overflow-wrap:anywhere}
  .card-meta span:last-child {flex:none}
  .text-link, .intro-note a {display:inline-flex;align-items:center;min-height:44px}
  @media(max-width:600px) {
    .intro { gap:0 }
    .intro-copy {padding-bottom:0}
    .intro-note {padding:18px; box-shadow:7px 7px #f2d5e0}
    .intro-text {margin-bottom:8px}
    .eyebrow {font-size:.65rem; letter-spacing:.125em}
    .intro-note p {margin:9px 0 14px}
  }
</style>
