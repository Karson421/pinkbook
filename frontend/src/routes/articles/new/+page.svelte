<script>
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { PUBLIC_API_BASE_URL, PUBLIC_IMAGES_URL } from "$env/static/public";
  import AlertWindow from "../../../lib/components/utils/alertWindow.svelte";
  import DeleteConfirmWindow from "../../../lib/components/utils/DeleteConfirmWindow.svelte";
  import { htmlToPlainText } from "$lib/utils/story";
  import { writable } from "svelte/store";
  import { displayLogin } from "../../../lib/store/userStore";
  import { logedIn } from "../../../lib/store/userStore";
  import { iconName } from "../../../lib/store/userStore";

  const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

  let title = "";
  let content = "";
  let image = null;
  let previewUrl = ""; // Object URL for a newly selected cover image
  let existingImageUrl = ""; // Cover already stored on the story (edit mode)
  let imageError = "";
  let imageName = "";
  let imageSize = "";
  let dragging = false;
  let dragDepth = 0;
  let showWindow = false;
  let windowMessage = "";
  let showErrorWindow = false;
  let errorWindowMessage = "";
  let showDeleteImageWindow = false;
  let deleteImageMessage = "Remove this cover image from your story?";
  let publishing = false;
  let authChecked = false;

  // Edit mode: /articles/new?edit=<id>
  let editing = false;
  let editId = null;
  let editLoading = false;
  let editError = "";
  let originalTitle = "";
  let originalContent = "";
  let loadToken = 0;
  let mounted = false;
  let lastEditParam;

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
    if (editing || !hydrated || publishedId) return;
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

  $: if (!editing) { title; content; scheduleDraftSave(); }

  function handleBeforeUnload(event) {
    const dirty = editing
      ? !editLoading && !publishedId && (title !== originalTitle || content !== originalContent || !!image)
      : !publishedId && (title.trim() || content.trim());
    if (dirty) {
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
        return userData;
      } else if (res.status === 401) {
        logedIn.set(false);
        displayLogin.set(true);
      }
    } catch (error) {
      errorWindowMessage = "Error fetching user.";
      showErrorWindow = true;
    } finally {
      authChecked = true;
    }
    return null;
  }

  function resetEditor() {
    clearTimeout(saveTimer);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    image = null;
    imageError = "";
    imageName = "";
    imageSize = "";
    dragging = false;
    dragDepth = 0;
    validation = "";
    draftStatus = "";
    existingImageUrl = "";
    originalTitle = "";
    originalContent = "";
    publishedId = undefined;
    showWindow = false;
    showErrorWindow = false;
    showDeleteImageWindow = false;
    if (imageField) imageField.value = "";
  }

  function restoreDraft() {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (typeof saved.title === "string") title = saved.title;
        if (typeof saved.content === "string") content = saved.content;
        if (title || content) draftStatus = "Draft restored from this device";
      }
    } catch {
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
    }
    hydrated = true;
  }

  async function loadMode(param) {
    const token = ++loadToken;
    resetEditor();
    editing = !!param;
    editId = param || null;
    editError = "";
    editLoading = false;
    title = "";
    content = "";
    hydrated = false;

    if (!param) {
      restoreDraft();
      void fetchUser();
      return;
    }

    editLoading = true;
    try {
      const [article, currentUser] = await Promise.all([
        fetch(`${PUBLIC_API_BASE_URL}/articles/${encodeURIComponent(param)}`, { credentials: "include" })
          .then(async (response) => {
            if (response.status === 404) return null;
            if (!response.ok) throw new Error("Could not load this story. Please try again.");
            return response.json();
          }),
        fetchUser()
      ]);
      if (token !== loadToken) return;
      if (!article) {
        editError = "This story couldn’t be found. It may have been removed.";
        return;
      }
      if (currentUser && article.user_id !== currentUser.id) {
        editError = "You can only edit stories that you wrote.";
        return;
      }
      if (currentUser) {
        title = article.title || "";
        content = htmlToPlainText(article.content || "");
        originalTitle = title;
        originalContent = content;
        if (article.image_path) {
          existingImageUrl = `${PUBLIC_IMAGES_URL}/${String(article.image_path).split("/").pop()}`;
        }
        hydrated = true;
      }
    } catch (error) {
      if (token !== loadToken) return;
      editError = error instanceof Error ? error.message : "Could not load this story.";
    } finally {
      if (token === loadToken) editLoading = false;
    }
  }

  $: editParam = $page.url.searchParams.get("edit") || null;
  $: if (mounted && editParam !== lastEditParam) {
    lastEditParam = editParam;
    void loadMode(editParam);
  }

  function isFileDrag(event) {
    return Array.from(event.dataTransfer?.types || []).includes("Files");
  }

  function handleWindowDragOver(event) {
    if (isFileDrag(event)) event.preventDefault();
  }

  function handleWindowDrop(event) {
    if (isFileDrag(event)) event.preventDefault();
    dragging = false;
    dragDepth = 0;
  }

  function handlePaste(event) {
    if (!$logedIn || editLoading || editError || publishedId || showWindow || showErrorWindow) return;
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          selectFile(file);
          return;
        }
      }
    }
  }

  onMount(() => {
    mounted = true;
    lastEditParam = editParam;
    void loadMode(editParam);
    // 清理预览URL
    return () => {
      loadToken += 1;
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

    const endpoint = editing
      ? `${PUBLIC_API_BASE_URL}/articles/${encodeURIComponent(editId)}/edit`
      : `${PUBLIC_API_BASE_URL}/articles/new`;

    try {
      publishing = true;
      const response = await fetch(endpoint, {
        method: editing ? "PUT" : "POST",
        body: formData,
        credentials: "include"
      });
      if (response.status === 401) {
        logedIn.set(false);
        displayLogin.set(true);
        return;
      }
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || (editing ? "Could not save this story." : "Could not publish this article."));
      }
      const saved = await response.json().catch(() => ({}));
      if (editing) {
        publishedId = editId;
        originalTitle = title;
        originalContent = content;
        windowMessage = "Your changes are saved. Open the story to see how it looks.";
      } else {
        publishedId = saved.id;
        clearTimeout(saveTimer);
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
        draftStatus = "";
        windowMessage = "Your story is published. Open it to see how it looks.";
      }
      showWindow = true;
    } catch (error) {
      errorWindowMessage = error instanceof Error ? error.message : (editing ? "Could not save this story." : "Could not publish this article.");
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

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function selectFile(file) {
    if (!file) return;
    imageError = "";
    if (!IMAGE_TYPES.includes(file.type)) {
      imageError = "Choose a JPEG, PNG, WebP or GIF.";
      if (imageField) imageField.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      imageError = "Choose an image smaller than 5 MB.";
      if (imageField) imageField.value = "";
      return;
    }
    // 清理已存在的预览URL
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    image = file;
    previewUrl = URL.createObjectURL(file);
    imageName = file.name || "Pasted image";
    imageSize = formatBytes(file.size);
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (file) {
      selectFile(file);
    } else {
      // Cancelled or cleared: keep any existing preview selection.
      if (!image && imageField) imageField.value = "";
    }
  }

  function handleDragEnter(event) {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth += 1;
    dragging = true;
  }

  function handleDragOver(event) {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    dragging = true;
  }

  function handleDragLeave(event) {
    if (!isFileDrag(event) && !dragging) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dragging = false;
  }

  function handleDrop(event) {
    event.preventDefault();
    dragDepth = 0;
    dragging = false;
    const files = event.dataTransfer?.files;
    if (!files || !files.length) return;
    selectFile(files[0]);
  }

  function clearImageSelection() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    image = null;
    previewUrl = "";
    imageName = "";
    imageSize = "";
    imageError = "";
    if (imageField) imageField.value = "";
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

<svelte:window
  on:beforeunload={handleBeforeUnload}
  on:dragover={handleWindowDragOver}
  on:drop={handleWindowDrop}
  on:paste={handlePaste}
/>
<svelte:head><title>{editing ? "Edit story" : "Write a story"} · Pinkbook Journal</title></svelte:head>

{#if $logedIn}
  <div class="article-form">
    {#if editing && editLoading}
      <div class="mode-message" role="status">
        <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> EDIT STORY</p>
        <h1>Loading your story…</h1>
        <p>Fetching the title, text and cover image.</p>
      </div>
    {:else if editing && editError}
      <div class="mode-message">
        <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> EDIT STORY</p>
        <h1>We couldn’t open that story.</h1>
        <p role="alert">{editError}</p>
        <a class="back-button" href="/myArticles">Back to my stories</a>
      </div>
    {:else}
      <div class="form-heading">
        <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> {editing ? "EDIT STORY" : "NEW STORY"}</p>
        <h1>{editing ? "Refine your story." : "Put a thought into words."}</h1>
        <p>{editing ? "Update the title, text or cover image, then save your changes." : "Share a small discovery, a useful idea, or something you have been thinking about."}</p>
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

      <div
        class="file-input-container"
        class:dragging
        role="group"
        aria-label="Cover image"
        on:dragenter={handleDragEnter}
        on:dragover={handleDragOver}
        on:dragleave={handleDragLeave}
        on:drop={handleDrop}
      >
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
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span class="file-input-text">
            {#if dragging}
              Drop to use this image as the cover
            {:else if image}
              Choose a different cover image
            {:else if existingImageUrl}
              Choose a new cover image to replace the current one
            {:else}
              Add a cover · JPEG, PNG, WebP or GIF up to 5 MB
            {/if}
          </span>
          <span class="file-input-hint" id="cover-hint">Click, drag and drop, or paste an image</span>
          <input
            type="file"
            id="image"
            accept="image/jpeg,image/png,image/webp,image/gif"
            bind:this={imageField}
            on:change={handleFileSelect}
            class="file-input"
            aria-describedby="cover-hint"
          />
        </label>
        {#if imageError}<p class="image-error" role="alert">{imageError}</p>{/if}

        <!-- Preview Section -->
        {#if previewUrl}
          <div class="preview-container">
            <div class="preview-header">
              <div>
                <h3>Cover preview</h3>
                {#if imageName}<span class="file-meta">{imageName} · {imageSize}</span>{/if}
              </div>
              <button type="button" class="delete-image-button" on:click={confirmDeleteImage}>Remove</button>
            </div>
            <div class="image-preview">
              <img src={previewUrl} alt="Selected cover preview" />
            </div>
          </div>
        {:else if existingImageUrl}
          <div class="preview-container">
            <div class="preview-header">
              <div>
                <h3>Current cover</h3>
                <span class="file-meta">Choose a new image above to replace it.</span>
              </div>
            </div>
            <div class="image-preview">
              <img src={existingImageUrl} alt="Current cover" />
            </div>
          </div>
        {/if}
      </div>
      {#if validation}<p class="validation" role="alert">{validation}</p>{/if}
      {#if draftStatus}<p class="field-note" role="status">{draftStatus}</p>{/if}
      <div class="form-actions">
        <button type="button" class="publish-button" on:click={handleSubmit} disabled={publishing || !!publishedId}>
          {publishing ? (editing ? "Saving…" : "Publishing…") : (editing ? "Save changes" : "Publish story")}
        </button>
        {#if editing}<a class="cancel-link" href={`/articles/${editId}`}>Cancel</a>{/if}
      </div>
    {/if}
  </div>
{:else if !authChecked}
  <div class="login-prompt" role="status">
    <p class="eyebrow">PINKBOOK JOURNAL</p>
    <p>Checking your session…</p>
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
  .validation { color:#8b244b; font-weight:600; margin:0; }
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

  .form-heading, .mode-message { margin-bottom: 6px; }
  .form-heading .eyebrow, .login-prompt .eyebrow, .mode-message .eyebrow { margin: 0 0 12px; color: #6b564a; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; text-align: left; }
  .form-heading .eyebrow span, .mode-message .eyebrow span { color: #d18a75; padding: 0 6px; }
  .form-heading h1, .login-prompt h1, .mode-message h1 { margin: 0 0 12px; color: #202b34; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2rem, 5vw, 3.2rem); font-weight: 400; letter-spacing: -0.045em; line-height: 1.08; }
  .form-heading > p:last-child, .login-prompt > p:not(.eyebrow), .mode-message > p:not(.eyebrow) { max-width: 540px; margin: 0; padding: 0; background: transparent; box-shadow: none; color: #687378; font-size: 0.92rem; line-height: 1.65; text-align: left; }

  .back-button { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; margin-top: 18px; padding: 0 24px; border-radius: 24px; background: #792640; color: white; font-size: 0.88rem; font-weight: 650; text-decoration: none; }
  .back-button:hover { background: #561832; }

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
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  input[type="text"]:focus, .article-content:focus {
    outline: 3px solid #ab4268;
    outline-offset: 2px;
    border-color: #ab4268;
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
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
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

  .publish-button { border-radius:24px; min-height:46px; align-self: flex-start; min-width: 174px; margin-top: 0; font-size: 0.88rem; font-weight: 650; }
  .publish-button:disabled { opacity: 0.68; cursor: wait; }
  .publish-button:active:not(:disabled) { transform: translateY(1px); }

  .delete-image-button {
    background: #a85646;
    color: white;
    padding: 0 16px;
    min-height: 44px;
    border: none;
    border-radius: 24px;
    cursor: pointer;
    font-size: 0.82rem;
    font-weight: 600;
    transition: background-color 0.2s ease;
    box-shadow: none;
    margin: 0;
    white-space: nowrap;
  }
  .delete-image-button:hover { background: #8c4436; box-shadow: none; }

  .login-prompt { max-width: 640px; margin: 72px auto; padding: clamp(24px, 5vw, 48px); border: 1px solid #e9e5dd; background: #fff; }

  .file-input-container {
    position: relative;
    margin-top: 1rem;
  }

  .file-input-label {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 104px;
    margin-top: 0;
    padding: 18px 16px;
    background: #faf8f4;
    border: 1.5px dashed #cfc3b5;
    border-radius: 6px;
    cursor: pointer;
    text-align: center;
    transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  }

  .file-input-label:hover {
    background: #f7f1e9;
    border-color: #ba7963;
  }

  .file-input-label svg { color: #8a5a4b; flex: none; }

  .file-input-container.dragging .file-input-label {
    background: #fdf1f5;
    border-color: #ab4268;
    border-style: solid;
    box-shadow: 0 0 0 3px rgba(171, 66, 104, 0.16);
  }

  .file-input-container:focus-within .file-input-label { outline: 3px solid #ab4268; outline-offset: 3px; }

  .file-input-text { color: #35454b; font-size: 0.88rem; font-weight: 600; line-height: 1.4; }
  .file-input-hint { color: #646c70; font-size: 0.76rem; }

  .file-input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: pointer;
    font-size: 0;
  }
  .file-input:focus-visible { outline: none; }

  .image-error { margin: 8px 2px 0; color: #8b244b; font-size: 0.8rem; font-weight: 600; }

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
    gap: 12px;
    margin-bottom: 0.8rem;
  }

  .preview-header > div { display: flex; flex-direction: column; gap: 3px; min-width: 0; }

  #title {
    width: 100%;
  }

  .preview-header h3 {
    font-size: 0.9rem;
    color: #35454b;
    margin: 0;
  }

  .file-meta { color: #646c70; font-size: 0.74rem; overflow-wrap: anywhere; }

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

  .form-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-top: 18px; }
  .cancel-link { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 12px; border-radius: 8px; color: #6b4a55; font-size: 0.88rem; font-weight: 600; text-decoration: none; }
  .cancel-link:hover { color: #792640; text-decoration: underline; }

  @media (max-width: 768px) {
    .article-form {
      margin: 24px 14px 52px;
      padding: 26px 20px;
    }

    button {
      padding: 10px 20px;
    }

    .delete-image-button { padding: 0 16px; }
    .publish-button { padding: 0 22px; }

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
    .form-actions { gap: 6px; }
    .cancel-link { width: 100%; }
  }
</style>
