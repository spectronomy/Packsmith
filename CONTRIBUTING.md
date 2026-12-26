<p align="center"><img src="docs/images/pages/contributing.webp" alt="Contributing. How to change Pixlama" width="100%"></p>

Bugs, ideas and fixes are welcome, in English or Russian.

## Report a bug

[Open an issue](https://github.com/spectronomy/Pixlama/issues/new/choose) and say what you did, what you expected and what happened. The Pixlama version is in Settings → Updates. If the bug is in one pack, add a link to that pack.

Found something that could harm people? Read [SECURITY.md](SECURITY.md) first.

## Change the code

For anything bigger than a small fix, open an issue first so we can agree on it.

1. Fork the repository and make a branch.
2. Build it as shown in the [README](README.md#build-it-yourself). [src/README.md](src/README.md) shows where things are.
3. Keep to the style of the file you are in: one space for indentation, no framework, no new dependency for a few lines of code.
4. Run `npm test` in `src`. If you change how something works, add a test next to the others.
5. Try the change in the program, in Russian and in English.
6. Open a pull request and say what changed. For anything visible, add a picture.

GitHub runs the tests and builds the `.exe` for every pull request.

Your changes are shared under the same [license](LICENSE) as Pixlama, and you keep the rights to them.

## Make a release

This part is for the maintainer.

1. Raise the version in `src/Pixlama.csproj` and `src/package.json`, add the changes to `src/welcome.js` and [CHANGELOG.md](CHANGELOG.md). Put the banner of the version in `docs/images/versions`. If there is none yet, use `new.webp`.
2. Run `./build.ps1` in `src`.
3. Publish both files. Pixlama updates itself by these exact names:

```powershell
gh release create v0.0.0 ../Release/Pixlama.exe ../Release/Pixlama.exe.sha256 --title "Pixlama 0.0.0" --notes-file notes.md
```

Write `notes.md` like this:

```markdown
### ![Pixlama 0.0.0](https://raw.githubusercontent.com/spectronomy/Pixlama/main/docs/images/versions/0.0.0.webp)

## What's new

- What changed

## Что нового

- Что изменилось

## Windows x64

Download button, docs and SHA-256, as in the last release
```

The program shows these notes in Settings → Updates as plain text. It skips headings and everything under **Windows x64**, so pictures and links go only there.
