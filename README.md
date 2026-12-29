# MockFacet

MockFacet is a browser-based studio for creating device mockups from screenshots and videos. Place your media in a scene or find your own angle with an interactive 3D device.

[Open MockFacet](https://mockfacet.com) · [Follow @mockfacet on X](https://x.com/mockfacet)

## Make a mockup

1. Start on the 3D canvas or open the grid in the top left to browse mockups. The sun and moon toggle the interface theme without affecting your output.
2. Select **Add media**, drag a file onto the page, or paste a screenshot. Use PNG, JPEG, or WebP for images and MP4 or WebM for video. For Figma designs, use **Copy as PNG**. Start with a screen-only image without a device frame.
3. Use **Adjust** to change brightness, reflections, or crop position. A source size of 1206 × 2622 matches the current device display.
4. Open the aspect ratio beside **Export**. Choose a frame and, for a 3D device, a background. Select **Export** to download the result without editor controls.

**Auto** uses 4:5 in portrait and 16:9 in landscape. Pick a specific ratio to keep the same framing when you rotate the screen or open a saved project on another device. Older 3D projects open in Auto. If the saved browser proportions differ from the presets, select **Original** to restore them.

The editor runs in your browser. Refreshing the page clears unsaved work. A heart bookmarks a mockup template. Sign in to sync Saved and Recent across devices.

## Edit a layered mockup

Turn the 3D device so its screen is visible. Choose **Layers** beside **Adjust**. MockFacet renders the body, display and front camera separately from the same 3D pose, with your zoom, lighting and finish. Pause a video or animated background to choose a still.

- **Copy to Figma** renders each part separately at up to 4096 pixels on its longest side. The frame and layers fit the visible pixels at the original design scale. If you choose a background, a full-size scene frame holds the gradient and the phone. Paste into Figma Design, expand **Screen** and replace **Artwork** above **Screen mask**. Toggle **Dynamic Island** independently. The mask clips new artwork to the display. Align the perspective yourself if replacing artwork on an angled phone.
- **Download layers** creates a ZIP of transparent PNGs with identical dimensions. In After Effects, center the layers at 100% scale. Use **Screen.png** as an alpha matte, with **Body** underneath and **Dynamic Island** on top. The included text file lists the four Corner Pin coordinates for a full-frame precomp.

An optional **Background** layer holds the selected gradient. Layers are rendered images of a single pose. You can change the angle in MockFacet before exporting again.

## Continue on another device

1. Sign in before editing. Click the cloud icon in the editor, enter a name and choose **Save project**. This uploads the original file (up to 50 MB), a thumbnail and the editor settings to your private account.
2. On the other device, sign in to the same account and select **Account → Projects**. Open the project to continue editing. The browser must support the original video codec.
3. Use **Save changes** to update the project or **Save a copy** for a separate version. If another device updated the project, reopen it or save your edits as a copy. Delete a project from the list with the trash icon.

## Scenes and devices

- **Scenes** include Backlight, Frosted glass, Silver lines, and Noir / Daylight. Silver lines and Noir / Daylight have lighting switches. Scene exports support 3840 × 2160, 1920 × 1080, 1080 × 1350, 1080 × 1080, and 1080 × 1920. Video exports use MP4 when the browser supports the required encoder and fall back to WebM.
- **Devices** include interactive 360° models of the iPhone 18 Pro (Silver, Black, Glacier, Burgundy) and the iPhone 17 (Lavender, Sage, Mist Blue, White, Black). Each model remembers its own finish during the session. Select a color on the catalog card or in the editor. The default **Transparent** setting exports PNG or WebM with alpha. In Auto at 1× with the device centered, transparent exports fit the phone with a small margin. A fixed format keeps the entire frame.
- **Orbit camera** beside Zoom changes your viewpoint when you drag. Shift-drag to pan. Camera angles can be recorded on the timeline.
- **Background** starts in Pearl. Graphite is a darker studio. Both follow the phone with a soft reflection and a shadow controlled by **Adjust → Light direction**. Horizon glows from below. Choose Transparent for a cutout. Pause to pick a frame, then choose **Export → Image** for a PNG of the entire stage. **Export → Video** creates a seamless 12-second loop for a still screen or keeps the duration of an uploaded clip. The browser uses MP4 when supported and falls back to WebM.
- **Adjust → Light direction** moves the studio lighting around the 3D device. Tap the ring or drag its white handle. Angles run clockwise from the top. With the dial focused, press an arrow key for 15° steps or hold Shift for 1° steps. The light stays in place as you rotate the phone and carries over to image and video exports. **Reset** in Adjust restores the top-left light (315°) and the other adjustments.
- **Zoom** ranges from 0.25× to 16×. Drag left from 1× to leave more room around the phone. Each doubling uses the same amount of slider travel. Drag to rotate at any scale. Select **Move device** to drag the phone horizontally or vertically at any scale. Select it again to rotate. Shift-drag also moves the phone. When zoomed, pan with two fingers. PNG and video exports use the visible area. Use **Reset rotation** to restore the centered 1× view.
- **Rotation** works by dragging across the device. Drag in an arc near the canvas edge, twist with two fingers, or scroll over the device to rotate it in the plane of the screen. On a keyboard, use the arrow keys to change the angle and `[` or `]` to roll the device. Hold Shift for 1° steps instead of 5°. **Reset rotation** centers the device and restores the front view at 1×.

Press **⌘K**, **Ctrl+K**, or **/** to focus search. Try “iPhone 18 Pro on metal,” “in hand,” or “transparent background.” Search matches local tags, synonyms, common typos, and keyboard layout mismatches. Model numbers require an exact match. Use the Down Arrow to focus a result and Enter to open it.

## Run locally

```sh
npm ci
npm run build
npm start
```

Open [localhost:4178](http://localhost:4178). The build also creates a standalone `MockFacet.html` that can be opened directly in a browser. The served build uses `web.html` and the files listed in `web-assets.json`.

`npm run build:vercel` builds the static site into `dist/`.

## Optional accounts

Anyone can browse, edit, and export mockups without signing in. The website displays the Sign up button only when a Supabase project and at least one sign-in method are configured. Existing users can select **Already have an account? Sign in** in the registration dialog. The standalone HTML remains offline.

Set these build environment variables on Vercel, or export them before running the build locally:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project origin, such as `https://<project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | The browser-safe `sb_publishable_…` key |
| `MOCKFACET_AUTH_METHODS` | Comma-separated list of configured methods, for example `email,github,x,google` |

1. In Supabase Auth URL Configuration, set the Site URL to `https://mockfacet.com` and allow `http://localhost:4178/` for local testing.
2. For email login and registration, enable email confirmations and use the six-digit `{{ .Token }}` in both the **Confirm signup** and **Magic Link** email templates. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before opening registration to the public.
3. Enable each provider in Supabase Auth. Use the callback URL shown by Supabase when creating the [GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [X](https://supabase.com/docs/guides/auth/social-sign-in/auth-twitter), and [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) applications. Store provider credentials in Supabase.
4. On a new Supabase instance, apply the [projects migration](supabase/migrations/20261217161624_mockfacet_projects.sql) once. It creates a private Storage bucket and a table with per-owner access policies. The browser only needs the publishable key.
5. Rebuild and verify each configured provider against the public domain before publishing the sign-in options.

Supabase Auth stores account identities and small per-card preferences in user metadata. Saved and Recent sync card IDs and timestamps. Each browser queues offline edits for the signed-in account. Open Account to check sync status or retry. The browser remembers the last successful sign-in method.

To bring older favorites into an account, open the site in the browser where you saved them and sign in. Existing account changes take priority over older browser data. Guest history stays on that device. Media stays local until you explicitly save a project. Contact the address on the Privacy page to request account deletion.

## Rendering and assets

- [`model/web_model.py`](model/web_model.py) converts the Pro USDZ model into a GLB with shared geometry and textures and four `KHR_materials_variants` finishes. [`model/iphone17.py`](model/iphone17.py) converts [Apple’s iPhone 17 AR model](https://www.apple.com/iphone-17/) with its original Lavender finish. The other four finishes use the Apple swatches and rear-view product images as color references. The WebGL renderer uses HDR lighting, four area lights, and materials defined in [`materials.js`](materials.js). A software renderer uses the same geometry with simpler lighting when WebGL is unavailable.
- The Silver lines environment is generated by [`model/silver.py`](model/silver.py) and rendered in Blender Cycles at 3840 × 2160. The browser replaces the screen content using a projected mask. Handheld scenes use occlusion masks to keep fingers in front of the screen. The Frosted glass and Noir source images were generated at 1672 × 941 and are upscaled for 4K exports.
- The studio environment map is [Blocky Photo Studio](https://polyhaven.com/a/blocky_photo_studio) by Sergej Majboroda, via Poly Haven. The default screen image is [`assets/images.jpeg`](assets/images.jpeg).
- The catalog uses pre-rendered `assets/preview*.webp` files for the default screen and renders custom previews as needed. Regenerate the matching preview when changing a scene asset. Build with `NO_THUMBS=1 npm run build` to skip pre-rendered previews.

### Regenerate the 3D assets and previews

The render commands below were written for macOS with Python 3.11, bpy 4.5.3, NumPy 1.26.4, SciPy 1.17.1, and Shapely 2.2.0. Omit `METAL=1` for CPU rendering.

```sh
python model/iphone17.py
python model/web_model.py
for finish in Silver Black Glacier Burgundy; do
  APPLE_FINISH="$finish" python model/verify.py || exit 1
done
METAL=1 python model/render.py 33 34 36
METAL=1 SIZE=6 python model/render.py 38
npm run build
node tests/covers.mjs
npm run build
```

## Tests

Run `npm run build` before browser tests. Install Playwright's browser engines with `npx playwright install chromium webkit`. Each browser suite starts its own local server.

| Command | Coverage |
| --- | --- |
| `npm test` | Catalog search and scene grouping |
| `npm run test:ui` | Catalog, editor, responsive layouts, lighting, policy pages, and standalone HTML |
| `npm run test:mobile` | Mobile layouts, touch controls, transitions, and reduced motion |
| `npm run test:exports` | PNG export sizes and device renders |
| `npm run test:video` | Video playback, export, transparency, and cancellation |

Browser suites use Chromium by default. To run a suite in WebKit, prefix the command with `BROWSER=webkit`, for example `BROWSER=webkit npm run test:mobile`.

## Contributors

- [OpenAI Codex](https://openai.com/codex/) helped implement features, fix bugs, test the editor, and maintain the documentation.
