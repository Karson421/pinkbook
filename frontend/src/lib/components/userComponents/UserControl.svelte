<script>
  import { onMount, onDestroy } from "svelte";
  import { User, Settings, LogOut } from "lucide-svelte";
  import { logedIn } from "../../store/userStore.js";
  import { PUBLIC_API_BASE_URL, PUBLIC_IMAGES_URL } from "$env/static/public";
  import { displayEdit, displaySecurity, displayLogin, iconName } from "../../store/userStore.js";
  import { goto } from "$app/navigation";
  import { displayLogoutSuccess } from "../../store/userStore.js";

  let isOpen = false;
  let signingOut = false;
  let failed = false;
  let dropdownRef; // Reference to the dropdown DOM element
  let triggerRef; // Reference to the trigger button DOM element

  function toggleDisplaySecurity() {
    displaySecurity.update((value) => !value);
    displayEdit.set(false);
    toggleDropdown();
  }

  function toggleDisplayLogin() {
    displayLogin.update((value) => !value);
    displayEdit.set(false);
  }

  function toggleDisplayEdit() {
    displayEdit.update((value) => !value);
    displaySecurity.set(false);
    toggleDropdown();
  }

  function toggleDropdown() {
    failed = false;
    isOpen = !isOpen;
  }

  async function userLogOut() {
    if (signingOut) return;
    signingOut = true;
    failed = false;
    try {
      const response = await fetch(`${PUBLIC_API_BASE_URL}/auth`, {
        method: "DELETE",
        credentials: "include"
      });
      if (!response.ok) throw new Error("Sign out failed");
      logedIn.set(false);
      displayLogin.set(false);
      displayEdit.set(false);
      displayLogoutSuccess.set(true);
      iconName.set("");
      isOpen = false;
      goto("/");
    } catch {
      failed = true;
    } finally {
      signingOut = false;
    }
  }

  // Close dropdown when clicking outside
  function handleClickOutside(event) {
    if (dropdownRef && !dropdownRef.contains(event.target)) {
      if (triggerRef && !triggerRef.contains(event.target)) {
        isOpen = false;
      }
    }
  }

  onMount(() => {
    document.addEventListener("click", handleClickOutside);
  });

  onDestroy(() => {
    document.removeEventListener("click", handleClickOutside);
  });
</script>

<svelte:window on:keydown={e=>{if(isOpen&&e.key==="Escape"){isOpen=false;triggerRef?.focus()}}}/>
{#if !$logedIn}
  <button type="button" aria-haspopup="dialog" class="userButton" on:click={toggleDisplayLogin}>Sign in</button>
{:else}
  <div class="dropdown">
    <button type="button" aria-label="My account" aria-expanded={isOpen} class="loggedIcon" on:click={toggleDropdown} bind:this={triggerRef}>
      <img class="iconImg" src="{PUBLIC_IMAGES_URL}/{$iconName || 'avatar3.jpg'}" alt="" on:error={(event) => { if (!event.currentTarget.dataset.fallback) { event.currentTarget.dataset.fallback = "1"; event.currentTarget.src = `${PUBLIC_IMAGES_URL}/avatar1.jpg`; } }} />
    </button>
    <div class="dropdown-content" class:open={isOpen} bind:this={dropdownRef}>
      <button on:click={toggleDisplayEdit} class="dropdownButton">
        <User /> Profile
      </button>
      <button on:click={toggleDisplaySecurity} class="dropdownButton">
        <Settings /> Security
      </button>
      <button on:click={userLogOut} disabled={signingOut} class="dropdownButton">
        <LogOut /> {signingOut ? "Signing out…" : "Log out"}
      </button>
      {#if failed}<p role="alert">Couldn’t sign out. Try again.</p>{/if}
    </div>
  </div>
{/if}

<style>
  .userButton {
    min-height:44px;
    padding:0 17px;
    color:#782948;
    background:#fffafd;
    cursor:pointer;
    border:1px solid #e4c4cf;
    border-radius:99px;
    font:inherit;
    font-size:.88rem;
    font-weight:600;
    white-space:nowrap;
  }
  .userButton:hover { background:#fae7ef }
  p[role=alert] { margin:6px; font-size:.87rem; color:#802742 }
  .dropdown {
    position: relative;
    display: inline-block;
  }

  .loggedIcon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    background-color: transparent;
    border: none;
    padding: 0;
    border-radius: 50%;
    cursor: pointer;
  }

  .iconImg {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    object-fit: cover;
  }

  .dropdown-content {
    display: none;
    position: absolute;
    top: 100%;
    right: 0;
    background-color: #ffffff;
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
    z-index: 1000;
    border-radius: 8px;
    overflow: hidden;
    min-width: 160px;
  }

  .dropdown-content.open {
    display: block;
  }

  .dropdownButton {
    width: 100%;
    min-height: 44px;
    padding: 10px 16px;
    text-align: left;
    background-color: transparent;
    border: none;
    color: #343434;
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    transition: background-color 0.3s ease;
  }
  .dropdownButton:disabled { opacity: .6; cursor: wait; }
  .dropdown-content p[role="alert"] { margin: 6px 10px; }

  .dropdownButton:hover {
    background-color: #f0f0f0;
  }
  .dropdown-content { min-width: 190px; padding: 8px; margin-top: 10px; border: 1px solid #e9e2d9; border-radius: 14px; background: #fffdfa; box-shadow: 0 18px 45px rgba(30, 40, 44, .16); }
  .dropdownButton { border-radius: 8px; color: #35454b; }
  .dropdownButton:hover { background: #f4efe8; }
  .iconImg { box-shadow: 0 0 0 3px #f1e9df; transition: box-shadow .2s ease; }
  .loggedIcon:hover .iconImg { box-shadow: 0 0 0 4px #dec9b8; }
  @media(max-width:420px){
    .userButton{padding-inline:10px;font-size:13px}
    .dropdown-content{right:0}
  }
</style>