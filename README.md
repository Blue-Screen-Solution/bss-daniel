# Welcome to React Router!

A modern, production-ready template for building full-stack React applications using React Router.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/remix-run/react-router-templates/tree/main/default)

## Features

- Server-side rendering
- Hot Module Replacement (HMR)
- Asset bundling and optimization
- Data loading and mutations
- TypeScript by default
- TailwindCSS for styling
- [React Router docs](https://reactrouter.com/)

## Getting Started

### Installation

Install the dependencies:

```bash
npm install
```

### Development

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

### Docker Deployment

To build and run using Docker:

```bash
docker build -t my-app .

# Run the container
docker run -p 3000:3000 my-app
```

The containerized application can be deployed to any platform that supports Docker, including:

- AWS ECS
- Google Cloud Run
- Azure Container Apps
- Digital Ocean App Platform
- Fly.io
- Railway

### DIY Deployment

If you're familiar with deploying Node applications, the built-in app server is production-ready.

Make sure to deploy the output of `npm run build`

```
├── package.json
├── package-lock.json (or pnpm-lock.yaml, or bun.lockb)
├── build/
│   ├── client/    # Static assets
│   └── server/    # Server-side code
```

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

---

Built using React Router.

---
## Daniel Form Frontend Notes (bss-daniel/client)

This React Router app is deployed under `https://kcpc.kidsgate.app/daniel-form` and is managed with PM2 (`daniel-form`).

Key frontend behavior (current implementation):
- Parent/guardian registration UI is implemented in `app/components/UserForm.tsx`
- Child details UI/validation are hidden on the frontend for now, and the submission always sends `children: []` to the backend
- Church map is implemented in:
  - `app/components/ChurchOsmMap.tsx` (OpenStreetMap tiles)
  - `app/components/ChurchImageMap.tsx` (campus image overlay)
  - `app/components/ChurchMap.tsx` (switches between the two)
- Mobile scroll issue mitigation:
  - On small screens (`max-width: 768px`), the Leaflet map has touch interaction disabled (`dragging`, `touchZoom`, etc.) so page scrolling can reach the bottom reliably.
  - The map height is reduced on phones (`h-[38vh]` on mobile vs `h-[55vh]` on larger screens).
- Initial map framing:
  - `ChurchOsmMap` starts at `zoom={17}`
  - `UserForm` passes `zoom={17}` to `ChurchOsmMap` so it matches the desired “closer” view on load.

Deployment reference:
- See `../DEPLOYMENT_SETUP.md` for the full build/run and nginx reverse-proxy steps for the `daniel-form` app.
