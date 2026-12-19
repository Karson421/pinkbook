<script>
  import { onMount, onDestroy } from "svelte";
  import { User, Settings, LogOut, Menu } from "lucide-svelte";
  import UserEdit from "./UserEdit.svelte";
  import UserLogin from "./UserLogin.svelte";
  import UserSecurity from "./UserSecurity.svelte";
  import { logedIn } from "../../store/userStore.js";
  import { PUBLIC_API_BASE_URL, PUBLIC_IMAGES_URL } from "$env/static/public";
  import AlertWindow from "../utils/alertWindow.svelte";
  import { displayEdit, displaySecurity, displayEditSuccessAlert, displayChangePwdAlert, deleteUserSuccess, displayLogin, iconName } from "../../store/userStore.js";
  import { goto } from "$app/navigation";
  import { displayLogoutSuccess } from "../../store/userStore.js";

  let isOpen = false;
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
    isOpen = !isOpen;
  }

  async function userLogOut() {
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
      toggleDropdown();
      goto("/");
    } catch (error) {
      console.error("log out error:", error);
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
  <button aria-label="Open account menu" class="userButton" on:click={toggleDisplayLogin}>
    <span class="menu"><Menu /></span>
    <span class="icon"><User /></span>
  </button>
{:else}
  <div class="dropdown">
    <button aria-label="My account" aria-expanded={isOpen} class="loggedIcon" on:click={toggleDropdown} bind:this={triggerRef}>
      <img class="iconImg" src="{PUBLIC_IMAGES_URL}/{$iconName || 'avatar3.jpg'}" alt="User Icon" />
    </button>
    <div class="dropdown-content" class:open={isOpen} bind:this={dropdownRef}>
      <button on:click={toggleDisplayEdit} class="dropdownButton">
        <User /> Profile
      </button>
      <button on:click={toggleDisplaySecurity} class="dropdownButton">
        <Settings /> Security
      </button>
      <button on:click={userLogOut} class="dropdownButton">
        <LogOut /> Log out
      </button>
    </div>
  </div>
{/if}

<style>
  .userButton {
    background-color: transparent;
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #e7e4e4;
    border-radius: 30px;
    padding: 7px 12px;
    gap: 13px;
    transition: box-shadow 0.3s ease;
  }

  .userButton:hover {
    box-shadow: 0 3px 5px rgba(182, 181, 181, 0.5);
  }

  .menu {
    width: 20px;
    height: 20px;
    color: #343434;
    border: none;
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .icon {
    width: 30.6px;
    height: 30.6px;
    border-radius: 50%;
    background-color: #929292;
    color: #fff;
    border: none;
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .dropdown {
    position: relative;
    display: inline-block;
  }

  .loggedIcon {
    background-color: transparent;
    border: none;
    padding: 0;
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
    padding: 12px 16px;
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

  .dropdownButton:hover {
    background-color: #f0f0f0;
  }
  .dropdown-content { min-width: 190px; padding: 8px; margin-top: 10px; border: 1px solid #e9e2d9; border-radius: 14px; background: #fffdfa; box-shadow: 0 18px 45px rgba(30, 40, 44, .16); }
  .dropdownButton { border-radius: 8px; color: #35454b; }
  .dropdownButton:hover { background: #f4efe8; }
  .iconImg { box-shadow: 0 0 0 3px #f1e9df; transition: box-shadow .2s ease; }
  .loggedIcon:hover .iconImg { box-shadow: 0 0 0 4px #dec9b8; }
  @media(max-width:370px){
    .menu{display:none}
    .userButton{padding:5px;min-height:40px;min-width:40px;justify-content:center}
    .dropdown-content{right:0}
  }
</style>