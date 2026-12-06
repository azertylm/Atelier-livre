export const sep = '/';
export const join = (...p: string[]) => p.filter(Boolean).join('/').replace(/\/+/g, '/');
export const resolve = join;
export const dirname = (p: string) => p.split('/').slice(0, -1).join('/') || '/';
export const extname = (p: string) => { const m = p.match(/\.[^./]+$/); return m ? m[0] : ''; };
export default { sep, join, resolve, dirname, extname };
