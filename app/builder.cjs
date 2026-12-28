// Makes the installer. In a folder with src/ (shell files, pages/, npm i --omit=dev done) and icon.ico next to this file:
//   npm i electron-builder && npx electron-builder --config builder.cjs --win --x64 --publish never     (needs wine on Linux)
// The GitHub address comes from "homepage" in src/package.json. FEED=http://… builds a test copy that updates from there.
const [owner,repo]=new URL(require('./src/package.json').homepage).pathname.slice(1).split('/')
module.exports={
 appId:'boundcore.app',productName:'BoundCore',copyright:'Independent fan tool. Pictures © MineBounds.',electronVersion:'45.8.2',electronLanguages:['en-US','en-GB'],
 directories:{app:'src',output:process.env.OUT||'dist'},files:['**/*'],asar:true,npmRebuild:false,
 win:{target:'nsis',icon:'icon.ico',legalTrademarks:''},
 // One file, one double click, no administrator. The name has no version in it, so releases/latest/download/BoundCore-Setup.exe always works.
 nsis:{oneClick:true,perMachine:false,artifactName:'BoundCore-Setup.${ext}',shortcutName:'BoundCore',uninstallDisplayName:'BoundCore',createDesktopShortcut:true,deleteAppDataOnUninstall:false,installerIcon:'icon.ico',uninstallerIcon:'icon.ico',differentialPackage:true},
 publish:process.env.FEED?{provider:'generic',url:process.env.FEED}:{provider:'github',owner,repo}
}
