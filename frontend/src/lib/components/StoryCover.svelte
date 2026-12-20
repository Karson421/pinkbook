<script>
  import { PUBLIC_IMAGES_URL } from "$env/static/public";

  // Only bundled stories have generated variants. Uploads keep their original URL.
  const covers = import.meta.glob("../covers/*.webp", { eager: true, import: "default", query: "?url" });
  export let article = {};
  export let category = "Journal";
  export let variant = "card";

  let failed = false;
  let lastImage;

  $: image = article?.image_path || article?.image_url || "";
  $: if (image !== lastImage) { lastImage = image; failed = false; }
  $: file = image.split("/").pop();
  $: imageUrl = image ? `${PUBLIC_IMAGES_URL}/${file}` : "";
  $: base = file.endsWith(".jpg") ? file.slice(0, -4) : "";
  $: small = covers[`../covers/${base}-720.webp`];
  $: large = covers[`../covers/${base}-1280.webp`];
  $: candidates = small && large ? `${small} 720w, ${large} 1280w` : undefined;
  $: showImage = !!imageUrl && !failed;

  $: title = (article?.title || "Untitled").trim();
  $: initial = title ? title.charAt(0).toUpperCase() : "P";
  $: issue = String((Array.from(title).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 89) + 10).padStart(2, "0");
  $: palette = Array.from(title + category).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;
</script>

{#if showImage}
  <img
    class="cover-img"
    src={imageUrl}
    srcset={candidates}
    sizes={candidates ? (variant === "card" ? "(max-width: 640px) calc(100vw - 48px), 360px" : "(max-width: 800px) 100vw, 760px") : undefined}
    alt=""
    loading={variant === "featured" ? undefined : "lazy"}
    decoding="async"
    fetchpriority={variant === "featured" ? "high" : undefined}
    on:error={() => (failed = true)}
  />
{:else}
  <div class="editorial-cover {variant} palette-{palette}" aria-hidden="true">
    <span class="ec-top">
      <span class="ec-brand">Pinkbook Journal</span>
      <span class="ec-cat">{category}</span>
    </span>
    <span class="ec-orbit"></span>
    <span class="ec-mark">{initial}</span>
    <span class="ec-bottom">
      <span class="ec-rule"></span>
      <span class="ec-issue">No. {issue}</span>
    </span>
  </div>
{/if}

<style>
  .cover-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 400ms ease;
  }

  .editorial-cover {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    width: 100%;
    height: 100%;
    min-height: 220px;
    box-sizing: border-box;
    padding: clamp(16px, 6%, 28px);
    overflow: hidden;
    color: var(--ec-ink);
    background:
      radial-gradient(circle at 84% 16%, rgba(255, 255, 255, 0.55), transparent 40%),
      radial-gradient(circle at 10% 90%, rgba(255, 255, 255, 0.28), transparent 48%),
      linear-gradient(140deg, var(--ec-a), var(--ec-b));
  }

  .editorial-cover::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(58, 45, 34, 0.1) 0.7px, transparent 0.7px);
    background-size: 7px 7px;
    opacity: 0.38;
    pointer-events: none;
  }

  .editorial-cover::after {
    content: "";
    position: absolute;
    inset: 9px;
    border: 1px solid rgba(255, 255, 255, 0.42);
    border-radius: 2px;
    pointer-events: none;
  }

  .palette-0 { --ec-a: #efe6da; --ec-b: #d6c2b1; --ec-ink: #5b4132; }
  .palette-1 { --ec-a: #e6ece3; --ec-b: #c3d3c5; --ec-ink: #2f4a3b; }
  .palette-2 { --ec-a: #ebe8f2; --ec-b: #cdc6e0; --ec-ink: #403659; }
  .palette-3 { --ec-a: #f4e7e1; --ec-b: #e0c2b7; --ec-ink: #6a3c32; }
  .palette-4 { --ec-a: #e5ebf1; --ec-b: #c1d1df; --ec-ink: #2c4256; }

  .ec-top {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 0.56rem;
    font-weight: 700;
    letter-spacing: 0.17em;
    text-transform: uppercase;
  }

  .ec-brand {
    opacity: 0.72;
    white-space: nowrap;
  }

  .ec-cat {
    padding: 4px 9px;
    border: 1px solid rgba(255, 255, 255, 0.6);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.42);
    letter-spacing: 0.11em;
    white-space: nowrap;
  }

  .ec-orbit {
    position: absolute;
    top: 50%;
    right: -18%;
    width: 58%;
    aspect-ratio: 1;
    transform: translateY(-50%);
    border: 1px solid rgba(255, 255, 255, 0.55);
    border-radius: 50%;
    box-shadow:
      0 0 0 20px rgba(255, 255, 255, 0.13),
      0 0 0 44px rgba(255, 255, 255, 0.07);
    pointer-events: none;
  }

  .ec-mark {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 1;
    transform: translate(-54%, -54%);
    font-family: Georgia, "Times New Roman", serif;
    font-style: italic;
    font-weight: 400;
    line-height: 1;
    color: var(--ec-ink);
    opacity: 0.82;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.45);
    user-select: none;
  }

  .editorial-cover.card .ec-mark { font-size: clamp(4.6rem, 8vw, 6.8rem); }
  .editorial-cover.featured .ec-mark { font-size: clamp(6.5rem, 11vw, 10rem); }
  .editorial-cover.cover .ec-mark { font-size: clamp(5.5rem, 10vw, 9rem); }

  .ec-bottom {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 0.56rem;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    opacity: 0.7;
  }

  .ec-rule {
    flex: 1;
    height: 1px;
    background: currentColor;
    opacity: 0.55;
  }

  .ec-issue {
    white-space: nowrap;
  }
</style>
