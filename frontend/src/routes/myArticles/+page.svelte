<script>
  import { onMount, onDestroy, tick } from "svelte";
  import StorySearch from "$lib/components/StorySearch.svelte";
  import StoryCover from "$lib/components/StoryCover.svelte";
  import { writable } from "svelte/store";
  import { getExcerpt, formatDate } from "$lib/utils/story";
  import { PUBLIC_API_BASE_URL } from "$env/static/public";
  import AlertWindow from "../../lib/components/utils/alertWindow.svelte";
  import DeleteConfirmWindow from "../../lib/components/utils/DeleteConfirmWindow.svelte";
  import { displayLogin } from "../../lib/store/userStore";
  import { logedIn } from "../../lib/store/userStore";
  import { iconName } from "../../lib/store/userStore";
  let user = writable(null);
  // Initially set to null
  let user_id = null;
  $: if ($user) {
    //// When user data updates, user_id will automatically update
    user_id = $user.id;
  }

  let articles = [];
  let showDeleteWindow = false;
  let showErrorWindow = false;
  let confirmMessage = "Are you sure you want to delete this article?";
  let errorWindowMessage = "";
  let articleToDelete = null;
  let deleting = false;
  let notice = "";
  let noticeTimer;
  let heading;
  let searchBox;

  // Add sorting and filtering functionality
  let searchQuery = "";
  let filterBy = "title";
  let sortBy = "date_time";
  let order = "DESC";
  let exactDate = "";
  // Restore the filter controls when returning from a story. Never store article bodies.
  export const snapshot = {
    capture: () => ({ searchQuery, filterBy, sortBy, exactDate, order }),
    restore: (saved) => {
      if (!saved) return;
      ({ searchQuery, filterBy, sortBy, exactDate, order } = saved);
      if (user_id) fetchMyArticles();
    }
  };

  let pending;
  let loading = true;
  onDestroy(() => {
    pending?.abort();
    clearTimeout(noticeTimer);
  });

  function showNotice(message) {
    notice = message;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (notice = ""), 3200);
  }

  async function clearSearch() {
    searchQuery = "";
    exactDate = "";
    fetchMyArticles();
    await tick();
    searchBox?.focusSearch();
  }

  /** Get user information */
  async function fetchUser() {
    try {
      const session=await fetch(`${PUBLIC_API_BASE_URL}/auth/session`,{credentials:"include"});
      if(!session.ok)throw new Error("Session unavailable");
      if(!(await session.json()).signedIn){
        logedIn.set(false);
        displayLogin.set(true);
        return null;
      }
      const res = await fetch(`${PUBLIC_API_BASE_URL}/users`, {
        method: "GET",
        credentials: "include"
      });
      if (res.ok) {
        const userData = await res.json();
        user.set(userData);
        logedIn.set(true);
        iconName.set(userData.icon);
        user_id = userData.id;
        return userData;
      } else {
        displayLogin.set(true);
      }
    } catch {
      errorWindowMessage = "Error fetching user.";
      showErrorWindow = true;
    }
    return null;
  }

  /** Get articles by user ID */
  async function fetchMyArticles() {
    if (!user_id) return;
    pending?.abort();
    pending = new AbortController();
    const { signal } = pending;
    loading = true;

    const queryParams = new URLSearchParams({
      userId: user_id,
      search: filterBy === "date_time" ? "" : searchQuery.trim(),
      filterBy,
      sortBy,
      order,
      ...(filterBy === "date_time" && exactDate ? { exactDate } : {})
    });

    let apiURL = `${PUBLIC_API_BASE_URL}/articles?${queryParams}`;

    try {
      const response = await fetch(apiURL, { signal });
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }
      const data = await response.json();
      if (!signal.aborted) articles = data;
    } catch {
      if (signal.aborted) return;
      errorWindowMessage = "Your stories couldn’t load. Check your connection and try again.";
      showErrorWindow = true;
    } finally {
      if (!signal.aborted) loading = false;
    }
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

  /** Delete article */
  function confirmDeleteArticle(article) {
    articleToDelete = article.id;
    confirmMessage = `Delete “${article.title}”? This cannot be undone.`;
    showDeleteWindow = true;
  }

  async function deleteArticle() {
    if (deleting || !articleToDelete) {
      return;
    }
    deleting = true;
    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/articles/${articleToDelete}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        // Pass userId here
        body: JSON.stringify({ userId: user_id })
      });

      if (response.ok) {
        articles = articles.filter((article) => article.id !== articleToDelete);
        showNotice("Story deleted.");
        deleting = false;
        showDeleteWindow = false;
        articleToDelete = null;
        await tick();
        heading?.focus({ preventScroll: true });
        return;
      } else {
        errorWindowMessage = "Failed to delete article.";
        showErrorWindow = true;
      }
    } catch {
      errorWindowMessage = "Error deleting article.";
      showErrorWindow = true;
    } finally {
      deleting = false;
      showDeleteWindow = false;
      articleToDelete = null;
    }
  }

  function cancelDelete() {
    if (deleting) return;
    showDeleteWindow = false;
    articleToDelete = null;
  }

  function handleErrorConfirm() {
    showErrorWindow = false;
  }

  // Fetch user information first, then get articles when the component loads
  onMount(async () => {
    try { sessionStorage.setItem("pinkbook:lastListUrl", "/myArticles"); } catch { /* storage unavailable */ }
    const currentUser = await fetchUser();
    if (currentUser) fetchMyArticles();
    else loading = false;
  });

</script>

<svelte:head>
  <title>My stories — Pinkbook Journal</title>
</svelte:head>

<main class="library-shell">
  <header class="library-heading">
    <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> YOUR SPACE</p>
    <h1 tabindex="-1" bind:this={heading}>Your stories</h1>
    <p>Read your published stories, edit them, or start a new one.</p>
    {#if $logedIn}<a class="write" href="/articles/new">＋ Write a story</a>{/if}
  </header>

{#if $logedIn}
<StorySearch bind:this={searchBox} personal bind:searchQuery bind:filterBy bind:sortBy bind:order bind:exactDate on:change={fetchMyArticles} />
{/if}

{#if notice}<div class="notice" role="status">{notice}</div>{/if}

{#if $logedIn && articles.length > 0}
  <div class="articles" aria-busy={loading}>
    {#each articles as article (article.id)}
      <div class="article">
        <a href={`/articles/${article.id}`}>
          <div class="article-cover">
            <StoryCover {article} category={coverCategory(article)} />
          </div>
          <div class="article-content">
            <h2>{article.title}</h2>
            <div class="article-meta">
              <div>Published {formatDate(article.date_time)}</div>
            </div>
            <div class="article-preview">{getExcerpt(article.content)}</div>
          </div>
        </a>
        <div class="button-container">
          <a class="edit-link" href={`/articles/new?edit=${article.id}`} aria-label={"Edit " + article.title}>
            Edit
          </a>
          <button type="button" class="delete-button" aria-label={"Delete " + article.title} on:click={() => confirmDeleteArticle(article)}>
            Delete
          </button>
        </div>
      </div>
    {/each}
  </div>
{:else if $logedIn}
  {#if loading}
    <p class="no-articles" role="status">Loading your stories…</p>
  {:else if searchQuery || exactDate}
    <div class="no-articles">No stories match your search.
      <button type="button" class="signin" on:click={clearSearch}>Clear search</button>
    </div>
  {:else}
    <p class="no-articles">Your published stories will appear here. <a href="/articles/new">Write your first story →</a></p>
  {/if}
{:else}
  <p class="no-articles"><button type="button" class="signin" on:click={()=>displayLogin.set(true)}>Sign in to view your stories →</button></p>
{/if}

</main>

{#if showDeleteWindow}
  <DeleteConfirmWindow
    message={confirmMessage}
    on:confirm={deleteArticle}
    on:cancel={cancelDelete}
  />
{/if}

{#if showErrorWindow}
  <AlertWindow message={errorWindowMessage} on:confirm={handleErrorConfirm} />
{/if}

<style>
  .signin {cursor:pointer;color:#742646;border:none;background:none;font:inherit;padding:0 12px;min-height:44px;display:inline-flex;align-items:center;border-radius:8px;}
  .signin:hover {background:#f6e6ec}
  .library-shell { box-sizing: border-box; width: 100%; max-width: 1200px; margin: 0 auto; padding: 42px 32px 80px; }
  .library-heading { margin: 0 0 26px; }
  .eyebrow { margin: 0 0 10px; color: #6b564a; font-size: .68rem; font-weight: 700; letter-spacing: .16em; }
  .eyebrow span { padding: 0 6px; color: #d18a75; }
  .library-heading h1 { margin: 0 0 8px; color: #202b34; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.2rem, 5vw, 3.2rem); font-weight: 400; letter-spacing: -.045em; }
  .library-heading h1:focus { outline: none; }
  .notice { position: fixed; z-index: 80; bottom: 24px; left: 50%; transform: translateX(-50%); padding: 14px 22px; border-radius: 28px; background: #33252b; color: white; font-size: .88rem; box-shadow: 0 10px 30px rgba(32, 22, 26, .2); pointer-events: none; }
  .library-heading > p:last-of-type { margin: 0; color: #687378; font-size: .9rem; }
  .articles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
  .article { display: flex; min-width: 0; flex-direction: column; overflow: hidden; border: 1px solid #e9e5dd; border-radius: 6px; background: white; transition: transform .2s ease, box-shadow .2s ease; }
  .article:hover { transform: translateY(-3px); box-shadow: 0 10px 24px rgba(52, 44, 34, .09); }
  .article > a { display: block; flex: 1; color: inherit; text-decoration: none; }
  .article-cover { aspect-ratio: 1.7; overflow: hidden; background: #eee9e0; }
  .article-cover :global(img), .article-cover :global(.editorial-cover) { width: 100%; height: 100%; }
  .article-cover :global(.editorial-cover) { transition: transform .35s ease; }
  .article:hover .article-cover :global(.editorial-cover), .article:hover .article-cover :global(img) { transform: scale(1.03); }
  .article-content { padding: 18px; }
  .article h2 { display: -webkit-box; overflow: hidden; margin: 0 0 9px; color: #26353b; font-family: Georgia, "Times New Roman", serif; font-size: 1.25rem; font-weight: 400; letter-spacing: -.02em; line-height: 1.25; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .article-meta { margin: 0 0 12px; color: #626e6c; font-size: .72rem; }
  .article-preview { display: -webkit-box; overflow: hidden; color: #667276; font-size: .84rem; line-height: 1.6; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
  .button-container { display: flex; justify-content: flex-end; gap: 8px; padding: 0 18px 16px; }
  .edit-link, .delete-button { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 15px; border: 1px solid #e3ddd5; border-radius: 8px; background: #fff; color: #35454b; font: inherit; font-size: .78rem; font-weight: 600; text-decoration: none; cursor: pointer; }
  .edit-link:hover { background: #f5f1ea; border-color: #d5c9bd; }
  .delete-button { border-color: #eadbd3; background: #fff9f5; color: #985d4d; }
  .delete-button:hover { background: #f6e6df; }
  .no-articles { max-width: 560px; margin: 36px auto; padding: 28px; border: 1px solid #e9e5dd; background: #fff; color: #687378; text-align: center; }
  .no-articles a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: #872547; font-weight: 600; }
  @media (max-width: 900px) { .articles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 600px) {
    .library-shell { padding: 28px 16px 64px; }
    .library-heading { margin-bottom: 20px; }
    .articles { grid-template-columns: 1fr; gap: 14px; }
    .article-cover { aspect-ratio: 1.8; }
    .article-content { padding: 16px; }
  }
  .library-heading {position:relative}
  .write {display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 18px;background:#792640;color:white;text-decoration:none;border-radius:24px;font-size:.88rem;font-weight:600;}
  .write:hover {background:#561832}
  .article-meta {font-size:.8rem}
  .articles[aria-busy="true"] {opacity:.65}
  .article-preview {overflow-wrap:anywhere}
  .edit-link, .delete-button {min-height:44px}
  @media(min-width:690px){.write{position:absolute;right:0;bottom:0}}
  @media(max-width:689px){.write{margin-top:16px}}
</style>
