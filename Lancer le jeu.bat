@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title Atelier des Héros
rem Double-clique sur ce fichier pour lancer le jeu.
rem Il installe ce qu'il faut la première fois, demande le mot de passe, puis ouvre le navigateur.
cd /d "%~dp0"

echo.
echo   ==========================================
echo        Atelier des Héros : démarrage...
echo   ==========================================
echo.

rem --- 1. Node.js est-il installé ? ---
where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js n'est pas installé sur ce PC.
  echo   Je t'ouvre la page de téléchargement : prends la version LTS,
  echo   installe-la, puis double-clique de nouveau sur ce fichier.
  start "" https://nodejs.org
  echo.
  pause
  exit /b 1
)

rem --- 2. Première fois : installer les bibliothèques du jeu ---
if not exist "node_modules\" (
  echo   Première fois : installation des bibliothèques ^(1 à 2 minutes^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo   L'installation a échoué. Vérifie ta connexion Internet et réessaie.
    pause
    exit /b 1
  )
)

rem --- 3. Première fois : choisir le mot de passe ---
if exist ".env" goto mdp_ok
echo.
echo   Choisis le mot de passe que tes amis devront taper pour jouer.
:demander
set "MDP="
set /p "MDP=  Mot de passe : "
if "!MDP!"=="" goto demander
> .env echo GAME_PASSWORD=!MDP!
>> .env echo PORT=3000
echo   Mot de passe enregistré dans le fichier .env
:mdp_ok

rem --- 4. Le serveur ouvrira le navigateur tout seul dès qu'il sera prêt ---
set "OUVRIR_NAVIGATEUR=1"

echo.
echo   Le jeu démarre. Le navigateur va s'ouvrir tout seul.
echo   Garde cette fenêtre ouverte pendant la partie ^(la fermer arrête le jeu^).
echo.
call npm start

echo.
echo   Le jeu s'est arrêté.
pause
