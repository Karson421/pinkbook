<script>
  import { onMount, tick } from "svelte";
  import { X, Eye, EyeOff } from "lucide-svelte";
  import {
    PUBLIC_API_BASE_URL as api,
  } from "$env/static/public";
  import {
    displayLogin,
    displayEdit,
    displaySecurity,
    logedIn,
    iconName,
  } from "../../store/userStore.js";
  import Avatar from "./UserAvatarRegister.svelte";
  export let mode = "login";
  let dialog,
    title,
    firstField,
    error = "",
    busy = false,
    visible = false,
    loading = false;
  let username = "",
    password = "",
    repeat = "",
    current = "",
    first = "",
    last = "",
    bio = "",
    dob = "",
    avatar = "avatar1.jpg";
  let deleting = false,
    success = "",
    registered = false;
  $: personal = mode === "register" || mode === "profile";
  $: heading = {
    login: "Welcome back",
    register: "Create an account",
    profile: "Your profile",
    security: "Account security",
  }[mode];
  function close() {
    if (busy) return;
    dialog.close();
    displayLogin.set(false);
    displayEdit.set(false);
    displaySecurity.set(false);
  }
  async function change(next) {
    mode = next;
    visible = false;
    password = repeat = current = error = success = "";
    deleting = false;
    await tick();
    dialog.scrollTop = 0;
    title.focus();
  }
  async function call(path, method = "GET", body) {
    const form = body instanceof FormData;
    const r = await fetch(api + path, {
      method,
      credentials: "include",
      ...(body
        ? {
            headers: form ? {} : { "Content-Type": "application/json" },
            body: form ? body : JSON.stringify(body),
          }
        : {}),
    });
    if (!r.ok)
      throw new Error(
        r.status === 401
          ? mode === "security"
            ? "Check your current password."
            : "Check your username and password."
          : (r.status === 400 || r.status === 409) && personal
            ? "Check the form or try another username."
            : "Could not complete that request. Please try again.",
      );
    return r;
  }
  onMount(() => {
    const overflow = document.body.style.overflow;
    const backdrop = (e) => {
      if (e.target === dialog) close();
    };
    const node = dialog;
    node.addEventListener("click", backdrop);
    dialog.showModal();
    document.body.style.overflow = "hidden";
    if (mode === "security" || mode === "profile") {
      loading = true;
      call("/users")
        .then((r) => r.json())
        .then((u) => {
          username = u.username;
          first = u.fname || "";
          last = u.lname || "";
          bio = u.description || "";
          avatar = u.icon || "avatar1.jpg";
          if (u.dob) {
            const d = new Date(
              /^\d{10,}$/.test(String(u.dob)) ? Number(u.dob) : u.dob,
            );
            if (!isNaN(d.valueOf())) dob = d.toISOString().slice(0, 10);
          }
        })
        .catch(
          () => (error = "Could not load your profile. Close and try again."),
        )
        .finally(async () => {
          loading = false;
          await tick();
          firstField?.focus();
        });
    } else {
      tick().then(() => firstField?.focus());
    }
    return () => {
      node.removeEventListener("click", backdrop);
      document.body.style.overflow = overflow;
    };
  });
  async function submit(demo = false) {
    if (busy || loading) return;
    error = success = "";
    if (
      !demo &&
      (mode === "register" || (mode === "security" && !deleting)) &&
      password !== repeat
    ) {
      error = "The passwords don’t match.";
      return;
    }
    busy = true;
    try {
      if (personal) {
        if (avatar instanceof File && avatar.size > 5242880)
          throw new Error("Choose an image smaller than 5 MB.");
        const data = new FormData();
        if (mode === "register") data.append("pwd", password);
        for (const [key, value] of Object.entries({
          username: username.trim(),
          fname: first.trim(),
          lname: last.trim(),
          description: bio.trim(),
          dob,
          icon: avatar,
        }))
          data.append(key, value);
        if (mode === "profile") {
          await call("/users", "PATCH", data);
          iconName.set(await (await call("/users/icon")).json());
          success = "Profile saved.";
          return;
        }
        await call("/users/register", "POST", data);
        registered = true;
      }
      if (mode === "security") {
        if (deleting) {
          await call("/users", "DELETE", { password: current });
          location.assign("/");
          return;
        }
        await call("/users", "PATCH", {
          username,
          pwd: password,
          currentPassword: current,
        });
        current = password = repeat = "";
        success = "Password updated.";
        return;
      }
      await call(
        "/auth",
        "POST",
        demo
          ? { username: "showcase", password: "blog-showcase-demo" }
          : { username: username.trim(), password },
      );
      $iconName = await (await call("/users/icon")).json();
      $logedIn = true;
      try { dialog?.close(); } catch { /* already closed */ }
      $displayLogin = false;
      if (["/myArticles", "/articles/new"].includes(location.pathname))
        location.reload();
    } catch (e) {
      if (registered) {
        registered = false;
        await change("login");
        error = "Account created. Please sign in to continue.";
      } else
        error =
          e instanceof TypeError
            ? "Connection interrupted. Please try again."
            : e.message;
    } finally {
      busy = false;
      await tick();
      if (error)
        dialog
          ?.querySelector("[role=alert]")
          ?.scrollIntoView({ block: "nearest" });
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="account-title"
  on:cancel|preventDefault={close}
>
  <section>
    <header>
      <span>pinkbook</span><button
        type="button"
        aria-label="Close"
        on:click={close}><X size={20} /></button
      >
    </header>
    <h2 id="account-title" tabindex="-1" bind:this={title}>{heading}</h2>
    {#if mode === "login"}<p>
        Sign in to publish stories and join the conversation.
      </p>{/if}
    {#if loading}<p role="status">Loading profile…</p>{:else}
      <form on:submit|preventDefault={() => submit()}>
        {#if personal}<Avatar bind:avatar />{/if}
        {#if mode !== "security"}
          <label
            >Username<input
              id="username"
              autocomplete="username"
              bind:this={firstField}
              bind:value={username}
              minlength="3"
              maxlength="50"
              required
            /></label
          >
        {:else}
          <label
            >Current password<input
              type="password"
              autocomplete="current-password"
              required
              bind:this={firstField}
              bind:value={current}
            /></label
          >
        {/if}
        {#if personal}
          <div class="pair">
            <label
              >First name<input
                autocomplete="given-name"
                required
                bind:value={first}
              /></label
            >
            <label
              >Last name<input
                autocomplete="family-name"
                required
                bind:value={last}
              /></label
            >
          </div>
        {/if}
        {#if mode !== "profile" && !deleting}
          <label for="account-password"
            >{mode === "security" ? "New password" : "Password"}</label
          >
          <div class="field">
            <input
              type={visible ? "text" : "password"}
              id="account-password"
              required
              autocomplete={mode === "login"
                ? "current-password"
                : "new-password"}
              minlength={mode === "login" ? 1 : 8}
              placeholder={mode === "login" ? "" : "At least 8 characters"}
              value={password}
              on:input={(e) => (password = e.currentTarget.value)}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              on:click={() => (visible = !visible)}
              >{#if visible}<EyeOff size={18} />{:else}<Eye
                  size={18}
                />{/if}</button
            >
          </div>
          {#if mode !== "login"}<label
              >Confirm password<input
                type="password"
                autocomplete="new-password"
                bind:value={repeat}
                required
              /></label
            >{/if}
        {/if}
        {#if personal}
          <details open={mode === "profile"}>
            <summary>About you · optional</summary>
            <label
              >Date of birth<input
                type="date"
                autocomplete="bday"
                bind:value={dob}
                max={new Date().toISOString().slice(0, 10)}
              /></label
            >
            <label
              >Bio<textarea rows="2" maxlength="500" bind:value={bio}
              ></textarea></label
            >
          </details>
        {/if}
        {#if deleting}<p role="alert">
            Permanently delete this account? This cannot be undone.
          </p>{/if}
        {#if error}<p role="alert">{error}</p>{/if}
        {#if success}<p role="status">{success}</p>{/if}
        <button
          class="main"
          class:danger={deleting}
          disabled={busy}
          type="submit"
          >{busy
            ? "Working…"
            : deleting
              ? "Permanently delete account"
              : {
                  login: "Sign in",
                  register: "Create account",
                  profile: "Save changes",
                  security: "Change password",
                }[mode]}</button
        >
        {#if mode === "login"}<button
            type="button"
            class="demo"
            disabled={busy}
            on:click={() => submit(true)}>Try the writer demo →</button
          >{/if}
        {#if mode === "security"}
          <button
            type="button"
            class="switch"
            disabled={busy}
            on:click={() => {
              deleting = !deleting;
              error = success = "";
            }}>{deleting ? "Cancel deletion" : "Delete account"}</button
          >
        {:else if mode !== "profile"}
          <button
            class="switch"
            disabled={busy}
            type="button"
            on:click={() => change(mode === "login" ? "register" : "login")}
            >{mode === "login"
              ? "New to Pinkbook? Create an account"
              : "Already a member? Sign in"}</button
          >
        {/if}
      </form>
    {/if}
  </section>
</dialog>

<style>
  dialog {
    padding: 0;
    margin: auto;
    border: 0;
    border-radius: 24px;
    background: #fffdfa;
    color: #372b31;
    width: min(464px, 94vw);
    max-width: 94vw;
    max-height: 91dvh;
    overflow: auto;
    overscroll-behavior: contain;
    box-shadow: 0 22px 90px #27132236;
    font:
      15px/1.45 system-ui,
      sans-serif;
  }
  dialog::backdrop {
    background: #28182061;
    backdrop-filter: blur(6px);
  }
  section {
    padding: 24px clamp(20px, 5vw, 38px) 26px;
    background: linear-gradient(163deg, #ffe6ef 0%, #fffdfa 31%);
  }
  header,
  .pair {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  header span {
    font:
      italic 24px Georgia,
      serif;
    color: #922856;
    letter-spacing: -1.3px;
  }
  h2 {
    font:
      normal clamp(28px, 5vw, 36px)/1.1 Georgia,
      serif;
    letter-spacing: -1px;
    margin: 18px 0 10px;
    color: #35242d;
  }
  h2:focus {
    outline: none;
  }
  p {
    color: #71646c;
    margin: 0 0 18px;
    font-size: 14px;
  }
  form {
    margin: 22px 0 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  label,
  summary {
    display: block;
    font-size: 13px;
    font-weight: 550;
    color: #523e49;
    min-width: 0;
    flex: 1;
  }
  summary {
    display: list-item;
    box-sizing: border-box;
    min-height: 44px;
    padding: 10px 0;
    cursor: pointer;
  }
  details label {
    margin-top: 12px;
  }
  input,
  textarea {
    appearance: none;
    box-sizing: border-box;
    width: 100%;
    display: block;
    margin: 6px 0 0;
    padding: 11px 13px;
    font: 16px/1.35 system-ui;
    color: #31202a;
    border: 1px solid #e1d6db;
    background: #fff;
    border-radius: 11px;
    min-width: 0;
    min-height: 46px;
    resize: vertical;
  }
  input:focus,
  textarea:focus {
    border-color: #ae4073;
    outline: 3px solid #ae4073;
    outline-offset: 2px;
  }
  .field {
    position: relative;
    margin-top: -14px;
  }
  .field input {
    padding-right: 52px;
  }
  .field button {
    position: absolute;
    right: 1px;
    top: 4px;
  }
  button {
    font: 550 14px system-ui;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    min-width: 44px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: #7f2951;
  }
  button:hover {
    background: #ffe6ef;
  }
  button:disabled {
    opacity: 0.55;
    cursor: wait;
  }
  .main,
  .demo {
    min-height: 48px;
  }
  .main {
    background: #772746;
    color: white;
  }
  .main:hover {
    background: #581733;
  }
  .demo {
    border: 1px solid #edcbda;
  }
  .switch {
    font-size: 13px;
  }
  [role="alert"] {
    color: #9b1d39;
    margin: 0;
  }
  .danger {
    background: #982532;
  }
  [role="status"] {
    color: #326150;
    margin: 0;
  }
  @media (max-width: 400px) {
    section {
      padding: 16px 19px;
    }
    .pair {
      gap: 8px;
    }
    h2 {
      margin-top: 10px;
    }
  }
</style>
