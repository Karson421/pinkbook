<script>
  import { onMount, onDestroy, tick, createEventDispatcher } from 'svelte';
  export let searchQuery = '';
  export let filterBy = 'all';
  export let sortBy = 'date_time';
  export let order = 'DESC';
  export let exactDate = '';
  export let personal = false;
  const dispatch = createEventDispatcher();
  let sentinel;
  let pinned = false;
  let expanded = false;
  onMount(() => {
    const offset = parseInt(getComputedStyle(sentinel).getPropertyValue('--header-gap'), 10) || 80;
    const observer = new IntersectionObserver(([entry]) => {
      pinned = !entry.isIntersecting && entry.boundingClientRect.top < offset;
      if (!pinned) expanded = false;
    }, { rootMargin: '-' + offset + 'px 0px 0px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  });
  let field;
  let form;
  let debounceTimer;

  async function apply() {
    clearTimeout(debounceTimer);
    await tick();
    dispatch('change');
  }

  function scheduleSearch() {
    if (filterBy === 'date_time') return;
    clearTimeout(debounceTimer);
    if (!searchQuery.trim()) { apply(); return; }
    debounceTimer = setTimeout(apply, 250);
  }

  onDestroy(() => clearTimeout(debounceTimer));
  function updateFilter() {
    searchQuery = '';
    exactDate = '';
    apply();
  }
  function toggleOrder() {
    order = order === 'DESC' ? 'ASC' : 'DESC';
    apply();
  }
  function clear() {
    updateFilter();
    field?.focus();
  }
  function submit() {
    expanded = false;
    apply();
    if (pinned) {
      field?.blur();
      sentinel.scrollIntoView({block:'start'});
    }
  }
  export function focusSearch() {
    field?.focus();
  }
  function keydown(event) {
    if (event.key !== 'Escape' || !form?.contains(event.target)) return;
    if (expanded) {
      expanded = false;
      form.querySelector('.toggle')?.focus();
      return;
    }
    if (event.target === field && (searchQuery || exactDate)) {
      event.preventDefault();
      updateFilter();
      field?.focus();
    }
  }
</script>
<div class="sentinel" bind:this={sentinel} aria-hidden="true"></div>
<svelte:window on:keydown={keydown} />
<form bind:this={form} class:pinned class:expanded on:submit|preventDefault={submit} role="search">
  <div class="search">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg>
    {#if filterBy === 'date_time'}
      <input bind:this={field} aria-label="Filter by date" type="date" bind:value={exactDate} on:change={apply} />
    {:else}
      <input bind:this={field} aria-label={personal ? 'Search your stories' : 'Search stories'} type="search" bind:value={searchQuery} on:input={scheduleSearch} placeholder={filterBy === 'username' ? 'Writer name' : filterBy === 'all' ? 'Search title or writer' : 'Story title'} enterkeyhint="search" />
    {/if}
    {#if searchQuery || exactDate}
      <button class="clear" type="button" aria-label="Clear search" on:click={clear}>×</button>
    {/if}
  </div>
  <div class="options">
    <label class="select-wrap"><span>Search by</span><select aria-label="Search field" bind:value={filterBy} on:change={updateFilter}>
      {#if !personal}<option value="all">All</option>{/if}
      <option value="title">Title</option>
      {#if !personal}<option value="username">Writer</option>{/if}
      <option value="date_time">Date</option>
    </select></label>
    <label class="select-wrap"><span>Sort by</span><select aria-label="Sort stories by" bind:value={sortBy} on:change={apply}>
      <option value="date_time">{order === 'DESC' ? 'Newest' : 'Oldest'}</option>
      <option value="title">Title {order === 'ASC' ? 'A–Z' : 'Z–A'}</option>
      {#if !personal}<option value="username">Writer {order === 'ASC' ? 'A–Z' : 'Z–A'}</option>{/if}
    </select></label>
    <button class="direction" type="button" on:click={toggleOrder} aria-label={order === 'DESC' ? 'Switch to ascending order' : 'Switch to descending order'}>{order === 'DESC' ? '↓' : '↑'}</button>
  </div>
  <button class="submit" type="submit" aria-label="Search">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
    <span>Search</span>
  </button>
  <button class="toggle" type="button" aria-expanded={expanded} on:click={() => expanded = !expanded}>{expanded ? 'Done' : 'Filters'}</button>
</form>
<style>
  .sentinel { height:1px; scroll-margin-top:var(--header-gap) }
  form { position:sticky; top:var(--header-gap); z-index:28; box-sizing:border-box; display:flex; align-items:center; gap:8px; width:100%; max-width:1040px; margin:0 auto 28px; padding:10px; border:1px solid #e5ded3; border-radius:14px; background:rgba(255,255,255,.97); box-shadow:0 8px 26px rgba(52,44,34,.07); transition:max-width .25s ease,padding .25s ease,box-shadow .25s ease; }
  form.pinned { max-width:700px; padding:6px; box-shadow:0 12px 32px rgba(32,43,52,.14); backdrop-filter:blur(14px) }
  form:focus-within { border-color:#ab4268; box-shadow:0 0 0 3px rgba(171,66,104,.22),0 12px 32px rgba(32,43,52,.1) }
  .search { display:flex; align-items:center; flex:1; gap:10px; min-width:0; padding:0 10px }
  svg { width:18px; height:18px; flex:none; fill:none; stroke:#8c9697; stroke-width:1.6 }
  input { width:100%; min-width:0; min-height:44px; border:0; outline:0; color:#273239; background:transparent; font:inherit; font-size:.85rem }
  .options { display:flex; align-items:center; gap:5px }
  select,button { min-height:38px; border:0; border-radius:7px; padding:0 10px; color:#59646a; background:#f7f5f1; font:inherit; font-size:.78rem; cursor:pointer }
  .select-wrap { display:flex; align-items:center; gap:5px; color:#776e67; font-size:.72rem; white-space:nowrap }
  .select-wrap select { appearance:none; padding:0 31px 0 10px; background-color:#f7f5f1; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2359646a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 11px center }
  .direction { width:36px; font-size:1.1rem }
  .submit { padding:0 17px; background:#283b43; color:white; font-weight:650 }
  .toggle { display:none; background:#f3eee7; color:#5b4d45 }
  .pinned .toggle { display:block }
  .pinned:not(.expanded) .options { display:none }
  .clear { padding:0; font-size:1.3rem; background:transparent; color:#76304b }
  input[type="search"]::-webkit-search-cancel-button { appearance:none }
  input { flex:1; width:0; min-width:0; }
  .submit { background:#792640; min-height:44px }
  .submit:hover { background:#561832 }
  .submit svg { display:none; stroke:white; }
  .direction { min-width:44px }
  .clear { min-width:44px; min-height:44px }
  .pinned.expanded {max-width:920px}
  select { min-width:0; }
  .select-wrap select { cursor:pointer }
  @media (max-width:840px) {
    form {flex-wrap:wrap}
    .search { flex-basis:100%; min-height:44px }
    .options { flex:1 }
    .select-wrap { flex:1; flex-direction:column; align-items:stretch; min-width:0 }
    select,button {min-height:44px}
    .direction,.submit {align-self:flex-end}
    .pinned .search {flex:1 1 0}
    .pinned.expanded .options {order:3; flex-basis:100%}
    input {font-size:16px}
  }
  @media(max-width:600px) {
    form { gap:6px }
    .search { gap:6px; padding:0 4px }
    .pinned .search svg,.pinned .submit span { display:none }
    .pinned .submit { padding:0; min-width:44px }
    .pinned .submit svg { display:block; margin:auto }
    .toggle {padding-inline:9px}
    .pinned input[type=date] {font-size:14px; padding:0; text-align:left}
    .pinned:has(input[type=date]) .submit {display:none}
    .select-wrap select {width:100%; padding-left:7px; padding-right:22px; background-position:right 8px center}
  }
  @media(prefers-reduced-motion:reduce) { form { transition:none } }
  @media(max-width:460px){
    form:not(.pinned) .options,form.pinned.expanded .options {flex-basis:100%;flex-wrap:nowrap}
    .select-wrap {flex:1;flex-direction:column;align-items:stretch;min-width:0}
    .select-wrap span {display:block}
    .select-wrap select {font-size:12px; padding-left:5px; padding-right:18px; background-position:right 5px center}
    .direction {align-self:flex-end}
    form:not(.pinned) .submit {width:100%}
  }
</style>
