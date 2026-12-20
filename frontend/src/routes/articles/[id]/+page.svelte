<script>
  import { formatDate } from "$lib/utils/story";
  import { onMount } from "svelte";
  import { PUBLIC_API_BASE_URL, PUBLIC_IMAGES_URL } from "$env/static/public";
  import { displayLogin, logedIn, iconName } from "$lib/store/userStore";
  import Comments from "$lib/components/Comments.svelte";
  import StoryCover from "$lib/components/StoryCover.svelte";
  import { writable } from "svelte/store";

  export let data;
  const user = writable(null);
  $: article = data.article;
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
    }
  }

  function toParagraphs(content = "") {
    return content
      .replace(/<\/(p|li|h[1-6])>/gi, "\n\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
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
  <a class="back-link" href="/">← <span>Back to all stories</span></a>

  {#if article}
    <article>
      <header class="story-header">
        <p class="eyebrow">PINKBOOK JOURNAL <span>·</span> COMMUNITY STORY</p>
        <h1>{article.title}</h1>
        <div class="byline">
          <img src={`${PUBLIC_IMAGES_URL}/${article.icon ?? "avatar1.jpg"}`} alt="" />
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
          <button class:liked type="button" on:click={toggleLike} aria-pressed={liked} disabled={liking || checking}>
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
  .back-link { display: inline-flex; gap: 8px; margin-bottom: 30px; color: #657077; font-size: 0.82rem; text-decoration: none; }
  .back-link:hover { color: #a2604d; }
  .story-header { max-width: 760px; margin: 0 auto 30px; text-align: center; }
  .eyebrow { margin: 0 0 14px; color: #6b564a; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; }
  .eyebrow span { padding: 0 7px; color: #d18a75; }
  .story-header h1, .not-found h1 { margin: 0 auto 21px; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.4rem, 5vw, 4rem); font-weight: 400; letter-spacing: -0.045em; line-height: 1.08; }
  .byline { display: flex; justify-content: center; align-items: center; gap: 11px; text-align: left; }
  .byline img { width: 42px; height: 42px; border: 2px solid white; border-radius: 50%; object-fit: cover; box-shadow: 0 2px 7px rgba(0,0,0,.08); }
  .byline > div { display: flex; flex-direction: column; gap: 4px; }
  .author-name { color: #39464c; font-size: 0.82rem; font-weight: 700; }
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
  .story-actions button { display: flex; align-items: center; gap: 8px; width: 100%; border: 1px solid #eadbd3; border-radius: 4px; padding: 9px 11px; background: #fff9f5; color: #9f5d4c; font: inherit; font-size: 0.8rem; cursor: pointer; }
  .story-actions button span:first-child { font-size: 1.15rem; }
  .story-actions button.liked { background:#fae5ef; color:#872547; border-color:#e3b7c6 }
  .story-actions a { display: block; margin-top: 14px; color: #58696c; font-size: 0.74rem; line-height: 1.5; text-decoration: none; }
  .conversation { scroll-margin-top:var(--header-gap); max-width: 760px; margin: 48px auto 0; padding-top: 30px; border-top: 1px solid #e6e0d7; }
  .conversation-heading { margin-bottom: 18px; }
  .conversation-heading .eyebrow { margin-bottom: 8px; }
  .conversation-heading h2 { margin-bottom: 7px; font-family: Georgia, "Times New Roman", serif; font-size: 1.85rem; font-weight: 400; letter-spacing: -0.03em; }
  .conversation-heading > p:last-child { color: #5f6b6e; font-size: 0.86rem; }
  .not-found { max-width: 620px; margin: 120px auto; padding: 52px 28px; border: 1px solid #e9e5dd; background: #fff; text-align: center; }
  .not-found h1 { font-size: 2.6rem; }
  .not-found > p:not(.eyebrow) { margin-bottom: 21px; color: #687378; }
  .not-found > a { color: #a2604d; font-size: 0.9rem; font-weight: 700; text-decoration: none; }
  @media (max-width: 760px) {
    .detail-shell { padding: 22px 18px 52px; }
    .back-link { margin-bottom: 24px; }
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
    .story-actions a { width: 100%; padding: 0 3px 3px; }
  }
</style>
