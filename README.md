<div align="center">

# Headshot Studio

**Turn any portrait photo into a clean, well-framed headshot, right in your browser.**

[![Live demo](https://img.shields.io/badge/Live_demo-headshot--studio--theta.vercel.app-f2b441?style=for-the-badge)](https://headshot-studio-theta.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)

<img src="docs/screenshot.jpg" alt="Headshot Studio with a portrait loaded: the suggested 4:5 crop is outlined on the photo, and a live preview of the result sits in the side panel." width="100%" />

</div>

<br />

Drop in a photo and Headshot Studio suggests a headshot crop straight away. From there you can move it, resize it, try a different shape, and download the result at full resolution.

Your photo never leaves your device. Reading the file, cropping it and saving the result all happen locally in your browser, so there's nothing to upload and nothing stored on a server.

## Highlights

- **An instant starting point.** A 4:5 crop placed where faces usually sit in a portrait, ready the moment the photo loads.
- **A crop editor that feels natural.** Drag the crop around, resize it from any corner or edge, lock it to 4:5, 3:4 or 1:1, or go free-form.
- **What you see is what you get.** The live preview shows exactly the image you'll download, with its size and format.
- **Full-quality output.** Pixels are copied straight from your original photo, never from a scaled-down copy. Save as JPEG, or as PNG to keep transparency.
- **Friendly to keyboards and screen readers.** Every control can be reached and used without a mouse, and changes are announced as you make them.
- **Comfortable on desktop and tablet.** Larger handles kick in automatically on touch screens.
- **Helpful when things go wrong.** Wrong file types, damaged images and oversized files get a clear message, and your current photo stays put.

## How to use it

1. **Add a photo.** Drag it onto the page or click **Choose photo**. JPEG, PNG and WebP files up to 10 MB are supported.
2. **Check the suggestion.** The highlighted area is the suggested headshot. Everything outside it is dimmed.
3. **Adjust it.** Drag inside the crop to move it, or drag a corner or edge to resize it. Pick an aspect ratio in the side panel, and press **Reset to AI Suggestion** whenever you want to start over.
4. **Export.** Choose JPEG or PNG and press **Export cropped image**. The file is saved with its size in the name, for example `portrait-headshot-1798x2248.jpg`.

To swap photos, just drop a new one anywhere on the page.

### Keyboard controls

| Where                                         | Keys                             | What happens                                                                                               |
| --------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Crop area                                     | Arrow keys                       | Move the crop. Hold <kbd>Shift</kbd> for bigger steps.                                                     |
| Edge handles (reach them with <kbd>Tab</kbd>) | Arrow keys                       | Move that edge. Hold <kbd>Shift</kbd>, or use <kbd>Page Up</kbd> / <kbd>Page Down</kbd>, for bigger steps. |
| Edge handles                                  | <kbd>Home</kbd> / <kbd>End</kbd> | Push the edge as far as it can go in either direction.                                                     |

## About the suggestion

The suggestion is a simple, predictable rule rather than face detection, and the app says so on screen.

It assumes the face sits on the centre line about a third of the way down the photo, which is where it usually is in a portrait. The crop is 4:5, takes up to 60% of the photo's height (less if the photo is too narrow), and places the face 40% of the way down so there's a little headroom above it.

Because it's a fixed rule, the same photo always gets the same suggestion, and it appears instantly with nothing to download. The trade-off is that it can't find someone standing off to one side. That's exactly what the editor is for, and **Reset to AI Suggestion** will always take you back to where you started.

## Under the hood

A few decisions shaped how this works:

- **A hand-built editor instead of a crop library.** Libraries like react-image-crop drop their edge handles once the aspect ratio is locked. Writing the editor directly made it possible to keep all eight handles, guarantee pixel-exact exports, and make the edges proper keyboard controls.
- **One source of truth, measured in real pixels.** The crop is stored as whole pixels of the original photo. The on-screen box is derived from that, so resizing the window or rotating a tablet never shifts your crop.
- **Smooth resizing with a locked ratio.** Corner drags follow the box's diagonal, so the crop grows and shrinks steadily instead of jumping as your pointer changes direction.
- **A preview that costs almost nothing.** The live preview is plain CSS on the already-loaded image. Nothing is redrawn on a canvas while you drag.
- **Careful with files.** Files are checked by their actual contents, not just their extension. If you replace a photo and the new one fails to load, the old one stays. If you pick several photos in quick succession, only the latest one wins.
- **Clean exports.** The crop is copied 1:1 from the original. JPEGs are saved at 92% quality on a white background, and PNGs are lossless. Location and camera details from the original photo aren't carried over, and photos taken sideways on a phone come out the right way up.

In Chromium on a 24-megapixel photo, with the CPU slowed down four times, the time from moving the pointer to seeing the update stayed under 17 ms (one frame at 60 fps).

## Getting started

You'll need **Node.js 22.18 or newer**. Node 24 is recommended and is pinned in `.nvmrc`.

```bash
git clone https://github.com/Akshay9024/headshot-studio.git
cd headshot-studio
nvm use      # optional: switches to the Node version in .nvmrc
npm ci
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

| Command             | What it does                  |
| ------------------- | ----------------------------- |
| `npm run dev`       | Starts the development server |
| `npm run build`     | Creates a production build    |
| `npm start`         | Serves the production build   |
| `npm test`          | Runs the crop geometry tests  |
| `npm run lint`      | Checks the code with ESLint   |
| `npm run typecheck` | Checks types with TypeScript  |

> **Trying it on a phone or tablet on the same Wi-Fi?** Use `npm run build && npm start` and open `http://<your-computer's-IP>:3000`. The development server only allows `localhost` by default, so the page loads on other devices but doesn't respond.

## Project structure

```text
app/
  layout.tsx            Fonts, page metadata and the root layout
  page.tsx              Renders the studio
  globals.css           Colour theme, crop handles and overlay styles
components/
  headshot-studio.tsx   Owns the app state: loading, editing and exporting
  crop-editor.tsx       The photo, the crop box and its handles (mouse, touch and keyboard)
  crop-controls.tsx     Side panel: aspect ratio, format, reset and export
  crop-preview.tsx      Live preview of the exported image
  studio-header.tsx     Header with the photo thumbnail and Replace button
  upload-dropzone.tsx   The welcome screen and drop zone
lib/
  crop-geometry.ts      Pure crop maths: suggest, move, resize, change ratio
  crop-geometry.test.ts Tests for the crop maths
  image-file.ts         File checks and full-resolution export
```

## Testing

`npm test` runs the geometry tests with Node's built-in test runner. Alongside hand-worked examples, they put the resize logic through around 20,000 random cases and check that the crop:

- always stays inside the photo
- keeps its ratio
- never jumps when the pointer moves a pixel
- never drifts after repeated back-and-forth edits

Beyond the unit tests, the interface was checked in Chromium and WebKit at desktop, tablet and phone sizes. Those checks included comparing exported files pixel by pixel against the original photo.

## Known limitations

- **No face detection.** The suggestion is a fixed rule, so off-centre subjects need a manual nudge.

- **One photo at a time.**
- **Resizing needs a drag or the keyboard.** There's no tap-only way to resize yet.

## Credits

- [Geist and Geist Mono](https://vercel.com/font) by Vercel, used under the SIL Open Font License (see `app/fonts/OFL.txt`).
- The screenshot uses _Always smile_ from [Unsplash](https://unsplash.com), released under CC0 and found via [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Always_smile_(Unsplash).jpg>).

<div align="center">
<br />
<sub>Built by <a href="https://github.com/Akshay9024">Akshay Mukkera</a></sub>
</div>
