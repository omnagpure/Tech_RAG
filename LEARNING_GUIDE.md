# Learning guide

## 1 · Set up the React and FastAPI application

Vite serves frontend/src/main.tsx. Its development proxy sends /health to backend/app/main.py. app/config.py reads server-only settings. Keeping the browser separate makes static hosting inexpensive at the cost of configuring CORS in production. Why keep keys out of Vite variables? Inspect the built JavaScript and try changing the server origin.
