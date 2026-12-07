// Files dropped on the home page are handed to the tool page through here.
let pending = []
export const setPending = (f) => { pending = f }
export const takePending = () => { const p = pending; pending = []; return p }
