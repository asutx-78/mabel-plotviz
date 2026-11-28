# Automated Build & Edge Browser Verification Rules

## Code Style
- Keep all code clean, modular, and comment-free.
- Serve the app via Go on `http://localhost:8080`.

## Mandatory Verification Loop (Run After Every Code Change)
Never mark a task complete until `node verify.mjs` passes in Microsoft Edge:

1. Restart the Go server (`go run main.go`) in the background and confirm port 8080 is listening.
2. Run `node verify.mjs` in the terminal.
3. Inspect the terminal output and view `verify-shot.png` to confirm the fractal/UI rendered properly with zero console, WebGL, or HTTP errors.
4. If `verify.mjs` fails or the screenshot shows a black canvas, fix the root cause and re-run steps 1–3.
5. Cap automatic retry loops at 3 attempts; if the same error repeats twice, stop and report the exact log.