export const toast = (msg) => window.dispatchEvent(new CustomEvent('tk-toast', { detail: msg }))
