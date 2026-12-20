<script>
  import { page } from "$app/stores";
  $: status = $page.status;
  $: notFound = status === 404;
  $: detail = $page.error?.message || "Please try again in a moment.";
</script>

<svelte:head>
  <title>{notFound ? "Page not found" : "Something went wrong"} — Pinkbook Journal</title>
</svelte:head>

<main class="error-shell">
  <section class="not-found">
    <p class="eyebrow">PINKBOOK JOURNAL <span aria-hidden="true">·</span> {notFound ? "PAGE NOT FOUND" : "ERROR"}</p>
    <h1>{notFound ? "This page has wandered off." : "Something went wrong."}</h1>
    <p>{notFound ? "The page you were looking for may have moved, or the link may be out of date." : detail}</p>
    <div class="actions">
      <a class="primary-link" href="/">Return to the journal</a>
      <button type="button" class="secondary-link" on:click={() => history.back()}>Go back</button>
    </div>
  </section>
</main>

<style>
  .error-shell { padding: 32px; }
  .not-found { max-width: 620px; margin: 96px auto; padding: 52px 28px; border: 1px solid #e9e5dd; background: #fff; text-align: center; }
  .eyebrow { margin: 0 0 14px; color: #6b564a; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; }
  .eyebrow span { padding: 0 6px; color: #b06853; }
  h1 { margin: 0 auto 16px; color: #202b34; font-family: Georgia, "Times New Roman", serif; font-size: clamp(2rem, 5vw, 2.7rem); font-weight: 400; letter-spacing: -0.035em; line-height: 1.1; }
  p:not(.eyebrow) { margin: 0 auto 24px; max-width: 430px; color: #5f6b6e; font-size: 0.94rem; line-height: 1.6; }
  .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
  .primary-link, .secondary-link { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border-radius: 24px; font: inherit; font-size: 0.88rem; font-weight: 600; text-decoration: none; cursor: pointer; }
  .primary-link { background: #792640; color: #fff; }
  .primary-link:hover { background: #561832; }
  .secondary-link { border: 1px solid #e0d6cc; background: #fff; color: #4b3a41; }
  .secondary-link:hover { background: #f6f1ea; }
  @media (max-width: 600px) {
    .error-shell { padding: 16px; }
    .not-found { margin: 48px auto; padding: 36px 20px; }
  }
</style>
