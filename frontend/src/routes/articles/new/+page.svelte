<script>
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { PUBLIC_API_BASE_URL } from "$env/static/public";
  import AlertWindow from "../../../lib/components/utils/alertWindow.svelte";
  import DeleteConfirmWindow from "../../../lib/components/utils/DeleteConfirmWindow.svelte";
  import { writable } from "svelte/store";
  import { displayLogin } from "../../../lib/store/userStore";
  import { logedIn } from "../../../lib/store/userStore";
  import { iconName } from "../../../lib/store/userStore";

  let title = "";
  let content = "";
  let image = null;
  let previewUrl = ""; // 新增: 用于存储预览URL
  let showWindow = false;
  let windowMessage = "";
  let showErrorWindow = false;
  let errorWindowMessage = "";
  let showDeleteImageWindow = false;
  let deleteImageMessage = "Are you sure you want to delete this image?";
  let publishing = false;

  let publishedId;
  let titleField;
  let bodyField;
  let validation = "";
  let imageField;
  // Store user information
  let user = writable(null);

  // Local draft so a refresh, tab close or sign-in never loses an unfinished story.
  const DRAFT_KEY = "pinkbook:draft:v1";
  let hydrated = false;
  let draftStatus = "";
  let saveTimer;

  function scheduleDraftSave() {
    if (!hydrated || publishedId) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        if (title.trim() || content.trim()) {
          localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, content }));
          draftStatus = "Draft saved on this device";
        } else {
          localStorage.removeItem(DRAFT_KEY);
          draftStatus = "";
        }
      } catch {
        draftStatus = "";
      }
    }, 300);
  }

  $: { title; content; scheduleDraftSave(); }

  function handleBeforeUnload(event) {
    if (!publishedId && (title.trim() || content.trim())) {
      event.preventDefault();
      event.returnValue = "";
    }
  }

  //Get current user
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
        // Store user information
        user.set(userData);
        logedIn.set(true);
        iconName.set(userData.icon);

      } else if (res.status === 401) {
        logedIn.set(false);
        displayLogin.set(true);
      }
    } catch (error) {
      errorWindowMessage = "Error fetching user.";
      showErrorWindow = true;
    }
  }

  onMount(() => {
    fetchUser();
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (!title && typeof saved.title === "string") title = saved.title;
        if (!content && typeof saved.content === "string") content = saved.content;
        if (title || content) draftStatus = "Draft restored from this device";
      }
    } catch {
      localStorage.removeItem(DRAFT_KEY);
    }
    hydrated = true;
    // 清理预览URL
    return () => {
      clearTimeout(saveTimer);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  });


  //Submit article
  async function handleSubmit() {
    if (publishing || publishedId) return;
    validation = "";
    if (!title.trim() || !content.trim()) {
      validation = !title.trim() ? "Give your story a title." : "Add some text before publishing.";
      (!title.trim() ? titleField : bodyField)?.focus();
      return;
    }
    if (!$user) {
      displayLogin.set(true);
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("content", content);
    if (image) formData.append("image", image);

    try {
      publishing = true;
      const response = await fetch(`${PUBLIC_API_BASE_URL}/articles/new`, {
        method: "POST",
        body: formData,
        credentials: "include"
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not publish this article.");
      }
      publishedId = (await response.json()).id;
      clearTimeout(saveTimer);
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
      draftStatus = "";
      windowMessage = "Your story is published. Open it to see how it looks.";
      showWindow = true;
    } catch (error) {
      errorWindowMessage = error instanceof Error ? error.message : "Could not publish this article.";
      showErrorWindow = true;
    } finally {
      publishing = false;
    }
  }

  function handleConfirm() {
    showWindow = false;
    goto(publishedId ? `/articles/${publishedId}` : "/myArticles");
  }

  function handleErrorSubmit() {
    showErrorWindow = false;
  }

  function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
      if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
        errorWindowMessage = "Choose a JPEG, PNG, WebP or GIF.";
        showErrorWindow = true;
        e.target.value = "";
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        errorWindowMessage = "Choose an image smaller than 5 MB.";
        showErrorWindow = true;
        e.target.value = "";
        return;
      }
      // 清理已存在的预览URL
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      image = file;
      previewUrl = URL.createObjectURL(file);
    }
  }

  function clearImageSelection() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    image = null;
    previewUrl = "";
    imageField.value = "";
    showDeleteImageWindow = false;
  }

  function confirmDeleteImage() {
    showDeleteImageWindow = true;
  }

  function cancelDeleteImage() {
    showDeleteImageWindow = false;
  }

  function handleDeleteImage() {
    clearImageSelection();
    showDeleteImageWindow = false;
  }
</script>

<svelte:window on:beforeunload={handleBeforeUnload} />
<svelte:head><title>Write a story · Pinkbook Journal</title></svelte:head>

{#if $logedIn}
  <div class="article-form">
    <div class="form-heading">
      <p class="eyebrow">PINKBOOK JOURNAL <span>·</span> NEW STORY</p>
      <h1>Put a thought into words.</h1>
      <p>Share a small discovery, a useful idea, or something you have been thinking about.</p>
    </div>

    <!-- Article Title -->
    <label for="title">Story title</label>
    <input type="text" id="title" bind:this={titleField} bind:value={title} on:input={() => validation = ""} maxlength="120" placeholder="Name your story" required />
    <span class="field-note">{title.length}/120 characters</span>

    <!-- Local editor, with no external API key or service required. -->
    <label for="content">Your story</label>
    <textarea
      id="content"
      bind:this={bodyField}
      on:input={() => validation = ""}
      class="article-content"
      bind:value={content}
      placeholder="Start with the detail that stayed with you…"
      rows="12"
      maxlength="10000"
      required
    ></textarea>
    <span class="field-note">{content.length.toLocaleString("en-NZ")}/10,000 characters</span>

    <div class="file-input-container">
      <label for="image" class="file-input-label">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <span>{image ? "Choose a different cover image" : "Add a cover · JPEG, PNG, WebP or GIF up to 5 MB"}</span>
      </label>
      <input
        type="file"
        id="image"
        accept="image/jpeg,image/png,image/webp,image/gif" bind:this={imageField}
        on:change={handleFileSelect}
        class="hidden-input"
      />

      <!-- Preview Section -->
      {#if previewUrl}
        <div class="preview-container">
          <div class="preview-header">
            <h3>Cover preview</h3>
            <button class="delete-image-button" on:click={confirmDeleteImage}> Remove </button>
          </div>
          <div class="image-preview">
            <img src={previewUrl} alt="Preview" />
          </div>
        </div>
      {/if}
    </div>
    {#if validation}<p role="alert">{validation}</p>{/if}
    {#if draftStatus}<p class="field-note" role="status">{draftStatus}</p>{/if}
    <button class="publish-button" on:click={handleSubmit} disabled={publishing || !!publishedId}>
      {publishing ? "Publishing…" : "Publish story"}
    </button>
  </div>
{:else}
    <div class="login-prompt">
      <p class="eyebrow">PINKBOOK JOURNAL</p>
      <h1>Join the conversation.</h1>
      <p>Sign in to share a story with the community.</p>
      <button class="publish-button" on:click={() => displayLogin.set(true)}>Sign in to write</button>
    </div>
{/if}

{#if showWindow}
  <AlertWindow message={windowMessage} on:confirm={handleConfirm} />
{/if}

{#if showErrorWindow}
  <AlertWindow message={errorWindowMessage} on:confirm={handleErrorSubmit} />
{/if}

{#if showDeleteImageWindow}
  <DeleteConfirmWindow
    message={deleteImageMessage}
    on:confirm={handleDeleteImage}
    on:cancel={cancelDeleteImage}
  />
{/if}



<style>
  .article-form [role="alert"] {color:#8b244b;font-weight:600;margin:0}
  .file-input-container:focus-within .file-input-label {outline:3px solid #ab4268;outline-offset:3px}
  .article-form {
    max-width: 820px;
    margin: 42px auto 72px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: white;
    padding: clamp(24px, 5vw, 54px);
    border: 1px solid #e9e5dd;
    border-radius: 6px;
    box-shadow: 0 12px 34px rgba(52, 44, 34, 0.05);
    position: relative;
    z-index: 20;
  }

  :global(body) { background: #f8f7f4; }

  .form-heading { margin-bottom: 6px; }
  .form-heading .eyebrow, .login-prompt .eyebrow { margin: 0 0 12px; color: #6b564a; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; text-align: left; }
  .form-heading .eyebrow span { color: #d18a75; padding: 0 6px; }
  .form-heading h1, .login-prompt h1 { margin: 0 0 12px; color: #202b34; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2rem, 5vw, 3.2rem); font-weight: 400; letter-spacing: -0.045em; line-height: 1.08; }
  .form-heading > p:last-child, .login-prompt > p:not(.eyebrow) { max-width: 540px; margin: 0; padding: 0; background: transparent; box-shadow: none; color: #687378; font-size: 0.92rem; line-height: 1.65; text-align: left; }

  label {
    margin-top: 15px;
    color: #35454b;
    font-size: 0.83rem;
    font-weight: 700;
  }

  input[type="text"] {
    box-sizing: border-box;
    padding: 14px 15px;
    border: 1px solid #dedbd4;
    border-radius: 4px;
    font: inherit;
    font-size: 0.94rem;
    width: 100%;
    transition: all 0.2s ease;
  }

  input[type="text"]:focus {
    outline: none;
    border-color: #ba7963;
    box-shadow: 0 0 0 3px rgba(186, 121, 99, 0.12);
  }

  .field-note { color: #646c70; font-size: 0.72rem; }

  .article-content {
    width: 100%;
    box-sizing: border-box;
    min-height: 13rem; height:clamp(220px,34vh,410px);
    padding: 16px;
    border: 1px solid #dedbd4;
    border-radius: 4px;
    font: inherit;
    line-height: 1.6;
    resize: vertical;
    color: #35454b;
  }

  .article-content:focus {
    outline: none;
    border-color: #ba7963;
    box-shadow: 0 0 0 3px rgba(186, 121, 99, 0.12);
  }

  input[type="file"] {
    padding: 10px;
    border: 2px dashed #ddd;
    border-radius: 20px;
    font-size: 0.9rem;
    width: 100%;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  input[type="file"]:hover {
    border-color: pink;
    background: rgba(255, 192, 203, 0.05);
  }

  button {
    background: #792640;
    color: white;
    padding: 12px 24px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 1rem;
    margin-top: 1rem;
    transition: all 0.2s ease;
    box-shadow: 0 5px 14px rgba(31, 47, 54, 0.13);
  }

  button:hover {
    background: #561832;
    box-shadow: 0 8px 18px rgba(31, 47, 54, 0.18);
  }

  button:active {
    transform: translateY(1px);
  }

  .publish-button { border-radius:24px; min-height:46px; align-self: flex-start; min-width: 174px; margin-top: 18px; font-size: 0.88rem; font-weight: 650; }
  .publish-button:disabled { opacity: 0.68; cursor: wait; }

  .delete-image-button {
    background: #a85646;
    color: white;
    padding: 8px 16px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 1rem;
    transition: all 0.2s ease;
    justify-content: center;
    align-items: center;
    margin: 0;
  }

  .login-prompt { max-width: 640px; margin: 72px auto; padding: clamp(24px, 5vw, 48px); border: 1px solid #e9e5dd; background: #fff; }

  @media (max-width: 768px) {
    .article-form {
      margin: 24px 14px 52px;
      padding: 26px 20px;
    }

    button {
      padding: 10px 20px;
    }
  }

  .file-input-container {
    position: relative;
    margin-top: 1rem;
  }

  .file-input-label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 52px;
    padding: 18px;
    background: #faf8f4;
    border: 1px dashed #d8cfc4;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .file-input-label:hover {
    background: #f7f1e9;
    border-color: #ba7963;
  }

  .file-input-label span {
    color: #52636a;
    font-size: 0.84rem;
  }

  input[type="file"] {
    position: absolute;
    width: 0.1px;
    height: 0.1px;
    opacity: 0;
    overflow: hidden;
    z-index: -1;
  }

  .preview-container {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #e9e5dd;
    background: #faf8f4;
    border-radius: 4px;
  }

  .preview-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.8rem;
  }

  #title {
    width: 100%;
  }

  .preview-header h3 {
    font-size: 0.9rem;
    color: #52636a;
    margin: 0;
  }

  .image-preview {
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .image-preview img {
    max-width: 100%;
    max-height: 300px;
    border-radius: 8px;
    object-fit: contain;
  }

  @media (max-width: 768px) {
    .preview-container {
      padding: 0.8rem;
    }

    .preview-header {
      margin-bottom: 0.6rem;
    }

    .image-preview img {
      max-height: 200px;
    }
  }

  @media (max-width: 600px) {
    .article-form { margin: 22px 14px 60px; padding: 24px 19px; }
    .article-content { min-height: 17rem; }
    .publish-button { width: 100%; }
  }
</style>
