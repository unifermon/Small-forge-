// Builds dist/Small Forge.exe with the newest release inside. Only needed when the app around the game changes.
import {cpSync,rmSync} from 'node:fs';import {execSync} from 'node:child_process';
rmSync('app/game',{recursive:true,force:true});cpSync('game','app/game',{recursive:true});
execSync('npx electron-builder --win portable --x64',{stdio:'inherit'});
