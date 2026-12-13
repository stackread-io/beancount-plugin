import type { Plugin } from 'vite';

/** Writes LICENSES.txt into the build: the licence notices of the packages in the bundle. */
export function pageLicenses(): Plugin;
