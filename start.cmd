@echo off
cd /d "%~dp0"
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)"
if errorlevel 1 (
 echo Please install Node.js 24 or newer.
 pause
 exit /b 1
)
if not exist dist\index.html (
 call npm ci && call npm run build
 if errorlevel 1 exit /b 1
)
set PORT=4317
set HOST=127.0.0.1
node -e "fetch('http://127.0.0.1:4317/api/state').then(r=>r.json()).then(x=>process.exit(x.days&&x.busy?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
 start "" http://127.0.0.1:4317
 exit /b 0
)
start "" http://127.0.0.1:4317
node server/start.ts
if errorlevel 1 pause

