/** Virtual module from vite.config.ts: which character asset files exist right now. */
declare module "virtual:char-assets" {
  const assets: {
    /** Converted GLBs in public/assets/chars/ (file base name → URL relative to base). */
    glb: Partial<Record<string, string>>;
    /** Mixamo FBX files per character (dev server only): clip name → URL. */
    fbx: Partial<Record<string, Record<string, string>>>;
  };
  export default assets;
}
