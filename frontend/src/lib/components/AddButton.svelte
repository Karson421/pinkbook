<script>
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { derived } from "svelte/store";

  const currentPath = derived(page, ($page) => $page.url.pathname);

  function navigateToNewArticle() {
    goto("/articles/new"); 
  }
</script>

{#if $currentPath !== "/articles/new"}
  <button class="add-article-btn" on:click={navigateToNewArticle}>
    <span aria-hidden="true">＋</span>
    <span>Write a story</span>
  </button>
{/if}

<style>
 
  .add-article-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    min-width: 174px;
    padding: 12px 22px;
    background: #792640;
    color: white;
    border: none;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 650;
    cursor: pointer;
    box-shadow: 0 7px 18px rgba(31, 47, 54, 0.18);
    transition: transform 0.3s ease, box-shadow 0.3s ease;
    text-align: center;
  }

  .add-article-btn:hover {
    transform: translateY(-2px);
    background: #5a1c32;
    box-shadow: 0 10px 22px rgba(31, 47, 54, 0.22);
  }

  .add-article-btn span:first-child { font-size: 1.1rem; font-weight: 400; }
</style>
