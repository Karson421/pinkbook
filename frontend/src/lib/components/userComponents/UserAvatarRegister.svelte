<script>
  import { PUBLIC_IMAGES_URL } from "$env/static/public";
  import { onDestroy } from "svelte";
  export let avatar;
  let custom = "",
    upload,
    error = "";
  $: isCustom = typeof File !== "undefined" && avatar instanceof File;
  function choose(value) {
    if (custom) URL.revokeObjectURL(custom);
    error = "";
    custom = typeof value === "string" ? "" : URL.createObjectURL(value);
    avatar = value;
  }
  function load(event) {
    const image = event.currentTarget.files?.[0];
    if (!image) return;
    if (
      !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
        image.type,
      ) ||
      image.size > 5242880
    ) {
      error = "Use a JPEG, PNG, WebP or GIF under 5 MB.";
      event.currentTarget.value = "";
      return;
    }
    choose(image);
  }
  onDestroy(() => {
    if (custom) URL.revokeObjectURL(custom);
  });
</script>

<div class="avatar-field">
  <div class="avatar">
    <div class="preview">
      <img
        src={custom || PUBLIC_IMAGES_URL + "/" + (typeof avatar === "string" ? avatar : "avatar1.jpg")}
        alt="Selected avatar"
      />
    </div>
    <div class="options">
      <span class="label">Choose an avatar</span>
      <div class="choices">
        {#each [1, 2, 3, 4, 5] as n}
          {@const file = "avatar" + n + ".jpg"}
          <button
            type="button"
            class="preset"
            aria-label={"Avatar " + n}
            aria-pressed={avatar === file}
            on:click={() => choose(file)}
            ><img src={PUBLIC_IMAGES_URL + "/" + file} alt="" /></button
          >
        {/each}
        <button
          type="button"
          class="custom-choice"
          class:selected={isCustom}
          aria-label="Custom: upload your own photo"
          aria-pressed={isCustom}
          title="Custom: upload your own photo"
          on:click={() => upload.click()}
        >
          <span class="custom-ring" aria-hidden="true">{isCustom ? "✓" : "+"}</span>
          <span class="custom-caption">Custom</span>
        </button>
      </div>
      <small class="hint">Preset or upload your own · JPG, PNG, WebP, GIF · max 5 MB</small>
    </div>
  </div>
  <input
    type="file"
    accept="image/png,image/jpeg,image/webp,image/gif"
    hidden
    bind:this={upload}
    on:change={load}
  />
</div>
{#if error}<small class="error" role="alert">{error}</small>{/if}

<style>
  .avatar-field {
    display: grid;
    gap: 6px;
  }
  .avatar {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .preview {
    flex-shrink: 0;
    padding: 3px;
    border-radius: 50%;
    background: linear-gradient(135deg, #e8c9cf, #d8b6a8);
  }
  .preview img {
    display: block;
    width: 64px;
    height: 64px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid #fffdfa;
  }
  .options {
    display: grid;
    gap: 7px;
    min-width: 0;
  }
  .label {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: #7b666c;
  }
  .choices {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    flex-wrap: wrap;
  }
  .preset,
  .custom-choice {
    font: inherit;
    cursor: pointer;
    background: none;
    border: 0;
    padding: 2px;
    min-width: 44px;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .preset {
    border: 2px solid transparent;
    border-radius: 50%;
    transition: border-color 150ms ease, transform 150ms ease;
  }
  .preset:hover {
    transform: translateY(-1px);
  }
  .preset[aria-pressed="true"] {
    border-color: #992a55;
  }
  .preset img {
    display: block;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    object-fit: cover;
  }
  .custom-choice {
    flex-direction: column;
    gap: 2px;
    padding: 0 2px;
    color: #862951;
  }
  .custom-ring {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 1.5px dashed #c99aa7;
    background: #fff7f4;
    font-size: 18px;
    line-height: 1;
    font-weight: 500;
    transition: border-color 150ms ease, background 150ms ease;
  }
  .custom-choice:hover .custom-ring {
    border-color: #992a55;
    background: #fdeef1;
  }
  .custom-choice.selected .custom-ring {
    border: 1.5px solid #992a55;
    background: #992a55;
    color: #fff;
    font-size: 14px;
  }
  .custom-caption {
    font-size: 0.62rem;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  .hint {
    color: #6f5f64;
    font-size: 0.66rem;
    line-height: 1.35;
  }
  .error {
    color: #b23a3a;
    font-size: 0.74rem;
  }
</style>
