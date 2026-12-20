<script>
  import Confirmation from "./Confirmation.svelte";
  export let message;
</script>
<Confirmation {message} on:confirm />
