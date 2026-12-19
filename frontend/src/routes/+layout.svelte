<script>
  import "$lib/css/app.css";
  import { onMount } from "svelte";
  let glow;
  onMount(() => {
    const media = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!media.matches || !glow) return;
    let frame = 0;
    let x = 0, y = 0;
    function move(event) {
      x = event.clientX; y = event.clientY;
      if (!frame) frame = requestAnimationFrame(() => {
        glow.style.setProperty("--glow-x", `${x}px`);
        glow.style.setProperty("--glow-y", `${y}px`);
        glow.classList.add("visible");
        frame = 0;
      });
    }
    function leave() { glow.classList.remove("visible"); }
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => { window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave); if (frame) cancelAnimationFrame(frame); };
  });
  import UserControl from "$lib/components/userComponents/UserControl.svelte";
  import AddButton from "$lib/components/AddButton.svelte";
  import { page } from "$app/stores";
  import UserLogin from "../lib/components/userComponents/UserLogin.svelte";
  import UserEdit from "../lib/components/userComponents/UserEdit.svelte";
  import UserSecurity from "../lib/components/userComponents/UserSecurity.svelte";
  import AlertWindow from "../lib/components/utils/alertWindow.svelte";
  import { logedIn } from "../lib/store/userStore";
  import { displayLogin } from "../lib/store/userStore";
  import { displayLogoutSuccess } from "../lib/store/userStore";
  import { displayEdit } from "../lib/store/userStore";
  import { displaySecurity } from "../lib/store/userStore";
  import { displayEditSuccessAlert } from "../lib/store/userStore";
  import { displayChangePwdAlert } from "../lib/store/userStore";
  import { deleteUserSuccess } from "../lib/store/userStore";
  import { goto } from "$app/navigation";

  $: path = $page.url.pathname;
  $: isEditPage = path.includes('edit');
  $: isArticleDetail = /^\/articles\/[^/]+$/.test(path);
  onMount(() => {
    let timeout;
    const unsubscribe=displayLogoutSuccess.subscribe(value=>{
      clearTimeout(timeout);
      if(value) timeout=setTimeout(()=>displayLogoutSuccess.set(false),2400);
    });
    return ()=>{clearTimeout(timeout);unsubscribe()};
  });
</script>

<div class="pointer-glow" bind:this={glow} aria-hidden="true"></div>
<div class="page">
  <div class="page-container">
    <div class="header">
      <nav>
        <a href="/" class="brand" aria-label="Pinkbook Journal home">
          <span class="brand-name">pinkbook</span>
          <span class="brand-caption">JOURNAL</span>
        </a>
        <span class="nav-links">
          <a href="/" class:active={path === "/"} class="nav-option">Explore</a>
          <a href="/articles/new" class:active={path === "/articles/new"} class="nav-option">New</a>
        </span>

        <span class="search-container-nav">
          <slot name="search" />
        </span>

        <span class="user-control nav-links">
          <a href="/myArticles" class:active={path === "/myArticles"} class="nav-option">ME</a>

          <UserControl />
        </span>
      </nav>
    </div>

    <div class="content">
      <slot />
    </div>
  </div>

  {#if !isEditPage && !isArticleDetail && path !== "/myArticles"}
    <div class="add-button-container">
      <AddButton />
    </div>
  {/if}

  {#if !$logedIn}
    {#if $displayLogin}
      <UserLogin />
    {/if}
  {/if}

  {#if $displayEdit}
    <UserEdit />
  {/if}

  {#if $displaySecurity}
    <UserSecurity />
  {/if}

  {#if $displayEditSuccessAlert}
    <AlertWindow
      message="User Information Updated"
      on:confirm={() => displayEditSuccessAlert.set(false)}
    />
  {/if}

  {#if $displayLogoutSuccess}
    <div role="status" class="signout-toast">You’ve signed out.</div>
  {/if}

  {#if $displayChangePwdAlert}
    <AlertWindow message="Password changed" on:confirm={() => displayChangePwdAlert.set(false)} />
  {/if}

  {#if $deleteUserSuccess}
    <AlertWindow
      message="User deleted"
      on:confirm={() => {
        displayEdit.set(false);
        displaySecurity.set(false);
        logedIn.set(false);
        deleteUserSuccess.set(false);
        goto("/");
      }}
    />
  {/if}
</div>

<style>
  .signout-toast {position:fixed;z-index:80;bottom:24px;left:50%;transform:translateX(-50%);background:#33252b;color:white;padding:14px 22px;border-radius:28px;white-space:nowrap;pointer-events:none}

  .pointer-glow { position: fixed; inset: 0; z-index: 30; pointer-events: none; opacity: 0; background: radial-gradient(380px circle at var(--glow-x, -500px) var(--glow-y, -500px), rgba(209, 155, 122, .075), transparent 70%); transition: opacity .4s ease; }
  .pointer-glow.visible { opacity: 1; }
  @media (prefers-reduced-motion: reduce), (hover: none) { .pointer-glow { display: none; } }

  :global(body) {
    scrollbar-width: none; /* Firefox */
    -ms-overflow-style: none; /* IE and Edge */
  }

  :global(body::-webkit-scrollbar) {
    display: none; /* Chrome, Safari, Opera */
  }
  .page-container {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background: #f8f7f4;
  }

  .header {
    background: rgba(248, 247, 244, 0.94);
    border-bottom: 1px solid #e9e4dc;
    padding: 0.7rem 2rem;
    position: sticky;
    top: 0;
    z-index: 30;
    backdrop-filter: blur(14px);
  }

  nav {
    max-width: 1280px;
    margin: 0 auto;
    display: flex;
    gap: 30px;
    align-items: center;
    z-index: 20;
  }

  .brand {
    display: flex;
    flex-direction: column;
    min-width: 120px;
    color: #283b43;
    text-decoration: none;
    line-height: 1;
  }

  .brand-name {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 1.35rem;
    letter-spacing: -0.04em;
  }

  .brand-caption {
    margin-top: 5px;
    color: #9a7665;
    font-size: 0.52rem;
    font-weight: 700;
    letter-spacing: 0.2em;
  }

  .nav-links {
    display: flex;
    gap: 20px;
    align-items: center;
    z-index: 19;
  }

  .nav-option {
    text-decoration: none;
    color: #536066;
    font-weight: 500;
    padding: 8px 12px;
    border-radius: 4px;
    transition: all 0.3s ease;
  }

  .nav-option:hover {
    background: #eee9e1;
  }

  .nav-option.active {
    background: #e9e3d9;
    color: #344950;
  }

  .content {
    flex: 1;
    box-sizing: border-box;
    max-width: 1200px;
    margin: 0 auto;
    width: 100%;
    min-width: 0;
  }

  .add-button-container {
    position: fixed;
    right: 24px;
    bottom: 24px;
    z-index: 50;
    opacity: 95%;
  }

  :global(.add-button) {
    background: #283b43;
    border: none;
    border-radius: 25px;
    padding: 12px 30px;
    color: white;
    font-weight: bold;
    cursor: pointer;
    box-shadow: 0 5px 14px rgba(31, 47, 54, 0.15);
    transition:
      transform 0.3s ease,
      box-shadow 0.3s ease;
  }

  :global(.add-button:hover) {
    transform: translateY(-2px);
    box-shadow: 0 8px 19px rgba(31, 47, 54, 0.2);
  }

  @media (max-width: 768px) {
    .header { padding: 0.65rem 14px; }
    nav { gap: 12px; }
    .brand { min-width: auto; }
    .brand-name { font-size: 1.15rem; }
    .nav-links {
      gap: 3px;
    }

    .nav-option {
      padding: 7px 8px;
      font-size: 13px;
    }

    .content {
      padding: 10px;
    }

    .add-button-container {
      right: 14px;
      bottom: 14px;
      display: none;
    }

    :global(.add-article-btn) {
      min-width: 0;
      padding: 10px 15px;
      border-radius: 999px;
      font-size: 13px;
    }
  }

  @media (max-width: 420px) {
    .brand-caption { display: none; }
    .brand { min-width: 77px; }
    .nav-links { gap: 0; }
    .nav-option { padding: 7px 6px; font-size: 12px; }
    .user-control { gap: 2px; }
  }

  .search-container-nav {
    flex: 1;
    display: flex;
    justify-content: center;
    align-items: center;
    transition: all 0.3s ease;
    z-index: 19;
  }

  .user-control {
    z-index: 51;
  }

  @media (max-width: 1080px) {
    nav{
      z-index: 1000;
    }
    
  }
  @media (max-width: 370px) {
    .header {padding-inline: 8px}
    nav {gap:4px; justify-content:space-between}
    .brand {min-width:0}
    .brand-name {font-size:1rem}
    .nav-option {padding-inline:5px;min-height:40px;display:flex;align-items:center}
    .search-container-nav:empty {display:none}
  }
</style>
