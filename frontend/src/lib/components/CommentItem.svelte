<script>
  import { tick } from "svelte";
  import { Heart, Reply, Trash2 } from "lucide-svelte";
  import { PUBLIC_API_BASE_URL, PUBLIC_IMAGES_URL } from "$env/static/public";
  import { formatDate } from "$lib/utils/story";
  import { displayLogin, logedIn } from "../store/userStore";
  import DeleteConfirmWindow from "./utils/DeleteConfirmWindow.svelte";

  export let comment;
  export let user;
  export let article;
  export let post;
  export let updateLike;
  export let reload;
  export let loading;
  export let justPosted;
  let confirming = false;
  let replying = false;
  let busy = false;
  let text = "";
  let failure = "";
  let field;
  let replyButton;
  let likeButton;
  let restoreFocus = false;
  $: mine = $user && ($user.id === comment.user_id || $user.id === article.user_id);
  $: url = `${PUBLIC_API_BASE_URL}/comments/${comment.id}`;

  function signedIn() {
    if ($user) return true;
    displayLogin.set(true);
    return false;
  }

  async function act(task) {
    if (busy || !signedIn()) return;
    busy = true;
    failure = "";
    try {
      await task();
    } catch {
      failure = "Couldn’t save that change. Please try again.";
    } finally {
      busy = false;
      if (restoreFocus) {
        restoreFocus = false;
        await tick();
        (replying ? field : replyButton)?.focus();
      }
    }
  }

  async function change(path, method) {
    const response = await fetch(path, {method, credentials:"include"});
    if (response.status === 401) {
      logedIn.set(false);
      displayLogin.set(true);
      return false;
    }
    if (!response.ok) throw new Error();
    return true;
  }

  async function react() {
    if (busy || loading || !signedIn()) return;
    const previous = comment.userLiked;
    const liked = !previous;
    // Optimistic: show the reaction immediately, roll back if the request fails.
    busy = true;
    failure = "";
    updateLike(comment.id, liked);
    try {
      const response = await fetch(url + "/like", { method: liked ? "POST" : "DELETE", credentials: "include" });
      if (response.status === 401) {
        updateLike(comment.id, previous);
        logedIn.set(false);
        displayLogin.set(true);
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json().catch(() => null);
      if (result && typeof result.likes === "number") updateLike(comment.id, !!result.liked, result.likes);
    } catch {
      updateLike(comment.id, previous);
      failure = "Couldn’t save that change. Please try again.";
    } finally {
      busy = false;
      if ($logedIn) {
        await tick();
        likeButton?.focus();
      }
    }
  }

  function remove() {
    confirming = false;
    act(async () => {
      if (await change(url, "DELETE")) await reload();
    });
  }

  async function toggleReply() {
    if (!signedIn()) return;
    replying = !replying;
    await tick();
    (replying ? field : replyButton)?.focus();
  }

  async function send() {
    if (!text.trim()) return;
    let posted = false;
    try {
      if (await post(text, comment.id)) {
        posted = true;
        text = "";
        replying = false;
      }
    } finally {
      // The controls are disabled while busy, so return focus once `act` re-enables them.
      if ((posted || replying) && $logedIn) restoreFocus = true;
    }
  }

  function fallbackAvatar(event) {
    const image = event.currentTarget;
    if (image.dataset.fallback) return;
    image.dataset.fallback = "1";
    image.src = `${PUBLIC_IMAGES_URL}/avatar1.jpg`;
  }
</script>

<article id={"note-" + comment.id} class:justPosted class:child={comment.layer > 1} class:deep={comment.layer > 2}>
  <header>
    <img src={`${PUBLIC_IMAGES_URL}/${comment.icon || "avatar1.jpg"}`} alt="" width="32" height="32" loading="lazy" on:error={fallbackAvatar} />
    <strong>{comment.username}</strong>
    <time datetime={String(comment.date_time || "").slice(0,10)}>{formatDate(comment.date_time)}</time>
  </header>
  <p>{#if comment.parent_username}<span>@{comment.parent_username} </span>{/if}{comment.content}</p>
  <div class="actions">
    <button bind:this={likeButton} on:click={react} disabled={loading || busy} aria-pressed={!!comment.userLiked}
      aria-label={`Like comment by ${comment.username}, ${comment.likes || 0} likes`}>
      <Heart size={17} fill={comment.userLiked ? "currentColor" : "none"} /> {comment.likes || 0}
    </button>
    <button bind:this={replyButton} on:click={toggleReply} aria-expanded={replying} disabled={busy || loading}>
      <Reply size={16} /> {replying ? "Cancel" : "Reply"}
    </button>
    {#if mine}
      <button class="delete" on:click={() => confirming = true} aria-label="Delete comment" disabled={busy || loading}>
        <Trash2 size={16}/>
      </button>
    {/if}
  </div>
  {#if replying}
    <form on:submit|preventDefault={() => act(send)}>
      <input bind:this={field} bind:value={text} placeholder="Write a reply…" aria-label={"Reply to " + comment.username}
        maxlength="2000" enterkeyhint="send" readonly={busy}/>
      <button disabled={busy || loading || !text.trim() || text.trim().length > 2000}>Post</button>
    </form>
  {/if}
  {#if failure}<p role="alert">{failure}</p>{/if}
</article>
{#if confirming}
  <DeleteConfirmWindow message="Delete this note and all its replies?" on:confirm={remove} on:cancel={() => confirming = false}/>
{/if}

<style>
  article {padding:18px 0 6px; border-bottom:1px solid #e5ddda; scroll-margin:100px 0 26px}
  header,.actions,button,form {display:flex; align-items:center; gap:10px}
  header {min-width:0}
  img {border-radius:50%;object-fit:cover;flex:none}
  strong {min-width:0; overflow-wrap:anywhere; font-size:.9rem}
  time {font-size:.76rem;color:#656568;margin-left:auto;flex:none}
  p {margin:9px 0 2px; font-size:1rem; line-height:1.55; white-space:pre-wrap; overflow-wrap:anywhere}
  span,button[aria-pressed="true"],p[role="alert"] {color:#91264c}
  button {color:#565e64;cursor:pointer;background:transparent;border:none;gap:6px;font:inherit;font-size:.82rem;font-weight:550;min-height:44px;min-width:44px;justify-content:center; padding:0 5px}
  button:disabled {opacity:.55;cursor:default}
  button:hover {color:#86264f}
  .delete {margin-left:auto}
  form {margin:4px 0 12px}
  form input {min-width:0;flex:1;font-size:16px;padding:11px;border:1px solid #dbcfd1;border-radius:9px}
  form button {background:#792640;color:white;border-radius:9px;padding-inline:16px}
  form button:hover {background:#601c37;color:white}
  .child {margin-left:clamp(12px,4vw,36px)}
  .deep {margin-left:clamp(24px,8vw,72px)}
  @media(prefers-reduced-motion:no-preference){.justPosted {animation:highlight 1.8s ease-out}}
  @keyframes highlight {from{background:#f5dce6}to{background:transparent}}
</style>
