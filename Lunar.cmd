@echo off
chcp 65001 >nul
title Artifex Lunar
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo A Lunar precisa do Node.js 24 ou mais novo. Baixe em https://nodejs.org e abra este atalho de novo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Preparando a Lunar pela primeira vez. Isso precisa de internet e leva alguns minutos.
  set "npm_config_cache=%~dp0.temp\npm"
  call npm install || goto falhou
)
if not exist dist\index.html (
  call npm run build || goto falhou
)
node servidor\index.ts --abrir
if errorlevel 1 goto falhou
exit /b 0

:falhou
echo.
echo A Lunar nao conseguiu ligar. Copie a mensagem acima para pedir ajuda.
pause
exit /b 1
