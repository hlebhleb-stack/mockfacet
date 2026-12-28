# MockFacet for Figma Design

This is the classic plugin for Plugins & widgets. It bundles the same editor as the website. Public device models, scene art and lighting load from mockfacet.com. The selected artwork stays local. The plugin does not share the website's authentication or cloud projects.

## Run locally

Run `npm ci` and `npm run build:figma` from the repository root. In Figma Desktop, select Plugins → Development → Import plugin from manifest and choose `figma-plugin/plugin/manifest.json`. Use a separate Figma-issued ID via FIGMA_PLUGIN_ID if publishing a fork.

Select a portrait frame or image and choose **Use selection**. Pick a 3D device or photo scene, adjust the view and choose **Insert image** to add the rendered still next to the selection. **Insert layers** on a front-facing 3D device creates a separate body, masked screen, camera and optional background. Keep the screen visible. The result is a snapshot of the current pose. Edit the image fill under Screen → Artwork to replace it.

File downloads and available video encoders depend on the Figma host. Use the website for browser downloads if the host blocks them.

## Demo

The [UI recording](listing/demo.webm) uses synthetic artwork and a local test harness for the selection and layer messages. Run `node figma-plugin/demo.mjs` after building with Playwright Chromium installed to reproduce the recording.
