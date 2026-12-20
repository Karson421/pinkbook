<script>
  import { formatDate, decodeHtmlEntities } from "$lib/utils/story";
  import { onMount, tick } from "svelte";
  import { afterNavigate } from "$app/navigation";
  import { PUBLIC_API_BASE_URL, PUBLIC_IMAGES_URL } from "$env/static/public";
  import { displayLogin, logedIn, iconName } from "$lib/store/userStore";
  import Comments from "$lib/components/Comments.svelte";
  import StoryCover from "$lib/components/StoryCover.svelte";
  import { writable } from "svelte/store";

  export let data;
  const user = writable(null);
  $: article = data.article;
  $: canEdit = !!article && !!$user && $user.id === article.user_id;

  // Send readers back to the filtered list they came from, not always the unfiltered home page.
  let backHref = "/";
  let backLabel = "Back to all stories";
  let preferHistoryBack = false;

  function describeList(pathname, search = "") {
    if (pathname === "/myArticles") return "Back to my stories";
    if (search) return "Back to search results";
    return "Back to all stories";
  }

  function sameOriginList(url) {
    try {
      const parsed = new URL(url, location.origin);
      if (parsed.origin !== location.origin) return null;
      if (parsed.pathname !== "/" && parsed.pathname !== "/myArticles") return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function setBackTarget(parsed, fromHistory) {
    backHref = parsed.pathname + parsed.search;
    backLabel = describeList(parsed.pathname, parsed.search);
    preferHistoryBack = fromHistory;
  }

  function restoreBackTarget() {
    const referrer = sameOriginList(document.referrer);
    if (referrer) {
      setBackTarget(referrer, true);
      return;
    }
    try {
      const stored = sessionStorage.getItem("pinkbook:lastListUrl");
      const saved = stored && sameOriginList(stored);
      if (saved) setBackTarget(saved, false);
    } catch {
      // Storage unavailable: keep the plain home link.
    }
  }

  afterNavigate(({ from }) => {
    const fromPath = from?.url?.pathname;
    if (fromPath === "/" || fromPath === "/myArticles") {
      let target = null;
      try {
        // Home keeps its active filters in the address bar via replaceState, which
        // SvelteKit's `from.url` does not reflect, so read the remembered list URL.
        const stored = sessionStorage.getItem("pinkbook:lastListUrl");
        const saved = stored && sameOriginList(stored);
        if (saved && saved.pathname === fromPath) target = saved;
      } catch {
        // Storage unavailable: fall back to the unfiltered list.
      }
      if (!target && from?.url?.href) target = sameOriginList(from.url.href);
      if (target) setBackTarget(target, true);
    } else if (!preferHistoryBack) {
      restoreBackTarget();
    }
  });

  function goBack(event) {
    if (!preferHistoryBack || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    history.back();
  }

  function fallbackAvatar(event) {
    const image = event.currentTarget;
    if (image.dataset.fallback) return;
    image.dataset.fallback = "1";
    image.src = `${PUBLIC_IMAGES_URL}/avatar1.jpg`;
  }
  const sourceLinks = {
    "Walking — Henry David Thoreau (excerpt)": "https://www.gutenberg.org/ebooks/1022",
    "On the craft of writing — Robert Louis Stevenson (excerpt)": "https://www.gutenberg.org/ebooks/492"
  };
  $: sourceLink = sourceLinks[article?.title];
  $: likeCount = article?.like_count ?? 0;
  let liked = false;
  let liking = false;
  let checking = false;
  let likeError = "";
  let likeButton;
  let lastArticleId;

  // The route component is reused when navigating between two stories.
  $: if (article?.id && article.id !== lastArticleId) {
    const firstVisit = lastArticleId === undefined;
    lastArticleId = article.id;
    liked = false;
    likeError = "";
    checking = false;
    liking = false;
    if (!firstVisit && $logedIn) void loadSession();
  }

  onMount(() => {
    if (!article) return;
    let disposed = false;
    const unsubscribe = logedIn.subscribe(signedIn => {
      if (signedIn) void loadSession();
      else { user.set(null); liked = false; }
    });
    if (!$logedIn) {
      fetch(`${PUBLIC_API_BASE_URL}/auth/session`, { credentials:"include" })
        .then(response => response.ok ? response.json() : null)
        .then(session => { if (!disposed && session?.signedIn) logedIn.set(true); })
        .catch(() => {});
    }
    return () => {disposed = true; unsubscribe();};
  });

  async function loadSession() {
    checking = true;
    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/users`, {
        credentials: "include"
      });
      if (!response.ok) {if (response.status === 401) logedIn.set(false);return;}
      const reader = await response.json();
      if (!$logedIn) return;
      user.set(reader);
      iconName.set(reader.icon);

      const likeResponse = await fetch(`${PUBLIC_API_BASE_URL}/articles/${article.id}/like/check`, {
        credentials: "include"
      });
      if (likeResponse.ok) liked = (await likeResponse.json()).isLiked;
    } catch (error) {
      likeError = "Couldn’t load your reactions. Please refresh.";
    } finally {
      checking = false;
    }
  }

  async function toggleLike() {
    if (!$user) {
      displayLogin.set(true);
      return;
    }

    if (liking || checking) return;
    liking = true;
    likeError = "";
    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/articles/${article.id}/like`, {
        method: liked ? "DELETE" : "POST",
        credentials: "include"
      });
      if (response.status === 401) {
        logedIn.set(false);
        displayLogin.set(true);
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      liked = result.liked;
      likeCount = result.like_count;
    } catch {
      likeError = "Couldn’t update your like. Please try again.";
    } finally {
      liking = false;
      if ($logedIn) {
        await tick();
        likeButton?.focus();
      }
    }
  }

  function toParagraphs(content = "") {
    return decodeHtmlEntities(
      content
        .replace(/<\/(p|li|h[1-6])>/gi, "\n\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]*>/g, "")
    )
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean);
  }

  function readingTime(content) {
    const words = toParagraphs(content).join(" ").split(/\s+/).filter(Boolean).length;
    return `${Math.max(1, Math.ceil(words / 220))} min read`;
  }

  function coverCategory(article) {
    const title = (article?.title || "").toLowerCase();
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
  <title>{article ? `${article.title} — Pinkbook Journal` : "Story not found — Pinkbook Journal"}</title>
  {#if article}
    <meta name="description" content={toParagraphs(article.content)[0] ?? article.title} />
  {/if}
</svelte:head>

<main class="detail-shell">
  <div class="story-topbar">
    <a class="back-link" href={backHref} on:click={goBack}><span aria-hidden="true">←</span> <span>{backLabel}</span></a>
    {#if canEdit}
      <a class="edit-link" href={`/articles/new?edit=${article.id}`}>Edit story</a>
    {/if}
  </div>

  {#if article}
    <article>
      <header class="story-header">
        <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> COMMUNITY STORY</p>
        <h1>{article.title}</h1>
        <div class="byline">
          <img src={`${PUBLIC_IMAGES_URL}/${article.icon ?? "avatar1.jpg"}`} alt="" on:error={fallbackAvatar} />
          <div>
            <span class="author-name">{article.username}</span>
            <span class="story-date">{formatDate(article.date_time, "long")} <span>·</span> {readingTime(article.content)}</span>
          </div>
        </div>
      </header>

      <figure class="cover-image"><StoryCover {article} category={coverCategory(article)} variant="cover" /></figure>

      <div class="story-layout">
        <div class="story-body">
          {#if sourceLink}
            <p><a href={sourceLink} target="_blank" rel="noopener noreferrer">Read the complete work on Project Gutenberg ↗</a></p>
          {/if}
          <div class="prose">
            {#each toParagraphs(article.content) as paragraph}
              <p>{paragraph}</p>
            {/each}
          </div>
        </div>
        <aside class="story-actions" aria-label="Story actions">
          <p class="aside-label">Enjoyed this story?</p>
          <button class:liked type="button" bind:this={likeButton} on:click={toggleLike} aria-pressed={liked} disabled={liking || checking}>
            <span aria-hidden="true">{liked ? "♥" : "♡"}</span>
            <span>{likeCount} {likeCount === 1 ? "like" : "likes"}</span>
          </button>
          {#if likeError}<small role="alert">{likeError}</small>{/if}
          <a href="#conversation">Join the conversation <span aria-hidden="true">↓</span></a>
        </aside>
      </div>
    </article>

    <section class="conversation" id="conversation" aria-labelledby="conversation-title">
      <div class="conversation-heading">
        <p class="eyebrow">READER NOTES</p>
        <h2 id="conversation-title">A thoughtful conversation</h2>
        <p>Share a kind note or respond to another reader.</p>
      </div>
      {#key article.id}<Comments {article} {user} />{/key}
    </section>
  {:else}
    <section class="not-found">
      <p class="eyebrow">STORY NOT FOUND</p>
      <h1>This page has wandered off.</h1>
      <p>The story may have been removed or the link may be out of date.</p>
      <a href="/">Return to the journal</a>
    </section>
  {/if}
</main>

<style>
  :global(body) { background: #f8f7f4; color: #202b34; }
  .detail-shell { max-width: 1000px; margin: 0 auto; padding: 32px 32px 72px; }
  .story-topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; margin-bottom: 22px; }
  .back-link { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 2px; color: #657077; font-size: 0.82rem; text-decoration: none; }
  .back-link:hover { color: #924f3d; }
  .edit-link { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid #e3ddd5; border-radius: 22px; background: #fff; color: #35454b; font-size: 0.8rem; font-weight: 600; text-decoration: none; }
  .edit-link:hover { background: #f5f1ea; border-color: #d5c9bd; }
  .story-header { max-width: 760px; margin: 0 auto 30px; text-align: center; }
  .eyebrow { margin: 0 0 14px; color: #6b564a; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; }
  .eyebrow span { padding: 0 7px; color: #d18a75; }
  .story-header h1, .not-found h1 { margin: 0 auto 21px; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.4rem, 5vw, 4rem); font-weight: 400; letter-spacing: -0.045em; line-height: 1.08; }
  .byline { display: flex; justify-content: center; align-items: center; gap: 11px; text-align: left; }
  .byline img { width: 42px; height: 42px; border: 2px solid white; border-radius: 50%; object-fit: cover; box-shadow: 0 2px 7px rgba(0,0,0,.08); }
  .byline > div { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .author-name { color: #39464c; font-size: 0.82rem; font-weight: 700; overflow-wrap: anywhere; }
  .story-date { color: #5c676a; font-size: 0.71rem; }
  .story-date span { padding: 0 5px; color: #bc7660; }
  .cover-image { height: clamp(230px, 34vw, 400px); overflow: hidden; margin: 0 0 34px; border: 1px solid #e9e5dd; border-radius: 7px; background: #eee9e0; }
  .cover-image :global(img), .cover-image :global(.editorial-cover) { width: 100%; height: 100%; }
  .cover-image :global(img) { display: block; object-fit: cover; }
  .story-layout { display: grid; grid-template-columns: minmax(0, 680px) 200px; justify-content: center; gap: 55px; }
  .story-body { min-width: 0; }
  .prose { color: #424e54; font-family: Georgia, "Times New Roman", serif; font-size: 1.16rem; line-height: 1.9; }
  .prose p { margin: 0 0 1.4em; white-space: pre-line; }
  .story-actions { align-self: start; position: sticky; top: 108px; padding: 18px 16px; border: 1px solid #e8e2d9; border-radius: 6px; background: #fff; }
  .aside-label { margin-bottom: 12px; color: #5c676a; font-size: 0.72rem; }
  .story-actions button { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 44px; border: 1px solid #eadbd3; border-radius: 6px; padding: 9px 11px; background: #fff9f5; color: #9f5d4c; font: inherit; font-size: 0.8rem; cursor: pointer; transition: background-color 150ms ease, border-color 150ms ease; }
  .story-actions button:hover:not(:disabled) { background: #fbeee7; border-color: #e2c7bc; }
  .story-actions button:disabled { opacity: .6; cursor: default; }
  .story-actions button span:first-child { font-size: 1.15rem; }
  .story-actions button.liked { background:#fae5ef; color:#872547; border-color:#e3b7c6 }
  .story-actions a { display: flex; align-items: center; gap: 6px; min-height: 44px; margin-top: 6px; color: #58696c; font-size: 0.76rem; line-height: 1.4; text-decoration: none; }
  .story-actions a:hover { color: #792640; text-decoration: underline; }
  .conversation { scroll-margin-top:var(--header-gap); max-width: 760px; margin: 48px auto 0; padding-top: 30px; border-top: 1px solid #e6e0d7; }
  .conversation-heading { margin-bottom: 18px; }
  .conversation-heading .eyebrow { margin-bottom: 8px; }
  .conversation-heading h2 { margin-bottom: 7px; font-family: Georgia, "Times New Roman", serif; font-size: 1.85rem; font-weight: 400; letter-spacing: -0.03em; }
  .conversation-heading > p:last-child { color: #5f6b6e; font-size: 0.86rem; }
  .not-found { max-width: 620px; margin: 120px auto; padding: 52px 28px; border: 1px solid #e9e5dd; background: #fff; text-align: center; }
  .not-found h1 { font-size: 2.6rem; }
  .not-found > p:not(.eyebrow) { margin-bottom: 21px; color: #687378; }
  .not-found > a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: #a2604d; font-size: 0.9rem; font-weight: 700; text-decoration: none; }
  @media (max-width: 760px) {
    .detail-shell { padding: 14px 18px 52px; }
    .story-topbar { margin-bottom: 16px; }
    .story-header { margin-bottom: 24px; }
    .cover-image { height: 210px; }
    .story-layout { grid-template-columns: 1fr; gap: 15px; }
    .story-actions { position: static; display: flex; align-items: center; gap: 12px; padding: 10px; }
    .aside-label { margin: 0 auto 0 2px; }
    .story-actions button { width: auto; white-space: nowrap; }
    .story-actions a { margin: 0; }
    .prose { font-size: 1.06rem; line-height: 1.8; }
    .conversation { margin-top: 32px; }
  }
  @media (max-width: 430px) {
    .story-actions { flex-wrap: wrap; }
    .story-actions a { width: 100%; padding: 0 3px; }
  }
</style>
