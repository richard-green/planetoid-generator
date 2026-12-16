import { mount } from 'svelte'
import App from './App.svelte'
import { installGpuDiagnostics } from './lib/utils/gpuDiagnostics'

installGpuDiagnostics()

const app = mount(App, { target: document.getElementById('app')! })

export default app
