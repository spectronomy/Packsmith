<p align="center"><img src="docs/images/pages/security.webp" alt="Security. What Pixlama can reach and where it is in the code" width="100%"></p>

## Report a problem

If you found something that could harm people who use Pixlama, please don't open a public issue. Write to **spectronomy** on Discord and say how to repeat it. Fixes come out as a new [release](https://github.com/spectronomy/Pixlama/releases/latest).

## Check it yourself

Everything here can be found in the code.

| What | Where |
|---|---|
| The update check asks GitHub about this repository only. A new file replaces the old one only if its SHA-256 matches | [`Update.cs`](src/Update.cs) |
| Packs from Modrinth come only from `cdn.modrinth.com` and must match its SHA-512 | [`Online.cs`](src/Online.cs) |
| CurseForge opens in a separate window with no link to the program. It opens only pages on `curseforge.com` and `forgecdn.net` and accepts only ZIP files. The site itself loads its own ads | [`Online.cs`](src/Online.cs) |
| Minecraft files come only from Mojang and must match their SHA-1 | [`Clients.cs`](src/Clients.cs) |
| Downloaded packs with programs or scripts inside are refused | `AcceptZip` in [`Online.cs`](src/Online.cs) |
| A pack can't write outside its own folder | `Pack.Safe` in [`Pack.cs`](src/Pack.cs) |
| The page inside the window can't reach the internet, the program answers all of its requests | `WebResourceRequested` in [`Program.cs`](src/Program.cs) |

The only programs Pixlama starts are File Explorer, to show you a file, and itself after an update.

## What it reads and writes

- **Reads** `%APPDATA%\.minecraft`: installed versions, translations and your resource packs.
- **Writes** `%LOCALAPPDATA%\Pixlama`: settings, autosave, drawings, downloaded packs and game versions. .NET unpacks its own libraries to `%TEMP%\.net\Pixlama`.
- **Writes where you choose** when you save a project or export a pack.
- **Replaces `Pixlama.exe`** when you click Update.

To remove Pixlama, delete `Pixlama.exe` and the `%LOCALAPPDATA%\Pixlama` folder. Save your exported packs and projects somewhere else first.

WebView2, the part of Windows that draws the page, is made by Microsoft and has its [own privacy rules](https://learn.microsoft.com/microsoft-edge/webview2/concepts/data-privacy).
