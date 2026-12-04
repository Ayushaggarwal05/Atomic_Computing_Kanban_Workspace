# Launchboard Frontend

React + TypeScript + Vite Kanban workspace for Launchboard.

## Overview

- **Workspace UI:** Compact forest-green sidebar (`#142A23`) with subtle topographic contours, panoramic misty-forest board header (`public/images/forest-banner.webp`) with live completion progress, light board canvas (`#F5F7F3`), equal-width desktop columns, card editor modal, and slide-over AI Summary drawer.
- **Drag & Drop (`dnd-kit`):** Supports pointer and keyboard reordering within lists and moving across lists (including empty columns), with `DragOverlay` and automatic snap-back when cancelled (`Escape`) or dropped outside a valid target.
- **Persistence:** Stores boards, lists, and ordered card arrays in browser `localStorage` under `launchboard:v1` with schema validation and storage-error handling.
- **Accessibility:** Keyboard drag handles, focus-trapped modals with `Escape` close and focus restoration, explicit `<label>` associations, and text + color status/priority badges.

## Local Development

```powershell
npm install
npm run dev
```

Configure `VITE_API_BASE_URL` if your FastAPI server is not running on `http://localhost:8000` (see `.env.example`).

## Scripts

```powershell
npm run dev      # Start Vite dev server
npm run build    # Type-check and build production bundle (dist/)
npm run lint     # Run ESLint
npm test         # Run Vitest + React Testing Library suite
```
