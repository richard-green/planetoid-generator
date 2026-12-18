/** Programs still compiling in the background, shown as a small indicator over the viewport. */
export const shaderStatus = $state<{ pending: string[] }>({ pending: [] })

export function beginShaderWork(label: string) {
  shaderStatus.pending.push(label)
  return () => {
    const index = shaderStatus.pending.indexOf(label)
    if (index >= 0) shaderStatus.pending.splice(index, 1)
  }
}
