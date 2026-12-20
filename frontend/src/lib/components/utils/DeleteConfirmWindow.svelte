<script>
  import Confirmation from "./Confirmation.svelte";
  export let message = "Delete this item?";
</script>
<Confirmation {message} destructive on:confirm on:cancel />
