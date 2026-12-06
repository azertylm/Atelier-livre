export const fileURLToPath = (u: string | URL) => String(u).replace(/^file:\/\//, '');
export default { fileURLToPath };
