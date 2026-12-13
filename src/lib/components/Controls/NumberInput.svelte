<script lang="ts">
  type Props = {
    id: string
    value: number
    step?: number
    disabled?: boolean
    /** Receives every parsed edit; the caller may clamp it for its own state. */
    oninput: (value: number) => void
  }

  let { id, value, step = 1, disabled = false, oninput }: Props = $props()

  let input: HTMLInputElement | undefined = $state(undefined)
  let editing = false

  // The field is never rewritten while it has focus, so a caller that clamps the value cannot
  // fight the user mid-edit (typing "5" into a field with a minimum of 8 must stay "5").
  // It shows the accepted value again once the edit is committed.
  $effect(() => {
    const next = String(value)
    if (input && !editing) input.value = next
  })

  function showAcceptedValue() {
    if (input) input.value = String(value)
  }
</script>

<input
  bind:this={input}
  {id}
  type="number"
  {step}
  {disabled}
  onfocus={() => (editing = true)}
  oninput={(event) => {
    const parsed = event.currentTarget.valueAsNumber
    if (Number.isFinite(parsed)) oninput(parsed)
  }}
  onchange={showAcceptedValue}
  onblur={() => {
    editing = false
    showAcceptedValue()
  }}
/>
