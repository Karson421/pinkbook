<script>
  import { onMount } from "svelte";
  import StorySearch from "$lib/components/StorySearch.svelte";
  import StoryCover from "$lib/components/StoryCover.svelte";
  import { writable } from "svelte/store";
  import { PUBLIC_IMAGES_URL } from "$env/static/public";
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

  // Add sorting and filtering functionality
  let searchQuery = "";
  let filterBy = "title";
  let sortBy = "date_time";
  let order = "DESC";
  let exactDate = "";
  let searchContainer;
  let isPinned = false;
  let filtersOpen = false;
  let shrinkProgress = 0;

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

    const queryParams = new URLSearchParams({
      userId: user_id,
      search: searchQuery,
      filterBy,
      sortBy,
      order,
      ...(filterBy === "date_time" && exactDate ? { exactDate } : {})
    });

    let apiURL = `${PUBLIC_API_BASE_URL}/articles?${queryParams}`;

    try {
      const response = await fetch(apiURL);
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }
      const data = await response.json();
      articles = [...data];
    } catch {
      errorWindowMessage = "Error fetching articles.";
      showErrorWindow = true;
    }
  }

  function handleSearch() {
    if (filterBy === "date_time" && exactDate) {
      let formattedDate = new Date(exactDate).toISOString().split("T")[0];
      exactDate = formattedDate;
    }
    searchQuery = searchQuery.replace(/[""„‟❝❞＂]/g, '"').trim();
    fetchMyArticles();
  }

  function handleFilterChange(event) {
    filterBy = event.target.value;
    if (filterBy !== "date_time") {
      exactDate = "";
    }
    fetchMyArticles();
  }

  function handleSort(event) {
    sortBy = event.target.value;
    fetchMyArticles();
  }

  function toggleOrder() {
    order = order === "ASC" ? "DESC" : "ASC";
    fetchMyArticles();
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

  function getImageUrl(article) {
    const image = article.image_path || article.image_url;
    if (!image) return "";
    return `${PUBLIC_IMAGES_URL}/${image.split("/").pop()}`;
  }

  /** Delete article */
  function confirmDeleteArticle(id) {
    articleToDelete = id;
    showDeleteWindow = true;
  }

  async function deleteArticle(id) {
    if (!articleToDelete) {
      return;
    }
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
      } else {
        errorWindowMessage = "Failed to delete article.";
        showErrorWindow = true;
      }
    } catch {
      errorWindowMessage = "Error deleting article.";
      showErrorWindow = true;
    } finally {
      showDeleteWindow = false;
      articleToDelete = null;
    }
  }

  function cancelDelete() {
    showDeleteWindow = false;
    articleToDelete = null;
  }

  function handleErrorConfirm() {
    showErrorWindow = false;
  }

  // Fetch user information first, then get articles when the component loads
  onMount(async () => {
    const currentUser = await fetchUser();
    if (currentUser) fetchMyArticles();
  });

</script>

<svelte:head>
  <title>My Articles</title>
</svelte:head>

<main class="library-shell">
  <header class="library-heading">
    <p class="eyebrow">PINKBOOK JOURNAL <span>·</span> YOUR SPACE</p>
    <h1>Your stories</h1>
    <p>Manage the ideas you have shared with the community.</p>
  </header>

{#if $logedIn}
<StorySearch personal bind:searchQuery bind:filterBy bind:sortBy bind:order bind:exactDate on:change={fetchMyArticles} />
{/if}

{#if articles.length > 0}
  <div class="articles">
    {#each articles as article}
      <div class="article">
        <a href={`/articles/${article.id}`}>
          <div class="article-cover">
            <StoryCover {article} category={coverCategory(article)} />
          </div>
          <div class="article-content">
            <h2>{article.title}</h2>
            <div class="article-meta">
              <div>Published on: {article.date_time}</div>
            </div>
            <div class="article-preview">{@html article.content}</div>
          </div>
        </a>
        <div class="button-container">
          <button class="delete-button" on:click={() => confirmDeleteArticle(article.id)}>
            Delete
          </button>
        </div>
      </div>
    {/each}
  </div>
{:else if $logedIn}
  <p class="no-articles">No articles found.</p>
{:else}
  <p class="no-articles"><button class="signin" on:click={()=>displayLogin.set(true)}>Sign in to view your stories →</button></p>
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
  .signin {cursor:pointer;color:#742646;border:none;background:none;font:inherit;padding:12px;}
  .library-shell { box-sizing: border-box; width: 100%; max-width: 1200px; margin: 0 auto; padding: 42px 32px 80px; }
  .library-heading { margin: 0 0 26px; }
  .eyebrow { margin: 0 0 10px; color: #8b6d5f; font-size: .68rem; font-weight: 700; letter-spacing: .16em; }
  .eyebrow span { padding: 0 6px; color: #d18a75; }
  .library-heading h1 { margin: 0 0 8px; color: #202b34; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.2rem, 5vw, 3.2rem); font-weight: 400; letter-spacing: -.045em; }
  .library-heading > p:last-child { margin: 0; color: #687378; font-size: .9rem; }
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
  .article-meta { margin: 0 0 12px; color: #89918f; font-size: .72rem; }
  .article-preview, .articleWithoutImg { display: -webkit-box; overflow: hidden; color: #667276; font-size: .84rem; line-height: 1.6; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
  .articleWithoutImg { padding: 0; margin: 0; }
  .article-preview :global(p), .articleWithoutImg :global(p) { margin: 0 0 6px; }
  .button-container { display: flex; justify-content: flex-end; padding: 0 18px 16px; }
  .delete-button { padding: 8px 13px; border: 1px solid #eadbd3; border-radius: 4px; background: #fff9f5; color: #985d4d; font: inherit; font-size: .75rem; cursor: pointer; }
  .delete-button:hover { background: #f6e6df; }
  .no-articles { max-width: 560px; margin: 36px auto; padding: 28px; border: 1px solid #e9e5dd; background: #fff; color: #687378; text-align: center; }
  @media (max-width: 900px) { .articles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 600px) {
    .library-shell { padding: 28px 16px 64px; }
    .library-heading { margin-bottom: 20px; }
    .articles { grid-template-columns: 1fr; gap: 14px; }
    .article-cover { aspect-ratio: 1.8; }
    .article-content { padding: 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
  }
</style>
