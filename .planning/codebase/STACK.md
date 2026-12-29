# Technology Stack

**Analysis Date:** 2026-12-29

## Languages

**Primary:**
- JavaScript (CommonJS) - Backend API server (`backend/src/server.js`, configured via `"type": "commonjs"` in `package.json`)
- JavaScript / JSX (ES Modules) - Frontend React application (`frontend/src/App.jsx`, `frontend/src/main.jsx`, `frontend/src/components/*.jsx`, configured via `"type": "module"` in `frontend/package.json`)

**Secondary:**
- CSS - Global Tailwind CSS import (`frontend/src/index.css`) and component styles (`frontend/src/App.css`, `styled-components` template literals in `frontend/src/components/*.jsx`)
- HTML5 - SPA entry document (`frontend/index.html`)

## Runtime

**Environment:**
- Node.js `v24.19.0` (observed in local environment; no `.nvmrc` or `engines` field in `package.json`)
- Browser runtime (ES module `<script type="module" src="/src/main.jsx">` in `frontend/index.html`)

**Package Manager:**
- npm `11.17.0`
- Lockfiles: present at both root (`package-lock.json`) and frontend (`frontend/package-lock.json`)

## Frameworks

**Core:**
- Express `^5.3.0` - Backend HTTP REST API server (`backend/src/server.js`, defined in root `package.json`)
- React `^19.3.1` & React DOM `^19.3.1` - Frontend UI framework (`frontend/package.json`, `frontend/src/main.jsx`, `frontend/src/App.jsx`)

**Testing:**
- Not detected (`package.json` `"test"` script outputs `"Error: no test specified"` and exits with code 1; no Jest/Vitest config or test files present)

**Build/Dev:**
- Vite `^8.4.5` - Frontend dev server, bundler, and preview server (`frontend/package.json`, `frontend/vite.config.js`)
- `@vitejs/plugin-react` `^6.3.1` - React Fast Refresh / JSX transform for Vite (`frontend/vite.config.js`)
- `@vitejs/devtools` `^0.9.2`, `@vitejs/devtools-rolldown` `^0.9.2`, `@vitejs/devtools-vite` `^0.9.2` - Vite DevTools (`apply: 'serve'` in `frontend/vite.config.js`)
- `oxlint` `^1.98.0` - Frontend linter configured with `react` and `oxc` plugins (`frontend/.oxlintrc.json`, `npm run lint` in `frontend/package.json`)
- `nodemon` `^3.1.15` - Backend dev dependency in root `package.json` (no npm script wired to it in `package.json`)

## Key Dependencies

**Critical:**
- `cytoscape` `^3.35.1` - Interactive graph/network visualization of transaction accounts and edges (`frontend/src/App.jsx`)
- `recharts` `^3.11.3` - Bar chart visualization of alert pattern counts (`frontend/src/App.jsx`)
- `multer` `^2.5.0` - Multipart/form-data CSV file upload middleware writing temporary files to `backend/uploads/` (`backend/src/server.js`)
- `csv-parser` `^3.2.1` - Streaming CSV parser with BOM/header trimming (`backend/src/server.js`)
- `cors` `^2.8.6` - Cross-Origin Resource Sharing middleware enabling frontend-to-backend requests (`backend/src/server.js`)

**UI & Styling:**
- `tailwindcss` `^4.3.5` & `@tailwindcss/vite` `^4.3.5` - Utility-first CSS (`@import "tailwindcss";` in `frontend/src/index.css`; listed in `frontend/package.json`)
- `styled-components` `^6.7.0` - CSS-in-JS styling used by all custom UI components (`frontend/src/components/*.jsx`; also listed in root `package.json` dependencies)
- `lucide-react` `^1.96.0` - Icon library (`Upload`, `ShieldAlert`, `Network`, `CheckCircle2`, `Layers`, `User` in `frontend/src/App.jsx`)

**Infrastructure:**
- `dotenv` `^18.0.10` - Listed in root `package.json` dependencies, not currently imported in `backend/src/server.js`
- `@types/react` `^19.3.4` & `@types/react-dom` `^19.3.0` - TypeScript type definitions in `frontend/package.json` `devDependencies` (no `tsconfig.json` or `.ts`/`.tsx` files in repo)

## Configuration

**Environment:**
- Backend port configured via `process.env.PORT || 5000` in `backend/src/server.js`
- `.env` is listed in `.gitignore`; no `.env*` files exist in the repository
- Frontend API base URL is hardcoded to `http://localhost:5000/api/v1` in `frontend/src/App.jsx`

**Build:**
- `frontend/vite.config.js` - Vite configuration with `react()` plugin and `devtools: { apply: 'serve' }`
- `frontend/.oxlintrc.json` - Oxlint rules (`react/rules-of-hooks`: `"error"`, `react/only-export-components`: `"warn"`)
- Root `package.json` - Holds backend dependencies and metadata (`main`: `index.js`, though the server entry file is `backend/src/server.js`)

## Platform Requirements

**Development:**
- Node.js + npm (split project structure: root `package.json` for backend dependencies, `frontend/package.json` for frontend dependencies)
- Local ports `5000` (Express backend) and Vite default dev port `5173` (frontend)

**Production:**
- Not configured (no Dockerfile, process manager config, or deployment manifests; `frontend/dist/` contains built static assets from `vite build`)

---

*Stack analysis: 2026-12-29*
