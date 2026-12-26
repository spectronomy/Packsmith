<p align="center">
  <a href="https://www.spectralmods.org/pixlama"><img src="docs/images/banner.webp" alt="Pixlama by Spectral Team. Mix Minecraft resource packs block by block and save the result as your own." width="100%"></a>
</p>

<p align="center">
  <a href="https://github.com/spectronomy/Pixlama/releases/latest/download/Pixlama.exe"><img src="docs/images/download.png" alt="Download Pixlama for Windows" height="48"></a>
  <a href="https://www.spectralmods.org/pixlama/docs"><img src="docs/images/pages/button-docs.png" alt="Docs" height="48"></a>
  <a href="https://www.spectralmods.org/pixlama"><img src="docs/images/pages/button-website.png" alt="Website" height="48"></a>
</p>

<p align="center">
  <a href="README.ru.md">Русский</a> ·
  <a href="CHANGELOG.md">What's new</a> ·
  <a href="#is-it-safe">Is it safe?</a> ·
  <a href="#build-it-yourself">Build it yourself</a>
</p>

You like the barrel from one resource pack and the crafting table from another. Minecraft can only stack whole packs. Pixlama lets you pick block by block and saves your mix as one pack.

<p align="center">
  <img src="docs/images/demo.webp" alt="The crafting table from Reimagined goes into a new pack: pick it, look at it from all sides, compare before and after, apply." width="880">
</p>

<p align="center"><sub>On screen: Minecraft, <a href="https://modrinth.com/resourcepack/resprited">Resprited</a> by Infernalizard and <a href="https://modrinth.com/resourcepack/reimagined">Reimagined</a> by Reijvi.</sub></p>

## <img align="left" src="docs/images/pages/tile-can.png" alt="" width="32">What you can do

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/merge.webp" alt="The Transfer pack window with a list of files to add">
      <h3>Move a whole pack</h3>
      Add what is missing, replace what you have, or both. Your own edits stay, and one Ctrl+Z takes it all back.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/paint.webp" alt="A heart drawn on oak planks in the pixel editor">
      <h3>Draw textures</h3>
      Pencil, eraser, fill and color picker, right on the texture.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/models.webp" alt="Model JSON on the left, a lantern and sliders on the right">
      <h3>Edit models</h3>
      Change the JSON or drag a slider. The model changes right away.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/check.webp" alt="Pack check found a texture that is missing">
      <h3>No purple blocks</h3>
      Pixlama finds missing textures before you export and adds them from another open pack.
    </td>
  </tr>
</table>

You can also find packs on Modrinth and CurseForge without leaving the program, see your pack on the blocks of any Java release, or start a new pack from nothing. The packs you mix stay as they are: your result is saved as a new ZIP or folder.

## <img align="left" src="docs/images/pages/tile-start.png" alt="" width="32">Get started

1. Download [Pixlama.exe](https://github.com/spectronomy/Pixlama/releases/latest/download/Pixlama.exe). There is nothing to install, just open it.
2. Pick the pack you want to start from, then add the ones you want to take blocks from.

You need 64-bit Windows and [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/), which Windows 11 already has. Pixlama is made for packs for Minecraft Java 1.20.1 and newer.

Every button is explained in the [docs](https://www.spectralmods.org/pixlama/docs), with pictures. New here? Start with [your first pack](https://www.spectralmods.org/pixlama/docs/first-pack).

Pixlama starts in English and speaks Russian too: the switch is on the home screen. There is a [guide in Russian](docs/guide.ru.md) as well.

## <img align="left" src="docs/images/pages/tile-safe.png" alt="" width="32">Is it safe?

It's right to ask that about an .exe from the internet. The whole program is in [`src`](src), so you can check.

**Windows may warn you** the first time, because the file has no paid signature. To make sure you have our file, run this in PowerShell and compare the result with `Pixlama.exe.sha256` on the [release page](https://github.com/spectronomy/Pixlama/releases/latest):

```powershell
Get-FileHash .\Pixlama.exe
```

**What it connects to:**

| Address | Why | When |
|---|---|---|
| `api.github.com`, `github.com` | Looks for a new version of Pixlama and downloads it | Looks at every start, downloads only if you click Update |
| `piston-meta.mojang.com`, `piston-data.mojang.com`, `launcher.mojang.com` | List of Minecraft versions and the game file with the original blocks | List at every start, file only when you pick a version you don't have |
| `api.modrinth.com`, `cdn.modrinth.com` | Search and download packs | When you open Modrinth in the program |
| `curseforge.com`, `forgecdn.net` | The CurseForge site in a separate window | When you open it |

Pixlama itself has no account, no ads and no tracking code. CurseForge is the usual website, so it loads its own ads. The program doesn't need administrator rights and doesn't run anything from the packs you open. Its own files are in `%LOCALAPPDATA%\Pixlama`.

[SECURITY.md](SECURITY.md) shows where each of these is in the code.

## <img align="left" src="docs/images/pages/tile-build.png" alt="" width="32">Build it yourself

You need 64-bit Windows, [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) and [Node.js 22](https://nodejs.org) or newer.

```powershell
git clone https://github.com/spectronomy/Pixlama.git
cd Pixlama/src
npm ci
npm test
./build.ps1
```

`Pixlama.exe` appears in the `Release` folder. GitHub also [builds the program](https://github.com/spectronomy/Pixlama/actions/workflows/build.yml) from this code after every change, and you can open the log or download that build.

The window is C# on .NET 8, everything inside it is plain JavaScript with three.js and CodeMirror. [src/README.md](src/README.md) shows how it fits together, [CONTRIBUTING.md](CONTRIBUTING.md) has the rules for changes.

## <img align="left" src="docs/images/pages/tile-bug.png" alt="" width="32">Found a bug or have an idea?

[Open an issue](https://github.com/spectronomy/Pixlama/issues/new/choose). Russian and English are both fine.

## <img align="left" src="docs/images/pages/tile-license.png" alt="" width="32">License

Pixlama is shared under the [Spectral Community License 1.0](LICENSE). In short:

- Use it for anything, read the code, build it, change it and share it for free.
- What you make with it is yours. That includes packs you sell.
- If you share a copy, keep the license, credit Pixlama by Spectral with a link here and give people the source. Mark a changed version as unofficial.
- To sell Pixlama or charge for access to it, get written permission first.

The full text decides. The libraries inside have their own licenses. You can read them in the program under View → Licenses.

<p align="center">
  <br>
  Made by <a href="https://www.spectralmods.org">Spectral</a><br>
  <sub>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</sub>
</p>
