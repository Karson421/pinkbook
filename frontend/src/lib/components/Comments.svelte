<script>
  import { onDestroy, tick } from "svelte";
  import { PUBLIC_API_BASE_URL } from "$env/static/public";
  import { displayLogin, logedIn } from "../store/userStore";
  import CommentItem from "./CommentItem.svelte";

  export let article;
  export let user;
  let notes = [];
  let content = "";
  let sending = false;
  let loading = true;
  let failed = false;
  let error = "";
  let request;
  let composer;
  let lastPosted;
  let announcement = "";
  const MAX_COMMENT_LENGTH = 2000;
  const base = `${PUBLIC_API_BASE_URL}/comments`;

  // Refresh the reader's reactions on sign-in without losing an unfinished note.
  $: load(article.id, $user?.id);
  onDestroy(() => request?.abort());

  async function load(id) {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    loading = true;
    failed = false;
    try {
      const response = await fetch(`${base}/${id}`, { credentials: "include", signal });
      if (!response.ok) throw new Error();
      const rows = await response.json();
      if (!signal.aborted) notes = rows;
    } catch {
      if (!signal.aborted) failed = true;
    } finally {
      if (!signal.aborted) loading = false;
    }
  }

  // Preserve reply order but cap indentation so long threads still fit on phones.
  function threads(rows) {
    const parents = new Map(rows.map(row => [row.id, { ...row, children: [] }]));
    const roots = [];
    for (const note of parents.values()) {
      const parent = parents.get(note.parent_cid);
      if (parent) parent.children.push(note);
      else roots.push(note);
    }
    const result = [];
    const stack = roots.reverse();
    while (stack.length) {
      const note = stack.pop();
      result.push(note);
      for (const child of note.children.reverse()) stack.push(child);
    }
    return result;
  }
  $: ordered = threads(notes);

  async function post(text, parent = null) {
    if (!$user) {
      displayLogin.set(true);
      return false;
    }
    const response = await fetch(base, {
      method:"POST", credentials:"include", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({ content:text.trim(), article_id:article.id, parent_cid:parent })
    });
    if (response.status === 401) {
      logedIn.set(false);
      displayLogin.set(true);
      return false;
    }
    if (!response.ok) throw new Error();
    const newNote = await response.json();
    notes = [...notes, newNote];
    lastPosted = newNote.id;
    announcement = parent ? "Your reply was posted." : "Your note was posted.";
    await tick();
    document.getElementById("note-" + newNote.id)?.scrollIntoView({block:"nearest"});
    return true;
  }

  async function add() {
    if (sending || !content.trim()) return;
    sending = true;
    error = "";
    try {
      if (await post(content)) {
        content = "";
        await tick();
        composer?.focus();
      }
    } catch {
      error = "Your note couldn’t be posted. Your text is still here. Try again.";
      composer?.focus();
    } finally {
      sending = false;
    }
  }

  async function reloadAfterDelete() {
    await load(article.id);
    announcement = "Your note was deleted.";
    await tick();
    composer?.focus();
  }

  function updateLike(id, liked, likes) {
    notes = notes.map(note => note.id === id ? {
      ...note,
      userLiked: liked,
      likes: typeof likes === "number" ? likes : Math.max(0, (note.likes || 0) + (liked ? 1 : -1))
    } : note);
  }
</script>

<div class="comments-container">
  <p class="sr-only" role="status" aria-live="polite">{announcement}</p>
  <form class="new-comment" on:submit|preventDefault={add}>
    <input class="comment-box" aria-label="Add a comment" bind:this={composer} bind:value={content}
      readonly={sending} placeholder="Add a note…" maxlength={MAX_COMMENT_LENGTH} enterkeyhint="send" />
    <button class="comment-btn" disabled={loading || failed || sending || !content.trim() || content.trim().length > MAX_COMMENT_LENGTH}>
      {sending ? "Posting…" : "Post"}
    </button>
  </form>
  {#if error}<p role="alert">{error}</p>{/if}
  {#if content.length > MAX_COMMENT_LENGTH - 200 && content.length <= MAX_COMMENT_LENGTH}
    <p class="field-note">{content.length.toLocaleString("en-NZ")}/{MAX_COMMENT_LENGTH.toLocaleString("en-NZ")} characters</p>
  {/if}
  {#if failed}
    <p role="alert">Couldn’t load the conversation. <button on:click={() => load(article.id)}>Try again</button></p>
  {:else if loading && !notes.length}
    <p role="status">Loading notes…</p>
  {:else if !notes.length}
    <p>Be the first to share a thought.</p>
  {:else}
    <div class="notes" aria-busy={loading}>
      {#each ordered as comment (comment.id)}
        <CommentItem {comment} {article} {user} {post} {updateLike} {loading}
          justPosted={lastPosted === comment.id} reload={reloadAfterDelete} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .new-comment {display:flex; gap:8px; padding:6px; border-radius:14px; border:1px solid #e4d7d9; background:white; margin-bottom:22px}
  .new-comment:focus-within {border-color:#9b4163; box-shadow:0 0 0 3px rgba(141,35,73,.22)}
  .comment-box {min-width:0; flex:1; font:inherit; font-size:16px; border:none; background:transparent; padding-inline:10px; outline:none}
  button {min-height:44px; min-width:44px; padding:0 20px; border:0; background:#792640; color:white; border-radius:10px; font:inherit; font-size:.85rem; font-weight:600; cursor:pointer}
  button:hover:not(:disabled) {background:#5a1c32}
  button:disabled {cursor:default; background:#f4e9ec; color:#795461}
  p {font-size:.9rem; color:#6b525a; margin:10px 0}
  .field-note {margin:-14px 0 16px 12px; font-size:.74rem; color:#646c70}
  .sr-only {position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0}
  .notes {border-top:1px solid #e5ddda}
</style>
