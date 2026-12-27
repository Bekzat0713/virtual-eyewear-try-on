# Virtual Eyewear Try-On

Try on glasses in the browser with a webcam. The app finds face landmarks in real time with [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) and fits a frame to the face, either as a flat image or as a 3D model that turns with the head.

Camera frames are processed on the device and are never uploaded. The MediaPipe runtime and model are downloaded from public CDNs on first use.

## Features

- Live webcam preview with real-time face tracking
- **2D mode:** places a PNG frame using eye and nose-bridge landmarks for position, width and tilt
- **3D mode:** renders a Three.js frame with temple arms, driven by the head-pose matrix
- Several frames, each with its own fit defaults
- Sliders for scale, horizontal offset and vertical offset

## Tech stack

React, TypeScript, Vite, Tailwind CSS, Zustand, Three.js, MediaPipe Tasks Vision

## Run locally

Requires Node.js 18 or newer and a webcam.

```bash
npm ci
npm run dev
```

Open the printed URL and click **Start Camera**. Browsers allow camera access only on `localhost` or over HTTPS.

```bash
npm run build     # type-check and production build
npm run preview   # serve the production build
```

## How it works

1. `useCamera` connects the webcam stream to a `<video>` element.
2. `useFaceLandmarker` loads the MediaPipe model in video mode.
3. On each animation frame the app detects face landmarks.
4. `glassesGeometry.ts` converts eye and nose-bridge points into a center, width and roll angle.
5. The frame is drawn on a canvas (2D) or rendered with Three.js (3D). The 3D code is split into its own bundle and loads only when that mode is used.

## Project structure

```
src/
  components/   try-on stage, 2D and 3D overlays, controls
  hooks/        camera, face landmarker, image loading
  lib/          fitting geometry, 2D drawing, 3D frame models
  store/        Zustand store for the selected frame and adjustments
public/glasses/ sample frame images
```

## Known limitations

- The far temple arm is not hidden behind the head when the face turns. A depth-only head mesh would fix this.
- 2D mode follows position, size and tilt, but not left or right head rotation.
- The sample images are placeholders. Front-facing PNGs with a real alpha channel give the best fit.
