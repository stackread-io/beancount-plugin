// Types of the two EUI modules that src/app/bundledIcons.ts imports from the folder `es/`.
// EUI 124 exports `appendIconComponentCache` and the icon files only from these module paths. It
// declares their types under `src/`, so this file gives the `es/` paths the same types.
declare module '@elastic/eui/es/components/icon/icon' {
  export { appendIconComponentCache } from '@elastic/eui/src/components/icon/icon';
}

declare module '@elastic/eui/es/components/icon/assets/warning' {
  export { icon } from '@elastic/eui/src/components/icon/assets/warning';
}
