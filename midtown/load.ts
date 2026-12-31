export let midtown: typeof import('./detail') | undefined

export async function loadMidtown() {
  try {
    midtown = await import('./detail')
  } catch (error) {
    // A lost connection should leave the show playable. Retry when back online.
    window.addEventListener('online', loadMidtown, { once: true })
    console.warn('Midtown unavailable, continuing with the sky and direct sound.', error)
  }
}
