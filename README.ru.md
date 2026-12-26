<p align="center">
  <a href="https://www.spectralmods.org/pixlama"><img src="docs/images/banner.webp" alt="Pixlama от Spectral Team" width="100%"></a>
</p>

<p align="center">
  <a href="https://github.com/spectronomy/Pixlama/releases/latest/download/Pixlama.exe"><img src="docs/images/pages/button-downloadru.png" alt="Скачать Pixlama для Windows" height="48"></a>
  <a href="https://www.spectralmods.org/pixlama/docs"><img src="docs/images/pages/button-docsru.png" alt="Документация" height="48"></a>
  <a href="https://www.spectralmods.org/pixlama"><img src="docs/images/pages/button-websiteru.png" alt="Сайт" height="48"></a>
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="docs/guide.ru.md">Руководство</a> ·
  <a href="#это-безопасно">Это безопасно?</a> ·
  <a href="#собрать-самому">Собрать самому</a>
</p>

Тебе нравится бочка из одного ресурс-пака и верстак из другого. Minecraft умеет только складывать паки целиком. Pixlama даёт выбрать каждый блок отдельно и сохраняет всё одним паком.

<p align="center">
  <img src="docs/images/demo.webp" alt="Верстак из Reimagined переходит в новый пак" width="880">
</p>

<p align="center"><sub>В ролике: Minecraft, <a href="https://modrinth.com/resourcepack/resprited">Resprited</a> от Infernalizard и <a href="https://modrinth.com/resourcepack/reimagined">Reimagined</a> от Reijvi.</sub></p>

## <img align="left" src="docs/images/pages/tile-can.png" alt="" width="32">Что умеет

- **Переносить пак целиком.** Добавить недостающее, заменить старое или всё сразу. Твои правки остаются, один Ctrl+Z отменяет перенос.
- **Рисовать текстуры.** Карандаш, ластик, заливка и пипетка прямо на текстуре.
- **Менять модели.** Правь JSON или двигай ползунок, модель меняется сразу.
- **Находить фиолетовые блоки.** Перед экспортом Pixlama ищет пропавшие текстуры и берёт их из другого открытого пака.
- **Искать паки на Modrinth и CurseForge**, не выходя из программы.

Паки, из которых ты собираешь, не меняются: результат сохраняется новым ZIP или папкой.

## <img align="left" src="docs/images/pages/tile-start.png" alt="" width="32">Как начать

1. Скачай [Pixlama.exe](https://github.com/spectronomy/Pixlama/releases/latest/download/Pixlama.exe). Устанавливать ничего не нужно, просто открой.
2. Выбери пак, с которого начнёшь, и добавь те, откуда хочешь взять блоки.
3. Все кнопки описаны в [руководстве](docs/guide.ru.md) на русском и в [документации](https://www.spectralmods.org/pixlama/docs) с картинками, она на английском.

Pixlama запускается на английском. Русский включается кнопкой на главном экране.

Нужны 64-битная Windows и [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/), в Windows 11 он уже есть. Pixlama рассчитана на паки для Minecraft Java 1.20.1 и новее.

## <img align="left" src="docs/images/pages/tile-safe.png" alt="" width="32">Это безопасно?

Спрашивать так про .exe из интернета правильно. Весь код программы лежит в папке [`src`](src), его можно проверить.

**Windows может предупредить** при первом запуске, потому что у файла нет платной подписи. Чтобы убедиться, что файл наш, выполни это в PowerShell и сравни результат с `Pixlama.exe.sha256` на [странице релиза](https://github.com/spectronomy/Pixlama/releases/latest):

```powershell
Get-FileHash .\Pixlama.exe
```

**Куда подключается:**

| Адрес | Зачем | Когда |
|---|---|---|
| `api.github.com`, `github.com` | Ищет новую версию Pixlama и скачивает её | Ищет при каждом запуске, скачивает только по кнопке «Обновить» |
| `piston-meta.mojang.com`, `piston-data.mojang.com`, `launcher.mojang.com` | Список версий Minecraft и файл игры с обычными блоками | Список при каждом запуске, файл только когда выбираешь версию, которой у тебя нет |
| `api.modrinth.com`, `cdn.modrinth.com` | Поиск и скачивание паков | Когда открываешь Modrinth в программе |
| `curseforge.com`, `forgecdn.net` | Сайт CurseForge в отдельном окне | Когда открываешь его |

В самой Pixlama нет аккаунта, рекламы и кода для слежки. CurseForge открывается как обычный сайт, поэтому реклама у него своя. Программе не нужны права администратора, и она не запускает ничего из открытых паков. Свои файлы она хранит в `%LOCALAPPDATA%\Pixlama`.

В [SECURITY.md](SECURITY.md) показано, где это в коде.

## <img align="left" src="docs/images/pages/tile-build.png" alt="" width="32">Собрать самому

Нужны 64-битная Windows, [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) и [Node.js 22](https://nodejs.org) или новее.

```powershell
git clone https://github.com/spectronomy/Pixlama.git
cd Pixlama/src
npm ci
npm test
./build.ps1
```

`Pixlama.exe` появится в папке `Release`. GitHub тоже [собирает программу](https://github.com/spectronomy/Pixlama/actions/workflows/build.yml) из этого кода после каждого изменения: можно открыть журнал или скачать ту сборку.

Как всё устроено внутри, написано в [src/README.md](src/README.md), правила для правок в [CONTRIBUTING.md](CONTRIBUTING.md).

## <img align="left" src="docs/images/pages/tile-bug.png" alt="" width="32">Нашёл баг или есть идея?

[Создай обращение](https://github.com/spectronomy/Pixlama/issues/new/choose), можно на русском.

## <img align="left" src="docs/images/pages/tile-license.png" alt="" width="32">Лицензия

Pixlama распространяется по [Spectral Community License 1.0](LICENSE). Коротко:

- Пользуйся для чего угодно, читай код, собирай, меняй и делись бесплатно.
- Всё, что ты сделал в Pixlama, твоё. Даже паки, которые продаёшь.
- Делишься копией: оставь лицензию, укажи Pixlama by Spectral со ссылкой сюда и дай исходный код. Изменённую версию пометь как неофициальную.
- Чтобы продавать Pixlama или брать деньги за доступ к ней, сначала получи письменное разрешение.

Решает полный текст, он на английском. У библиотек внутри свои лицензии, их можно прочитать в программе: «Вид» → «Лицензии».

<p align="center">
  <br>
  Сделано в <a href="https://www.spectralmods.org">Spectral</a><br>
  <sub>Это не официальный продукт Minecraft. Он не одобрен Mojang или Microsoft и не связан с ними.</sub>
</p>
