<script>
  import { onMount, createEventDispatcher } from "svelte";
  export let message;
  export let destructive = false;
  const dispatch = createEventDispatcher();
  let dialog;
  onMount(() => {
    const node = dialog;
    node.showModal();
    return () => node.close();
  });
</script>

<dialog bind:this={dialog} aria-label={destructive ? "Confirm deletion" : "Pinkbook"} aria-describedby="notice"
  on:cancel|preventDefault={() => dispatch(destructive ? "cancel" : "confirm")}>
  <p id="notice">{message}</p>
  <div>
    {#if destructive}<button type="button" class="cancel" on:click={() => dispatch("cancel")}>Cancel</button>{/if}
    <button type="button" on:click={() => dispatch("confirm")}>{destructive ? "Delete" : "OK"}</button>
  </div>
</dialog>

<style>
  dialog {box-sizing:border-box;width:min(390px,92vw);border:none;border-radius:18px;padding:26px;color:#372b31;background:#fffcfc;box-shadow:0 15px 60px #23112928}
  dialog::backdrop {background:#28182052;backdrop-filter:blur(5px)}
  p {margin:0 0 24px;line-height:1.5;font-size:1.05rem;overflow-wrap:anywhere}
  div {display:flex;justify-content:flex-end;gap:9px}
  button {border:1px solid transparent;border-radius:10px;min-height:44px;min-width:44px;background:#792640;color:white;padding:0 18px;font-weight:600;font-size:.9rem;cursor:pointer}
  button:active {transform:translateY(1px)}
  .cancel {background:white;border-color:#e4d5da;color:#633345}
</style>
