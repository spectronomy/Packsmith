<p align="center"><img src="../docs/images/pages/source.webp" alt="Source code. How the program fits together" width="100%"></p>

Pixlama is one `.exe`. The window, files and network are C# on .NET 8. Everything you see inside the window is a web page in WebView2, written in plain JavaScript without a framework.

```
main.js and other modules ── { seq, op, … } ──▶ Program.cs, Command()
                          ◀── { seq, value } or { seq, error } ──
```

The page asks for everything by name (`op`): open a pack, read a file, export. `rpc()` in `main.js` sends the message, the `switch` in `Program.cs` answers it. The page has no other way out: `Program.cs` answers every request it makes, and an address it doesn't know gets a 404.

## C#

| File | What it does |
|---|---|
| `Program.cs` | The window, the link to the page and every `op` |
| `Pack.cs` | Reads a ZIP or folder, checks its paths and sizes. `Writer` in the same file exports the result |
| `Studio.cs` | Recent projects and recipes, including `--check` and `--build` for the command line |
| `Online.cs` | Modrinth, the CurseForge window and the Downloads folder |
| `Clients.cs` | Minecraft versions from Mojang |
| `Update.cs` | Updates from GitHub Releases |

## JavaScript

| File | What it does |
|---|---|
| `main.js` | App state, catalog, menus, shortcuts, undo and export |
| `studio.js`, `workspace.js` | Tabs, the Build, Edit and Check workspaces, saving a session |
| `models.js` | Finds the models, textures and block states an asset needs, and its category |
| `render.js` | The 3D view on three.js |
| `transfer.js`, `packMerge.js` | Moving chosen assets and whole packs |
| `audit.js`, `tools.js` | Pack check, layers, base update and recipes |
| `editors.js`, `paint.js` | JSON and pixel editors |
| `catalog.js` | The Modrinth, CurseForge and Downloads dialog |
| `newAssets.js`, `description.js` | New textures and models, pack name and formatted description |
| `mcfont.js` | Builds a font from the glyphs of the Minecraft version on your computer |
| `appearance.js`, `picker.js`, `textMenu.js`, `pixelicons.js`, `welcome.js` | Themes, dropdowns, right-click menu, icons, home screen |
| `i18n.js`, `english.json` | Russian text is the key, English is in the dictionary |

## Things to know before you change something

- **Edits don't touch the packs.** An edit is a pair "path → where to take the file from". Undo and redo keep lists of such pairs, and files are written only on export.
- **Drawings are stored by hash** in `%LOCALAPPDATA%\Pixlama\paint`, so a project keeps only their id.
- **Some old names stay on purpose.** The program was called Packsmith until 0.8.0. The `https://packsmith.local/` origin keeps that name because the settings are stored under it. On start `MoveHome` renames the old data folder, and `Relocate` fixes pack paths in old projects. `.packsmith` files still open.
- **Paths from packs are not trusted.** Send them through `Pack.Safe` in C# or `safeAssetPath` in JavaScript.
- **Every new phrase needs both languages:** `tr("…")` plus a line in `english.json` in JavaScript, `Ui.T("…","…")` in C#.

`npm test` covers models, pack check, transfers, projects, descriptions, themes, translation and the font. `build.ps1` bundles the page with esbuild, collects the licenses and publishes the `.exe`.
