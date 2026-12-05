const FILE_ICONS: Record<string, string> = {
  "file-code":
    "astro c cc clj cjs cpp cs cts cxx dart erl ex exs fs fsx go h hpp hrl hs htm html java js jsx kt kts lua mjs mts nim php pl pm py r rb rs scala sol svelte swift ts tsx vb vue xhtml xml zig",
  "file-archive": "7z br bz2 dmg gz iso rar tar tbz2 tgz txz xz zip",
  "file-image": "ai avif bmp eps gif heic ico jpeg jpg png psd svg tif tiff webp",
  "file-text": "adoc doc docx log md mdx pdf qmd rmarkdown rmd rst rtf tex txt",
  "file-sliders": "cfg conf hcl ini properties tf tfvars toml yaml yml",
  "file-type": "css eot less otf sass scss ttf woff woff2",
  "file-video": "avi m4v mkv mov mp4 mpeg mpg webm",
  "file-music": "aac flac m4a mp3 ogg opus wav",
  "file-key": "asc cer crt gpg key pem pub",
  database: "db duckdb prisma sql sqlite sqlite3",
  "file-spreadsheet": "csv ods tsv xls xlsx",
  "file-chart-column": "ipynb mmd ppt pptx",
  "file-json": "json json5 jsonc",
  "file-braces": "gql graphql proto",
  "file-diff": "diff patch",
  "file-terminal": "bash bat cmd fish nu ps1 sh zsh",
  "file-cog": "gradle",
  "file-axis-3d": "blend fbx glb gltf obj stl",
  "file-lock": "lock p12 pfx",
};

const FILE_NAMES: Record<string, string> = {
  "file-sliders":
    ".babelrc .dockerignore .editorconfig .eslintrc .eslintrc.cjs .eslintrc.js .eslintrc.yaml .eslintrc.yml .gitattributes .gitignore .npmrc .prettierrc .prettierrc.yaml .prettierrc.yml components.json postcss.config.cjs postcss.config.js postcss.config.mjs postcss.config.ts tailwind.config.cjs tailwind.config.js tailwind.config.mjs tailwind.config.ts tsconfig.json vite.config.js vite.config.mjs vite.config.ts vitest.config.js vitest.config.mjs vitest.config.ts",
  "file-json": ".eslintrc.json .prettierrc.json",
  "file-text":
    "adoc authors changelog changelog.md contributing contributing.md readme readme.md todo",
  "file-box":
    "bun.lock bun.lockb cargo.lock cargo.toml composer.json composer.lock gemfile go.mod go.sum package-lock.json package.json pipfile pnpm-lock.yaml pnpm-workspace.yaml poetry.lock pom.xml pyproject.toml requirements-dev.txt requirements.txt yarn.lock",
  "file-key": "codeowners copying license notice",
  "file-lock": "security security.md",
  "file-cog": "cmakelists.txt dockerfile meson.build settings.gradle settings.gradle.kts",
  "file-terminal": "makefile",
};

const FILE_ICON_BY_EXTENSION = new Map<string, string>();
const FILE_ICON_BY_NAME = new Map<string, string>();

for (const [icon, extensions] of Object.entries(FILE_ICONS))
  for (const extension of extensions.split(" ")) FILE_ICON_BY_EXTENSION.set(extension, icon);

for (const [icon, names] of Object.entries(FILE_NAMES))
  for (const name of names.split(" ")) FILE_ICON_BY_NAME.set(name, icon);

export function fileIcon(name: string): string {
  const lower = name.toLowerCase();
  const dot = lower.lastIndexOf(".");
  const namedIcon = FILE_ICON_BY_NAME.get(lower);
  if (namedIcon) return namedIcon;
  if (lower === ".env" || lower.startsWith(".env.")) return "file-lock";
  if (lower === "dockerfile" || lower.startsWith("dockerfile.")) return "file-cog";
  if (lower === "makefile" || lower.startsWith("makefile.")) return "file-terminal";
  for (const compound of ["tar.bz2", "tar.gz", "tar.xz"])
    if (lower.endsWith(`.${compound}`)) return "file-archive";
  return FILE_ICON_BY_EXTENSION.get(dot > 0 ? lower.slice(dot + 1) : "") ?? "file";
}
